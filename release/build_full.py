"""Build the invitation-only full edition in a new directory. Never copy personal archives."""
from pathlib import Path
import shutil,sys,subprocess,re,json,tempfile
root=Path(__file__).resolve().parents[1]
dst=Path(sys.argv[1]).resolve()
dst.mkdir(mode=0o700)
for f in ('worker.js','d1.js','backup.js','invite.js','package.json'):
 shutil.copy(root/'cloudflare-src'/f,dst)
shutil.copy(root/'release/Zuno-worker/wrangler.jsonc',dst)
shutil.copytree(root/'public',dst/'public')
allowed={'private/'+n+'.json' for n in ['outline','lexicon','audit','drills','papers']}|{'research/cues.json','research/cross.json'}
seen=set()
for mod in 'adaptive adaptive-bank paired paired-bank course flow growth insight lex prep practice records scenarios sprint trace admin vocabulary lab standards'.split():
 s=(root/(mod+'.js')).read_text().replace('import fs from "node:fs";','')
 imports=[]
 def embed(m):
  file=m[1]
  assert file in allowed
  seen.add(file)
  name=Path(file).stem+'Raw'
  shutil.copy(root/file,dst/(name+'.txt'))
  imports.append(f'import {name} from "./{name}.txt";')
  return f'JSON.parse({name})'
 s=re.sub(r'JSON.parse\(fs.readFileSync\("([^"]+)"\)\)',embed,s)
 if mod=='lab':s+='\nimport prior from "./prior.txt";papers.push(...JSON.parse(prior));\n'
 if mod=='practice':s=s.replace('import { contexts', '''import legacy from "./legacy.txt";
for(const [id,row] of Object.entries(JSON.parse(legacy)))
  if(!library[id])Object.defineProperty(library,id,{value:row});
import { contexts''')
 if mod=='sprint':s=s.replace('source.find((x) => x.url === a.source).pdf','source.find((x) => x.url === a.source)?.pdf')
 (dst/(mod+'.js')).write_text('\n'.join(imports)+'\n'+s)
assert seen==allowed
with tempfile.TemporaryDirectory() as temp:
 for d in ['private','research']:Path(temp,d).mkdir()
 subprocess.run(['node',root/'release/trial.mjs'],cwd=temp,check=True)
 for n,name in [('papers','prior'),('drills','legacy')]:
  shutil.copy(Path(temp,'private',n+'.json'),dst/(name+'.txt'))
p=dst/'worker.js'
s=p.read_text().replace('const ASSET_NAMES = [','''import {papers} from "./lab.js";
import {approved,source} from "./standards.js";
const ASSET_NAMES = ["chapters.js","chapters.css","chapters.html",''').replace("default-src 'self';","default-src 'self'; media-src 'self' https://eol.nju.edu.cn;")
s=s.replace('      const name = path === "/"', '''      if(path==="/chapter-data"){
        const set=[0,1].map(i=>papers.find(p=>p.id==="202606-1-"+i))
        if(set.some(p=>!p||approved(p)))return new Response(null,{status:404})
        return json(set.map(({txt,qs,source:url})=>({txt,url,pdf:source.find(s=>s.url===url)?.pdf,
          qs:qs.map(({q,opts,key})=>({q,opts,key}))})))
      }
      if(path.startsWith("/recording/")){
        const track=tracks.find(t=>path==="/recording/"+t.id+".mp3")
        if(!track||new URL(track.audio).origin!=="https://eol.nju.edu.cn")return new Response(null,{status:404})
        return new Response(null,{status:307,headers:{Location:track.audio,"Referrer-Policy":"no-referrer"}})
      }
      const name = path === "/"''')
assert 'chapter-data' in s
p.write_text(s)
