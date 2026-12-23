/**
 * Every email Katalog sends, as a subject, plain text and HTML. Pure: nothing here sends.
 * Styles are inline and the layout is a table, because mail apps drop everything else.
 * GATE: IDEA-WP-22-19
 */
export type Mail = { subject: string; text: string; html: string };

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

const INK = "#17131f";
const VIOLET = "#5b34d9";
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

const paragraph = (text: string) =>
  `<p style="margin:0 0 16px;font-size:16px;line-height:1.55;color:${INK}">${escapeHtml(text).replace(/\r?\n/g, "<br>")}</p>`;

const quote = (text: string) =>
  `<p style="margin:0 0 16px;padding:12px 16px;border-radius:12px;background:#ebe6ff;font-size:16px;line-height:1.55;color:${INK}">${escapeHtml(text).replace(/\r?\n/g, "<br>")}</p>`;

const button = (label: string, url: string) =>
  `<p style="margin:24px 0 8px"><a href="${escapeHtml(url)}" style="display:inline-block;padding:14px 24px;border-radius:999px;background:${VIOLET};color:#ffffff;font-size:16px;font-weight:700;text-decoration:none">${escapeHtml(label)}</a></p>`;

function page(title: string, body: string, foot: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escapeHtml(title)}</title></head>
<body style="margin:0;padding:0;background:#f4f1ff;font-family:${FONT}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f1ff"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:20px"><tr><td style="padding:32px 28px">
<p style="margin:0 0 24px;font-size:18px;font-weight:800;color:${VIOLET}">Katalog</p>
<h1 style="margin:0 0 16px;font-size:26px;line-height:1.2;font-weight:800;color:${INK}">${escapeHtml(title)}</h1>
${body}
</td></tr></table>
<p style="max-width:480px;margin:20px auto 0;font-size:13px;line-height:1.5;color:#6b6578">${escapeHtml(foot)}</p>
</td></tr></table></body></html>`;
}

function codeMail(subject: string, title: string, lead: string, code: string, minutes: number, foot: string): Mail {
  const rule = `It works for ${minutes} minutes. Don’t share it: Katalog will never ask you for it.`;
  return {
    subject,
    text: `${title}\n\n${lead}\n\n${code}\n\n${rule}\n\n${foot}`,
    html: page(
      title,
      `${paragraph(lead)}<p style="margin:0 0 16px;padding:18px;border-radius:16px;background:#ebe6ff;text-align:center;font-size:32px;font-weight:800;letter-spacing:6px;color:${INK}">${escapeHtml(code)}</p>${paragraph(rule)}`,
      foot,
    ),
  };
}

export function verifyEmailMail(code: string, minutes: number): Mail {
  return codeMail(
    `${code} is your Katalog code`,
    "Confirm your email.",
    "Enter this code to open your shop.",
    code,
    minutes,
    "Didn’t sign up for Katalog? Ignore this email and nothing happens.",
  );
}

export function resetPasswordMail(code: string, minutes: number): Mail {
  return codeMail(
    `${code} is your Katalog password code`,
    "Set a new password.",
    "Enter this code to choose a new password.",
    code,
    minutes,
    "Didn’t ask for this? Ignore this email. Your password stays the same.",
  );
}

export function passwordChangedMail(origin: string): Mail {
  const lead = "The password for your Katalog shop was just changed, and every other device was signed out.";
  const wrong = "If this wasn’t you, set a new password now.";
  const url = `${origin}/forgot-password`;
  return {
    subject: "Your Katalog password was changed",
    text: `${lead}\n\n${wrong}\n${url}`,
    html: page("Password changed.", `${paragraph(lead)}${paragraph(wrong)}${button("Set a new password", url)}`, "You get this email whenever your password changes."),
  };
}

const KIND = { idea: "Idea", problem: "Problem", other: "Note" } as const;
export type FeedbackKind = keyof typeof KIND;

/** To the founder. The seller's own address is the reply-to, set by the sender, so it is not repeated here. */
export function newFeedbackMail(input: { kind: FeedbackKind; message: string; page: string; from: string; origin: string }): Mail {
  const kind = KIND[input.kind];
  const where = input.page ? `From ${input.from}, on ${input.page}.` : `From ${input.from}.`;
  const first = input.message.replace(/\s+/g, " ").slice(0, 60);
  const url = `${input.origin}/admin/feedback`;
  return {
    subject: `${kind}: ${first}${input.message.length > 60 ? "…" : ""}`,
    text: `${where}\n\n${input.message}\n\nAnswer it: ${url}`,
    html: page(`${kind}.`, `${paragraph(where)}${quote(input.message)}${button("Answer it", url)}`, "Sent from the feedback page."),
  };
}

export function feedbackReplyMail(input: { message: string; reply: string; origin: string }): Mail {
  const url = `${input.origin}/feedback`;
  return {
    subject: "Katalog answered your feedback",
    text: `${input.reply}\n\nYou wrote:\n${input.message}\n\nSee it or add more: ${url}`,
    html: page("We read your feedback.", `${paragraph(input.reply)}${paragraph("You wrote:")}${quote(input.message)}${button("See your feedback", url)}`, "You get this email because you sent feedback on Katalog."),
  };
}
