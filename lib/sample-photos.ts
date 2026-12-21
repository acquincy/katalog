/**
 * Dummy product photos for the sample catalogue and the demo shops: studio
 * shots drawn as SVG and served as PNG from /sample-photo/<name>, so they can
 * be shared like a real upload. A product refers to one as "sample-<key>.png".
 * They are only ever attached to sample products, never to a seller's own.
 */

type Scene = { bg: [string, string]; floor: string; shadow: [number, number]; defs?: string; art: string };

const SCENES: Record<string, Scene> = {
  dress: {
    bg: ["#ffefe2", "#ffd3b4"],
    floor: "#f2a777",
    shadow: [655, 190],
    defs: `
      <pattern id="ank" width="76" height="76" patternUnits="userSpaceOnUse">
        <rect width="76" height="76" fill="#e8602c"/>
        <circle cx="38" cy="38" r="24" fill="#f6c343"/>
        <circle cx="38" cy="38" r="15" fill="#1f6f6b"/>
        <circle cx="38" cy="38" r="6" fill="#fff4e0"/>
        <circle cx="0" cy="0" r="10" fill="#7a2e8e"/><circle cx="76" cy="0" r="10" fill="#7a2e8e"/>
        <circle cx="0" cy="76" r="10" fill="#7a2e8e"/><circle cx="76" cy="76" r="10" fill="#7a2e8e"/>
      </pattern>
      <linearGradient id="shade" x1="0" x2="1">
        <stop offset="0" stop-color="#000" stop-opacity="0.28"/><stop offset="0.35" stop-color="#000" stop-opacity="0"/>
        <stop offset="0.7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.3"/>
      </linearGradient>`,
    art: `
      <path d="M400 128 L400 104 Q400 84 420 84 Q440 84 440 102 Q440 116 424 122" fill="none" stroke="#8a6a4f" stroke-width="7" stroke-linecap="round"/>
      <path d="M292 170 L400 130 L508 170" fill="none" stroke="#8a6a4f" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
      <g>
        <path id="bodice" d="M340 158 L368 158 Q400 214 432 158 L460 158 L476 304 Q400 324 324 304 Z" fill="url(#ank)"/>
        <path d="M326 330 Q400 350 474 330 L610 622 Q400 676 190 622 Z" fill="url(#ank)"/>
        <path d="M340 158 L368 158 Q400 214 432 158 L460 158 L476 304 Q400 324 324 304 Z" fill="url(#shade)"/>
        <path d="M326 330 Q400 350 474 330 L610 622 Q400 676 190 622 Z" fill="url(#shade)"/>
        <path d="M324 304 Q400 324 476 304 L480 334 Q400 354 320 334 Z" fill="#1f6f6b"/>
        <g fill="none" stroke="#7a2a0c" stroke-width="4" stroke-linecap="round" opacity="0.35">
          <path d="M360 344 L300 630"/><path d="M400 350 L400 648"/><path d="M440 344 L500 630"/>
        </g>
        <ellipse cx="486" cy="330" rx="26" ry="15" fill="#174f4c" transform="rotate(-24 486 330)"/>
        <ellipse cx="500" cy="352" rx="24" ry="13" fill="#1f6f6b" transform="rotate(30 500 352)"/>
        <path d="M494 342 L520 430 M500 342 L540 418" stroke="#1f6f6b" stroke-width="9" stroke-linecap="round"/>
      </g>`,
  },
  set: {
    bg: ["#eaf0fb", "#cad8f2"],
    floor: "#8ea6d8",
    shadow: [690, 200],
    defs: `
      <pattern id="adire" width="84" height="84" patternUnits="userSpaceOnUse">
        <rect width="84" height="84" fill="#22388a"/>
        <circle cx="42" cy="42" r="27" fill="none" stroke="#e9eefc" stroke-width="3.5" stroke-dasharray="7 6"/>
        <circle cx="42" cy="42" r="15" fill="none" stroke="#c8d4fb" stroke-width="3"/>
        <circle cx="42" cy="42" r="4" fill="#e9eefc"/>
        <path d="M0 0 L12 12 M84 0 L72 12 M0 84 L12 72 M84 84 L72 72" stroke="#9fb3f5" stroke-width="3"/>
      </pattern>
      <linearGradient id="fold" x1="0" x2="1">
        <stop offset="0" stop-color="#000" stop-opacity="0.25"/><stop offset="0.5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.25"/>
      </linearGradient>`,
    art: `
      <path d="M306 104 L362 86 Q400 110 438 86 L494 104 L566 168 L526 212 L496 186 L496 296 L304 296 L304 186 L274 212 L234 168 Z" fill="url(#adire)"/>
      <path d="M306 104 L362 86 Q400 110 438 86 L494 104 L566 168 L526 212 L496 186 L496 296 L304 296 L304 186 L274 212 L234 168 Z" fill="url(#fold)"/>
      <path d="M362 86 Q400 110 438 86" fill="none" stroke="#14245f" stroke-width="6"/>
      <path d="M306 322 L494 322 L498 350 L302 350 Z" fill="#162a6e"/>
      <path d="M302 350 L498 350 L566 684 L416 684 L400 430 L384 684 L234 684 Z" fill="url(#adire)"/>
      <path d="M302 350 L498 350 L566 684 L416 684 L400 430 L384 684 L234 684 Z" fill="url(#fold)"/>
      <path d="M400 352 L400 430" stroke="#0f1d52" stroke-width="4"/>`,
  },
  clutch: {
    bg: ["#f5edff", "#dfccfb"],
    floor: "#b79bea",
    shadow: [612, 210],
    defs: `
      <pattern id="beads" width="40" height="40" patternUnits="userSpaceOnUse">
        <rect width="40" height="40" fill="#24183f"/>
        <circle cx="10" cy="10" r="8" fill="#f2c94c"/><circle cx="30" cy="10" r="8" fill="#fff1d0"/>
        <circle cx="10" cy="30" r="8" fill="#e2445c"/><circle cx="30" cy="30" r="8" fill="#f2c94c"/>
      </pattern>
      <linearGradient id="gloss" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fff" stop-opacity="0.35"/><stop offset="0.45" stop-color="#fff" stop-opacity="0"/>
        <stop offset="1" stop-color="#000" stop-opacity="0.3"/>
      </linearGradient>
      <radialGradient id="gold" cx="0.35" cy="0.35" r="0.7"><stop offset="0" stop-color="#fff3c4"/><stop offset="1" stop-color="#b8871c"/></radialGradient>`,
    art: `
      <path d="M262 392 Q262 150 400 150 Q538 150 538 392" fill="none" stroke="#b8871c" stroke-width="12" stroke-dasharray="18 7" stroke-linecap="round"/>
      <path d="M262 392 Q262 150 400 150 Q538 150 538 392" fill="none" stroke="#f3d27a" stroke-width="5" stroke-dasharray="18 7" stroke-linecap="round"/>
      <rect x="214" y="378" width="372" height="226" rx="38" fill="url(#beads)"/>
      <rect x="214" y="378" width="372" height="226" rx="38" fill="url(#gloss)"/>
      <path d="M214 418 Q214 378 254 378 L546 378 Q586 378 586 418 L586 452 Q400 530 214 452 Z" fill="#1a1030" opacity="0.55"/>
      <path d="M214 452 Q400 530 586 452" fill="none" stroke="#d9ab35" stroke-width="7"/>
      <circle cx="400" cy="490" r="19" fill="url(#gold)"/>
      <rect x="214" y="378" width="372" height="226" rx="38" fill="none" stroke="#d9ab35" stroke-width="6"/>`,
  },
  gele: {
    bg: ["#fff5df", "#ffdea0"],
    floor: "#e8b665",
    shadow: [668, 150],
    defs: `
      <pattern id="aso" width="36" height="36" patternUnits="userSpaceOnUse" patternTransform="rotate(28)">
        <rect width="36" height="36" fill="#d8a23f"/>
        <rect width="7" height="36" fill="#8c1d3a"/><rect x="13" width="3" height="36" fill="#fff1c9"/>
        <rect x="24" width="4" height="36" fill="#b57a1d"/>
      </pattern>
      <radialGradient id="skin" cx="0.4" cy="0.35" r="0.8"><stop offset="0" stop-color="#a06d52"/><stop offset="1" stop-color="#5c3a2b"/></radialGradient>
      <linearGradient id="gshade" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.25"/><stop offset="1" stop-color="#000" stop-opacity="0.3"/></linearGradient>`,
    art: `
      <path d="M350 566 L450 566 L464 632 L336 632 Z" fill="url(#skin)"/>
      <path d="M296 632 L504 632 L524 664 L276 664 Z" fill="#4a2f22"/>
      <ellipse cx="400" cy="452" rx="112" ry="132" fill="url(#skin)"/>
      <path d="M400 318 L200.3 253.1 A210 210 0 0 1 256.8 164.4 Z" fill="url(#aso)"/><path d="M400 318 L200.3 253.1 A210 210 0 0 1 256.8 164.4 Z" fill="#fff" opacity="0.1"/>
      <path d="M400 318 L256.8 164.4 A210 210 0 0 1 349.2 114.2 Z" fill="url(#aso)"/><path d="M400 318 L256.8 164.4 A210 210 0 0 1 349.2 114.2 Z" fill="#5a0f24" opacity="0.22"/>
      <path d="M400 318 L349.2 114.2 A210 210 0 0 1 450.8 114.2 Z" fill="url(#aso)"/><path d="M400 318 L349.2 114.2 A210 210 0 0 1 450.8 114.2 Z" fill="#fff" opacity="0.1"/>
      <path d="M400 318 L450.8 114.2 A210 210 0 0 1 543.2 164.4 Z" fill="url(#aso)"/><path d="M400 318 L450.8 114.2 A210 210 0 0 1 543.2 164.4 Z" fill="#5a0f24" opacity="0.22"/>
      <path d="M400 318 L543.2 164.4 A210 210 0 0 1 599.7 253.1 Z" fill="url(#aso)"/><path d="M400 318 L543.2 164.4 A210 210 0 0 1 599.7 253.1 Z" fill="#fff" opacity="0.1"/>
      <path d="M400 318 L200.3 253.1" stroke="#6e1530" stroke-width="3" opacity="0.45"/>
      <path d="M400 318 L256.8 164.4" stroke="#6e1530" stroke-width="3" opacity="0.45"/>
      <path d="M400 318 L349.2 114.2" stroke="#6e1530" stroke-width="3" opacity="0.45"/>
      <path d="M400 318 L450.8 114.2" stroke="#6e1530" stroke-width="3" opacity="0.45"/>
      <path d="M400 318 L543.2 164.4" stroke="#6e1530" stroke-width="3" opacity="0.45"/>
      <path d="M400 318 L599.7 253.1" stroke="#6e1530" stroke-width="3" opacity="0.45"/>
      <path d="M278 452 Q262 320 400 272 Q538 320 522 452 Q400 404 278 452 Z" fill="url(#aso)"/>
      <path d="M278 452 Q262 320 400 272 Q538 320 522 452 Q400 404 278 452 Z" fill="url(#gshade)"/>
      <path d="M288 418 Q400 370 512 418" fill="none" stroke="#6e1530" stroke-width="4" opacity="0.4"/>
      <path d="M300 370 Q400 326 500 370" fill="none" stroke="#6e1530" stroke-width="4" opacity="0.4"/>`,
  },
  heels: {
    bg: ["#ffeaf0", "#ffc6d5"],
    floor: "#f08aa6",
    shadow: [646, 230],
    defs: `
      <linearGradient id="red" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0405f"/><stop offset="1" stop-color="#a5122f"/></linearGradient>`,
    art: `
      <path d="M172 584 Q168 534 240 512 Q318 490 380 516 Q432 542 472 496 Q502 460 520 424 L586 418 Q598 468 584 526 L522 532 Q470 562 418 584 L250 600 Q184 604 176 576 Z" fill="url(#red)"/>
      <path d="M392 520 Q440 540 482 494 Q508 460 524 434 L580 430 Q564 468 526 498 Q474 544 392 520 Z" fill="#f6d9cb"/>
      <path d="M524 532 L584 530 L576 646 L534 646 Z" fill="#7d0c22"/>
      <path d="M176 584 Q240 612 420 592 Q480 582 524 540" fill="none" stroke="#4a0716" stroke-width="7" stroke-linecap="round"/>
      <path d="M214 520 Q270 500 330 506" fill="none" stroke="#fff" stroke-opacity="0.55" stroke-width="10" stroke-linecap="round"/>`,
  },
  perfume: {
    bg: ["#f4ebe1", "#dcc6ad"],
    floor: "#b8916a",
    shadow: [622, 170],
    defs: `
      <linearGradient id="amber" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0a241"/><stop offset="1" stop-color="#7c3a0d"/></linearGradient>
      <linearGradient id="cap" x1="0" x2="1"><stop offset="0" stop-color="#2c2236"/><stop offset="0.45" stop-color="#5a4a6b"/><stop offset="1" stop-color="#15101c"/></linearGradient>
      <linearGradient id="goldbar" x1="0" x2="1"><stop offset="0" stop-color="#a77a22"/><stop offset="0.5" stop-color="#ffe7a1"/><stop offset="1" stop-color="#a77a22"/></linearGradient>`,
    art: `
      <rect x="276" y="300" width="248" height="318" rx="34" fill="url(#amber)"/>
      <rect x="296" y="320" width="208" height="278" rx="24" fill="#fff" fill-opacity="0.08"/>
      <rect x="300" y="322" width="26" height="250" rx="13" fill="#fff" fill-opacity="0.35"/>
      <rect x="330" y="430" width="140" height="96" rx="10" fill="#fbf3e4"/>
      <rect x="352" y="458" width="96" height="10" rx="5" fill="#7c3a0d"/>
      <rect x="368" y="480" width="64" height="7" rx="3.5" fill="#c49a6c"/>
      <rect x="364" y="258" width="72" height="46" rx="6" fill="url(#goldbar)"/>
      <rect x="330" y="150" width="140" height="114" rx="18" fill="url(#cap)"/>
      <rect x="346" y="162" width="16" height="88" rx="8" fill="#fff" fill-opacity="0.3"/>`,
  },
  shorts: {
    bg: ["#e6f3ff", "#c3dcf6"],
    floor: "#86afdf",
    shadow: [612, 220],
    defs: `
      <linearGradient id="denim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5b8bd0"/><stop offset="1" stop-color="#2c5596"/></linearGradient>
      <pattern id="twill" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="none"/><rect width="2" height="8" fill="#fff" fill-opacity="0.08"/></pattern>`,
    art: `
      <path d="M244 214 L556 214 L560 262 L240 262 Z" fill="#2f5c9f"/>
      <path d="M240 262 L560 262 L598 556 L424 590 L400 392 L376 590 L202 556 Z" fill="url(#denim)"/>
      <path d="M240 262 L560 262 L598 556 L424 590 L400 392 L376 590 L202 556 Z" fill="url(#twill)"/>
      <g fill="none" stroke="#f2b25c" stroke-width="3.5" stroke-dasharray="9 6">
        <path d="M244 254 L556 254"/><path d="M400 262 L400 392"/>
        <path d="M252 290 Q300 330 340 270"/><path d="M548 290 Q500 330 460 270"/>
        <path d="M214 540 L374 572"/><path d="M586 540 L426 572"/>
      </g>
      <g fill="#24467d"><rect x="290" y="206" width="16" height="64" rx="4"/><rect x="494" y="206" width="16" height="64" rx="4"/><rect x="392" y="206" width="16" height="64" rx="4"/></g>
      <circle cx="400" cy="238" r="12" fill="#d9a63a" stroke="#8a6416" stroke-width="3"/>
      <path d="M202 556 L218 572 L232 558 L248 574 L262 560 L278 576 L292 562 L308 578 L322 564 L338 580 L352 566 L368 582 L376 590" fill="none" stroke="#a9c6ef" stroke-width="5" stroke-linejoin="round"/>`,
  },
  phone: {
    bg: ["#ecebff", "#cdc6ff"],
    floor: "#9c90f0",
    shadow: [640, 170],
    defs: `
      <linearGradient id="screen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7c5cf0"/><stop offset="0.55" stop-color="#c04ae0"/><stop offset="1" stop-color="#ff7aa8"/></linearGradient>
      <linearGradient id="body" x1="0" x2="1"><stop offset="0" stop-color="#3b3553"/><stop offset="1" stop-color="#16131f"/></linearGradient>`,
    art: `
      <g transform="rotate(-9 400 380)">
        <rect x="276" y="110" width="248" height="500" rx="44" fill="url(#body)"/>
        <rect x="290" y="124" width="220" height="472" rx="32" fill="url(#screen)"/>
        <path d="M290 420 Q360 360 430 410 Q480 444 510 420 L510 564 Q510 596 478 596 L322 596 Q290 596 290 564 Z" fill="#fff" fill-opacity="0.16"/>
        <path d="M290 480 Q380 430 510 500 L510 564 Q510 596 478 596 L322 596 Q290 596 290 564 Z" fill="#fff" fill-opacity="0.14"/>
        <rect x="362" y="140" width="76" height="22" rx="11" fill="#0d0b14"/>
        <rect x="270" y="226" width="6" height="56" rx="3" fill="#2a253a"/>
        <rect x="524" y="210" width="6" height="84" rx="3" fill="#2a253a"/>
        <rect x="308" y="140" width="14" height="440" rx="7" fill="#fff" fill-opacity="0.12"/>
      </g>`,
  },
  headphones: {
    bg: ["#e3f6ef", "#bce6d6"],
    floor: "#7cc7aa",
    shadow: [612, 230],
    defs: `
      <linearGradient id="cup" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8b7bf5"/><stop offset="1" stop-color="#4b35c4"/></linearGradient>`,
    art: `
      <path d="M248 430 Q248 176 400 176 Q552 176 552 430" fill="none" stroke="#2b2840" stroke-width="34" stroke-linecap="round"/>
      <path d="M262 400 Q270 206 400 200" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity="0.18"/>
      <rect x="200" y="380" width="104" height="196" rx="48" fill="url(#cup)"/>
      <rect x="282" y="402" width="40" height="152" rx="20" fill="#2b2840"/>
      <rect x="496" y="380" width="104" height="196" rx="48" fill="url(#cup)"/>
      <rect x="478" y="402" width="40" height="152" rx="20" fill="#2b2840"/>
      <rect x="218" y="404" width="18" height="120" rx="9" fill="#fff" fill-opacity="0.25"/>
      <rect x="514" y="404" width="18" height="120" rx="9" fill="#fff" fill-opacity="0.25"/>`,
  },
  watch: {
    bg: ["#fff1e8", "#ffd6bf"],
    floor: "#f2a37f",
    shadow: [700, 130],
    defs: `
      <linearGradient id="strap" x1="0" x2="1"><stop offset="0" stop-color="#d9583a"/><stop offset="0.5" stop-color="#f27a5a"/><stop offset="1" stop-color="#c24529"/></linearGradient>`,
    art: `
      <rect x="342" y="80" width="116" height="620" rx="44" fill="url(#strap)"/>
      <g fill="#a8371f"><circle cx="400" cy="590" r="7"/><circle cx="400" cy="626" r="7"/><circle cx="400" cy="662" r="7"/></g>
      <rect x="292" y="262" width="216" height="256" rx="60" fill="#2b2840"/>
      <rect x="306" y="276" width="188" height="228" rx="48" fill="#0b0a12"/>
      <circle cx="400" cy="390" r="68" fill="none" stroke="#ff4f7b" stroke-width="16" stroke-dasharray="320 120" stroke-linecap="round" transform="rotate(-90 400 390)"/>
      <circle cx="400" cy="390" r="46" fill="none" stroke="#a6f04b" stroke-width="16" stroke-dasharray="200 90" stroke-linecap="round" transform="rotate(-90 400 390)"/>
      <circle cx="400" cy="390" r="24" fill="none" stroke="#38d6f2" stroke-width="14" stroke-dasharray="110 40" stroke-linecap="round" transform="rotate(-90 400 390)"/>
      <rect x="508" y="350" width="14" height="60" rx="6" fill="#47425e"/>`,
  },
};

