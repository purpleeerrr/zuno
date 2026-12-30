export const approved=p=>p.source==="original"&&p.qs.length===5;
export const source=[{url:"original",pdf:"/"}];
export const hintFromExplanation=(p,i)=>p.qs[i].anchor;