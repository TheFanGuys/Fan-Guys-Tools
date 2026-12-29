'use strict';
window.safety=(()=>{
const S=window.FGTStore,ns='fg-safety-v1',today=()=>{let d=new Date;return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)};
function defaults(){return {id:'field',title:'',address:'',fans:''}}
function job(){
 const j=S?.current();if(!j||j.placeholder){try{return JSON.parse(localStorage.getItem(ns+'-field'))||defaults()}catch{return defaults()}}
 const l=S.getFor(j.id,'fanlayout.v1'),plan=l?.jobs?.[l.current],f=(plan?.fans||[]).map(x=>x.label).filter(Boolean)
 return {id:j.id,title:j.name||j.customer||'',address:[j.street,j.city,j.state,j.zip].filter(Boolean).join(', '),fans:f.join(', ')||j.fanLabels||''}
}
function database(){return new Promise((ok,no)=>{let q=indexedDB.open(ns,1);q.onupgradeneeded=()=>q.result.createObjectStore('records',{keyPath:'id'});q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)})}
async function query(fn){const db=await database();return new Promise((ok,no)=>{let tx=db.transaction('records','readwrite'),r=fn(tx.objectStore('records'));tx.oncomplete=()=>{db.close();ok(r?.result)};tx.onabort=()=>{db.close();no(tx.error)}})}
async function add(r){let id=crypto.randomUUID();await query(s=>s.add({...r,id,created:Date.now()}));return id}
function download(blob,name){let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),90000)}
async function share(blob,name){try{let files=[new File([blob],name,{type:blob.type})];if(navigator.canShare?.({files}))await navigator.share({files});else download(blob,name)}catch(e){if(e.name!=='AbortError')download(blob,name)}}
function signature(label,paths=[],change){
 const d=document.createElement('div'),b=document.createElement('button'),c=document.createElement('canvas')
 b.textContent='Clear';b.type='button';c.width=840;c.height=220;c.style='margin:5px 0;touch-action:none;display:block;width:100%;background:white;border:1px solid #8a989e;border-radius:8px'
 let ctx=c.getContext('2d'),active=null
 function paint(){ctx.clearRect(0,0,840,220);ctx.lineWidth=4;ctx.lineCap='round';for(let line of paths){ctx.beginPath();for(let [x,y] of line)ctx.lineTo(x*840,y*220);ctx.stroke()}}
 function move(e){if(e.pointerId!==active)return;let r=c.getBoundingClientRect(),cl=v=>Math.max(0,Math.min(1,v));paths.at(-1).push([cl((e.clientX-r.x)/r.width),cl((e.clientY-r.y)/r.height)]);paint()}
 c.onpointerdown=e=>{active=e.pointerId;c.setPointerCapture(active);paths.push([]);move(e)};c.onpointermove=move;c.onlostpointercapture=()=>{active=null;change(paths)}
 b.onclick=()=>{paths=[];paint();change(paths)};paint();d.append(label,c,b);return d
}
return {today,job,add,query,share,download,signature,ns}
})();
