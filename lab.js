import fs from "node:fs";
export const papers = JSON.parse(
  fs.readFileSync(new URL("private/papers.json", import.meta.url)),
).sort((a, b) => a.d - b.d);
export const fresh = () => ({ rev: 0, events: [], runs: [], used: [] });
