#!/usr/bin/env node
// Katalog Review Gate CLI - dependency-free (Node >= 18).
//
//   node tools/gate.mjs new --title "..." --by <role> --wp WP-0X --type gap --refs "§7.2"
//   node tools/gate.mjs list [--status submitted]
//   node tools/gate.mjs register
//
// See governance/README.md for the process. This tool never touches KATALOG.md.

import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const GOV = join(ROOT, 'governance');
const INBOX = join(GOV, 'inbox');
const REVIEWED = join(GOV, 'reviewed');
const TEMPLATE = join(GOV, 'templates', 'IDEA.md');
const REGISTER = join(GOV, 'REGISTER.md');

const ROLES = [
  'spec-keeper', 'spec-auditor', 'product-conversation-designer', 'whatsapp-platform-engineer',
  'catalog-orders-engineer', 'payments-engineer', 'trust-security-engineer', 'sre-scale-engineer',
  'qa-engineer', 'founder', 'lead-engineer', 'human',
];
const TYPES = ['gap', 'conflict', 'improvement', 'verify-answer', 'scope', 'risk'];
const STATUS_ORDER = ['submitted', 'in-review', 'parked', 'reviewed'];
const VERDICTS = ['ALIGNED', 'AMENDMENT', 'VERIFY-ANSWER', 'NEEDS-VERIFY', 'REJECTED', 'DUPLICATE'];

const FALLBACK_TEMPLATE = `---
id: {{id}}
title: "{{title}}"
origin_role: {{origin_role}}
work_package: {{work_package}}
type: {{type}}
spec_refs: "{{spec_refs}}"
status: submitted
verdict:
outcome:
date: {{date}}
reviewed_by:
---

# {{id}} - {{title}}

## Problem

## Proposal

## Impact on spec

## Recommendation
`;

function die(msg, code = 1) {
  process.stderr.write(`gate: ${msg}\n`);
  process.exit(code);
}

function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const eq = a.indexOf('=');
      if (eq > -1) { out[a.slice(2, eq)] = a.slice(eq + 1); continue; }
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) out[key] = true;
      else { out[key] = next; i++; }
    } else out._.push(a);
  }
  return out;
}

/** Minimal front-matter parser: flat `key: value` lines between the first two `---` lines. */
function parseFrontMatter(text) {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/);
  if (lines[0].trim() !== '---') return null;
  const fm = {};
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim() === '---') return fm;
    const m = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(line);
    if (!m) continue;
    let v = m[2].trim();
    if (v.startsWith('"') || v.startsWith("'")) {
      const q = v[0];
      const end = v.lastIndexOf(q);
      v = end > 0 ? v.slice(1, end) : v.slice(1);
      v = v.replace(/\\"/g, '"');
    } else {
      v = v.replace(/\s+#.*$/, '').trim(); // strip trailing comment on unquoted values
    }
    fm[m[1]] = v;
  }
  return null; // unterminated front matter
}

function ideaFiles() {
  const files = [];
  for (const [dir, place] of [[INBOX, 'inbox'], [REVIEWED, 'reviewed']]) {
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir)) {
      if (!/^IDEA-.*\.md$/.test(f)) continue;
      const path = join(dir, f);
      const fm = parseFrontMatter(readFileSync(path, 'utf8'));
      if (!fm) { process.stderr.write(`gate: warning: no front matter in ${relative(ROOT, path)}\n`); continue; }
      files.push({ file: f, path, place, fm });
    }
  }
  return files.sort(compareIds);
}

function idKey(id = '') {
  const m = /^IDEA-WP-(\d+)-(\d+)/.exec(id);
  return m ? [Number(m[1]), Number(m[2])] : [Infinity, Infinity];
}
function compareIds(a, b) {
  const [aw, an] = idKey(a.fm.id || a.file);
  const [bw, bn] = idKey(b.fm.id || b.file);
  return aw - bw || an - bn || String(a.file).localeCompare(String(b.file));
}

