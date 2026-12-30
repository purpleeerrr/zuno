const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright'),fs=require('fs'),assert=require("node:assert/strict"),{execFileSync,spawn}=require("child_process");
const dir=fs.mkdtempSync(require('os').tmpdir()+"/zuno-release-"),base="http://127.0.0.1:4258";
const env={...process.env,PORT:"4258",ZUNO_ORIGIN:base,ZUNO_DB:dir+"/trial.db",LAB_FILE:dir+"/never.json"};
const invite=()=>JSON.parse(execFileSync(process.execPath,["invite.js"],{env,stdio:["ignore","pipe","ignore"]}));
let server;
async function start(){
 server=spawn(process.execPath,["server.js"],{env});
 await new Promise((r,j)=>{server.stdout.once("data",r);server.once("exit",()=>j(Error("server exit")))});
}
(async()=>{
 const a=invite(),b=invite(),browser=await chromium.launch({channel:"chrome"});
 try{
 await start();
 const p=await browser.newPage({viewport:{width:320,height:740}});
 p.setDefaultTimeout(4500);
 const errors=[];p.on("pageerror",e=>errors.push(e.message));
 const login=async code=>{
   await p.goto(base+"/login");await p.fill("#code",code);
   await p.click("form button");await p.waitForSelector(".start-guide");
 };
 const logout=async()=>{
 await p.click("[data-area=records]");await p.click("#logout button");await p.waitForSelector("#code");
 };
 await p.goto(base);await p.waitForSelector("#code");
 await login(a.code);
 assert.ok(await p.locator("#tour").evaluate(e=>e.classList.contains("fresh-guide")));
 const step=n=>p.waitForFunction(k=>document.querySelector("#zt-step")?.textContent.includes(k+" / 10"),n);
 const targets=[
  ".fast-track summary",
  ".fast-track .choice button:not(.on)",
  ".brief.rules summary",
  "nav [data-area='review']",
  ".course.word-course",
  "nav [data-area='records']",
  ".report-heading a[href='#plan']",
  "nav [data-area='source']",
  "nav [data-area='home']",
 ];
 await p.click("#tour");await p.waitForSelector(".zuno-tour");
 assert.match(await p.locator("#zt-step").innerText(),/1 \/ 10/);
 assert.ok(await p.locator(".zt-spot").evaluate(e=>parseFloat(e.style.width)>10));
 await p.click(".zt-veil div");
 assert.match(await p.locator("#zt-step").innerText(),/1 \/ 10/);
 await p.click(".fast-track summary");await p.click(".zt-continue");await step(2);
 await p.click(".zt-prev");await step(1);
 await p.click(".zt-skip");await p.waitForSelector(".zuno-tour",{state:"detached"});
 assert.ok(!await p.locator("#tour").evaluate(e=>e.classList.contains("fresh-guide")));
 await p.click("#tour");await p.waitForSelector(".zuno-tour");
 for(let i=0;i<targets.length;i++){await p.click(targets[i]);await p.click(".zt-continue");await step(i+2);}
 assert.match(await p.locator(".zt-hint").innerText(),/主按钮/);
 await p.click(".zt-skip");await p.waitForSelector(".zuno-tour",{state:"detached"});
 const word=async()=>{await p.goto(base+"/words.html#afford");await p.waitForSelector('[data-pin="afford"]')};
 const chip=p.locator('[data-pin="afford"]').first();
 await word();await chip.click();await p.waitForSelector("[data-added]");
 await logout();await login(b.code);await word();assert.match(await chip.innerText(),/加入复习/);
 await logout();
 await new Promise(r=>{server.once("exit",r);server.kill()});await start();
 await login(a.code);await word();assert.equal(await chip.innerText(),"撤销加入");
 await p.click("[data-area=records]");await p.click('[data-do="unpin:afford"]');
 await p.waitForSelector('[data-do="unpin:afford"]',{state:"detached"});
 await word();assert.match(await chip.innerText(),/加入复习/);
 await p.goto(base+"/review.html");await p.click("#lookup");await p.fill("#search","afford");await p.press("#search","Enter");
 await p.click('[data-do="pin:afford"]');await p.click('[data-do="unpin:afford"]');await p.waitForSelector('[data-do="pin:afford"]');
 await p.goto(base);await p.waitForSelector("#tour");
 await p.evaluate(()=>localStorage.setItem("zuno-tour-resume","9"));
 await p.waitForSelector(".zuno-tour");
 assert.match(await p.locator("#zt-step").innerText(),/10 \/ 10/);
 await p.click(".launch a.primary, .launch .primary");
 await p.waitForURL("**/grow.html#explore");
 assert.equal(await p.locator(".zuno-tour").count(),0);
 assert.deepEqual(errors,[]);
 assert.ok(!fs.existsSync(env.LAB_FILE));
 console.log("PASS login, logout, two profiles, database restart, guide, pin and undo");
 }finally{server?.kill();await browser.close()}
})();
