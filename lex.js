import { contexts } from "./vocabulary.js";
import fs from "node:fs";
export const rows = JSON.parse(
  fs.readFileSync(new URL("private/outline.json", import.meta.url)),
);
export const lex = JSON.parse(
  fs.readFileSync(new URL("private/lexicon.json", import.meta.url)),
);
const list = new Map();
for (const row of rows) {
  for (const { word, meaning, forms } of [row, ...row.related]) {
    for (const f of forms) {
      lex[f] ??= { word: f, meaning, n: 0, cet: false };
      if (f === word) lex[f].meaning = meaning;
      (lex[f].outline ??= []).push(row.id);
    }
    list.set(word, lex[word]);
  }
}
const heads = new Set(rows.map((r) => r.word));
export function priority(w) {
  if (Object.hasOwn(contexts, w.word)) return 3;
  if (heads.has(w.word) && w.cet && w.n >= 3) return 2;
  if (heads.has(w.word) && w.n > 0) return 1;
  return 0;
}
const rank = (a, b) =>
  priority(b) - priority(a) || b.n - a.n || a.word.localeCompare(b.word);
export const words = [...list.values()].sort(rank);
const byPriority = rows.slice().sort((a, b) => rank(lex[a.word], lex[b.word]));
export const band = (w) =>
  ["大纲词", "大纲主词", "高频主词", "阅读核心"][priority(w)];
export function findRows(query, page) {
  const q = String(query || "")
    .trim()
    .toLowerCase()
    .slice(0, 64);
  const matches = byPriority.filter(
    (r) =>
      !q ||
      r.forms.some((f) => f.includes(q)) ||
      r.raw.toLowerCase().includes(q) ||
      r.related.some((d) => d.forms.some((f) => f.includes(q))) ||
      String(r.p) === q,
  );
  if (q)
    matches.sort(
      (a, b) => Number(b.forms.includes(q)) - Number(a.forms.includes(q)),
    );
  const offset = (Math.max(1, Number(page) || 1) - 1) * 20;
  return {
    count: matches.length,
    size: rows.length,
    words: words.length,
    rows: matches
      .slice(offset, offset + 20)
      .map((r) => ({
        ...r,
        band: band(lex[r.word]),
        frequency: lex[r.word].n,
      })),
  };
}
