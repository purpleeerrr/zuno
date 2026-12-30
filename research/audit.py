from clues import find_clues
from bs4 import BeautifulSoup as B
from urllib.parse import quote,urljoin
import urllib.request as u,io,pypdf,re,json,concurrent.futures as c,pathlib
root=pathlib.Path(__file__).resolve().parents[1]/'private'
ps=json.load(open(root/'papers.json'))
def get(url):
 return u.urlopen(url,timeout=22).read()
def audit(url):
 try:
  s=B(get(url),'html.parser')
  path=next(a['href'] for a in s.select('a[href]') if '解析' in a['href'] or '答案' in a['href'])
  ref=urljoin(url,quote(path))
  doc=pypdf.PdfReader(io.BytesIO(get(ref)))
  t='\n'.join(x.extract_text() for x in doc.pages)
  ident=url.split('/')[-1][:-5]
  original=urljoin(url,quote(next(a['href'] for a in s.select('a[href]') if 'pdf' in a['href'] and not ('解析' in a['href'] or '答案' in a['href']))))
  norm=lambda text:re.sub('[^a-z]','',text.lower())
  orig=norm(' '.join(x.extract_text() for x in pypdf.PdfReader(io.BytesIO(get(original))).pages))
  stems,printed,clues={},{},{}
  for p in ps:
   if p['source']!=url:continue
   for j,q in enumerate(p['qs']):
    n=str(46+5*int(p['id'][-1])+j)
    clues[n]=find_clues(t,p,n)
    printed[n]=all(norm(v) in orig for v in [q['q'],*q['opts']])
    m=re.search(r'(?m)^\s*'+n+r'[.、．\s]+([A-D])\b',t)
    z=t[m.end():].strip() if m else ''
    stem=norm(re.split(r'[\u4e00-\u9fff]',z)[0]) if re.match('[A-Za-z]',z) else ''
    stems[n]='unknown' if not stem else 'match' if stem==norm(q['q']) else 'conflict'
  keys=re.findall(r'(?m)^\s*(4[6-9]|5[0-5])[.、．:：\s]*[（(【\[]?([ABCD])\b',t)
  actual={str(46+int(p['id'][-1])*5+i):'ABCD'[q['key']] for p in ps if p['source']==url for i,q in enumerate(p['qs'])}
  checked={n:('match' if list(set(v for k,v in keys if k==n))==[v0] else 'conflict' if any(k==n for k,v in keys) else 'unverified') for n,v0 in actual.items()}
  print(ident,len(t),[list(checked.values()).count(k) for k in ['match','conflict','unverified']],flush=True)
  return url,dict(ref=ref,clues=clues,checked=checked,stems=stems,printed=printed,original=original)
 except Exception as e: print(url,repr(e));return url,None
with c.ThreadPoolExecutor(3) as pool:
 out=dict(pool.map(audit,sorted(set(p['source'] for p in ps))))
dest=root/'audit.json'
if dest.exists():out={**json.load(open(dest)),**{k:v for k,v in out.items() if v}}
dest.write_text(json.dumps(out,ensure_ascii=False))
