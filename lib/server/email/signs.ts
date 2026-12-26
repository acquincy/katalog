/**
 * The words on the shop sign at the top of each email. Each is a picture in public/email/ with
 * the same name, drawn by tools/email-pictures.mjs. GATE: IDEA-WP-22-23
 */
export const SIGNS = {
  code: "Your code",
  password: "New password",
  changed: "Password changed",
  welcome: "Welcome",
  login: "You’re in",
  feedback: "Feedback",
} as const;

export type Sign = keyof typeof SIGNS;

/** Raise it whenever the pictures change: mail apps remember a picture by its address. */
export const SIGNS_VERSION = 1;

/** The picture's size as shown, and how far the roof juts out over the wall on each side. */
export const FRONT = { width: 480, height: 206, side: 12 } as const;
