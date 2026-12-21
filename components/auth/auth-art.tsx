import { FacebookGlyph, InstagramGlyph, TelegramGlyph, WhatsAppGlyph, XGlyph } from "@/components/sticker";
import { cn } from "@/lib/utils";

/*
 * The picture behind the sign-in band: the apps a seller shares to, as huge 3D
 * buttons in the band's own violets, overlapping and turned different ways, so
 * they sit in the background and the words stay easy to read. Decoration only,
 * hidden from screen readers. GATE: IDEA-WP-22-5
 */

const SIDE = "#3b2098";

type Coin = {
  id: string;
  Glyph: (props: { className?: string }) => React.ReactNode;
  /** width as a share of the band's width, and where its top-left corner sits */
  width: string;
  left: string;
  top: string;
  transform: string;
  /** how thick the button looks, and which way its edge faces (1 right, -1 left) */
  depth: number;
  side: 1 | -1;
  /** how much of the face the app's mark fills */
  glyph: string;
};

const COINS: Coin[] = [
  { id: "instagram", Glyph: InstagramGlyph, width: "32%", left: "71%", top: "-18%", transform: "perspective(460px) rotateY(-34deg) rotateX(16deg) rotate(14deg)", depth: 10, side: -1, glyph: "49%" },
  { id: "x", Glyph: XGlyph, width: "22%", left: "44%", top: "-15%", transform: "perspective(420px) rotateY(30deg) rotateX(-12deg) rotate(-12deg)", depth: 8, side: 1, glyph: "42%" },
  { id: "whatsapp", Glyph: WhatsAppGlyph, width: "31%", left: "51%", top: "30%", transform: "perspective(460px) rotateY(26deg) rotateX(18deg) rotate(-8deg)", depth: 10, side: 1, glyph: "49%" },
  { id: "telegram", Glyph: TelegramGlyph, width: "27%", left: "81%", top: "50%", transform: "perspective(440px) rotateY(-28deg) rotateX(-12deg) rotate(10deg)", depth: 9, side: -1, glyph: "47%" },
  { id: "facebook", Glyph: FacebookGlyph, width: "26%", left: "24%", top: "62%", transform: "perspective(440px) rotateY(32deg) rotateX(10deg) rotate(14deg)", depth: 9, side: 1, glyph: "49%" },
];

export function SocialCoins({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 -z-10 opacity-[0.82] select-none", className)}>
      {COINS.map(({ id, Glyph, width, left, top, transform, depth, side, glyph }) => (
        <span
          key={id}
          className="absolute grid aspect-square max-w-64 place-items-center rounded-full text-[#c3b3ff]"
          style={{
            width,
            left,
            top,
            transform,
            background: "linear-gradient(180deg, #8163f3 0%, #6140df 100%)",
            // the thick edge: the same hard shadow stacked a pixel at a time
            filter: Array.from({ length: depth }, () => `drop-shadow(${side}px 1px 0 ${SIDE})`).join(" "),
          }}
        >
          <span className="absolute inset-[7%] rounded-full border-2 border-[#9c84f7]/55" />
          <span className="relative block" style={{ width: glyph, height: glyph }}>
            <Glyph className="size-full" />
          </span>
        </span>
      ))}
    </div>
  );
}
