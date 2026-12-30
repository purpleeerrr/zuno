import { recordList } from "./records.js";
import { units } from "./course.js";

const unitName = (i) => units[i]?.title || (i == null ? "专项" : "单元 " + (i + 1));

// Turn one /lab request into one observation event. Only whitelisted fields
// are copied; drafts, essays and full answers never reach the events table.
export function trace(x, dto, before, after) {
  const action = x?.action, op = x?.op;
  const b = before || {}, n = after || {};
  if (!action) return null;

  if (action === "grow") {
    if (op === "get") return null;
    const g = n.growth || {}, bg = b.growth || {};
    if(op==="respond"||op==="explore"){
      const id=b.adaptive?.current?.id||n.adaptive?.current?.id
      if(!id)return null
      return {type:"grow_adaptive",data:{id,outcome:dto.result?.outcome||dto.explore?.phase}}
    }
    if (op === "diagnose")
      return { type: "grow_diagnose", data: { before: bg.screen?.length ?? 0 } };
    if (op === "answer" && (g.screen?.length ?? 0) > (bg.screen?.length ?? 0)) {
      const row = g.screen.at(-1);
      return { type: "grow_screen_answer", data: { i: g.screen.length, ok: !!row?.ok } };
    }
    if (op === "start") return { type: "grow_start", data: { minutes: x.value } };
    if (op === "pause") return { type: "grow_pause", data: { answered: g.count ?? 0 } };
    if (op === "next")
      return { type: "grow_next", data: { next: g.task?.i ?? null, count: g.count ?? 0 } };
    if (op === "hint")
      return { type: "grow_hint", data: { i: g.task?.i, help: g.task?.help ?? 0 } };
    const last = (g.log || []).filter((e) => e.op !== "shown").at(-1);
    if (["seen", "skip", "reveal"].includes(op))
      return { type: "grow_" + op, data: { i: last?.i, outcome: last?.outcome, invalid: last?.invalid } };
    if (op === "answer")
      return {
        type: "grow_answer",
        data: {
          i: last?.i, scene: last?.scene, phase: last?.phase,
          help: last?.help ?? 0, ok: last?.ok, outcome: last?.outcome ?? null,
          first: !!last?.first, probe: last?.probe, before: last?.before,
        },
      };
    return { type: "lab_op", data: { action, op: op || null } };
  }

  if (action === "practice") {
    if (["get", "past", "save"].includes(op)) return null;
    const p = n.practice || {}, bp = b.practice || {};
    if (op === "dictionary")
      return { type: "word_lookup", data: { word: dto?.word?.word || String(x.word || "").toLowerCase(), found: !!dto?.word, via: "全科查词" } };
    if (op === "pin" || op === "unpin")
      return { type: "pin", data: { on: op === "pin", word: dto?.word?.word || x.word, ok: !!dto?.word } };
    if (op === "open" || op === "resume") {
      const t = p.task || {};
      return { type: "practice_" + op, data: { id: t.id, kind: t.kind, title: t.title || dto?.title, retry: !!t.retry, seen: !!t.seen } };
    }
    if (op === "hint") {
      const t = bp.task || {};
      const q = (p.task?.words || []).find((w) => w.n === x.n);
      return { type: "hint", data: { kind: t.kind, id: t.id, n: x.n, level: q?.help ?? 1 } };
    }
    if (op === "pause") {
      const t = bp.task || {};
      return { type: "practice_pause", data: { kind: t.kind, id: t.id, answered: Object.keys(t.answers || {}).length } };
    }
    if (op === "grade") {
      const r = p.history?.at(-1) || {};
      return { type: "practice_grade", data: { kind: r.kind, id: r.id, right: r.right, total: r.total, retry: !!r.retry, seen: !!r.seen } };
    }
    if (op === "next" || op === "done") {
      const r = p.history?.at(-1) || {}, t = p.task;
      return { type: op === "next" ? "practice_next" : "practice_done", data: { kind: r.kind, id: r.id, nextId: t?.id ?? null, nextKind: t?.kind ?? null } };
    }
    return { type: "lab_op", data: { action, op: op || null } };
  }

  if (action === "sprint") {
    if (op === "word") {
      const w = dto?.word;
      return { type: "word_lookup", data: { word: w?.word || x.word, found: !!w, via: "练习查词" } };
    }
    if (["get", "source", "mark"].includes(op)) return null;
    const bs = b.sprint || {}, s = n.sprint || {};
    if (op === "pick") {
      const t = dto?.pending || {};
      return { type: "sprint_pick", data: { unit: dto?.active, name: unitName(dto?.active), n: dto?.n, ok: !!t.ok, choice: t.choice ?? x.value } };
    }
    if (op === "repair") {
      const t = dto?.pending?.repair || {};
      return { type: "sprint_repair", data: { unit: dto?.active, name: unitName(dto?.active), n: dto?.n, ok: !!t.ok } };
    }
    if (op === "advance")
      return { type: "sprint_advance", data: { unit: bs.active, name: unitName(bs.active), n: s.steps?.[bs.active]?.n } };
    if (op === "start") {
      if (!s.exam) return null;
      return { type: "test_start", data: { kind: bs.pair?.pre ? "retest" : "pre", minutes: s.pair?.minutes, hard: !!s.pair?.hard, papers: s.exam.ids.length } };
    }
    if (op === "submit") {
      if (bs.pair?.pre) {
        const r = s.results?.at(-1) || {};
        return { type: "test_submit", data: { kind: "retest", score: r.post?.score, pre: r.pre?.score, total: 10, spent: r.post?.spent, met: !!r.met, groups: r.groups } };
      }
      if (s.pair?.pre) {
        const r = s.pair.pre;
        return { type: "test_submit", data: { kind: bs.pair?.hard ? "hard" : "pre", score: r.score, total: 10, spent: r.spent, hard: !!bs.pair?.hard } };
      }
      const last = s.results?.at(-1);
      if (last?.ceiling)
        return { type: "test_submit", data: { kind: "ceiling", score: last.pre?.score, total: 10, spent: last.pre?.spent } };
      if (s.needHard)
        return { type: "test_submit", data: { kind: "pre", score: s.screen, total: 10, note: "首次达标，转难卷" } };
      return { type: "test_submit", data: { kind: "pre" } };
    }
    if (op === "begin") return { type: "sprint_begin", data: { minutes: x.minutes } };
    if (op === "resume") return { type: "sprint_resume", data: { minutes: dto?.minutes } };
    if (op === "pause") return { type: "sprint_pause", data: {} };
    if (op === "recall")
      return { type: "sprint_recall", data: { unit: bs.active, name: unitName(bs.active), due: dto?.dueCount } };
    if (op === "plan") return { type: "sprint_plan", data: { when: x.when, next: x.next, minutes: x.minutes } };
    if (op === "select") return { type: "sprint_select", data: { unit: x.index, name: unitName(x.index) } };
    if (op === "replace")
      return { type: "sprint_replace", data: { papers: s.pair?.ids?.length ?? 0 } };
    return { type: "lab_op", data: { action, op: op || null } };
  }

  if (action === "records") {
    if (op === "withdraw") {
      const label = recordList(b).find((r) => r.key === x.key)?.label;
      return { type: "records_withdraw", data: { key: x.key, label } };
    }
    if (op === "restore") {
      const label = b.withdrawals?.[x.key]?.label;
      return { type: "records_restore", data: { key: x.key, label } };
    }
    return { type: "lab_op", data: { action, op: op || null } };
  }

  if (action === "outline") return null;
  return { type: "lab_op", data: { action, op: op || null } };
}
