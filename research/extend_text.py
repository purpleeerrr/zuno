"""Rebuild extra local drills from saved source pages, solution text and original paper text.
Usage: python3 research/extend_text.py /tmp/brush /tmp /tmp/expanded.json
Does not change the source cache or the live bank.
"""
import json,re,sys
from pathlib import Path
from bs4 import BeautifulSoup

root=Path(__file__).resolve().parents[1]
extra=['202312-2','202312-3','202512-3','202606-1','202606-2','202606-3']
correction='https://www.yingyuzhenti.com/cet-4/papers/2023-12-set2/blank'
# Author explanations keyed to the printed options. The NJU answer PDF uses a different word list.
fix=[
 ('surprisingly','little 修饰不可数名词 research。However 反转了前面“大量研究”的预期，缺表示出乎意料的副词。'),
 ('shaped','先括起 spent on their hobbies，主语是 the time，后面缺过去式谓语，表示影响了工作。'),
 ('normal','longer than normal 指比平时更久。比较的是时长相对常态的变化。'),
 ('case','this was only the case when 表示只有在某个条件下情况才如此。'),
 ('casually','与 serious 对照。修饰 did，表示随意地做，强调投入有限。'),
 ('efficiency','work 后需要名词。前文说两边都很投入，导致工作效率反而降低。'),
 ('exhausted','left 后接表状态的词，与 unable 并列。投入大量心理资源后人会精疲力尽。'),
 ('interfere','may not 后接动词原形。but instead help 提示前半句表达干扰。'),
 ('boost','can 后接动词原形，宾语是 confidence，搭配表示增强信心。'),
 ('removed','far removed from 表示相去甚远。攀岩和科学家的日常工作差别很大。')]
def compact(t):return ' '.join(t.replace('-\n','-').split())
def norm(t):return re.sub('[^a-z0-9]','',t.lower())
def tidy(t):
 return re.sub(r'[\s\u200d\u2600-\u27bf\ufe0f\U0001f000-\U0001faff]+$','',t)
