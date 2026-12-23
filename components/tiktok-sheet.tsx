"use client";

import { Link2, Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { copyText } from "@/components/copy-button";
import { toast } from "@/components/notice";
import { TikTokGlyph } from "@/components/sticker";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { ShareTarget } from "@/lib/catalog";
import { markLink } from "@/lib/source";
import { POST, SETTLED, drawPost, gatherPost, postPicture, postVideo, videoType } from "@/lib/tiktok-post";

/*
 * Posting to TikTok. TikTok has no web address that starts a post, so this makes
 * the post itself, copies the caption, and hands it over: on a phone through the
 * phone's own share sheet to the TikTok app, on a computer as a video for
 * TikTok's upload page. GATE: IDEA-WP-22-8
 */

const UPLOAD = "https://www.tiktok.com/tiktokstudio/upload";

/** How this device can hand the post over. */
type Way = "share" | "save-picture" | "save-video";
type Ready = { file: File; way: Way };

const STEPS: Record<Way, string> = {
  share: "Pick TikTok, then paste the caption. It’s copied for you.",
  "save-picture": "Add the saved picture in TikTok and paste the caption.",
  "save-video": "Drop the video on TikTok’s upload page and paste the caption.",
};
const LABEL: Record<Way, string> = {
  share: "Post on TikTok",
  "save-picture": "Save picture, open TikTok",
  "save-video": "Save video, open TikTok",
};

function save(file: File) {
  const href = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = href;
  a.download = file.name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(href), 4000);
}

export function TikTokSheet({
  target,
  caption,
  open,
  onOpenChange,
  onShared,
}: {
  target: ShareTarget;
  /** the words that go with the post */
  caption: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onShared: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[21.25rem] p-4">
        {/* mounted fresh on each open, so the post is drawn again from today's price */}
        {open && <Maker target={target} caption={caption} onShared={onShared} />}
      </DialogContent>
    </Dialog>
  );
}

function Maker({ target, caption, onShared }: { target: ShareTarget; caption: string; onShared: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState<Ready | null>(null);
  const [failed, setFailed] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const surface = canvas.current;
    if (!surface) return;
    const closing = new AbortController();
    async function make(on: HTMLCanvasElement) {
      const parts = await gatherPost(target);
      if (closing.signal.aborted) return;
      const phone = window.matchMedia("(pointer: coarse)").matches;
      const type = phone ? null : videoType();
      if (type) {
        const file = await postVideo(on, parts, type, closing.signal);
        return setReady({ file, way: "save-video" });
      }
      on.width = POST.width / 2;
      on.height = POST.height / 2;
      const pen = on.getContext("2d");
      if (pen) drawPost(pen, parts, SETTLED);
      const file = await postPicture(parts);
      if (closing.signal.aborted) return;
      setReady({ file, way: phone && navigator.canShare?.({ files: [file] }) ? "share" : "save-picture" });
    }
    make(surface).catch((error: Error) => {
      if (error.name !== "AbortError") setFailed(true);
    });
    return () => closing.abort();
    // drawn once per opening; the target does not change while it is open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function post() {
    if (!ready) return;
    setSending(true);
    const copied = await copyText(caption);
    try {
      if (ready.way === "share") {
        await navigator.share({ files: [ready.file] });
      } else {
        save(ready.file);
        window.open(ready.way === "save-video" ? UPLOAD : "https://www.tiktok.com/", "_blank", "noopener,noreferrer");
        toast.success(ready.way === "save-video" ? "Video saved" : "Picture saved", {
          description: copied ? "Caption copied" : undefined,
        });
      }
      onShared();
    } catch (error) {
      if ((error as DOMException).name !== "AbortError") {
        // the share sheet would not open: leave the picture on the phone instead
        save(ready.file);
        toast.success("Picture saved", { description: "Add it in TikTok" });
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex flex-col items-center gap-3.5">
      <DialogTitle className="self-start pr-9 text-base font-bold tracking-[-0.02em]">Your TikTok post</DialogTitle>
      <canvas
        ref={canvas}
        width={POST.width / 2}
        height={POST.height / 2}
        role="img"
        aria-label={`TikTok post for ${target.title}`}
        className="sticker bg-lavender aspect-[9/16] h-[min(24rem,46dvh)] w-auto rounded-xl"
      />
      <DialogDescription className="min-h-10 text-center text-pretty text-foreground" aria-live="polite">
        {failed ? "Couldn’t make the post on this browser. Copy the link instead." : ready ? STEPS[ready.way] : "Making your post…"}
      </DialogDescription>
      {!failed && (
        <Button size="touch" className="w-full" onClick={post} disabled={!ready || sending} aria-busy={!ready}>
          {ready ? <TikTokGlyph /> : <Loader2 className="animate-spin" />}
          {ready ? LABEL[ready.way] : "One moment…"}
        </Button>
      )}
      <Button
        variant="outline"
        size="touch-sm"
        className="w-full"
        onClick={async () => {
          if (!(await copyText(markLink(target.url, "tt")))) return void toast.error("Couldn’t copy");
          onShared();
          toast.copied("Link copied");
        }}
      >
        <Link2 /> Copy link for my bio
      </Button>
    </div>
  );
}
