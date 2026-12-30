// A question type is a training lead, never a diagnosis about the learner.
export function questionType(q) {
  if (/mean\b|refers? to|word\b|phrase\b|closest in meaning/i.test(q)) return 0;
  if (/infer|conclu|impl[yie]|suggests? about|most likely/i.test(q)) return 4;
  if (/attitude|author|writer|purpose|main|emphasi|argue|view of/i.test(q))
    return 2;
  if (q.split(" ").length >= 17 || /according to (?:those|people) who/i.test(q))
    return 1;
  return 3;
}
export function route(pre, lookup, steps) {
  const counts = steps.map(() => []);
  pre.ids
    .flatMap((id) => lookup(id).qs)
    .forEach(({ q, key }, i) => {
      if (pre.answers[i] != null && pre.answers[i] !== key)
        counts[questionType(q)].push(i + 1);
    });
  const priority = (i) =>
    counts[i].length * 10 + (steps[i].log.some((x) => !x.ok) ? 3 : 0);
  return counts
    .map((miss, i) => ({ i, miss }))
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
