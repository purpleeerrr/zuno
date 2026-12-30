"""Pass a local copy of skywind3000/ECDICT master/ecdict.csv, under MIT."""
from pathlib import Path
import re,json,sys,csv,collections
root=Path(__file__).resolve().parents[1]/'private'
papers=json.loads((root/'papers.json').read_text())
counts=collections.Counter()
for p in papers:counts.update(set(re.findall("[a-z]+",p['txt'].lower())))
data={}
for row in csv.DictReader(open(sys.argv[1],encoding='utf-8-sig')):
 w=row['word'].lower()
 tags=row['tag'].split()
 if not row['translation'] or not ('cet4' in tags or w in counts or 'gk' in tags or 'cet6' in tags):continue
 if w in data and row['word']!=w:continue
 if not re.fullmatch("[a-z'-]+",w):continue
 data[w]=dict(word=w,meaning=row['translation'].replace('\\n',' · '),n=counts[w],cet='cet4' in tags)
assert len(data)>4000
(root/'lexicon.json').write_text(json.dumps(data,ensure_ascii=False))
print(len(data),sum(v['cet'] for v in data.values()),sum(w in data for w in counts),len(counts))