export const SAMPLE_PHOTO_KEYS = Object.keys(SCENES);

/** "sample-dress.png" → "dress", or null if the name is not one of ours. */
export function samplePhotoKey(name: string): string | null {
  const key = /^sample-([a-z]+)\.png$/.exec(name)?.[1];
  return key && key in SCENES ? key : null;
}

export function samplePhotoName(key: string): string {
  return `sample-${key}.png`;
}

export function samplePhotoSvg(key: string): string | null {
  const scene = SCENES[key];
  if (!scene) return null;
  const [top, bottom] = scene.bg;
  const [shadowY, shadowRx] = scene.shadow;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="800" height="800">
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>
  <radialGradient id="glow" cx="0.5" cy="0.42" r="0.55"><stop offset="0" stop-color="#fff" stop-opacity="0.75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <filter id="blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="16"/></filter>
  ${scene.defs ?? ""}
</defs>
<rect width="800" height="800" fill="url(#bg)"/>
<path d="M0 600 Q400 570 800 600 L800 800 L0 800 Z" fill="${scene.floor}" opacity="0.32"/>
<circle cx="400" cy="360" r="340" fill="url(#glow)"/>
<ellipse cx="400" cy="${shadowY}" rx="${shadowRx}" ry="24" fill="#1d1838" opacity="0.3" filter="url(#blur)"/>
${scene.art}
</svg>`;
}

/** Which dummy photo suits a sample product's name. Order matters: "Ankara Wrap Dress" is a dress. */
const MATCHES: [RegExp, string][] = [
  [/dress|gown|ankara/i, "dress"],
  [/two-piece|\bset\b|adire|trouser|palazzo/i, "set"],
  [/clutch|bag|purse/i, "clutch"],
  [/gele|head ?wrap|aso-?oke|turban/i, "gele"],
  [/heel|shoe|sandal|pump/i, "heels"],
  [/perfume|oud|fragrance|scent/i, "perfume"],
  [/short/i, "shorts"],
  [/phone|tecno|infinix|samsung|iphone/i, "phone"],
  [/headphone|headset|earphone|airpod/i, "headphones"],
  [/watch/i, "watch"],
];

export function samplePhotoFor(productName: string): string | null {
  const hit = MATCHES.find(([re]) => re.test(productName));
  return hit ? samplePhotoName(hit[1]) : null;
}
