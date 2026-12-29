'use strict';
const $=id=>document.getElementById(id),main=$('main'),safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const icons={
 backup:'M12 15V3m-5 5 5-5 5 5M4 13v7h16v-7',
 check:'M8 5H4v16h16V5h-4M9 3h6v4H9zM8 14l3 3 6-7',
 truck:'M3 6h8l3 9H3zM17 3v15h5M3 6v9M5 15a3 3 0 1 0 6 0M13 15a2 2 0 1 0 4 0',
 mic:'M4 9l16-6v16L4 14zM4 9H2v5h2M7 16l1 5h4l-1-4M16 5v12',
 id:'M3 5h18v14H3zM14 10h4m-4 4h4M6 16q3-5 6 0M11 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 alert:'M12 3 2 21h20zM12 10v4m0 3v.5',
 time:'M3 5v5h5M3 10a9 9 0 1 1 1 7M12 7v6l4 2',
 file:'M5 3h9l5 5v13H5zM13 3v6h6M8 13h8M8 17h6'
}
const tools=[['inspect','truck','Inspections','Lift & forklift checks'],['talk','mic','Toolbox talks','41 crew topics'],['cards','id','Training cards','Files & renewal dates'],['incident','alert','Incident report','Injury or near miss'],['history','time','Job history','Saved forms & JSAs'],['backup','backup','Safety backup','Export or restore']]
const go=target=>{location.hash=target}
const link=(a,t,klass='')=>'<button type="button" class="'+klass+'" data-action="'+a+'">'+safe(t)+'</button>'
function popup(title,html){$('modalTitle').textContent=title;$('detail').innerHTML=html;if(!$('popup').open)$('popup').showModal();$('popup').scrollTop=0}
function status(error){console.error(error);popup('Unable to complete','<p>'+safe(error.message||error)+'</p>')}
function read(){return safety.query(s=>s.getAll()).then(rows=>rows.sort((a,b)=>b.created-a.created))}
function showday(r){
 let extra=r.type==='Training card'?(r.expiry?(r.expiry<safety.today()?'Expired ':'Expires ')+r.expiry:'No expiry entered'):r.day;
 return '<button class="record" data-action="open:'+r.id+'"><div><b>'+safe(r.type)+'</b><span>'+safe(r.title)+'</span><span>'+safe(extra)+' · '+safe(r.note?.slice(0,85))+'</span></div>›</button>'
}
function screen(title,subtitle=''){main.innerHTML='<div class="screen"><button data-action="home">‹ Safety Center</button><h1>'+safe(title)+'</h1><p class="muted">'+safe(subtitle)+'</p></div>'}
function field(k,label,val='',type='text',req=false){
 let a=' id="f_'+k+'" name="'+k+'" '+(req?'required':'')
 return '<label>'+safe(label)+(req?' *':'')+(type==='area'?'<textarea'+a+'>'+safe(val)+'</textarea>':'<input'+a+' type="'+type+'" value="'+safe(val)+'">')+'</label>'
}
function home(){
 main.replaceChildren($('home').content.cloneNode(true))
 const j=safety.job()
 $('tiles').innerHTML=tools.map(([a,i,t,l])=>'<button data-action="'+a+'"><i data-symbol="'+i+'"></i><b>'+t+'</b><span>'+l+'</span></button>').join('')
 main.querySelectorAll('i').forEach(i=>i.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[i.dataset.symbol]+'"/></svg>')
 read().then(rows=>{
  if(!$('latest'))return
  let recent=rows.filter(r=>r.job===j.id&&r.type!=='Training card').slice(0,3)
  if(recent.length)$('latest').innerHTML='<h3>Recent for this job</h3>'+recent.map(showday).join('')
 }).catch(()=>{if($('latest'))$('latest').textContent='Local records unavailable. Check browser storage.'})
}
function project(){
 let jobs=FGTStore.jobs().filter(j=>!j.archived&&!j.placeholder)
 popup('Switch jobs',jobs.map((j,i)=>'<button class="record" id="pick'+i+'">'+safe(j.name)+'</button>').join('')+'<div class="actions"><a class="orange" href="../#new-job">New project</a></div>')
 jobs.forEach((j,i)=>$('pick'+i).onclick=()=>{FGTStore.switchJob(j.id);location.replace('index.html')})
}
window.addEventListener('safety-projects',project)
function program(){
 screen('Safety Program','Fan Guys LLC · Effective June 20, 2024 · Revision approved December 29, 2026')
 main.insertAdjacentHTML('beforeend','<div class="actions"><a href="program.pdf" target="_blank">Open PDF</a>'+link('send','Share PDF','orange')+'</div>'+sections.map(([name,paras],i)=>'<details><summary>'+(i+1)+'. '+safe(name.charAt(0)+name.slice(1).toLowerCase())+'</summary>'+paras.map(([h,s])=>h?'<h3>'+safe(s)+'</h3>':'<p>'+safe(s)+'</p>').join('')+'</details>').join(''))
}
const checks={
 'Scissor lift':['Floor, openings, slope and route','Deck, extension, gate and guardrails','Pothole protection and stabilizers as equipped','Rated load and extension limit'],
 'Boom lift':['Ground, slope, outriggers and tail swing','Harness, connector and approved anchor','Basket, gate, boom and emergency power','Outreach, power lines and fall clearance'],
 'Forklift':['Forks, locks, carriage and chains','Mast, tilt, backrest and operator restraint','Capacity plate, attachment and actual load center','Dock or travel route and pedestrian separation'],
 'Telehandler':['Forks, locking pins and attachment','Load chart at required reach and height','Stabilizers, ground support and restraint','Boom, hoses, level indicator and route']
}
function inspectFields(){
 let type=$('machine').value
 $('checks').innerHTML=['Model manual and current inspection status','Structure, tires, wheels, leaks and power','Brakes, steering and operating controls','Alarms, warnings and safety devices',...checks[type],...(type.includes('lift')&&type!=='Forklift'?['Upper and ground controls, stops and emergency lowering','Trained responder and rescue access']:[]),'All remaining manufacturer pre-use checks'].map((item,i)=>'<div class="check"><label for="ch'+i+'">'+item+'</label><select id="ch'+i+'" name="check'+i+'" required><option value="">Select</option><option>Pass</option><option>Fail</option><option>N/A</option></select></div>').join('')
}
function form(type){
 let job=safety.job(),ink=[],training=type==='training'
 let caption={inspect:'Equipment inspection',talk:'Toolbox talk',incident:'Incident report',training:'Training card'}[type]
 screen(caption,{inspect:'Use the exact machine checklist. A failed check takes the unit out of service.',talk:'Select a task. Review hazards with everyone involved before starting.',incident:'For emergencies call 911 first. Make required site, agency and insurer reports separately.',training:'Add a record and attach a photo or PDF. Verify the scope and dates against the original.'}[type])
 let extra=''
 if(type==='inspect')extra='<label>Equipment<select name="equipment" id="machine">'+Object.keys(checks).map(t=>'<option>'+t+'</option>').join('')+'</select></label>'+field('unit','Model / unit or serial number','','text',true)+field('operator','Operator','','text',true)+'<div id="checks"></div>'+field('defects','Defects, N/A reasons, tag-out and supplier notification','','area')
 if(type==='talk')extra='<label>Topic<select id="topic" name="topic">'+tasks.map(t=>'<option value="'+t.id+'">'+safe(t.title)+'</option>').join('')+'</select></label><div id="talk"></div>'+field('leader','Led by','','text',true)+field('present','Attendees and companies','','area',true)+field('points','Job-specific issues, questions and changes','','area')
 if(type==='incident')extra='<label>Event<select name="event"><option>Near miss</option><option>Injury or illness</option><option>Property damage</option><option>Equipment failure</option><option>Other hazard</option></select></label>'+field('time','Time','','time',true)+field('what','What happened and where','','area',true)+field('care','Immediate actions / emergency response','','area')+field('witness','Witnesses / evidence references')+field('notices','Who was notified, when and report reference','','area')+field('fix','Correction, responsible person and due date','','area')+field('verify','Follow-up / release decision')+field('reporter','Reported by','','text',true)
 if(training)extra=field('holder','Cardholder','','text',true)+field('course','Course / equipment covered','','text',true)+field('provider','Training provider')+field('credential','Certificate ID')+field('issued','Issue date','','date')+field('expiry','Expiration, if shown','','date')+field('comments','Scope and restrictions','','area')+'<label>Optional photo or PDF<input id="file" type="file" accept="image/jpeg,image/png,application/pdf"></label>'
 main.insertAdjacentHTML('beforeend','<form class="card" id="form">'+(training?'':field('job','Project / customer',job.title,'text',true)+field('address','Location and fan IDs',[job.address,job.fans].filter(Boolean).join(' · ')))+field('day','Record date',safety.today(),'date',true)+extra+'<div class="signed" id="sig"></div><div class="actions"><button class="orange" id="submit">Save '+(training?'training record':'report & PDF')+'</button></div><p class="muted" id="err" role="alert"></p></form>')
 if(type==='inspect'){$('machine').onchange=inspectFields;inspectFields()}
 if(type==='talk'){
  const show=()=>{let t=tasks[+$('topic').value-1];$('talk').innerHTML='<p><b>Before work</b> · '+safe(t.confirm)+'</p>'+t.steps.map(([step,h,c])=>'<p><b>'+safe(step)+'</b> · '+safe(h)+'<br>'+safe(c)+'</p>').join('')+'<p>'+safe(t.ppe)+'</p><p class="danger">Stop if '+safe(t.stop)+'</p>'}
  $('topic').onchange=show;show()
 }
 if(!training)$('sig').append(safety.signature('Signature, if required',[],p=>ink=p))
 $('form').onsubmit=async e=>{
  e.preventDefault();const f=e.target;let o=Object.fromEntries(new FormData(f)),note='',test=''
  $('submit').disabled=true
  try{
   if(type==='inspect'){
    let vals=[...$('checks').querySelectorAll('select')].map(s=>s.value)
    if(vals.some(v=>v!=='Pass')&&!o.defects.trim())throw Error('Describe the failed or inapplicable checks.')
    test=vals.includes('Fail')?'OUT OF SERVICE':vals.every(v=>v==='N/A')?'INCOMPLETE':'No failures reported'
    note=o.equipment+' '+o.unit+' · '+test
   }else if(type==='talk')note=tasks[o.topic-1].title
   else if(training)note=o.holder
   else note=o.event
   let lines=[];for(let [key,val] of Object.entries(o)){
    let elt=f.elements.namedItem(key),name=elt.labels[0].firstChild.textContent.replace(/ \*$/,'')
    lines.push([name,key==='topic'?note:val||'—'])
    if(key==='topic')lines.push(['Discussion',$('talk').innerText])
   }
   if(test)lines.push(['Disposition',test])
   let blob=makePDF(caption,lines,ink)
   let file=$('file')?.files[0]
   if(file&&(!['image/jpeg','image/png','application/pdf'].includes(file.type)||file.size>12*1024*1024))throw Error('Choose a JPEG, PNG or PDF up to 12 MB.')
   const machine=type==='inspect'?{equipment:o.equipment,unit:o.unit,operator:o.operator,result:test}:undefined
   let id=await safety.add({machine,type:caption,job:training?'company':job.id,title:o.job||o.course,day:o.day,note,expiry:o.expiry,blob,filename:caption.replaceAll(' ','-')+'-'+o.day+'.pdf',file})
   go(training?'cards':'history');await openRecord(id)
  }catch(err){$('err').textContent=err.message;$('submit').disabled=false}
 }
}
function makePDF(title,lines,ink){
 let doc=new window.jspdf.jsPDF({unit:'pt',format:'letter'}),y
 function top(){doc.setFillColor(236,108,20);doc.rect(0,0,612,5,'F');doc.setFont('helvetica','bold');doc.setTextColor(22,32,32);doc.setFontSize(12);doc.text('FAN GUYS LLC',38,39);doc.setFontSize(21);doc.text(title,38,70);doc.setFontSize(9);doc.text('Safety Center    /    '+doc.getNumberOfPages(),38,764);y=95}
 function space(h){if(y+h>739){doc.addPage();top()}}
 top()
 for(let [label,val] of lines){
  space(36);doc.setTextColor(145,63,9);doc.setFontSize(10);doc.setFont('helvetica','bold');doc.text(label,38,y);y+=15
  doc.setTextColor(21,31,31);doc.setFontSize(11);doc.setFont('helvetica','normal')
  for(let l of doc.splitTextToSize(val,530)){space(16);doc.text(l,38,y);y+=14}
  y+=7
 }
 if(ink.length){space(86);doc.text('Signature',38,y);y+=6;doc.setLineWidth(1.3);for(let path of ink)path.slice(1).forEach(([x,b],i)=>doc.line(38+path[i][0]*240,y+path[i][1]*62,38+x*240,y+b*62))}
 return doc.output('blob')
}
async function openRecord(id){
 const r=await safety.query(s=>s.get(id));if(!r)return
 popup(r.type,'<h2>'+safe(r.title)+'</h2><p>'+safe(r.day)+' · '+safe(r.note)+'</p><div id="docs"></div><p class="muted">Stored in this browser. Export a copy for your records.</p>'+link('erase:'+id,'Delete record','danger'))
 function actions(blob,name,what){
  let div=document.createElement('div');div.className='actions'
  let url=URL.createObjectURL(blob);$('popup').addEventListener('close',()=>URL.revokeObjectURL(url),{once:true})
  div.innerHTML='<a class="orange" href="'+url+'" target="_blank">View '+what+'</a><button>Save</button><button>Share</button>'
  div.children[1].onclick=()=>safety.download(blob,name);div.children[2].onclick=()=>safety.share(blob,name);$('docs').append(div)
 }
 actions(r.blob,r.filename,'PDF');if(r.file)actions(r.file,r.file.name,'card')
}
async function historyView(cards){
 screen(cards?'Training & certifications':'Job history',cards?'Company records · Check expiration dates on each original.':'Reports and JSAs saved on this device')
 main.insertAdjacentHTML('beforeend',(cards?'<div class="actions">'+link('training','Add training card','orange')+'</div>':'<label>Project<select id="filter"><option value="">All jobs</option></select></label><input aria-label="Find a record" type="search" id="search" placeholder="Search customer, task or date">')+'<div id="records"></div>')
 let rows=(await read()).filter(r=>(r.type==='Training card')===cards)
 if(!$('records'))return
 function paint(){let filtered=rows.filter(r=>cards||((!$('filter').value||r.job===$('filter').value)&&[r.title,r.type,r.day,r.note].join(' ').toLowerCase().includes($('search').value.trim().toLowerCase())));$('records').innerHTML=filtered.map(showday).join('')||'<p class="card">No matching records yet.</p>'}
 if(!cards){for(let [k,v] of new Map(rows.map(r=>[r.job,r.title])))$('filter').add(new Option(v,k));$('filter').onchange=paint;$('search').oninput=paint}
 paint()
}
function backup(){
 popup('Safety records','<p>Back up filed reports, JSA PDFs and training attachments. This is separate from the Tools project backup. Save unfinished JSAs from the daily builder.</p><p>Keep the backup private. It may include signatures or incident details.</p>'+link('export','Export safety backup','orange')+'<label>Restore missing records<input id="restore" type="file" accept=".json,application/json"></label>')
 $('restore').onchange=async e=>{try{
  let b=JSON.parse(await e.target.files[0].text());if(![safety.ns,'fg-safety-preview-v1'].includes(b.app)||!Array.isArray(b.rows))throw Error('Use a Safety Center backup.')
  let unpack=(str,only)=>{if(typeof str!=='string'||!str.match(/^data:(application\/pdf|image\/jpeg|image\/png);base64,/))throw Error('Unsupported attachment')
   let type=str.slice(5,str.indexOf(';'));if(only&&type!=='application/pdf')throw Error('Expected a PDF')
   return new Blob([Uint8Array.from(atob(str.split(',')[1]),s=>s.charCodeAt(0))],{type})}
  let ids=new Set((await read()).map(r=>r.id)),pending=[]
  for(let r of b.rows){
   if(typeof r.id!=='string'||!/^[\da-f-]{36}$/i.test(r.id)||typeof r.filename!=='string'||typeof r.note!=='string')throw Error('Invalid record')
   if(ids.has(r.id))continue;ids.add(r.id);r.blob=unpack(r.blob,true)
   if(r.file){let a=unpack(r.file);r.file=new File([a],r.attName||'attachment',{type:a.type})}pending.push(r)
  }
  await safety.query(s=>{for(let r of pending)s.add(r)});$('popup').close();alert(pending.length+' records restored.');render()
 }catch(err){status(err)}}
}
async function exportAll(){
 let rows=await read()
 const encode=blob=>new Promise((ok,no)=>{let r=new FileReader;r.onload=()=>ok(r.result);r.onerror=()=>no(r.error);r.readAsDataURL(blob)})
 for(let r of rows){r.blob=await encode(r.blob);if(r.file){r.attName=r.file.name;r.file=await encode(r.file)}}
 safety.download(new Blob([JSON.stringify({app:safety.ns,rows})],{type:'application/json'}),'Safety-Records-'+safety.today()+'.json')
}
function render(){
 const target=location.hash.slice(1);const edit=document.querySelector('.workspace-header .job-edit');if(edit)edit.style.display=(!target||target==='home')?'':'none'
 if(['talk','incident','inspect','training'].includes(target))form(target)
 else if(['cards','history'].includes(target))historyView(target==='cards').catch(status)
 else if(target==='program')program()
 else home()
 window.scrollTo(0,0)
}
let manualBlob
fetch('program.pdf').then(r=>{if(r.ok&&r.headers.get('content-type')?.includes('pdf'))return r.blob()}).then(b=>manualBlob=b).catch(()=>{})
document.addEventListener('DOMContentLoaded',()=>{
 const edit=document.querySelector('.workspace-header .job-edit')
 if(edit&&location.hash&&location.hash!=='#home')edit.style.display='none'
})
document.addEventListener('click',async e=>{
 let a=e.target.closest('[data-action]')?.dataset.action;if(!a)return
 try{
  if(a==='project')project()
  else if(a==='backup')backup()
  else if(a==='export')await exportAll()
  else if(a==='send'){if(manualBlob)await safety.share(manualBlob,'Fan-Guys-Contractor-Safety-Program.pdf');else window.open('program.pdf','_blank')}
  else if(a.startsWith('open:'))await openRecord(a.slice(5))
  else if(a.startsWith('erase:')){if(confirm('Delete this local record and any attachment?')){await safety.query(s=>s.delete(a.slice(6)));$('popup').close();render()}}
  else go(a)
 }catch(err){status(err)}
})
window.addEventListener('hashchange',render)
window.addEventListener('pageshow',e=>{if(e.persisted&&(!location.hash||location.hash==='#home'))location.reload()})
render()
if('serviceWorker' in navigator)navigator.serviceWorker.ready.then(async()=>{
 if(await caches.match(new URL('jsa.html',location.href).href)){let s=$('offline');s.textContent='Offline pack ready';s.classList.add('ready')}
}).catch(()=>{})
