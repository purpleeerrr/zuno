"""Stage additional practice only. Check the printed NJU paper against the
corresponding LazyNote paper and analysis. Never add anything to the test pool.
Usage: python3 research/archive_text.py CACHE INPUT_JSON OUTPUT_JSON
"""
from pathlib import Path
from bs4 import BeautifulSoup as B
import json, re, sys, difflib
src, before, out=map(Path,sys.argv[1:])
bank=json.loads(before.read_text())
def norm(t):return re.sub('[^a-z0-9\u4e00-\u9fff]','',t.lower())
def compact(t):return ' '.join(t.split())
def get(f):return B((src/(f+'.html')).read_text(),'html.parser')
def parse(code):
 paper=get('all'+code)
 web=code[:4]+'-'+code[4:]
 printed=(src/(code+'-paper.txt')).read_text()
 flat=norm(printed)
 original=(src/(code+'-paper.uri')).read_text()
 summary=paper.select_one('#answers').get_text(' ',strip=True)
 keys={int(n):k for n,k in re.findall(r'\b(\d\d) ([A-P])\b',summary)}
 def add(kind,k,suffix='',**data):
  id=code+suffix
  url='https://english-exam.lazynote.cn/cet4/sections/'+web+'/'+k+'/'
  bank[kind+'/'+id]=dict(kind=kind,id=id,url=original,pdf=url,**data)
 for part in ('a','b','c-1','c-2'):
  k='part3-section-'+part
  if code=='202512-2' and part=='c-1':k='part3-section-c'
  detail=get(code+'_'+k)
  rows=[]
  for v in detail.select('#qa .rp-row'):
   tag,*values=v.stripped_strings
   if tag=='【答案】':rows.append({})
   if rows:rows[-1][tag[1:-1]]=values
  a=part=='a'
  b=part=='b'
  first={'a':26,'b':36,'c-1':46,'c-2':51}[part]
  marked=a and code in ('202212-1','202112-2','202209-1')
  if marked:
   for u in paper.select('#mod-'+k+' u'):
    u.replace_with(' ['+u.text.strip()+'] ')
  ps=[compact(i.text)for i in paper.select('[id^=p-'+k+'-]') if i['id'].rsplit('-',1)[0]=='p-'+k]
  text='\n\n'.join(ps)
  if not (a or b):assert 300<len(text.split())<400,(code,part,len(text.split()))
  assert len(rows)==(10 if a or b else 5),(code,k,len(rows))
  if a:
   opts=[x.text.split(')',1)[1].strip() for x in paper.select('#mod-'+k+' .exam-c-block .flex')]
   missing=[x for x in opts if norm(x) not in flat]
   assert len(opts)==15 and missing=={'201906-2':['literally'],'202112-1':['surprising']}.get(code,[]),(code,missing)
   assert re.findall(r'\[(\d{2})\]' if marked else r'\b(?:2[6-9]|3[0-5])\b',text)==list(map(str,range(26,36)))
  if b:
   paras={x[0]:x[2:].strip() for x in ps}
   assert ''.join(paras)=='ABCDEFGHIJKLMNOP'[:len(ps)] and len(ps)>=9
  checks=[]
  for p in ps:
   body=norm(p)
   checks.append(sum(body[j:j+18] in flat for j in range(0,len(body),18))/max(1,((len(body)+17)//18)))
  qs=[]
  for i,r in enumerate(rows):
   n=first+i
   key=r['答案'][0][0]
   assert key==keys[n],(code,n,key,keys[n])
   q=dict(n=n,key=key)
   if a:
    assert norm(opts[ord(key)-65]) in norm(''.join(r['答案']))
    q['why']=opts[ord(key)-65]+' · '+r['词性槽'][0]+'。'+r['依据'][0]
    e=r.get('竞争词',[])
    if len(e)>=3:q['why']+='。易混项 '+ ' '.join(e[:3])
   else:
    stem=compact(paper.select_one(f'#qp-{n} [data-pdh-stem]').text)
    q['q']=stem
    if b:
     assert key in paras
     q['why']='先找“'+r['锚点'][0]+'”，对照 '+key+' 段。'+' '.join(r['改写'][:4])
    else:
     q['opts']=[compact(v.text) for v in paper.select(f'#qp-{n} [data-pdh-letter]')]
     assert len(q['opts'])==4
     evidence=r.get('定位',['全文',r['判型'][0]])
     words=' '.join(r['选项'])
     labels=re.split(r'\s*[A-D]\)\s*',words)[1:]
     q['why']=r['答案'][-1]+' '+evidence[0]+' '+(labels[ord(key)-65] if len(labels)==4 else ' '.join(evidence[1:]))
     q['anchor']=evidence[1] if len(evidence)>1 and norm(evidence[1]) in norm(text) else None
     if len(labels)==4:q['traps']=labels
   qs.append(q)
  mats=[x for q in qs for x in [q.get('q',''),*q.get('opts',[])] if x]
  hits=sum(norm(x)in flat for x in mats)
  assert sum(checks)/len(checks)>.8 and hits>=.8*len(mats)
  if hits<len(mats):print('DIFF',code,part,[x[:40]for x in mats if norm(x) not in flat])
  print(code,part,len(text.split()),round(sum(checks)/len(checks),3),hits,len(mats),flush=True)
  if a:add('bank',k,text=text,qs=qs,opts=opts,marked=marked)
  elif b:add('match',k,paras=paras,qs=qs)
  else:add('read',k,'-'+str(int(part[-1])-1),text=text,qs=qs)
 for k,kind,selector,model in [('part1','write','#directions','#essay'),('part-iv','translate','#stem','#translation .tp-para')]:
  if kind=='translate' and code.startswith(('202012','202209')):continue
  refcode=code
  if kind=='write' and code.startswith('201906'):
   refcode='201906-'+{'1':'3','2':'1','3':'2'}[code[-1]]
  d=get(refcode+'_'+k)
  prompt=compact(d.select_one(selector).text)
  ref=d.select_one(model).get_text('\n',strip=True)
  if code=='202306-1' and kind=='write':
   prompt=compact(printed.split('Part II',1)[0].split('Directions:')[1])
   example=json.loads(Path(__file__).with_name('sample_answers.json').read_text())[code]
   assert 120<=len(example.split())<=180
   add(kind,k,text=prompt,ref='Zuno 自编示例 · '+str(len(example.split()))+' 词\n'+example)
   bank['write/'+code]['pdf']=original
   continue
  if code=='202212-2' and kind=='translate':prompt=prompt.replace('千年前就己','千年前就已')
  print(code,kind,len(prompt),len(ref),norm(prompt) in flat)
  same=paper if refcode==code else get('all'+refcode)
  assert len(prompt)>80 and len(ref)>250 and norm(prompt) in norm(same.select_one('#mod-'+k).text.replace('千年前就己','千年前就已'))
  if code[:6] in ('201906','202012','202112','202209','202512'):
   region=norm(printed[:800] if kind=='write' else printed[-660:])
   overlap=sum(m.size for m in difflib.SequenceMatcher(None,norm(prompt),region,autojunk=False).get_matching_blocks())/len(norm(prompt))
   assert overlap>=.92,(code,kind,overlap)
  add(kind,k,text=prompt,ref=ref)
  if refcode!=code:
   row=bank[kind+'/'+code]
   row['pdf']=row['pdf'].replace(web,refcode[:4]+'-'+refcode[4:])
for ym in ['202306','202212','202206']:
 for n in '123':
  if ym+n=='2022063':continue
  code=ym+'-'+n
  parse(code)
for ym,sets in [('202512','12'),('202209','1'),('202112','123'),('202012','123'),('201906','123')]:
 for n in sets:parse(ym+'-'+n)
out.write_text(json.dumps(bank,ensure_ascii=False))
