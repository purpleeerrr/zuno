"""Keep only exact text locations, no copied explanations."""
import re
def find_clues(t,p,n):
 part=re.split(r'(?m)^\s*'+str(n)+r'[.、．\s]+[ABCD]\b',t)
 if len(part)!=2:return []
 body=re.split(r'(?m)^\s*\d+[.、．\s]+[ABCD]\b|Part IV',part[1])[0]
 if '解析' not in body:return []
 body=body.split('解析',1)[1]
 words=lambda s:list(re.finditer(r"[a-zA-Z]+",s.lower()))
 terms=words(p['txt'])
 index=['']+[v[0] for v in terms]
 spans=[]
 for seq in re.findall("[A-Za-z][A-Za-z ,’'\\-\\n]+",body):
  tokens=[v[0] for v in words(seq)]
  if len(tokens)<4:continue
  for size in range(len(tokens),3,-1):
   hits=[i for i in range(1,len(index)) if index[i:i+size]==tokens[:size]]
   if len(hits)==1:
    i=hits[0]-1
    spans.append([terms[i].start(),terms[i+size-1].end()])
    break
 return spans[:2]
