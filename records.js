// Store only the fields affected by a withdrawal. Never revert the seen-paper ledger.
function available(lab) {
  const list = [],
    s = lab.sprint,
    g = lab.growth;
  const last = lab.runs.at(-1);
  if (last) {
    const events = lab.events.filter((e) => e.cycle !== lab.runs.length);
    list.push({
      key: "legacy",
      at: last.created,
      label: "旧版测练 · " + (lab.events.length - events.length) + " 条作答",
      changes: [
        ["runs", lab.runs.slice(0, -1)],
        ["events", events],
      ],
    });
  }
  if (g?.screen.length && !s?.pair)
    list.push({
      key: "screen",
      label: "基础小测 · " + g.screen.length + " 题",
      at: g.screen.at(-1).at,
      changes: [
        ["growth.screen", []],
        ["growth.screening", false],
      ],
    });
  if (!s || g?.task || s.session?.live) return list;
  if (!s.pair && !s.results.length) {
    const n = s.steps.reduce((v, x) => v + x.n + Number(!!x.pending), 0);
    if (n)
      list.push({
        key: "steps",
        label: "阅读技巧专项 · " + n + " 步",
        at: Math.max(
          ...s.steps.map((x) => x.pending?.at || x.log.at(-1)?.at || 0),
        ),
        changes: [
          ["sprint.steps", s.steps.map(() => ({ n: 0, log: [] }))],
          ["sprint.active", 0],
          ["sprint.next", -1],
          ["sprint.recalling", false],
          ["sprint.session", null],
        ],
      });
  }
  if (s.pair?.pre) {
    list.push({
      key: "pre",
      label: "阅读前测 · " + s.pair.pre.score + "/10",
      at: s.pair.pre.finishedAt,
      changes: [
        ["sprint.pair", null],
        ["sprint.session", null],
        ["sprint.needHard", !!s.pair.hard],
      ],
    });
  } else if (s.needHard) {
    list.push({
      key: "screening",
      label: "阅读初次前测 · " + s.screen + "/10",
      changes: [
        ["sprint.needHard", false],
        ["sprint.screen", null],
        ["sprint.qualifier", null],
      ],
    });
  } else if (s.results.length && !s.pair) {
    const last = s.results.at(-1);
    list.push({
      key: "round",
      label: last.post ? "最近一轮前测和复测" : "难卷前测",
      at: (last.post || last.pre).finishedAt,
      changes: [["sprint.results", s.results.slice(0, -1)]],
    });
  }
  return list;
}
function field(lab, path) {
  const parts = path.split(".");
  return parts.length === 1 ? [lab, path] : [lab[parts[0]], parts[1]];
}
function canRestore(lab, entry) {
  if (
    entry.key !== "legacy" &&
    (lab.sprint?.pair || lab.growth?.task || lab.sprint?.session?.live)
  )
    return false;
  if (entry.key === "pre") {
    // Unopened companion papers may since have been used by another exercise.
    const pair = entry.changes.find((c) => c.path === "sprint.pair").before;
    if (pair.ids.slice(2).some((id) => lab.used.includes(id))) return false;
  }
  return entry.changes.every(({ path, after }) => {
    const [obj, key] = field(lab, path);
    return JSON.stringify(obj?.[key]) === JSON.stringify(after);
  });
}
export function recordList(lab) {
  return [
    ...available(lab).map(({ key, label, at }) => ({ key, label, at })),
    ...(lab.withdrawals || []).map((entry, i) => ({
      key: String(i),
      label: entry.label,
      at: entry.at,
      withdrawn: true,
      locked: !canRestore(lab, entry),
    })),
  ];
}
export function manageRecords(lab, { op, key }) {
  if (lab.sprint?.exam) throw Error("请先结束限时测验");
  if (op === "withdraw") {
    const row = available(lab).find((r) => r.key === key);
    if (!row) throw Error("记录已变化，请刷新");
    const changes = row.changes.map(([path, after]) => {
      const [obj, k] = field(lab, path),
        before = obj[k];
      obj[k] = after;
      return { path, before, after: structuredClone(after) };
    });
    (lab.withdrawals ??= []).push({ ...row, changes });
  } else if (op === "restore" && typeof key === "string" && /^\d+$/.test(key)) {
    const entry = lab.withdrawals?.[key];
    if (!entry || !canRestore(lab, entry))
      throw Error("已有新进度，无法直接恢复");
    for (const { path, before } of entry.changes) {
      const [obj, k] = field(lab, path);
      if (before === undefined) delete obj[k];
      else obj[k] = before;
    }
    lab.withdrawals.splice(+key, 1);
    if (!lab.withdrawals.length) delete lab.withdrawals;
  } else throw Error("选择一条记录");
}
