const user=document.querySelector('meta[name="zuno-user"]').content;
const native=window.fetch.bind(window);
window.fetch=async(input,init={})=>{
 if(input!=="/lab")return native(input,init);
 const r=await native(input,{...init,headers:{...init.headers,"X-Zuno-User":user}});
 if(r.status===401)location.replace("/login");
 return r;
};
window.addEventListener("pageshow",event=>{if(event.persisted)location.reload()});
