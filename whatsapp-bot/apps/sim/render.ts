/**
 * Simulator outbound side: turn the Graph bodies recorded by SimTransport into terminal text, and work out
 * what a "tap" means (KATALOG.md §13.7.3: "Tapping a button sends the matching button_reply with the real
 * button ID"). Pure functions; the CLI does the I/O.
 */
import { defaultTemplateRegistry, type SimRecord } from '@katalog/notify';

export type Tappable =
  | { kind: 'button'; id: string; title: string }
  | { kind: 'row'; id: string; title: string; description?: string }
  | { kind: 'template_button'; payload: string; text: string };

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});
const str = (v: unknown): string => (typeof v === 'string' ? v : '');

/** The options a user could tap on this message, in display order (1-based in the UI). */
export function tappables(rec: SimRecord): Tappable[] {
  const b = rec.body;
  if (b.type === 'interactive') {
    const it = obj(b.interactive);
    const action = obj(it.action);
    if (it.type === 'button') {
      return (action.buttons as unknown[] | undefined ?? []).map((x) => {
        const reply = obj(obj(x).reply);
        return { kind: 'button' as const, id: str(reply.id), title: str(reply.title) };
      });
    }
    if (it.type === 'list') {
      return (action.sections as unknown[] | undefined ?? []).flatMap((s) =>
        (obj(s).rows as unknown[] | undefined ?? []).map((r) => {
          const row = obj(r);
          return { kind: 'row' as const, id: str(row.id), title: str(row.title), ...(row.description ? { description: str(row.description) } : {}) };
        }),
      );
    }
  }
  if (b.type === 'template') {
    const tpl = obj(b.template);
    const def = defaultTemplateRegistry().get(str(tpl.name));
    const comps = (tpl.components as unknown[] | undefined) ?? [];
    return comps
      .map(obj)
      .filter((c) => c.type === 'button' && c.sub_type === 'quick_reply')
      .map((c) => {
        const payload = str(obj((c.parameters as unknown[] | undefined)?.[0]).payload);
        const text = def?.buttons[Number(c.index)]?.text ?? payload;
        return { kind: 'template_button' as const, payload, text };
      });
  }
  return [];
}

/** Resolve a user's tap choice: "2" (1-based index), an exact id/payload, or a title (case-insensitive). */
export function resolveTap(rec: SimRecord, choice: string): Tappable | undefined {
  const opts = tappables(rec);
  const c = choice.trim().replace(/^#/, '');
  if (/^\d+$/.test(c)) {
    const i = Number(c) - 1;
    if (i >= 0 && i < opts.length) return opts[i];
  }
  const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').trim();
  return (
    opts.find((o) => (o.kind === 'template_button' ? o.payload : o.id) === c) ??
    opts.find((o) => norm(o.kind === 'template_button' ? o.text : o.title) === norm(c)) ??
    opts.find((o) => norm(o.kind === 'template_button' ? o.text : o.title).includes(norm(c)) && norm(c).length > 0)
  );
}

/** Multi-line, human-readable rendering of one bot message. */
export function renderRecord(rec: SimRecord): string {
  const b = rec.body;
  const lines: string[] = [];
  const push = (s: string) => lines.push(...s.split('\n').map((l) => `  ${l}`));
  switch (b.type) {
    case 'text':
      push(str(obj(b.text).body));
      break;
    case 'image': {
      const img = obj(b.image);
      push(`[image ${str(img.link) || str(img.id)}]`);
      if (img.caption) push(str(img.caption));
      break;
    }
    case 'interactive': {
      const it = obj(b.interactive);
      const header = obj(it.header);
      if (header.type === 'image') push(`[image ${str(obj(header.image).link) || str(obj(header.image).id)}]`);
      if (header.type === 'text') push(`*${str(header.text)}*`);
      push(str(obj(it.body).text));
      if (it.footer) push(`_${str(obj(it.footer).text)}_`);
      const action = obj(it.action);
      if (it.type === 'button') push(tappables(rec).map((o, i) => `[${i + 1}] ${o.kind === 'template_button' ? o.text : o.title}`).join('   '));
      if (it.type === 'list') {
        push(`(list - "${str(action.button)}")`);
        tappables(rec).forEach((o, i) => push(`  ${i + 1}. ${o.kind === 'template_button' ? o.text : o.title}${o.kind === 'row' && o.description ? ` - ${o.description}` : ''}`));
      }
      if (it.type === 'cta_url') {
        const p = obj(action.parameters);
        push(`[${str(p.display_text)}] -> ${str(p.url)}`);
      }
      if (it.type === 'flow') {
        const p = obj(action.parameters);
        push(`[${str(p.flow_cta)}] (Flow ${str(p.flow_id)}, token ${str(p.flow_token)} - Flow screens are not rendered in sim v0)`);
      }
      break;
    }
    case 'template': {
      const tpl = obj(b.template);
      const comps = ((tpl.components as unknown[] | undefined) ?? []).map(obj);
      const body = comps.find((c) => c.type === 'body');
      const params = ((body?.parameters as unknown[] | undefined) ?? []).map((p) => str(obj(p).text));
      push(`[template ${str(tpl.name)} (${str(obj(tpl.language).code)})] ${params.join(' | ')}`);
      const opts = tappables(rec);
      if (opts.length) push(opts.map((o, i) => `[${i + 1}] ${o.kind === 'template_button' ? o.text : o.title}`).join('   '));
      break;
    }
    default:
      push(JSON.stringify(b));
  }
  return lines.join('\n');
}

/** Label of a recorded message: "interactive/button", "text", "template seller_new_order". */
export function describeRecord(rec: SimRecord): string {
  const b = rec.body;
  if (b.type === 'interactive') return `interactive/${str(obj(b.interactive).type)}`;
  if (b.type === 'template') return `template ${str(obj(b.template).name)}`;
  return str(b.type);
}
