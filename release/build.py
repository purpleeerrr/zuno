from pathlib import Path
import shutil,subprocess,re
root=Path('release/Zuno')
if not root.exists(): root.mkdir()
for sub in ['public','private','research']:
 if not (root/sub).exists(): (root/sub).mkdir()
for f in 'server accounts invite backup adaptive adaptive-bank paired paired-bank course flow growth insight lex prep practice records scenarios sprint trace admin vocabulary'.split():
 shutil.copy(f+'.js',root)
for p in Path('public').iterdir():
 if p.name not in ['data.js','knowledge.js'] and p.is_file():shutil.copy(p,root/'public')
shutil.copy('package.json',root)
(root/'lab.js').write_text('''import fs from "node:fs";
export const papers=JSON.parse(fs.readFileSync("private/papers.json"));
export const fresh=()=>({rev:0,events:[],runs:[],used:[]});''')
(root/'standards.js').write_text('''export const approved=p=>!p.legacy&&p.source==="original"&&p.qs.length===5;
export const source=[{url:"original",pdf:"/"}];
export const hintFromExplanation=(p,i)=>p.qs[i].anchor;''')
subprocess.run(['node','../trial.mjs'],cwd=root,check=True)
def update(file,func):
 p=root/file;p.write_text(func(p.read_text()))
update('server.js',lambda s:'if(!process.env.ZUNO_DB)throw Error("ZUNO_DB required");\n'+s)
update('lex.js',lambda s:s.replace('a.word.localeCompare(b.word)','0'))
update('public/score.js',lambda s:s[:s.index('function entry()')]+'''function entry(){
 const w=d.word;
 $("#entry").innerHTML=w?'<h2>'+e(w.word)+'</h2><p>'+e(w.meaning)+'</p>':"试用词表暂无此词";
}
function library(){
 return b("home","‹ 返回阅读测练","flat")+ '<section class="board"><h1>试用词表</h1>'+dictionary()+'<a href="/words.html">全部试用词 ›</a></section>';
}
'''+s[s.index('function render()'):])
update('public/score.js',lambda s:s.replace('href(q.pdf, "核对完整解析")','""').replace('解析中也出现过这段原文','原文线索').replace('CET-4　/　仔细阅读','邀请试用　/　原创阅读').replace('难卷','另一套原创卷').replace('换一套更难的题','换一套新题'))
update('public/review.js',lambda s:re.sub(r'先练 21 个常用阅读词，再练.*?教学选择。','先练 21 个阅读核心词。',s).replace('Object.keys(sections).map(meter)','["word","translate","write"].map(meter)').replace('q.frequency != null','false').replace('  if (id.startsWith("word"))','  if(!id.startsWith("word"))return "原创试题";\n  if (id.startsWith("word"))').replace('整套听力折算成 8 段。阅读按篇统计，预留的测验卷会影响可练篇数。','阅读请从阅读测练进入。').replace('Object.hasOwn(sections,key)','["word","translate","write"].includes(key)').replace('Object.hasOwn(sections, key)','["word","translate","write"].includes(key)'))
update('public/panel.js',lambda s:s.replace("const hasChapters = true", "const hasChapters = false").replace('词汇、听力、阅读、翻译、写作','词汇、翻译、写作').replace('PDF ','词条 '))
update('public/words.js',lambda s:re.sub(r'<a target="_blank".*?</a>','',s).replace('2016 版词表无星标行 · 释义按拼写合并 · ECDICT','Zuno 试用词表').replace(' · 样本 ${r.frequency}/32 篇 · PDF 第 ${r.p} 页 · 第 ${r.row} 行','').replace('单词、异拼、派生词或 PDF 页码','搜索试用词'))
for p in (root/'public').glob('*.js'):
 update(p.relative_to(root),lambda s:s.replace('大纲词表','试用词表').replace('四级大纲','试用词表').replace('四级仔细阅读','原创阅读').replace('四级词汇','核心词汇'))
update("public/login.html",lambda s:s.replace("Grow at your own pace.","原创试用题 · 阅读、词汇、翻译和写作。成绩仅供体验。"))
(root/'Dockerfile').write_text('''FROM node:24-bookworm-slim
WORKDIR /app
COPY --chown=node:node . .
RUN mkdir -p /data && chown node:node /data
USER node
ENV NODE_ENV=production PORT=4177 ZUNO_DB=/data/zuno.db
EXPOSE 4177
CMD ["node","server.js"]
''')
(root/'.dockerignore').write_text('*.db*\n.env*\n*.sqlite*\n.git\n')
update('public/review.js',lambda s:s.replace('    <section class="return-strip">','    <a class="due-link" href="/">原创阅读 · 小测与前测 <span>去测练 ›</span></a><section class="return-strip">'))
