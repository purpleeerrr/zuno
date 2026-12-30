"""Build the local-only study cache using saved NJU pages, solution PDF text and listening checks."""
import sys,re,pathlib,json,hashlib,shutil
from bs4 import BeautifulSoup as B
from urllib.parse import quote
base=pathlib.Path(__file__).resolve().parents[1]
src=pathlib.Path(sys.argv[1])
root=base/'private'
audit=json.loads((root/'audit.json').read_text())
bank=json.loads((root/'drills.json').read_text()) if (root/'drills.json').exists() else {}
def compact(s):return ' '.join(s.split())
def norm(s):return re.sub('[^a-z0-9]','',s.lower())
for id in ['202506-1','202506-2','202506-3','202412-1','202412-2','202412-3','202406-1','202406-2','202406-3','202312-1']:
 link='https://eol.nju.edu.cn/cet4/papers/'+id+'.html'
 s=B((src/(id+'.html')).read_text(),'html.parser')
 txt=(src/('cet-'+id)).read_text()
 keys=list(re.finditer(r'(?m)^\s*([1-5]?\d)[.、．:：\s]+[（(【\[]?([A-O])\b',txt))
 notes={}
 for j,m in enumerate(keys):
  n=int(m[1]);end=keys[j+1].start() if j+1<len(keys) else len(txt)
  note=re.split('Section [ABC]|Part III|Part IV|篇章二|Passage Two',txt[m.end():end])[0]
  note=compact(re.split(r'解析[：:]',note)[-1]).strip('🔎📖🔤📌📰💬 🏠')
  notes[n]=(m[2],note[:480])
 def item(kind,**data):
  bank[kind+'/'+id]=dict(kind=kind,id=id,url=link,pdf=audit[link]['ref'],**data)
 for mode,sid in [('bank','banked'),('match','matching'),('listen','listening')]:
  if mode=='listen' and not id.startswith(('202506-','202406-')):continue
  if mode=='listen' and id.endswith('3'):continue
  z=s.select_one('#'+sid)
  qs=[]
  for x in z.select('[data-no]'):
   n=int(x['data-no'])
   assert notes[n][0]==x['data-ans'],(id,n,notes[n])
   q={'n':n,'key':x['data-ans'],'why':notes[n][1]}
   if mode=='listen':q['opts']=[compact(re.split(r'Section [BC]',v.text)[0])for v in x.select('.otext')]
   elif mode=='match':q['q']=compact(x.select_one('.qhead').text).split('.',1)[1].strip()
   qs.append(q)
  if mode=='bank':
   text=compact(z.select_one('.passage').text)
   opts=[compact(x.text).split('.',1)[1].strip() for x in z.select('.blanksel')[0].select('option[value]') if x['value']]
   assert len(opts)==15 and re.findall(r'\b(?:2[6-9]|3[0-5])\b',text)==list(map(str,range(26,36)))
   item(mode,qs=qs,opts=opts,text=text)
  elif mode=='match':
   paras={p['data-key']:compact(p.text)[1:].strip()for p in z.select('.para')}
   assert all(q['key'] in paras and q['q'] for q in qs)
   item(mode,qs=qs,paras=paras)
  else:
   mp=src/(id+'.mp3')
   cross=B((src/('second'+(id[-1] if id.startswith('2025') else id)+'.html')).read_text(),'html.parser')
   t=cross.get_text(' ',strip=True)
   keys2=re.findall(r'【答案】\s*([A-D])',t)
   assert len(keys2)==25
   if id.startswith('2025'):assert keys2==[q['key'] for q in qs]
   evidence=re.findall(r'【定位】(.*?)【信号】',t)
   assert len(evidence)==25,(id,len(evidence))
   prompts=re.findall('【题目】(.*?)【翻译】',t)
   check=[compact(x.text) for x in cross.select('[data-pdh-letter]')]
   for j,q in enumerate(qs):
    q['q']=prompts[j].strip()
    if id.startswith('2024'):
     q['key']=keys2[j]
     q['why']=re.sub(r'^P[0-9]+\s*','',evidence[j].strip())
    for k,opt in enumerate(q['opts']):
     assert norm(opt)==norm(check[j*4+k]) or (id,j,k)==('202506-2',2,2) or ('police dog' in opt and 'office dog' in check[j*4+k] and q['key']!='ABCD'[k]),(id,j,k,opt)
   assert not (root/mp.name).exists() or (root/mp.name).read_bytes()==mp.read_bytes()
   start=[float(x['data-start']) for x in z.select('.segplay')]
   end=float(z.select('.segplay')[-1]['data-end'])
   item(mode,qs=qs,bounds=start+[end],audio=link.rsplit('/',1)[0]+'/'+quote(s.source['src']),sha=hashlib.sha256(mp.read_bytes()).hexdigest(),check='https://english-exam.lazynote.cn/cet4/sections/listening/'+id[:4]+'-'+id[4:]+'/')
 for mode,sid in [('write','writing'),('translate','translation')]:
  z=s.select_one('#'+sid)
  text=z.select_one('.passage').text.split('本资源')[0].replace('【中文原文】','').strip()
  if mode=='write':text=compact(text).split('180 words.')[0]+'180 words.'
  else:text=text.replace('\n','')
  ref=z.pre.text.strip()
  if len(ref)>90:item(mode,text=text,ref=ref)
 for k in [0,1]:
  nums=list(range(46+k*5,51+k*5))
  if all(audit[link]['stems'].get(str(n))=='match' and audit[link]['checked'].get(str(n))=='match' for n in nums):
   bank['notes/'+id+'-'+str(k)]=[notes[n][1] for n in nums]
# The historical importer only rebuilds a subset of the archive.
out=src/'base-drills.json'
out.write_text(json.dumps(bank,ensure_ascii=False))
print('Staged',out)