def load_more(src,originals,bank):
 audit=json.loads((root/'private/audit.json').read_text())
 for code in extra:
  url=f'https://eol.nju.edu.cn/cet4/papers/{code}.html'
  def add(kind,**fields):
   bank[f'{kind}/{code}']=dict(kind=kind,id=code,url=url,pdf=audit[url]['ref'],**fields)
  html=BeautifulSoup((src/f'{code}.html').read_text(),'html.parser')
  text=(originals/f'ori-{code}').read_text()
  notes=(src/f'cet-{code}').read_text()
  old=code.startswith('2023')
  rx=r'(?m)^\s*(2[6-9]|[34]\d|5[0-5])\s+([A-P])\b' if old else r'(?m)^\s*(2[6-9]|[34]\d|5[0-5])\.\s+(?:[A-Za-z-]+\s+\(([A-P])\)|([A-P])\b)'
  marks=list(re.finditer(rx,notes))
  assert [int(m[1])for m in marks]==list(range(26,56)),(code,[m[1]for m in marks])
  answers={}
  for i,m in enumerate(marks):
   why=notes[m.end():marks[i+1].start() if i<29 else None]
   why=re.split('Section [ABC]|Part IV|篇章二|Passage Two|📌|📖|✍|【翻译】',why)[0]
   why=compact(re.split('解析[：:]',why)[-1]).strip(' —·🔎')
   answers[int(m[1])]=(m[2] or m[3],why[:480])
  a,b=text.split('Part III',1)[1].split('Section C',1)[0].split('Section B',1)
  story,options=re.split(r'(?:Word Bank: )?A\)\s+',a,maxsplit=1)
  story=re.split('more than once[.]|Banked Cloze',story)[-1]
  story=compact(re.sub(r'[_\[]+(\d\d)[_\]]+',r' \1 ',story))
  assert re.findall(r'\b(?:2[6-9]|3[0-5])\b',story)==list(map(str,range(26,36))),code
  opts=[compact(x.text).split('.',1)[1].strip()for x in html.select_one('#banked .blanksel').select('option[value]') if x['value']]
  assert len(opts)==15 and [norm(x) for x in opts]==[norm(x) for x in re.findall(r'[A-O]\)\s*([a-zA-Z-]+)','A) '+options)],code
  qs=[]
  for j,node in enumerate(html.select('#banked [data-no]')):
   n=int(node['data-no'])
   key,why=answers[n]
   if code=='202312-2':
    word,why=fix[j]
    key='ONIBCDFHAL'[j]
    assert opts[ord(key)-65]==word
    why=word+' · '+why
   else:
    assert key==node['data-ans'],(code,n,key)
    if not old and code!='202606-3':
     assert norm(marks[j][0].split('.')[1].split('(')[0])==norm(opts[ord(key)-65]),(code,n,marks[j][0])
     why=opts[ord(key)-65]+' · '+why
    assert norm(opts[ord(key)-65]) in norm(why),(code,n,why)
   qs.append(dict(n=n,key=key,why=why))
  add('bank',text=story,opts=opts,qs=qs,**({'check':correction,'corrected':True} if code=='202312-2' else {}))
  raw,questions=re.split(r'(?m)^(?:Statements:\s*)?(?=(?:1\. )?36\.)',b,maxsplit=1)
  parts=re.split(r'(?m)^([A-P])\)\s*',raw)
  paras={k:compact(v)for k,v in zip(parts[1::2],parts[2::2])}
  assert ''.join(paras)=='ABCDEFGHIJKLMNOP'[:len(paras)] and len(paras)>=10,(code,list(paras))
  questions=re.split(r'(?m)^(?:\d+\. )?(?:3[6-9]|4[0-5])\.\s+',questions)[1:]
  assert len(questions)==10,(code,len(questions))
  qs=[]
  for node,statement in zip(html.select('#matching [data-no]'),questions):
   n=int(node['data-no'])
   key,why=answers[n]
   q=compact(re.split('📖|📌',statement)[0])
   assert key in paras and key==node['data-ans'] and len(why)>5,(code,n,key)
   hq=compact(node.select_one('.qhead').text).split('.',1)[1]
   assert norm(q).startswith(norm(hq)) and len(norm(hq))>12,(code,n,hq,q)
   qs.append(dict(n=n,key=key,why=why,q=q))
  add('match',paras=paras,qs=qs)
  for kind,sid in [('write','writing'),('translate','translation')]:
   section=html.select_one('#'+sid)
   ref=section.pre.text.strip()
   if kind=='write':
    prompt=compact(section.select_one('.passage').text).split('180 words.')[0]+'180 words.'
    assert norm(prompt) in norm(text),(code,prompt)
   else:
    prompt=text.split('Part IV',1)[1].split('Answer Sheet 2.')[-1].split('· Translation')[-1]
    prompt=compact(re.split('全真试题|本资源|答案速查',prompt)[0])
    prompt=re.sub(r'(?<![a-zA-Z]) | (?![a-zA-Z])','',prompt)
    assert re.sub(r'\s','',prompt) in re.sub(r'\s','',section.select_one('.passage').text),(code,prompt)
   assert len(ref)>250 and len(prompt)>80
   add(kind,text=prompt,ref=ref)
  for i in range(2):
   if all(audit[url]['stems'].get(str(n))=='match' for n in range(46+5*i,51+5*i)):
    bank[f'notes/{code}-{i}']=[answers[n][1] for n in range(46+5*i,51+5*i)]
 samples=json.loads((root/'research/sample_answers.json').read_text())
 for name,row in bank.items():
  if name.startswith('notes/'):
   bank[name]=[tidy(x) for x in row]
  elif row['kind'] in ('bank','match'):
   for q in row['qs']:
    if 'q' in q:q['q']=q['q'].removesuffix(' 如下。')
    q['why']=tidy(q['why'])
  elif row['kind']=='write' and row['id'] in samples:
   model=samples[row['id']]
   assert 120<=len(model.split())<=180
   tag='Zuno 自编示例'
   row['ref']=row['ref'].split(tag)[0].rstrip()+'\n\n'+tag+' · '+str(len(model.split()))+' 词\n'+model
 return bank
if __name__=='__main__':
 src,orig,out=map(Path,sys.argv[1:])
 bank=json.loads((root/'private/drills.json').read_text())
 load_more(src,orig,bank)
 out.write_text(json.dumps(bank,ensure_ascii=False))
