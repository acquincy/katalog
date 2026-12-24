import { cn } from "@/lib/utils";

/** The words of the 3D story, in the order the stall acts them out. GATE: IDEA-WP-22-7, IDEA-WP-22-12 */

/** `narrow` keeps long words clear of the message bubble beside it on wide screens. */
function Chapter({ title, narrow, children }: { title: string; narrow?: boolean; children: React.ReactNode }) {
  return (
    <>
      <h2
        className={cn(
          "text-[calc(clamp(1.625rem,7.6vw,2rem)/var(--tz,1))] leading-[1.06] font-extrabold tracking-[-0.045em] text-balance min-[900px]:text-[calc(clamp(2rem,3.2vw,2.75rem)/var(--tz,1))]",
          narrow && "min-[900px]:max-w-[9.5em]",
        )}
      >
        {title}
      </h2>
      <p
        className={cn(
          "mt-2.5 max-w-[42ch] text-[15px] leading-snug font-medium text-pretty min-[900px]:mt-4 min-[900px]:text-lg min-[900px]:leading-normal",
          narrow ? "min-[900px]:max-w-[18em]" : "min-[900px]:max-w-[34ch]",
        )}
      >
        {children}
      </p>
    </>
  );
}

export const CHAPTERS = [
  <Chapter key="mess" title="Right now, your pictures are everywhere.">
    In your gallery. In old chats. On a Status that expired yesterday.
  </Chapter>,
  <Chapter key="shelf" title="Set it up once. Then just share the link.">
    Your pictures stay in your shop. No uploading them every time.
  </Chapter>,
  <Chapter key="link" title="One link for every app.">
    WhatsApp Status, Instagram, TikTok, Facebook. They all open the same shop.
  </Chapter>,
  <Chapter key="chat" narrow title="No more “how much for this one?”">
    Their order comes back to you on WhatsApp with the total and all the specifics.
  </Chapter>,
];
