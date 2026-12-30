// Offline, read-only inventory. No study files are opened or modified.
import fs from "node:fs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { papers, fresh } from "../lab.js";
import { approved } from "../standards.js";
import { library, practice, tracks } from "../practice.js";
const read = (file) => JSON.parse(fs.readFileSync(file));
const cues = read("research/cues.json");
const verified = papers.filter(approved),
  quarantine = papers.filter((p) => !approved(p));
const extra = Object.values(library).filter((x) => x.kind === "read");
const catalog = practice(fresh(), { op: "get" });
const parts = {
  listen: 25,
  bank: 10,
  match: 10,
  read: 5,
  write: 1,
  translate: 1,
};
const inventory = {},
  seen = new Map(),
  questions = new Set();
const clean = (s) => s.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]/g, "");
const hash = (b) => createHash("sha256").update(b).digest("hex");
const unique = (kind, id, body) => {
  const k = kind + ":" + hash(clean(body));
  assert(!seen.has(k), "duplicate " + id + " / " + seen.get(k));
  seen.set(k, id);
};
const checkedKeys = {};
for (const p of papers) {
  unique("read", p.id, p.txt);
  if (!approved(p)) {
    assert(!catalog.catalog.read.some((x) => x.id === "read/" + p.id));
    continue;
  }
  const notes = library["notes/" + p.id];
  assert(notes?.length === 5 && notes.every((t) => t.length > 4));
  assert(p.qs.every((q) => q.opts.length === 4 && q.opts[q.key]));
  checkedKeys["paper/" + p.id] = hash(JSON.stringify([p.qs, notes]));
}
for (const [id, v] of Object.entries(library)) {
  if (id.startsWith("notes/")) continue;
  const kind = v.kind;
  assert(Object.hasOwn(parts, kind));
  assert(id === kind + "/" + v.id);
  assert(v.url.startsWith("https://eol.nju.edu.cn/"));
  assert(/^https:/.test(kind === "listen" ? v.check : v.pdf));
  inventory[kind] = (inventory[kind] || 0) + 1;
  unique(
    kind,
    id,
    v.text ||
      (v.paras
        ? Object.values(v.paras).join(" ")
        : v.qs.map((q) => q.q).join(" ")),
  );
  checkedKeys[id] = hash(JSON.stringify(v));
  if (kind === "write" || kind === "translate") {
    assert(v.text.length > 80 && v.ref.length > 250, id);
    continue;
  }
  assert.equal(v.qs.length, parts[kind], id);
  const start = {
    listen: 1,
    bank: 26,
    match: 36,
    read: id.endsWith("-0") ? 46 : 51,
  }[kind];
  if (kind === "read") assert(v.text.split(/\s+/).length >= 300);
  if (kind === "match")
    assert(Object.values(v.paras).join(" ").split(/\s+/).length >= 850);
  if (kind === "bank") {
    const gaps = [
      ...v.text.matchAll(v.marked ? /\[(\d\d)\]/g : /\b(2[6-9]|3[0-5])\b/g),
    ].map((m) => +m[1]);
    assert.deepEqual(
      gaps,
      v.qs.map((q) => q.n),
      id,
    );
    assert.equal(new Set(v.opts).size, 15);
    assert.equal(new Set(v.qs.map((q) => q.key)).size, 10);
  }
  v.qs.forEach((q, i) => {
    assert(q.why?.length >= 7 && q.n === start + i, id + " " + q.n);
    const opt =
      kind === "match"
        ? v.paras[q.key]
        : (q.opts || v.opts)[q.key.charCodeAt(0) - 65];
    assert(opt, id + " " + q.n);
    if (kind === "listen" || kind === "read") {
      assert(q.q && new Set(q.opts.map(clean)).size === 4, id + " " + q.n);
      assert(
        q.traps.length === 4 &&
          q.traps.every(
            (text, i) => i === q.key.charCodeAt(0) - 65 || text.length > 10,
          ),
        id + " distractor " + q.n,
      );
      const signature = clean(q.q + q.opts.map(clean).sort().join(""));
      assert(!questions.has(signature), "repeated item " + id + " " + q.n);
      questions.add(signature);
    }
  });
}
assert.equal(new Set(tracks.map((t) => t.sha)).size, tracks.length);
for (const t of tracks) {
  assert.equal(hash(fs.readFileSync("private/" + t.id + ".mp3")), t.sha);
  assert.equal(cues[t.id]?.length, 25);
  assert.equal(t.bounds.length, 9);
  cues[t.id].forEach(([a, b], i) => {
    const j = [2, 4, 7, 11, 15, 18, 21, 25].findIndex((n) => i < n);
    assert(
      a >= t.bounds[j] && a < b && b < t.bounds[j + 1],
      t.id + " Q" + (i + 1),
    );
  });
}
inventory.read += verified.length;
const total = Object.keys(parts).reduce(
  (n, k) => n + inventory[k] * parts[k],
  0,
);
const out = Object.fromEntries(
  Object.entries(parts).map(([k, n]) => [
    k,
    {
      materials: inventory[k],
      questions: inventory[k] * n,
      initialPractice:
        k === "listen" ? catalog.records.length : catalog.catalog[k].length,
    },
  ]),
);
assert.equal(out.read.initialPractice + 8, inventory.read);
assert.equal(out.listen.initialPractice + 2, tracks.length);
const trial = read("release/Zuno-worker/private/papers.json");
assert(trial.every((p) => p.source === "original"));
const trialDrills = read("release/Zuno-worker/private/drills.json");
assert(
  !Object.values(trialDrills).some(
    (v) => v.audio || v.url?.includes("nju.edu.cn"),
  ),
);
const report = {
  out,
  total,
  objective: total - inventory.translate - inventory.write,
  distractorNotes: 3 * (extra.length * 5 + tracks.length * 25),
  listening: {
    news: 7 * tracks.length,
    conversation: 8 * tracks.length,
    passage: 10 * tracks.length,
  },
  practiceOnlyReading: extra.length,
  measurementEligible: verified.length,
  excludedFromScoring: quarantine.map((p) => p.id),
  releaseBuild: {
    original: trial.length,
    otherTasks: Object.keys(trialDrills).length,
    localPastExamsIncluded: false,
  },
};
const manifest = "research/bank-integrity.json";
const integrity = Object.fromEntries(
  Object.entries({ ...checkedKeys, cues: hash(JSON.stringify(cues)) }).sort(),
);
if (process.argv.includes("--record"))
  fs.writeFileSync(manifest, JSON.stringify(integrity, null, 2) + "\n");
assert.deepEqual(
  integrity,
  read(manifest),
  "bank contents changed since review",
);
console.log(JSON.stringify(report, null, 2));
