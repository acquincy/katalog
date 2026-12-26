import { FRONT, SIGNS, SIGNS_VERSION, type Sign } from "./signs";

/**
 * Every email Katalog sends, as a subject, plain text and HTML. Pure: nothing here sends.
 * Each one is a small shop: the roof and sign (a picture, see signs.ts), a white wall with the
 * one thing to read, and a violet counter with the one thing to do. Keep the words few.
 * Styles are inline and the layout is tables, because mail apps drop everything else.
 * GATE: IDEA-WP-22-19, IDEA-WP-22-23
 */
export type Mail = { subject: string; text: string; html: string };

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

const INK = "#0b0b10";
const VIOLET = "#5b34d9";
const LAVENDER = "#cdbfff";
const GROUND = "#f3f0ff";
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const EDGE = `2px solid ${INK}`;
const WIDE = FRONT.width;
/** The wall stands in from the roof by the same share of the width on any screen. */
const SIDE = `${(FRONT.side / WIDE) * 100}%`;

const lines = (text: string) => escapeHtml(text).replace(/\r?\n/g, "<br>");

const paragraph = (text: string) => `<p style="margin:0 0 18px;font-size:18px;line-height:1.5;color:${INK}">${lines(text)}</p>`;

/** The goods on the wall: a lavender plaque with the ink outline. */
const plaque = (inside: string, style: string) =>
  `<div style="margin:0 0 18px;border:${EDGE};border-radius:14px;background:#e2dbff;color:${INK};${style}">${inside}</div>`;

const quote = (text: string) => plaque(lines(text), "padding:14px 18px;text-align:left;font-size:16px;line-height:1.5");

const button = (label: string, url: string) =>
  `<a href="${escapeHtml(url)}" style="display:inline-block;padding:13px 26px;border:${EDGE};border-radius:999px;background:${LAVENDER};color:${INK};font-size:17px;line-height:1.2;font-weight:700;text-decoration:none">${escapeHtml(label)}</a>`;

type Shop = {
  origin: string;
  sign: Sign;
  /** shown beside the subject in the inbox */
  preview: string;
  wall: string;
  counter: string;
  foot: string;
};

function shop({ origin, sign, preview, wall, counter, foot }: Shop): string {
  const site = escapeHtml(origin);
  const table = `role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"`;
  const side = `<td width="${SIDE}" style="width:${SIDE};font-size:0;line-height:0">&nbsp;</td>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><meta name="format-detection" content="telephone=no,date=no,address=no,email=no,url=no"><title>${escapeHtml(SIGNS[sign])}</title></head>
<body style="margin:0;padding:0;background:${GROUND};font-family:${FONT}">
<div style="display:none;max-height:0;overflow:hidden">${escapeHtml(preview)}</div>
<table ${table} style="background:${GROUND}"><tr><td align="center" style="padding:28px 12px 32px">
<!--[if mso]><table role="presentation" width="${WIDE}" cellpadding="0" cellspacing="0"><tr><td><![endif]-->
<table ${table} style="max-width:${WIDE}px;font-family:${FONT}">
<tr><td style="padding:0;font-size:0;line-height:0"><h1 style="margin:0;font-size:30px;line-height:1.3;font-weight:800;text-align:center;color:${INK}"><img src="${site}/email/${sign}.png?v=${SIGNS_VERSION}" width="${WIDE}" alt="${escapeHtml(SIGNS[sign])}" style="display:block;width:100%;height:auto;border:0;font-size:30px;line-height:1.3;font-weight:800;color:${INK}"></h1></td></tr>
<tr><td style="padding:0"><table ${table}><tr>${side}<td style="padding:0">
<table ${table} style="border-collapse:separate">
<tr><td align="center" style="padding:28px 22px 10px;background:#ffffff;border-left:${EDGE};border-right:${EDGE};text-align:center">${wall}</td></tr>
<tr><td align="center" style="padding:20px 22px;background:${VIOLET};border:${EDGE};border-radius:0 0 16px 16px;text-align:center;font-size:17px;line-height:1.4;font-weight:700;color:#ffffff">${counter}</td></tr>
</table></td>${side}</tr></table></td></tr>
<tr><td align="center" style="padding:20px 24px 0;text-align:center;font-size:14px;line-height:1.5;color:#4a4468">${escapeHtml(foot)}<br><a href="${site}" style="color:${INK};font-weight:800;text-decoration:none">Katalog</a></td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>`;
}

/* ---------- codes ---------- */

function codeMail(input: { origin: string; subject: string; sign: Sign; lead: string; code: string; minutes: number; foot: string }): Mail {
  const { origin, subject, sign, lead, code, minutes } = input;
  const rule = `Works for ${minutes} minutes`;
  const foot = `Katalog will never ask you for this code. ${input.foot}`;
  // One piece of text, so it can be copied whole; the space at the front balances the one after the last letter.
  const [size, gap] = code.length > 6 ? [30, 4] : [42, 8];
  return {
    subject,
    text: `${lead}\n\n${code}\n\n${rule}.\n\n${foot}`,
    html: shop({
      origin,
      sign,
      preview: lead,
      wall: `${paragraph(lead)}${plaque(escapeHtml(code), `padding:16px 0 16px ${gap}px;font-size:${size}px;line-height:1.2;font-weight:800;letter-spacing:${gap}px;white-space:nowrap`)}`,
      counter: rule,
      foot,
    }),
  };
}

