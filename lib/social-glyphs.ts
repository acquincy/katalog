/**
 * The marks of the apps a shop is shared to, on a 24 x 24 grid, drawn bold so each
 * nearly fills its circle. One source for the icons on screen (components/sticker.tsx)
 * and the coins in the landing page's 3D scene. GATE: IDEA-WP-22-7
 */
export type GlyphPath = { d: string; /** drawn as a line this thick; filled when left out */ stroke?: number };

export const SOCIAL_GLYPHS = {
  whatsapp: [
    { d: "M20.5 11.6a8.5 8.5 0 0 1-12.5 7.5L3.5 20.5l1.5-4.3a8.5 8.5 0 1 1 15.5-4.6Z", stroke: 2.3 },
    { d: "M9.1 7.6c-.7.6-.9 1.6-.5 2.6 1 2.3 2.8 4.1 5.1 5.1 1 .4 2 .2 2.6-.5l.5-.7-2-1.3-.9.8c-1.1-.6-2-1.5-2.6-2.6l.8-.9-1.3-2z" },
  ],
  instagram: [
    { d: "M8.4 3.6h7.2a4.8 4.8 0 0 1 4.8 4.8v7.2a4.8 4.8 0 0 1-4.8 4.8H8.4a4.8 4.8 0 0 1-4.8-4.8V8.4a4.8 4.8 0 0 1 4.8-4.8Z", stroke: 2.4 },
    { d: "M15.8 12a3.8 3.8 0 1 1-7.6 0 3.8 3.8 0 0 1 7.6 0Z", stroke: 2.4 },
    { d: "M17.95 7.2a1.15 1.15 0 1 1-2.3 0 1.15 1.15 0 0 1 2.3 0Z" },
  ],
  tiktok: [
    { d: "M12.6 2.6h3.5c.25 2.35 1.75 4 4.2 4.25v3.5c-1.6 0-3-.45-4.2-1.25v6.35c0 3.5-2.6 6-5.95 6-3.3 0-5.75-2.5-5.75-5.7 0-3.4 2.75-5.95 6.45-5.7v3.6c-1.65-.25-2.85.7-2.85 2.05 0 1.25 1 2.15 2.2 2.15 1.45 0 2.4-1 2.4-2.6z" },
  ],
  facebook: [
    { d: "M13.9 21.5v-8h2.7l.5-3.3h-3.2V8.3c0-1 .3-1.6 1.7-1.6h1.7V3.7c-.3 0-1.4-.1-2.5-.1-2.6 0-4.3 1.5-4.3 4.4v2.2H7.6v3.3h2.9v8z" },
  ],
  x: [
    { d: "M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" },
    { d: "M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z", stroke: 0.7 },
  ],
  telegram: [
    { d: "M20.3 4.3 3.5 10.8c-.9.4-.9 1 0 1.3l4.2 1.3 1.6 5.1c.2.6.5.7 1 .3l2.4-2 4.3 3.2c.7.4 1.2.2 1.4-.7l2.9-13.6c.3-1-.3-1.6-1-1.4zM8.9 13l8-5c.4-.3.7-.1.4.2l-6.5 6-.3 2.9z" },
  ],
} satisfies Record<string, GlyphPath[]>;

export type SocialApp = keyof typeof SOCIAL_GLYPHS;
