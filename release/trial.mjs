import {readings} from "./readings.mjs";
import {contexts} from "../vocabulary.js";
import fs from "node:fs";
const save=(file,data)=>fs.writeFileSync(file+".json",JSON.stringify(data));
const meanings="然而 研究 风险 很可能 最近的 变化 提供 影响 增加 达成 结果 支持 需要 证据 减少 影响到 虽然 考虑 改善 好处 负担得起".split(" ");
const vocab=Object.fromEntries(Object.keys(contexts).map((w,i)=>[w,meanings[i]]));
Object.assign(vocab,{cover:"承担费用",decline:"下降",who:"谁",by:"在某时间之前",yet:"然而",argue:"主张",unless:"除非",some:"一些",link:"联系"});
const words=Object.keys(vocab);
save("private/outline",words.map((word,i)=>({id:"Z-"+(i+1),word,raw:word,meaning:vocab[word],forms:[word],related:[],derived:[],p:1,row:i+1})));
save("private/lexicon",Object.fromEntries(words.map(word=>[word,{word,meaning:vocab[word],n:0,cet:false}])));
const stories=[
["The library","late opening hours","night workers","students","visits","book sales","bus schedules","leave before the last bus"],
["A sports centre","free morning classes","office workers","retired residents","bookings","membership fees","class times","choose a later class"],
["The city museum","audio tours","foreign tourists","local families","tour requests","ticket sales","language options","select a different language"],
["A college","online tutoring","part-time students","full-time students","online appointments","exam scores","internet access","use a campus computer"],
["A garden club","weekend workshops","young parents","older gardeners","registrations","plant sales","travel costs","share a ride"],
["A theatre","discount tickets","students","local workers","ticket requests","total revenue","seat availability","book seats in advance"],
["The market","home delivery","older residents","busy parents","delivery orders","in-store sales","delivery times","choose a delivery window"],
["The town council","shared bicycles","daily commuters","weekend visitors","bicycle rentals","bus journeys","parking rules","find a legal parking spot"]
];
const papers=stories.map(([org,plan,expected,actual,metric,other,issue,act],d)=>{
 const sentences=[org+" introduced "+plan+" in May, mainly to help "+expected+".","However, a survey in June found that most users were "+actual+".","By July, the number of "+metric+" had doubled, yet there was no clear change in "+other+".","Some users raised concerns about "+issue+".","In response, staff published a short guide to help users "+act+".","The team plans to keep the service for another season before deciding whether it should become permanent."];
 const ask=(i,q,...opts)=>{const key=(d*3+i+(i===3?1:0))%4;opts.splice(key,0,opts.shift());return {q,key,opts,anchor:sentences[i]}};
 return {id:"trial-"+d,d,source:"original",txt:sentences.join(" "),qs:[
 ask(0,"Who was the service originally intended for?",expected,actual,"the staff","survey organisers"),
 ask(1,"What did the June survey reveal?",actual+" formed the largest group","the service was losing money","most users were "+expected,"the service had closed"),
 ask(2,"What does the word ‘yet’ signal here?","a contrast","an example","a cause","a definition"),
 ask(3,"Which issue concerned some users?",issue,"staff recruitment","the date of the survey","annual reports"),
 ask(4,"What was the main purpose of the guide?","to help people "+act,"to cancel the service","to publish the survey","to recruit new staff")
 ]};
});
save("private/papers",[...readings,...papers.map(p=>({...p,legacy:true}))]);
save("private/drills",{
 "translate/202601-1":{kind:"translate",id:"202601-1",text:"每周五傍晚，社区图书馆都会为附近居民开放一个小时的免费阅读活动。有人带着孩子听故事，也有人来交换读过的书。",ref:"Every Friday evening, the community library hosts a free hour of reading for local residents. Some bring their children to hear stories, while others come to exchange books they have read."},
 "write/202601-1":{kind:"write",id:"202601-1",text:"Should a college library remain open late during exam week? Give your view in 120–180 words.",ref:"Start with a clear position. Explain who benefits and give a concrete example. Consider staffing costs, then suggest a practical compromise."}
});
save("research/cues",{});