export function verifyEmailMail(code: string, minutes: number, origin: string): Mail {
  return codeMail({
    origin,
    subject: `${code} is your Katalog code`,
    sign: "code",
    lead: "Enter it to confirm your email.",
    code,
    minutes,
    foot: "Didn’t sign up? Ignore this email.",
  });
}

export function resetPasswordMail(code: string, minutes: number, origin: string): Mail {
  return codeMail({
    origin,
    subject: `${code} is your Katalog password code`,
    sign: "password",
    lead: "Enter this code to choose it.",
    code,
    minutes,
    foot: "Didn’t ask for it? Ignore this email.",
  });
}

/* ---------- the account ---------- */

/** Once the code is right and the account is made. The shop itself comes next. */
export function welcomeMail(origin: string): Mail {
  const lead = "Your account is ready.";
  const url = `${origin}/welcome`;
  const stall = `<img src="${escapeHtml(origin)}/email/stall.png?v=${SIGNS_VERSION}" width="230" alt="" style="display:block;width:100%;max-width:230px;height:auto;margin:0 auto 14px;border:0">`;
  return {
    subject: "Welcome to Katalog",
    text: `${lead}\n\nSet up your shop: ${url}`,
    html: shop({
      origin,
      sign: "welcome",
      preview: "Set up your shop next.",
      wall: `${paragraph(lead)}${stall}`,
      counter: button("Set up my shop", url),
      foot: "You get this email because you signed up.",
    }),
  };
}

const lagosTime = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });

/** After every sign-in with a password. `device` comes from lib/device.ts, never straight from the browser. */
export function loginMail(input: { device: string; at: Date; origin: string }): Mail {
  const lead = "You just logged in to Katalog.";
  const [day, hour] = lagosTime.format(input.at).split(", ");
  const time = `${day}, ${hour}, Lagos time`;
  const url = `${input.origin}/forgot-password`;
  const detail = `<span style="font-size:20px;font-weight:800">${escapeHtml(input.device)}</span><br>${escapeHtml(day)}, <span style="white-space:nowrap">${escapeHtml(hour)}, Lagos time</span>`;
  return {
    subject: "You just logged in to Katalog",
    text: `${lead}\n\n${input.device}\n${time}\n\nNot you? Change your password: ${url}`,
    html: shop({
      origin: input.origin,
      sign: "login",
      preview: `${input.device}, ${time}`,
      wall: `${paragraph(lead)}${plaque(detail, "padding:14px 18px;font-size:16px;line-height:1.6")}`,
      counter: button("This wasn’t me", url),
      foot: "If it was you, there’s nothing to do.",
    }),
  };
}

export function passwordChangedMail(origin: string): Mail {
  const lead = "Other devices are signed out.";
  const url = `${origin}/forgot-password`;
  return {
    subject: "Your Katalog password was changed",
    text: `Your Katalog password was changed. ${lead}\n\nNot you? Change it again: ${url}`,
    html: shop({
      origin,
      sign: "changed",
      preview: lead,
      wall: paragraph(lead),
      counter: button("This wasn’t me", url),
      foot: "If it was you, there’s nothing to do.",
    }),
  };
}

/* ---------- feedback ---------- */

const KIND = { idea: "Idea", problem: "Problem", other: "Note" } as const;
export type FeedbackKind = keyof typeof KIND;

/** To the founder. The seller's own address is the reply-to, set by the sender, so it is not repeated here. */
export function newFeedbackMail(input: { kind: FeedbackKind; message: string; page: string; from: string; origin: string }): Mail {
  const kind = KIND[input.kind];
  const where = `${kind} from ${input.from}${input.page ? `, on ${input.page}` : ""}`;
  const first = input.message.replace(/\s+/g, " ").slice(0, 60);
  const url = `${input.origin}/admin/feedback`;
  return {
    subject: `${kind}: ${first}${input.message.length > 60 ? "…" : ""}`,
    text: `${where}\n\n${input.message}\n\nAnswer it: ${url}`,
    html: shop({
      origin: input.origin,
      sign: "feedback",
      preview: where,
      wall: `${paragraph(where)}${quote(input.message)}`,
      counter: button("Answer it", url),
      foot: "Sent from the feedback page.",
    }),
  };
}

export function feedbackReplyMail(input: { message: string; reply: string; origin: string }): Mail {
  const url = `${input.origin}/feedback`;
  return {
    subject: "Katalog answered your feedback",
    text: `${input.reply}\n\nYou wrote:\n${input.message}\n\nSee it or add more: ${url}`,
    html: shop({
      origin: input.origin,
      sign: "feedback",
      preview: input.reply.replace(/\s+/g, " ").slice(0, 90),
      wall: `<div style="text-align:left">${paragraph(input.reply)}<p style="margin:0 0 8px;font-size:14px;font-weight:700;color:#4a4468">You wrote</p></div>${quote(input.message)}`,
      counter: button("See your feedback", url),
      foot: "You get this email because you sent feedback.",
    }),
  };
}
