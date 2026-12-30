import re,collections,unicodedata as u,json,csv
rows=collections.defaultdict(list)
for l in open('private/glyphs.txt'):
 p,x,y,c=l.split();p,x,y=map(int,(p,x,y))
 if 99<y<975 and 96<x<740:
  i=round((y-116)/20.35)
  if i>=0 and i<(1 if p==149 else 42): rows[p,i+1].append((x,c))
table=[]
for (p,i),r in sorted(rows.items()):
 cells=[];last=0
 for x,c in sorted(r):
  if x-last>15 or last<115: cells.append('')
  cells[-1]+=c;last=x
 star=cells[0]=='★'
 if star: cells.pop(0)
 table.append([p,i,int(star),*cells])
print(len(table),sum(t[2] for t in table))
open('private/rows.tsv','w').writelines('\t'.join(map(str,r))+'\n' for r in table)
def norm(s):
 return u.normalize("NFKC",s.replace('Ｇ','-').replace('��',"'"))
def forms(raw):
 s=re.sub('[123]','',norm(raw)).strip('.').lower()
 a=s.split('/');out=[]
 for w in a:
  if w.startswith('-'):
   n=4 if w=='-xion' else len(w)-1
   w=a[0][:-n]+w[1:]
  out.extend([re.sub(r'\(.*?\)','',w),re.sub('[()]','',w)])
 return list(dict.fromkeys(out))
data={}
for d in csv.DictReader(open('private/ecdict.csv',encoding='utf-8-sig')):
 w=d['word'].lower()
 if (w not in data or w==d['word']) and d['translation']:data[w]=d['translation'].replace('\\n',' · ')
out=[]
for p,i,star,w,*ds in table:
 ds=[d for d in ds if d!='词']
 out.append(dict(id=f'{p}-{i}',p=p,row=i,level=6 if star else 4,raw=norm(w),forms=forms(w),derived=list(map(norm,ds))))
cet=[v for v in out if v['level']==4]
print('missing',[(v['id'],v['raw']) for v in cet if not any(f in data for f in v['forms'])])
print('other',[(v['raw'],f) for v in cet for f in v['forms'] if f not in data][:100])
print('dup',collections.Counter(v['forms'][0] for v in cet).most_common(40))
print('related',sum(len(v['derived']) for v in cet))
data.update({'baby boomer':'n. 婴儿潮时期出生的人','microwavable':'adj. 可用微波炉加热的','owing to':'由于','a':'art. 一个，某一','the':'art. 特指已知的人或物','can':'aux. 能，可以 · n. 金属罐','as':'prep. 作为 · conj. 当……时','résumé':'n. 简历，摘要','ought to':'应当，应该','according to':'根据，按照'})
for v in out:
 v['raw']={'accordingto':'according to','oughtto':'ought to'}.get(v['raw'],v['raw'])
 v['forms']=forms(v['raw'])
 v['derived']=[{'babyboomer':'baby boomer','owingto':'owing to'}.get(d,d) for d in v['derived']]
 v['related']=[dict(raw=d,forms=forms(d),word=forms(d)[0],meaning=next((data[f] for f in forms(d) if f in data),None)) for d in v['derived']]
 v['word']=v['forms'][0]
 v['meaning']=data.get(v['word'],'')
assert all(v['meaning'] and all(d['meaning'] for d in v['related']) for v in cet)
with open('research/outline.csv','w',encoding='utf-8-sig') as fp,open('research/outline-diff.csv','w',encoding='utf-8-sig') as diff:
 w=csv.writer(fp);q=csv.writer(diff)
 w.writerow(['PDF页','行','等级','原词目','检索拼写','关联栏'])
 q.writerow(['PDF页','行','原词目','需核口径','本版处理'])
 for v in out:
  w.writerow([v['p'],v['row'],v['level'],v['raw'],'|'.join(v['forms']),'|'.join(v['derived'])])
  tags=[]
  if re.search('[/()]',v['raw']): tags.append('合行或异拼')
  if re.search('[123]',v['raw']): tags.append('同形编号')
  if any(re.search('[/()]',d) for d in v['derived']):tags.append('关联栏异拼')
  if v['raw'] in ['according to','ought to','résumé',"o'clock","coup(d'état)"]: tags.append('空格、撇号或重音')
  if tags:q.writerow([v['p'],v['row'],v['raw'],'、'.join(tags),'保留行号，识义按拼写'])
 for a,b,c in [('合表',5418,len(out)),('四级二手统计',4147,len(cet)),('关联栏',2551,sum(len(v['derived']) for v in out))]:
  q.writerow(['汇总','',a,f'{b} − {c} = {b-c}','成因待核，不能指定不存在的行号'])
open('private/outline.json','w').write(json.dumps(cet,ensure_ascii=False))
print(len(set(v['word'] for v in cet)),len(set(f for v in cet for f in v['forms'])))
