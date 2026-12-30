#!/usr/bin/env python3
"""生成 Cloudflare Workers + D1 版本：release/Zuno-worker/。

先在 release/Zuno 生成试用版（build.py），再从它复制并做三处替换：
把 lab.js / lex.js / practice.js 里的 fs 读取换成 JSON 模块导入。
worker.js、d1.js、wrangler.jsonc 与两个命令行工具来自项目根的 cloudflare-src/。
"""
from pathlib import Path
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "release" / "Zuno"
DST = ROOT / "release" / "Zuno-worker"
CF = ROOT / "cloudflare-src"

OLD_CFG = (DST / "wrangler.jsonc").read_text() if (DST / "wrangler.jsonc").exists() else ""

subprocess.run([sys.executable, str(ROOT / "release" / "build.py")], cwd=ROOT, check=True)

if DST.exists():
    shutil.rmtree(DST)
DST.mkdir(parents=True)

for sub in ("public", "private", "research"):
    shutil.copytree(SRC / sub, DST / sub)

for name in (
    "adaptive adaptive-bank paired paired-bank course flow growth insight admin records scenarios sprint trace vocabulary "
    "standards lex lab prep practice"
).split():
    shutil.copy(SRC / (name + ".js"), DST / (name + ".js"))

# lab.js: fs -> JSON module
(DST / "lab.js").write_text(
    'import papersData from "./private/papers.json" with { type: "json" };\n'
    "export const papers = [...papersData].sort((a, b) => a.d - b.d);\n"
    "export const fresh = () => ({ rev: 0, events: [], runs: [], used: [] });\n"
)

# lex.js: fs -> JSON module
lex = (SRC / "lex.js").read_text()
old = (
    'import { contexts } from "./vocabulary.js";\n'
    'import fs from "node:fs";\n'
    'export const rows = JSON.parse(fs.readFileSync("private/outline.json"));\n'
    'export const lex = JSON.parse(fs.readFileSync("private/lexicon.json"));\n'
)
new = (
    'import { contexts } from "./vocabulary.js";\n'
    'import rowsData from "./private/outline.json" with { type: "json" };\n'
    'import lexData from "./private/lexicon.json" with { type: "json" };\n'
    "export const rows = rowsData;\n"
    "export const lex = structuredClone(lexData);\n"
)
assert old in lex, "lex.js layout changed"
(DST / "lex.js").write_text(lex.replace(old, new))

# practice.js: fs -> JSON module
practice = (SRC / "practice.js").read_text()
old = (
    "// Daily study shares the archive and unseen-passage ledger with the two reading assessments.\n"
    'import fs from "node:fs";\n'
    'import { papers } from "./lab.js";\n'
    'import { approved, hintFromExplanation } from "./standards.js";\n'
    'export const library = JSON.parse(fs.readFileSync("private/drills.json"));\n'
    'import { contexts, scaffolds } from "./vocabulary.js";\n'
    'import { lex, words, band } from "./lex.js";\n'
    'const cues = JSON.parse(fs.readFileSync("research/cues.json"));\n'
)
new = (
    "// Daily study shares the archive and unseen-passage ledger with the two reading assessments.\n"
    'import { papers } from "./lab.js";\n'
    'import { approved, hintFromExplanation } from "./standards.js";\n'
    'import library from "./private/drills.json" with { type: "json" };\n'
    'import { contexts, scaffolds } from "./vocabulary.js";\n'
    'import { lex, words, band } from "./lex.js";\n'
    'import cues from "./research/cues.json" with { type: "json" };\n'
)
assert old in practice, "practice.js layout changed"
(DST / "practice.js").write_text(practice.replace(old, new))

for name in ("worker.js", "d1.js", "invite.js", "backup.js", "wrangler.jsonc", "README.md", "package.json"):
    shutil.copy(CF / name, DST / name)

# 重建时保留已部署的 database_id 与 ZUNO_ORIGIN，避免覆盖回模板占位值
cfg_path = DST / "wrangler.jsonc"
tpl = cfg_path.read_text()
import re
m = re.search(r'"database_id":\s*"([^"]+)"', OLD_CFG)
if m and m.group(1) != "00000000-0000-0000-0000-000000000000":
    tpl = re.sub(r'"database_id":\s*"[^"]+"', '"database_id": "' + m.group(1) + '"', tpl)
m = re.search(r'"ZUNO_ORIGIN":\s*"([^"]+)"', OLD_CFG)
if m and m.group(1) != "https://zuno.example.com":
    tpl = re.sub(r'"ZUNO_ORIGIN":\s*"[^"]+"', '"ZUNO_ORIGIN": "' + m.group(1) + '"', tpl)
cfg_path.write_text(tpl)

# 冒烟检查：生成目录的模块里不应再有 Node 内置模块或 fs
bad = []
for p in DST.glob("*.js"):
    if p.name in ("invite.js", "backup.js"):
        continue  # 本机命令行工具，允许用 Node fs
    s = p.read_text()
    if "node:fs" in s or "node:sqlite" in s or "readFileSync" in s:
        bad.append(p.name)
if bad:
    raise SystemExit("Worker 目录仍含 Node 文件读取：" + ", ".join(bad))

total = sum(p.stat().st_size for p in DST.rglob("*") if p.is_file())
print(f"Worker 目录已生成：{DST}（{total // 1024} KB，{len(list(DST.rglob('*')))} 个条目）")
