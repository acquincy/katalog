"use client";

/**
 * The little moment when something goes in the cart: a copy of the product
 * photo lifts off, arcs over to the cart in the shop's header and drops in. The cart's
 * number goes up when it lands, not before.
 *
 * Events on window let the add button and the floating cart talk without
 * sharing state: "katalog:cart-fly" when a photo takes off (qty in flight),
 * "katalog:cart-land" when it arrives.
 */
export const FLY_EVENT = "katalog:cart-fly";
export const LAND_EVENT = "katalog:cart-land";
export const CART_TARGET_ID = "katalog-cart-target";

export type FlyDetail = { qty: number };

/** The photo on screen right now: in a swipeable gallery, the one in view. */
function sourcePhoto(): HTMLElement | null {
  const box = document.querySelector<HTMLElement>("[data-fly-source]");
  if (!box) return null;
  const scroller = box.querySelector<HTMLElement>(".snap-x");
  if (!scroller) return box.firstElementChild as HTMLElement | null;
  const left = scroller.getBoundingClientRect().left;
  let best: HTMLElement | null = null;
  let bestGap = Infinity;
  for (const child of Array.from(scroller.children) as HTMLElement[]) {
    const gap = Math.abs(child.getBoundingClientRect().left - left);
    if (gap < bestGap) [best, bestGap] = [child, gap];
  }
  return best;
}

/** `photo`: the photo to fly (a product card's); defaults to the product page's gallery. */
export function flyToCart(qty: number, photo?: HTMLElement | null): void {
  const detail: FlyDetail = { qty };
  const land = () => window.dispatchEvent(new CustomEvent<FlyDetail>(LAND_EVENT, { detail }));
  window.dispatchEvent(new CustomEvent<FlyDetail>(FLY_EVENT, { detail }));

  const source = photo ?? sourcePhoto();
  const target = document.getElementById(CART_TARGET_ID);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!source || !target || reduced || typeof source.animate !== "function") {
    land();
    return;
  }

  const from = source.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  // Fly a thumbnail, not a screen-wide photo: start from a square in the photo's centre.
  const size = Math.min(from.width, from.height, 220);
  const startX = from.left + from.width / 2 - size / 2;
  const startY = from.top + Math.max(0, Math.min(from.height, window.innerHeight - from.top) / 2) - size / 2;
  const dx = to.left + to.width / 2 - (startX + size / 2);
  const dy = to.top + to.height / 2 - (startY + size / 2);

  const ghost = source.cloneNode(true) as HTMLElement;
  ghost.removeAttribute("id");
  ghost.setAttribute("aria-hidden", "true");
  Object.assign(ghost.style, {
    position: "fixed",
    left: `${startX}px`,
    top: `${startY}px`,
    width: `${size}px`,
    height: `${size}px`,
    margin: "0",
    zIndex: "60",
    pointerEvents: "none",
    borderRadius: "1rem",
    overflow: "hidden",
    boxShadow: "0 12px 30px rgb(0 0 0 / 0.25)",
    willChange: "transform, opacity",
  });
  document.body.appendChild(ghost);

  const animation = ghost.animate(
    [
      { transform: "translate(0, 0) scale(1) rotate(0deg)", opacity: 1, borderRadius: "1rem" },
      // lift first, then arc up and over toward the cart
      { transform: `translate(${dx * 0.25}px, ${dy * 0.25 - 70}px) scale(0.7) rotate(-6deg)`, opacity: 1, offset: 0.35 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.12) rotate(8deg)`, opacity: 0.4, borderRadius: "50%" },
    ],
    { duration: 720, easing: "cubic-bezier(0.45, 0, 0.25, 1)", fill: "forwards" },
  );
  const finish = () => {
    ghost.remove();
    land();
  };
  animation.onfinish = finish;
  animation.oncancel = finish;
}
