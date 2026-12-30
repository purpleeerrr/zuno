import papersData from "./private/papers.json" with { type: "json" };
export const papers = [...papersData].sort((a, b) => a.d - b.d);
export const fresh = () => ({ rev: 0, events: [], runs: [], used: [] });