function slugify(s) {
  return String(s).toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim()
    .replace(/[\s_]+/g, '-').replace(/-+/g, '-').split('-').slice(0, 6).join('-').slice(0, 48) || 'idea';
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function cmdNew(args) {
  const title = typeof args.title === 'string' ? args.title.trim() : '';
  const by = args.by;
  let wp = typeof args.wp === 'string' ? args.wp.toUpperCase() : 'WP-00';
  const type = args.type;
  const refs = typeof args.refs === 'string' ? args.refs.trim() : '';
  if (!title) die('--title is required');
  if (!by || !ROLES.includes(by)) die(`--by must be one of: ${ROLES.join(', ')}`);
  if (/^WP-?\d+$/.test(wp)) wp = 'WP-' + wp.replace(/^WP-?/, '').padStart(2, '0');
  if (!/^WP-\d{2,}$/.test(wp)) die('--wp must look like WP-01 (use WP-00 when not tied to a package)');
  if (!TYPES.includes(type)) die(`--type must be one of: ${TYPES.join(', ')}`);
  if (!refs) die('--refs is required (e.g. "§7.2" or "§13.7,§13.9"); an idea must point at the spec');

  const existing = ideaFiles().filter((f) => (f.fm.id || f.file).startsWith(`IDEA-${wp}-`));
  const used = new Set(existing.map((f) => idKey(f.fm.id || f.file)[1]));
  // also scan raw filenames in case front matter is broken
  for (const dir of [INBOX, REVIEWED]) {
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir)) {
      const m = new RegExp(`^IDEA-${wp}-(\\d+)-`).exec(f);
      if (m) used.add(Number(m[1]));
    }
  }
  let n = 1;
  while (used.has(n)) n++;
  const id = `IDEA-${wp}-${n}`;
  const fileName = `${id}-${slugify(title)}.md`;

  const tpl = existsSync(TEMPLATE) ? readFileSync(TEMPLATE, 'utf8') : FALLBACK_TEMPLATE;
  const vars = {
    id, title: title.replace(/"/g, '\\"'), origin_role: by, work_package: wp, type,
    spec_refs: refs.replace(/"/g, '\\"'), date: today(),
  };
  // In the heading line, the title should appear unescaped.
  let body = tpl.replace(/\{\{(\w+)\}\}/g, (_, k) => (k in vars ? vars[k] : `{{${k}}}`));
  body = body.replace(`# ${id} - ${vars.title}`, `# ${id} - ${title}`);

  mkdirSync(INBOX, { recursive: true });
  const out = join(INBOX, fileName);
  writeFileSync(out, body, { flag: 'wx' });
  process.stdout.write(`${id}\n${relative(ROOT, out).replace(/\\/g, '/')}\n`);
  process.stdout.write(`Fill in Problem / Proposal / Impact on spec / Recommendation, then mark code with // GATE: ${id}\n`);
}

function cmdList(args) {
  const all = ideaFiles();
  const filter = typeof args.status === 'string' ? args.status : null;
  const groups = new Map();
  for (const f of all) {
    const s = f.fm.status || 'unknown';
    if (filter && s !== filter) continue;
    if (!groups.has(s)) groups.set(s, []);
    groups.get(s).push(f);
  }
  const order = [...STATUS_ORDER, ...[...groups.keys()].filter((k) => !STATUS_ORDER.includes(k)).sort()];
  let total = 0;
  for (const s of order) {
    const items = groups.get(s);
    if (!items || items.length === 0) continue;
    process.stdout.write(`\n${s.toUpperCase()} (${items.length})\n`);
    for (const f of items) {
      total++;
      const v = f.fm.verdict ? ` [${f.fm.verdict}]` : '';
      process.stdout.write(
        `  ${(f.fm.id || f.file).padEnd(18)} ${String(f.fm.type || '').padEnd(13)} ${String(f.fm.work_package || '').padEnd(6)} ` +
        `${f.fm.origin_role || ''}${v}\n      ${f.fm.title || ''}  (${f.place}/${f.file})\n`,
      );
    }
  }
  if (total === 0) process.stdout.write(filter ? `No ideas with status "${filter}".\n` : 'No ideas filed yet.\n');
  else process.stdout.write(`\n${total} idea(s).\n`);
}

const cell = (v) => String(v ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim();

function outcomeCell(v) {
  const s = cell(v);
  if (!s) return '';
  if (/^\[.*\]\(.*\)$/.test(s) || /^https?:/.test(s)) return s;
  if (/\.md$/.test(s) || s.includes('/')) {
    // make repo-relative paths clickable from governance/REGISTER.md
    const target = s.startsWith('governance/') ? s.slice('governance/'.length) : s.startsWith('../') ? s : `../${s}`;
    return `[${s}](${target})`;
  }
  return s;
}

const BEGIN = '<!-- gate:register:begin -->';
const END = '<!-- gate:register:end -->';

function cmdRegister() {
  const all = ideaFiles();
  const header = '| ID | Title | Origin | WP | Type | Spec refs | Status | Verdict | Outcome | Date |\n' +
    '|---|---|---|---|---|---|---|---|---|---|\n';
  const rows = all.map((f) => {
    const link = `[${cell(f.fm.id || f.file)}](${f.place}/${f.file})`;
    const verdict = f.fm.verdict && !VERDICTS.includes(f.fm.verdict) ? `${cell(f.fm.verdict)} (?)` : cell(f.fm.verdict);
    return `| ${link} | ${cell(f.fm.title)} | ${cell(f.fm.origin_role)} | ${cell(f.fm.work_package)} | ${cell(f.fm.type)} | ` +
      `${cell(f.fm.spec_refs)} | ${cell(f.fm.status)} | ${verdict} | ${outcomeCell(f.fm.outcome)} | ${cell(f.fm.date)} |`;
  });
  const counts = {};
  for (const f of all) counts[f.fm.status || 'unknown'] = (counts[f.fm.status || 'unknown'] || 0) + 1;
  const summary = all.length
    ? `_${all.length} idea(s): ${Object.entries(counts).map(([k, v]) => `${v} ${k}`).join(', ')}. Generated ${new Date().toISOString().replace(/\.\d+Z$/, 'Z')} by \`node tools/gate.mjs register\`._`
    : `_No ideas filed yet. Generated ${new Date().toISOString().replace(/\.\d+Z$/, 'Z')} by \`node tools/gate.mjs register\`._`;
  const block = `${BEGIN}\n${summary}\n\n${header}${rows.join('\n')}${rows.length ? '\n' : ''}${END}`;

  let doc;
  if (existsSync(REGISTER)) {
    const cur = readFileSync(REGISTER, 'utf8');
    const b = cur.indexOf(BEGIN), e = cur.indexOf(END);
    doc = b > -1 && e > b ? cur.slice(0, b) + block + cur.slice(e + END.length) : `${cur.trimEnd()}\n\n${block}\n`;
  } else {
    doc = `# Review Gate register\n\n${block}\n`;
  }
  writeFileSync(REGISTER, doc);
  process.stdout.write(`REGISTER.md rebuilt: ${all.length} idea(s).\n`);
}

function help() {
  process.stdout.write(`Katalog Review Gate

  node tools/gate.mjs new --title "..." --by <role> --wp WP-0X --type <type> --refs "§7.2"
      Create governance/inbox/IDEA-<WP>-<n>-<slug>.md from governance/templates/IDEA.md.
      roles: ${ROLES.join(', ')}
      types: ${TYPES.join(', ')}
  node tools/gate.mjs list [--status submitted|in-review|parked|reviewed]
      List ideas grouped by status.
  node tools/gate.mjs register
      Rebuild the table in governance/REGISTER.md from all idea files (inbox + reviewed).
`);
}

const args = parseArgs(process.argv.slice(2));
const cmd = args._[0];
switch (cmd) {
  case 'new': cmdNew(args); break;
  case 'list': cmdList(args); break;
  case 'register': cmdRegister(); break;
  case undefined: case 'help': help(); break;
  default:
    if (args.help) help();
    else die(`unknown command "${cmd}". Try: node tools/gate.mjs help`);
}
