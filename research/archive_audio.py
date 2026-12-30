"""Check first-party audio bytes, answer text, play intervals and ASR timestamps.
Usage: python3 research/archive_audio.py CACHE INPUT_JSON STAGING_DIR
Local imports only. No synthesis, transcoding or external upload.
"""
import hashlib, json, re, shutil, sys
from difflib import SequenceMatcher
from pathlib import Path
from urllib.parse import quote
from bs4 import BeautifulSoup as B

src,base,out=map(Path,sys.argv[1:])
out.mkdir(exist_ok=True)
bank=json.loads(base.read_text())
cues=json.loads(Path(__file__).with_name('cues.json').read_text())
norm=lambda x:re.sub('[^a-z0-9]','',x.lower())
letters=lambda x:re.sub('[^a-z]','',x.lower())
groups=[1,3,5,8,12,16,19,22]
ids=[ym+'-'+n for ym in ['202512','202312','202306','202303','202212','202206','202112','202106','202012'] for n in ('1' if ym in ('202303','202206') else '12')]
def traps_for(row,options,key):
 traps=['']*4
 for m in re.split(r'(?=[A-D]\) )',' '.join(row['排除'])):
  if re.match(r'[A-D]\) ',m):
   i=ord(m[0])-65
   reason=m[3:].strip().replace(options[i],'').strip()
   traps[i]=reason if len(reason)<=280 else reason[:279]+'…'
 assert [i for i,t in enumerate(traps) if not t]==[ord(key)-65]
 return traps
def build(code):
 file='202512-3' if code=='202512-2' else code
 mp=src/(file+'.mp3')
 raw=mp.with_suffix('.mp3.sil').read_text()
 dur=re.search(r'Duration: 00:(\d+):([\d.]+)',raw)
 end=int(dur[1])*60+float(dur[2])
 stops=[(float(a),float(b))for a,b in re.findall(r'silence_start: (\S+)\n.+?silence_end: (\S+)',raw)]
 assert len(stops)==25 and end-30<stops[-1][1]<=end+.1,(code,stops[-1])
 first=30.7 if code.startswith('202312') else 0
 bounds=[first]+[round(stops[n-2][1],2) for n in groups[1:]]+[round(end,2)]
 cues[code]=[[round(t-14 if j+1 in groups else stops[j-1][1]-.45,2),round(t+.6,2)]for j,(t,_) in enumerate(stops)]
 page=B((src/('second'+code+'.html')).read_text(),'html.parser')
 opts=[v.text.strip()for v in page.select('[data-pdh-letter]')]
 assert len(opts)==100
 rows=[]
 for el in page.select('.rp-row'):
  label,*v=el.stripped_strings
  if label=='【题目】':rows.append({})
  if rows:rows[-1][label[1:-1]]=v
 assert len(rows)==25
 lines=[(float(v.split()[0]),float(v.split()[1]),v.split(' ',2)[2])for v in mp.with_suffix('.mp3.txt').read_text().splitlines() if v]
 matches=[]
 qs=[]
 for j,r in enumerate(rows):
  n=j+1
  key=r['答案'][0][0]
  prompt=r['题目'][0]
  options=opts[j*4:j*4+4]
  assert len(set(map(norm,options)))==4,(code,n)
  selected=options['ABCD'.index(key)]
  reference=' '.join(r['答案'][2:])
  assert norm(selected)==norm(reference),(code,n,selected,reference)
  t=stops[j][0]
  speech=' '.join(x for a,b,x in lines if a<t+1 and b>=t-4)
  tail=mp.with_suffix('.mp3.tail')
  if n>=22 and tail.exists():speech+=' '+tail.read_text().splitlines()[n-22]
  ratio=SequenceMatcher(None,letters(prompt),letters(speech),autojunk=False).find_longest_match().size/max(len(letters(prompt)),1)
  assert ratio>.4,(code,n,prompt,speech[-95:])
  matches.append(ratio)
  signal=r['信号'][0].strip('。')
  point=' '.join(r['定位'][1:3])
  traps=traps_for(r,options,key)
  qs.append(dict(n=n,q=prompt,opts=options,key=key,why=r['答案'][1]+' '+signal+'。'+point,traps=traps))
 assert sum(matches)/25>.80
 url='https://eol.nju.edu.cn/courses/cet-zhenti.html'
 if code.startswith(('202312','202512')):
  url='https://eol.nju.edu.cn/cet4/papers/'+code+'.html'
  local=(src if code.startswith('2025') else src.parent/'brush')/(code+'.html')
  exam=B(local.read_text(),'html.parser')
  audio=url.rsplit('/',1)[0]+'/'+quote(exam.source['src'])
  if code=='202512-1':
   # The two sites use different permutations for 22 of the 25 answer letters.
   for q,node in zip(qs,exam.select('#listening [data-no]'),strict=True):
    lhs=list(map(norm,q['opts']))
    order=[lhs.index(norm(re.split(r'Section [BC]',v.text)[0]))for v in node.select('.otext')]
    assert sorted(order)==list(range(4))
    assert order[ord(node['data-ans'])-65]==ord(q['key'])-65
    q['key']=node['data-ans']
    for field in ('opts','traps'):q[field]=[q[field][j] for j in order]
 else:audio=(src/(file+'.uri')).read_text()
 if (src/(code+'-paper.uri')).exists():url=(src/(code+'-paper.uri')).read_text()
 check='https://english-exam.lazynote.cn/cet4/sections/listening/'+code[:4]+'-'+code[4:]+'/'
 bank['listen/'+code]=dict(kind='listen',id=code,url=url,audio=audio,check=check,qs=qs,bounds=bounds,sha=hashlib.sha256(mp.read_bytes()).hexdigest())
 print(code,round(sum(matches)/25,3),round(min(matches),3),sum(bool(x)for q in qs for x in q['traps']))
for code in ['202406-1','202406-2','202506-1','202506-2']:
 path=src.parent/'brush'/('second'+(code if code.startswith('2024') else code[-1])+'.html')
 page=B(path.read_text(),'html.parser')
 rows=[list(x.stripped_strings)[1:]for x in page.select('.rp-row')if x.text.strip().startswith('【排除】')]
 for q,row,solution in zip(bank['listen/'+code]['qs'],rows,page.select('.rp-row--answer'),strict=True):
  assert q['key']==list(solution.stripped_strings)[1]
  q['traps']=traps_for({'排除':row},q['opts'],q['key'])
for code in ids:build(code)
tracks=[v for k,v in bank.items() if k.startswith('listen/')]
assert len(set(t['sha']for t in tracks))==len(tracks)
assert len(set(norm(t['qs'][0]['q']+t['qs'][-1]['q'])for t in tracks))==len(tracks)
for code in ids:
 file='202512-3' if code=='202512-2' else code
 shutil.copyfile(src/(file+'.mp3'),out/(code+'.mp3'))
(out/'drills.json').write_text(json.dumps(bank,ensure_ascii=False))
(out/'cues.json').write_text(json.dumps(cues,ensure_ascii=False))
