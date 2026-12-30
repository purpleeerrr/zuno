import fs from "node:fs";
const audit = JSON.parse(
  fs.readFileSync(new URL("private/audit.json", import.meta.url)),
);
const external = JSON.parse(
  fs.readFileSync(new URL("research/cross.json", import.meta.url)),
);
export function approved(p) {
  const check = audit[p.source];
  return (
    p.qs.length === 5 &&
    p.qs.every((_, j) => {
      const n = 46 + 5 * Number(p.id.at(-1)) + j;
      return (
        check?.printed?.[n] &&
        check?.stems?.[n] === "match" &&
        check.checked[n] === "match" &&
        external[p.id.slice(0, -2)]?.status[n - 46] !== "X"
      );
    })
  );
}
export const source = Object.entries(audit)
  .filter(([, x]) => x)
  .map(([url, x]) => {
    const link = external[url.split("/").at(-1).slice(0, 8)];
    return {
      url,
      pdf: x.ref,
      checked: Object.values(x.checked).filter((y) => y === "match").length,
      match: Object.values(x.stems || {}).filter((y) => y === "match").length,
      link,
    };
  });
export function hintFromExplanation(p, i) {
  const n = 46 + Number(p.id.at(-1)) * 5 + i;
  const span = audit[p.source]?.clues?.[n]?.[0];
  if (!span) return null;
  return p.txt.slice(...span);
}
