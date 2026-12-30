// A question type is a training lead, never a diagnosis about the learner.
export function questionType(q) {
  if (/mean\b|refers? to|word\b|phrase\b|closest in meaning/i.test(q)) return 0;
  if (/infer|conclu|impl[yie]|suggests? about|most likely/i.test(q)) return 4;
  if (/attitude|author|writer|purpose|main|emphasi|argue|view of/i.test(q))
    return 2;
  if (/\b(?:if|unless|only when|provided that)\b/i.test(q)) return 1;
  return 3;
}
// Per-question coaching tags for the local, audited 22-passage pool.
// They describe the task being asked, not why a particular reader missed it.
// 0 word meaning, 1 sentence/condition, 2 standpoint, 3 fact, 4 inference.
export const readingTags = {
  "202506-1-1": "32322",
  "202312-3-0": "34323",
  "202412-1-1": "33244",
  "202312-1-0": "13322",
  "202506-3-0": "31231",
  "202406-2-0": "23333",
  "202506-2-0": "33322",
  "202506-2-1": "23233",
  "202506-3-1": "43432",
  "202406-1-0": "41312",
  "202412-1-0": "23231",
  "202406-3-1": "23313",
  "202406-3-0": "22322",
  "202312-2-1": "03324",
  "202412-3-0": "33123",
  "202312-3-1": "23112",
  "202406-2-1": "23222",
  "202412-3-1": "33334",
  "202506-1-0": "34242",
  "202312-2-0": "33333",
  "202412-2-0": "22324",
  "202312-1-1": "43132",
};
export function readingEvidence(pre, lookup) {
  return pre.ids.flatMap((id, part) => {
    const paper = lookup(id);
    return paper.qs.map(({ q, key, opts }, j) => {
      const k = part * 5 + j,
        picked = pre.answers[k];
      const tag = readingTags[id]?.[j];
      return {
        number: k + 1,
        q,
        picked: opts[picked],
        answer: opts[key],
        group: tag == null ? questionType(q) : Number(tag),
        uncertain: !!pre.uncertain?.[k],
        correct: picked === key,
        blank: picked == null,
      };
    });
  });
}
export function route(pre, lookup, steps) {
  const counts = steps.map(() => []);
  const doubts = steps.map(() => []);
  for (const row of readingEvidence(pre, lookup)) {
    if (row.blank) continue;
    if (!row.correct) counts[row.group].push(row.number);
    else if (row.uncertain) doubts[row.group].push(row.number);
  }
  const priority = (i) =>
    counts[i].length * 100 +
    doubts[i].length * 5 +
    (steps[i].log.some((x) => !x.ok) ? 3 : 0);
  return counts
    .map((miss, i) => ({ i, miss, unsure: doubts[i] }))
    .sort((a, b) => priority(b.i) - priority(a.i));
}
export function remaining(s) {
  const plan = s.pair?.route || [];
  return plan.filter(({ i }) => s.steps[i].n < 4);
}
export function updateClock(s, op, now) {
  const t = s.session;
  if (!t?.live) return;
  const elapsed = Math.min(15000, Math.max(0, now - t.tick));
  t.left = Math.max(0, t.left - elapsed);
  t.tick = now;
  if (!t.left || ["pause", "start"].includes(op)) t.live = false;
}
export function begin(s, minutes, now) {
  const left = remaining(s);
  if (!left.length) throw Error("没有待练任务");
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 120)
    throw Error("时长范围为 1 至 120 分钟");
  s.active = left[0].i;
  s.minutes = minutes;
  s.session = { live: true, tick: now, left: minutes * 60000 };
}
