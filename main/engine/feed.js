// Reading what the engine is fed with: pages, subtitles, PDFs, links to videos, and a file in which somebody has written down a style.
// Knows nothing of Electron and nothing of Claude, so it can be tested.
const zlib = require('node:zlib');

/* ---------- links ---------- */

// The id of a YouTube video, null for any other address
const videoOf = url => /^https?:\/\/(?:[\w-]+\.)?(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|live\/|embed\/))([\w-]{11})(?![\w-])/i.exec(String(url || ''))?.[1] || null;
// A single address and nothing else. "www.…" counts as one. Only places on the net, nothing at home
function linkOf(text) {
  const t = String(text || '').trim(); if (!t || /\s/.test(t) || t.length > 2000 || !/^(https?:\/\/|www\.)/i.test(t)) return null;
  try { const u = new URL(/^www\./i.test(t) ? 'https://' + t : t), h = u.hostname; return h.includes('.') && !/^\[|^[\d.]+$|\.(local|internal|lan|home)$/i.test(h) && !u.username ? u.href : null; } catch { return null; }
}

/* ---------- pages ---------- */

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', bdquo: '„', sbquo: '‚', laquo: '«', raquo: '»', auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß', eacute: 'é', egrave: 'è', agrave: 'à', ccedil: 'ç', shy: '', copy: '©', middot: '·', bull: '•', euro: '€' };
const plain = t => t.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|(\w{2,8}));/gi, (all, d, x, n) => { if (n) return NAMED[n] ?? all; const c = d ? +d : parseInt(x, 16); return c > 31 && c < 0x110000 ? String.fromCodePoint(c) : ' '; });
const RAW = new Set(['script', 'style', 'noscript', 'template', 'textarea', 'svg', 'iframe', 'title']), ASIDE = new Set(['nav', 'footer', 'aside', 'form', 'button', 'select', 'menu', 'dialog', 'figcaption']);
const BLOCK = new Set(['p', 'div', 'section', 'article', 'main', 'header', 'ul', 'ol', 'table', 'tr', 'blockquote', 'pre', 'figure', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'dl', 'dt', 'dd', 'hr']);
// What a person reads on a page, and its title. Goes through the page once, however broken it is
function readable(html, all = false) {
  const low = html.toLowerCase(), n = html.length, out = [], inner = []; let k = 0, off = 0, deep = 0, title = '';
  const put = t => { if (off) return; out.push(t); if (deep) inner.push(t); };
  while (k < n) {
    if (html[k] !== '<') { let j = html.indexOf('<', k); if (j < 0) j = n; put(html.slice(k, j).replace(/\s+/g, ' ')); k = j; continue; }
    if (html.startsWith('<!--', k)) { const j = html.indexOf('-->', k + 4); k = j < 0 ? n : j + 3; continue; } if (html[k + 1] === '!' || html[k + 1] === '?') { const j = html.indexOf('>', k); k = j < 0 ? n : j + 1; continue; }
    const m = /^<(\/?)([a-z][a-z0-9-]*)/.exec(low.slice(k, k + 40)); if (!m) { put('<'); k++; continue; }
    const end = html.indexOf('>', k); if (end < 0) break; const [, shut, name] = m, single = html[end - 1] === '/'; k = end + 1;
    if (RAW.has(name)) { if (shut || single) continue; let j = low.indexOf('</' + name, k); if (j < 0) j = n; if (name === 'title') title ||= html.slice(k, j); k = j; continue; }
    if (ASIDE.has(name) && !all) { if (shut) off = Math.max(0, off - 1); else if (!single) off++; continue; }
    if (name === 'article' || name === 'main') deep = Math.max(0, deep + (shut ? -1 : 1));
    if (name === 'br') put('\n'); else if (name === 'li') put(shut ? '' : '\n- '); else if (BLOCK.has(name)) put('\n\n');
  }
  const tidy = l => plain(l.join('')).replace(/[ \t\u00a0]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim(), whole = tidy(out), core = tidy(inner), text = core.length > 400 ? core : whole;
  if (!all && text.length < 200) { const again = readable(html, true); if (again.text.length > text.length * 2) return again; } // a page that never closes its menu
  const og = /<meta[^>]{0,300}property=["']og:title["'][^>]{0,300}>/i.exec(html.slice(0, 2e5))?.[0], said = og && /content=(?:"([^"]*)"|'([^']*)')/i.exec(og);
  return { title: plain(said?.[1] || said?.[2] || title).replace(/\s+/g, ' ').trim().slice(0, 200), text };
}
// Bytes of a page as text, in whatever alphabet it says it is
function decode(bytes, type = '') { const name = /charset=["']?([\w-]+)/i.exec(type)?.[1] || /<meta[^>]{0,200}charset=["']?([\w-]+)/i.exec(bytes.subarray(0, 2048).toString('latin1'))?.[1] || 'utf-8'; try { return new TextDecoder(name).decode(bytes); } catch { return new TextDecoder().decode(bytes); } }

/* ---------- files ---------- */

// Subtitles without their times, one line following the other. Repeated lines of rolling captions count once
function spokenText(text) {
  if (!/^\s*(\d+\s*\r?\n)?\s*(\d+:)?\d\d:\d\d[.,]\d{3}\s*-->|^\uFEFF?WEBVTT/m.test(text.slice(0, 2000))) return text;
  const out = []; for (const l of text.split(/\r?\n/)) { const t = l.replace(/<[^>]+>/g, '').replace(/\{\\[^}]*\}/g, '').trim(); if (!t || /^\d+$/.test(t) || /-->/.test(t) || /^\uFEFF?WEBVTT|^(NOTE|Kind:|Language:)/.test(t) || out.at(-1) === t) continue; out.push(t); }
  return out.join(' ').replace(/\s+/g, ' ');
}
// How many pages a PDF has, 0 when it does not say. Newer files keep their pages in packed streams
function pagesOf(b) {
  const count = t => (t.match(/\/Type\s*\/Page(?![\w])/g) || []).length, s = b.toString('latin1'); let n = count(s), k = 0;
  while ((k = s.indexOf('/ObjStm', k)) >= 0) {
    const from = s.indexOf('stream', k), to = from < 0 ? -1 : s.indexOf('endstream', from); if (to < 0) break; k = to;
    try { n += count(zlib.inflateSync(b.subarray(from + (s[from + 6] === '\r' ? 8 : 7), to), { finishFlush: zlib.constants.Z_SYNC_FLUSH, maxOutputLength: 2e7 }).toString('latin1')); } catch { /* packed in another way */ }
  }
  return n;
}
const mimeOf = b => b[0] === 0x89 ? 'image/png' : b[0] === 0x47 && b[1] === 0x49 ? 'image/gif' : b.toString('latin1', 0, 4) === 'RIFF' ? 'image/webp' : b[0] === 0xff && b[1] === 0xd8 ? 'image/jpeg' : b.toString('latin1', 0, 5) === '%PDF-' ? 'application/pdf' : null;

/* ---------- a style that somebody has written down ---------- */

// A text in Markdown with the names of the fields as headings, on whatever level:
//   # Vibe … # Zielgruppe … # Ton … # Erzählweise … # Thumbnail … # Stimme … # Animationen … # Nie … # Regeln (one per line, "- Titel, Thumbnail: …" for only these parts)
// and, if wanted, # Sprache (a name) and # Look (lines like "Hauptschrift: Anton", "Zweitschrift: …", "Grundfarbe: #000000", "Schriftfarbe: …", "Akzent: …", "Schwarzweiß: ja").
const FIELDS = { vibe: /^(vibe|stimmung)$/, who: /^(zielgruppe|publikum|zuschauer)$/, tone: /^(ton|tonfall)$/, tell: /^(erzählweise|erzählen|storytelling)$/, thumb: /^(thumbnails?|thumbnail[- ]look|vorschaubild(er)?)$/, speak: /^(stimme|sprechweise)$/, motion: /^(animation(en)?|szenen(look)?)$/, never: /^(nie|niemals|was nie vorkommen darf)$/, rules: /^(regeln?)$/, lang: /^(sprache)$/, look: /^(look|schriften? und farben?|farben? und schriften?)$/ };
const LOOK = { font: /^(haupt)?schrift$/, second: /^zweit(e )?schrift$/, paper: /^(grundfarbe|hintergrund)$/, ink: /^(schriftfarbe|textfarbe)$/, accent: /^akzent(farbe)?$/, bw: /^schwarz[- ]?wei(ß|ss)$/ };
const AREAS = { titel: /^titel$/, verpackung: /^(thumbnails?|verpackung|vorschaubild)$/, skript: /^skripte?$/, stimme: /^stimme$/, schnitt: /^(szenen?|animation(en)?|schnitt)$/ }, find = (map, t) => Object.keys(map).find(k => map[k].test(t));
const isHex = t => /^#[\da-f]{6}$/i.test(t || '');
// "Titel, Thumbnail: Keine Fragen" → { text, for }
function ruleOf(line) {
  const t = line.replace(/^\s*(?:[-*•+]|\d+[.)])\s+/, '').trim(), m = /^([\wäöü ,+&-]{2,60}):\s+(.+)$/i.exec(t); if (!m) return { text: t, for: [] };
  const names = m[1].toLowerCase().split(/\s*(?:,|\+|&|\bund\b)\s*/).filter(Boolean); if (names.length === 1 && /^(alles|immer)$/.test(names[0])) return { text: m[2].trim(), for: [] };
  const l = names.map(x => find(AREAS, x)); return l.length && l.every(Boolean) ? { text: m[2].trim(), for: [...new Set(l)] } : { text: t, for: [] };
}
// Answers { words, rules, lang, look, other: headings nobody knows }, or null when it is an ordinary text
function readStyle(text) {
  const words = {}, other = [], rules = [], look = {}; let at = null, level = 0, lang = null, known = 0; const put = l => { if (at && at !== '?') (words[at] ||= []).push(l); };
  for (const l of String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const h = /^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/.exec(l); if (!h) { put(l); continue; }
    const name = h[2].replace(/[*_:]/g, '').trim(), k = find(FIELDS, name.toLowerCase());
    if (k) { at = k; level = h[1].length; known++; } else if (at && h[1].length > level) put(name); else { if (at) other.push(name); at = '?'; level = h[1].length; }
  }
  if (known < 2) return null;
  const take = k => { const t = (words[k] || []).join('\n').replace(/\n{3,}/g, '\n\n').trim(); delete words[k]; return t; }, lines = t => t.split('\n').map(l => l.trim()).filter(Boolean);
  for (const l of lines(take('rules'))) { const r = ruleOf(l); if (r.text) rules.push(r); }
  lang = take('lang').split('\n')[0].trim() || null;
  for (const l of lines(take('look'))) { const m = /^(?:[-*•]\s+)?([^:]+):\s*(.+)$/.exec(l), k = m && find(LOOK, m[1].trim().toLowerCase()), v = m?.[2].trim(); if (!k) continue; if (k === 'bw') look.bw = /^(ja|an|yes)/i.test(v); else if (k === 'font' || k === 'second') look[k] = v; else if (isHex(v)) look[k] = v.toLowerCase(); }
  for (const k of Object.keys(words)) { const t = take(k); if (t) words[k] = t; }
  return { words, rules, lang, look, other };
}
module.exports = { videoOf, linkOf, readable, decode, spokenText, pagesOf, mimeOf, readStyle, ruleOf, isHex };
