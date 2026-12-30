import {accounts} from "./accounts.js";
if(!process.env.ZUNO_DB)throw Error("请设置 ZUNO_DB");
const db=accounts(process.env.ZUNO_DB);
const [cmd,...rest]=process.argv.slice(2);
const time=t=>t?new Date(t).toLocaleString("zh-CN",{hour12:false}):"从未登录";
if(!cmd)console.log(JSON.stringify(db.invite()));
else if(cmd==="add")console.log(JSON.stringify(db.invite({label:rest[0]||"",batch:rest[1]||""})));
else if(cmd==="list"){
  const rows=db.people();
  if(!rows.length)console.log("暂无试用码");
  else for(const r of rows)
    console.log([r.id,"…"+r.tail,r.label||"（未备注）",r.batch||"",time(r.created),time(r.seen)].join("\t"));
}
else if(cmd==="delete"&&rest[0])console.log(db.revoke(rest[0])?"已删除":"未找到");
else throw Error('用法：node invite.js | node invite.js add "备注" "批次" | node invite.js list | node invite.js delete 用户ID');
