"""Build a private local study cache from the NJU self-test pages. Keep existing snapshots stable."""
import urllib.request as u, concurrent.futures as c, json, re, pathlib, statistics as stats
from bs4 import BeautifulSoup
root = pathlib.Path(__file__).resolve().parents[1]/'private'
root.mkdir(exist_ok=True)
url='https://eol.nju.edu.cn/cet4/'
def page(link):
    return BeautifulSoup(u.urlopen(url+link,timeout=20).read(),'html.parser')
def read(p):
    try:
        s=page(p)
        blocks=s.select('#careful .careful-passage')
        assert len(blocks)==2
        rows=[]
        for k,b in enumerate(blocks):
            txt=b.select_one('.passage').get_text('\n',strip=True)
            assert 280<=len(txt.split())<=420
            qs=[]
            for j,q in enumerate(b.select('[data-no]')):
                assert int(q['data-no'])==46+5*k+j
                opts=[o.get_text(' ',strip=True) for o in q.select('.otext')]
                stem=q.select_one('.stem').get_text(' ',strip=True)
                assert len(set(opts))==len(opts)==4 and min(map(len,opts))>0 and stem and q['data-ans'] in list('ABCD')
                qs.append(dict(q=stem,opts=opts,key='ABCD'.index(q['data-ans'])))
            assert len(qs)==5
            words=re.findall('[a-z]+',txt.lower())
            difficulty=round(100*sum(len(x)>=7 for x in words)/len(words)+len(words)/max(1,len(re.findall('[.!?]',txt))),2)
            rows.append(dict(id=p[7:-5]+'-'+str(k),source=url+p,txt=txt,qs=qs,d=difficulty))
        return rows
    except Exception as err:
        print('skip',p,repr(err))
        return []
dest=root/'papers.json'
bank=json.loads(dest.read_text()) if dest.exists() else []
seen=[set(re.findall('[a-z]+',x['txt'].lower())) for x in bank]
with c.ThreadPoolExecutor(3) as ex:
    for pair in ex.map(read,[x['href'] for x in page('').select('a[href]') if re.fullmatch(r'papers/[0-9]{6}-[123]\.html',x['href'])]):
        for item in pair:
            words=set(re.findall('[a-z]+',item['txt'].lower()))
            if any(len(words&w)/len(words|w)>.75 for w in seen) or any(x['id']==item['id'] for x in bank): continue
            seen.append(words)
            bank.append(item)
assert len(bank)>=12
print('passages',len(bank))
tmp=dest.with_suffix('.tmp')
tmp.write_text(json.dumps(bank,ensure_ascii=False))
tmp.replace(dest)
