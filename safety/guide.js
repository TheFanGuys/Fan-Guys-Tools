'use strict';
const project=safety.job(),key='fg-safety-jsa:'+project.id,day=safety.today()
const plan=FGTStore.getFor(project.id,'fanlayout.v1'),drawing=plan?.jobs?.[plan.current]
const models=['Z-Tech','Z-Chill','TAZ','Other']
const layoutTypes=[...new Set((drawing?.fans||[]).map(f=>{
 const n=drawing.brands?.[f.brand]?.name||f.model||''
 return /z[ -]?tech/i.test(n)?models[0]:/z[ -]?chill/i.test(n)?models[1]:/taz/i.test(n)?models[2]:''
}).filter(Boolean))]
const gear=['Scissor lift','Boom lift','Forklift','Telehandler','Ladder','Hoist / winch']
const steps=['Work','Equipment','Site','Emergency','Sign']
const fields=['machine','area','load','energy','ppe','heat','ground','backup','aid','muster','change']
const labels=['Equipment and inspection','Work area','Load and ratings','Energy control','PPE and permits','Heat','Ground responder','Backup rescue','First aid','Emergency access','Changes']
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const button=(act,text,cls='')=>'<button type="button" class="'+cls+'" data-do="'+esc(act)+'">'+esc(text)+'</button>'
const help=t=>'<p>'+esc(t)+'</p>'
const section=(title,body)=>'<section><h3>'+esc(title)+'</h3>'+body+'</section>'
const panel=(title,body)=>'<div class="panel"><h3>'+esc(title)+'</h3>'+body+'</div>'
const fold=(title,body,open=false)=>'<details '+(open?'open':'')+'><summary>'+esc(title)+'</summary>'+body+'</details>'
const row=body=>'<div class="row">'+body+'</div>'
const lists=(...a)=>a.flat(Infinity).filter(Boolean).join(' · ')
const initial=()=>({v:1,sel:[],fields:{date:day,job:project.title,loc:project.address,fan:project.fans},notes:{},ink:{},answers:{},picks:{},bundles:[],roster:1})
let state=initial(),step=0,local=true,inspections=[],inspectionError=false,lastPages=0,url='',conflict=false,previous=null
const signed=()=>Object.values(state.ink).some(lines=>lines.some(l=>l.length>1))
const f=()=>state.fields, A=k=>state.answers[k]||'', P=k=>state.picks[k]||[], has=(...ids)=>ids.some(id=>state.sel.includes(id))
const useGear=i=>P('gear').includes(gear[i])
const elevated=()=>useGear(0)||useGear(1)||has(5,6,38)
const liftWork=()=>elevated()||[2,3,5].some(useGear)||has(4,14,15,16,17,18,19,21,22,35,36,40)||A('loads')==='Yes'
const energyWork=()=>has(23,24,25,26,27,28,29,30,31,32,33,34,35,36,40)
function parse(raw){
 const obj=JSON.parse(raw),dict=x=>x&&typeof x==='object'&&!Array.isArray(x)
 const textMap=x=>dict(x)&&Object.values(x).every(t=>typeof t==='string')
 if(obj?.v!==1||!textMap(obj.fields)||!textMap(obj.notes)||!Array.isArray(obj.sel)||!obj.sel.every(x=>Number.isInteger(x)&&x>=1&&x<=41))throw Error('Choose a saved JSA job file.')
 const s=Object.assign(initial(),{fields:obj.fields,notes:obj.notes,sel:[...new Set(obj.sel)].sort((a,b)=>a-b)})
 if(textMap(obj.answers))s.answers=obj.answers
 if(dict(obj.picks)&&Object.values(obj.picks).every(v=>Array.isArray(v)&&v.every(t=>typeof t==='string')))s.picks=obj.picks
 if(Array.isArray(obj.bundles))s.bundles=obj.bundles.filter(i=>Number.isInteger(i)&&groups[i])
 if(obj.ink){
  if(!dict(obj.ink)||!Object.values(obj.ink).every(arr=>Array.isArray(arr)&&arr.every(line=>Array.isArray(line)&&line.every(pt=>Array.isArray(pt)&&pt.length===2&&pt.every(v=>Number.isFinite(v)&&v>=0&&v<=1)))))throw Error('Invalid signature data')
  s.ink=obj.ink
 }
 s.roster=Math.max(1,...[0,1,2].map(i=>s.fields['name'+i]||s.fields['role'+i]||s.ink['sig'+i]?.length?i+1:1),[1,2,3].includes(obj.roster)?obj.roster:1)
 return s
}
try{previous=localStorage.getItem(key);if(previous)state=parse(previous)}catch{local=false}
function clearOutput(){if(url){URL.revokeObjectURL(url);url=''}$('out').replaceChildren()}
function save(){
 clearOutput()
 try{
  if(local&&localStorage.getItem(key)!==previous){local=false;conflict=true}
  if(local){let s=JSON.stringify(state);localStorage.setItem(key,s);previous=s}
 }catch{local=false}
 paintHeader()
}
function paintHeader(){
 $('status').textContent=local?(previous?'Saved on device':'On this device'):conflict?'Changed in another tab. Save a file.':'Use Draft options to save'
 $('status').classList.toggle('fail',!local)
 $('project').textContent=(f().job||'Add job details')+'   ·   '+(f().date||'Date')+'   ›'
 if($('count'))$('count').textContent=state.sel.length+' sheets'
}
function edit(){
 if(!signed())return true
 if(!confirm('Changing the plan clears its signatures. File the signed PDF first if needed. Continue?'))return false
 state.ink={}
 f().review=''; f().crew=''
 for(const el of document.querySelectorAll('[data-key="review"],[data-key="crew"]'))if(el!==document.activeElement)el.value=''
 if($('pads'))showPads()
 return true
}
function input(k,title,placeholder='',source='answers',area=false){
 let val=state[source][k]||'',attrs=' data-key="'+k+'" data-source="'+source+'" placeholder="'+esc(placeholder)+'"'
 return '<label>'+esc(title)+(area?'<textarea rows="2"'+attrs+'>'+esc(val)+'</textarea>':'<input type="text"'+attrs+' value="'+esc(val)+'">')+'</label>'
}
const basic=(k,title,ph='',area=false)=>input(k,title,ph,'fields',area)
function pick(k,options,one=false,grid=false){
 return '<div class="'+(grid?'grid':'row')+'">'+options.map(t=>'<button type="button" class="pick" data-'+(one?'one':'many')+'="'+k+'" data-choice="'+esc(t)+'" aria-pressed="'+(one?A(k)===t:P(k).includes(t))+'"><span>'+esc(t)+'</span></button>').join('')+'</div>'
}
const hint=(k,title='Anything else?',ph='Optional')=>basic(k,title,ph,true)
function dialog(title,body){
 $('subject').textContent=title;$('detail').innerHTML=body
 if(!$('popup').open)$('popup').showModal()
 $('popup').scrollTop=0
}
function jobFields(){
 return basic('job','Customer or project','Job name')+basic('date','Date / shift')+basic('loc','Address, entrance and aisle','Where should help arrive?',true)+basic('fan','Fan IDs or bays for this shift','F01, F02')+basic('site','Site contact and phone')+
 help('Filed under '+(project.title||'unassigned jobs')+'. To switch projects, return to Safety Center first.')+'<a class="btn wide" href="index.html">Back to Safety Center</a>'
}
function work(){
 const order=[0,1,2,3,4,7,8,9,10,11,12,13]
 const names=['Cut & punch steel','Steel & mounts','Z-Tech install','Z-Chill install','TAZ install','','','Receive & stage','Wiring & controls','Startup & fire interface','Service & cleaning','VFD service','Motor change','Remove & relocate']
 const sets=order.map(i=>'<button type="button" class="pick" data-do="group:'+i+'" aria-pressed="'+state.bundles.includes(i)+'"><span>'+names[i]+'<small>'+groups[i][1].length+' tasks</small></span></button>').join('')
 return '<h2>What are you doing today?</h2>'+help('Tap all that apply. We’ll combine the sheets and count each task once.')+
 (!project.title?basic('job','Customer or project','Job name')+help('Tap the date above for job details. This draft is under unassigned jobs.'):'')+
 '<div class="grid">'+sets+'</div>'+row(button('tasks','Choose individual tasks')+button('selected','Review '+state.sel.length+' selected'))+
 section('Which fans are you working on?',pick('models',models,false,true)+(layoutTypes.length?help('In this layout: '+layoutTypes.join(', '))+button('layout','Use layout models','wide'):'')+basic('fan','Fan IDs or bays','Optional'))+
 fold('Other work or trades nearby',basic('work','What else is happening?','Add a short note','yes'),!!f().work)
}
function toggleGroup(i){
 const pair=groups[i][1]
 if(state.bundles.includes(i)){
  state.bundles=state.bundles.filter(v=>v!==i)
  state.sel=state.sel.filter(n=>!pair.includes(n)||state.bundles.some(g=>groups[g][1].includes(n))||P('manual').includes(String(n)))
 }else{state.bundles.push(i);state.sel.push(...pair)}
 tidy()
}
function tidy(){if(energyWork()&&A('isolate')==='No')delete state.answers.isolate;state.sel=[...new Set(state.sel)].sort((a,b)=>a-b);state.bundles=state.bundles.filter(i=>groups[i][1].every(n=>state.sel.includes(n)))}
function toggleTask(n,on){
 state.picks.manual=P('manual').filter(x=>x!==String(n))
 if(on){state.sel.push(n);state.picks.manual.push(String(n))}
 else state.sel=state.sel.filter(v=>v!==n)
 tidy();save()
}
let only=false,query=''
function taskList(filter,reset=true){
 only=filter;if(reset)query=''
 dialog('Task sheets','<input type="search" aria-label="Find a task" placeholder="Search steel, motor, J12…" id="search" value="'+esc(query)+'">'+row(button('tasks','All 41',only?'':'primary')+button('selected','Selected only',only?'primary':''))+'<div id="rows"></div>'+button('all','Select all 41 sheets','wide')+button('clear','Clear selection','wide')+fold('Instructions & sources',help('Review the site’s required forms, drawings, manuals and procedures. Source links need internet.')+refs.map(([k,t,l,u])=>'<p>'+esc(k)+' · <a href="'+esc(u)+'" target="_blank" rel="noopener">'+esc(t)+'</a><br>'+esc(l)+'</p>').join('')))
 drawRows()
 $('search').oninput=e=>{query=e.target.value;drawRows()}
}
function drawRows(){
 let q=query.trim().toLowerCase()
 $('rows').innerHTML=jobs.filter(j=>(!only||state.sel.includes(j.id))&&[tag(j.id),j.title,j.gear,...j.steps.flat()].join(' ').toLowerCase().includes(q)).map(j=>'<div class="task"><label><input type="checkbox" data-task="'+j.id+'" '+(state.sel.includes(j.id)?'checked':'')+'><span><small>'+tag(j.id)+'</small> '+esc(j.title)+'</span></label>'+button('review:'+j.id,'Review')+'</div>').join('')||help('No matching tasks. Try All 41.')
 $('subject').textContent=state.sel.length+' selected'
}
function review(n){
 const j=jobs[n-1]
 dialog(tag(n)+' · '+j.title,button('return','‹ Task list','wide')+help(j.who)+panel('Before you start',help(j.confirm)+help(j.gear)+help(j.ppe))+j.steps.map(([s,h,c],i)=>section((i+1)+'. '+s,help(h)+'<p>'+esc(c)+'</p>')).join('')+'<aside>Stop if '+esc(j.stop)+'</aside>'+
 ['ppe','permit','change'].map((k,i)=>input(n+'notes'+k,['PPE and tools','Manual, permit or procedure','Changes and extra precautions'][i],i?'Optional':'Leave blank to use site PPE','notes',true)).join('')+button('include:'+n,state.sel.includes(n)?'Keep selected':'Add to packet','primary wide'))
}
const groupsByGear=[[2,5,38],[2,6,38],[4],[4],[7],[14,15]]
const results=['Passed','Failed','Pending']
function todayRecords(){const today=safety.today();return !f().date?.startsWith(today)?[]:inspections.filter(r=>r.day===today&&r.job===project.id&&r.type==='Equipment inspection')}
function recordInfo(r){
 let type=r.machine?.equipment||gear.slice(0,4).find(t=>r.note?.startsWith(t+' '))
 return {type,unit:r.machine?.unit||r.note?.slice(type?.length+1).split(' · ')[0]||'',operator:r.machine?.operator||'',result:r.machine?.result||r.note?.split(' · ').at(-1)||''}
}
function applyRecord(id){
 const r=todayRecords().find(x=>x.id===id);if(!r)return
 const m=recordInfo(r),j=gear.indexOf(m.type)
 if(j<0||!useGear(j))return
 for(let [k,v] of Object.entries({record:r.id,unit:m.unit,operator:m.operator,result:m.result}))state.answers[k+j]=v
}
function equipment(){
 let selected=gear.map((g,i)=>useGear(i)?i:-1).filter(i=>i>=0)
 let missing=selected.flatMap(i=>groupsByGear[i]).filter(n=>!has(n))
 let recs=todayRecords()
 let data=selected.map(i=>{
  let matches=recs.filter(r=>recordInfo(r).type===gear[i])
  return panel(gear[i],(matches.length?help('Today’s records for this project. Tap a matching unit to use its details.')+matches.map(r=>button('record:'+r.id,(A('record'+i)===r.id?'✓ ':'')+r.note,'wide')).join(''):'')+
   input('unit'+i,'Unit or model','Rental tag or equipment ID')+input('operator'+i,'Who’s operating it?','Operator’s name')+
   (A('record'+i)?help('Filed result: '+A('result'+i))+button('detach:'+i,'Use a different check','wide'):section('Pre-use check',pick('result'+i,results,true)))+
   (failed(i)?'<aside>Out of service. Record the issue and use another unit until cleared.</aside>':''))
 }).join('')
 let loads=liftWork(),machinesWithRecords=[...new Set(recs.map(r=>recordInfo(r).type).filter(Boolean))]
 const weights=[]
 if(P('models').includes('Z-Tech')||has(18))weights.push('Motor, gearbox, frame and hub ~250 lb')
 if(P('models').includes('Z-Chill')||has(19))weights.push('Z-Chill airbox ~180 lb')
 if(P('models').includes('TAZ')||has(22))weights.push('TAZ fan ~300 lb')
 if(has(21,40)||P('models').includes('Z-Tech'))weights.push('Blade ~30 lb each')
 return '<h2>What will you use?</h2>'+help('Select the actual equipment. Review any extra task sheets below.')+
 chooseGear()+pick('gear',gear,false,true)+
 (missing.length?button('gearTasks','Add equipment sheets ('+new Set(missing).size+')','wide primary')+help([...new Set(missing)].map(n=>jobs[n-1].title).join(' · ')):'')+
 (machinesWithRecords.length?help('Inspected today: '+machinesWithRecords.join(', ')):help(inspectionError?'Couldn’t read saved inspections. Enter results below.':'No inspections filed today for this project.'))+
 data+fold('Other tools, units or results',hint('machine','Additional equipment notes','Unit, operator and result'),!!f().machine)+
 (!elevated()&&!has(4,14,15,16,17,18,19,21,22,35,36,40)&&![2,3,5].some(useGear)?section('Lifting materials?',pick('loads',['Yes','No'],true)):'')+
 (loads||f().load||A('weight')||A('rating')||A('plan')?panel('What’s being lifted?',
 (weights.length?'<aside>Planning estimates only<br>'+weights.map(esc).join('<br>')+'</aside>':'')+help('Check actual loads and ratings for each setup. Include people, tools and attachments on the platform. Estimates stay off the PDF.')+
 input('weight','Verified load','What and how many lb?')+input('rating','Equipment rating for this setup','Machine, configuration and lb')+input('plan','How is it being lifted?','Approved method or plan reference')+hint('load','Other loads or restrictions')):'')+
 '<a class="btn wide" href="index.html#inspect">Open equipment inspection</a>'
}
const failed=i=>/fail(ed)?$|out of service/i.test(A('result'+i))&&!/No failures/.test(A('result'+i))
function site(){
 const energy=energyWork()||A('isolate')==='Yes'||f().energy||A('sources')||A('owner')||A('procedure')||P('power').length
 return '<h2>How is the area set up?</h2>'+help('Pick what applies today. You can add details in your own words.')+
 panel('How are you keeping people clear?',pick('area',['Aisle closed','Cones','Barricades','Caution tape','Spotter','Facility controls access'])+
 (P('area').includes('Spotter')?input('spotter','Spotter’s name'):'')+hint('area','Where is the work zone?','Aisle, bay or access route'))+
 panel('What are you wearing?',pick('ppe',['Hard hat','Safety glasses','Gloves','Boots','High-vis vest','Hearing protection','Harness','Face shield'])+hint('ppe','Other PPE, site rules or permits','Add any permit number or special protection'))+
 panel('Is there energy to control?',(energyWork()?help('Your tasks include equipment or electrical work. Check the site’s isolation procedure.'):pick('isolate',['Yes','No','Check with site'],true))+
 (energy?pick('power',['Electrical','Rotating parts','Stored energy'])+input('sources','Where is it fed from?','Panel, circuit, disconnect or other source')+input('owner','Who controls the locks?','Name and company')+input('procedure','Which procedure applies?','Site procedure or ID')+hint('energy','Isolation details','Record status and remaining hazards'):''))
}
function emergency(){
 const rescue=elevated()||A('groundPlan')==='Yes'||f().ground||f().backup||A('responder')||A('lower')||P('comms').length
 return '<h2>Who can help?</h2>'+help('Record the arrangements confirmed for this shift.')+
 (!elevated()?section('Using an elevated platform?',pick('groundPlan',['Yes','No'],true)):'')+
 (rescue?panel('Who can lower this lift?',help('Confirm an on-site responder for this machine before elevation. A phone number alone doesn’t confirm coverage.')+
 input('responder','Trained responder and phone','Name and number')+pick('lower',['Lowering checked','Check pending'],true)+hint('ground','Ground access or handoff','Keys, relief coverage or other notes')+
 section('What if lowering fails?',pick('comms',['Radio','Phone','Site emergency team'])+hint('backup','Backup rescue plan','Who responds, how to reach them and access route'))):'')+
 panel('How hot is it where you’re working?',input('temp','Conditions at working height','Measured temperature or conditions')+
 pick('heat',['Water available','Cool break area','Scheduled breaks','Buddy checks'])+hint('heat','Breaks and check-ins','When, where and with whom?'))+
 panel('Where should help go?',basic('loc','Emergency address and entrance','Street, gate, aisle and height',true)+
 basic('site','Site contact and phone')+hint('aid','First aid and AED','Who can help? Where is the kit or AED?')+hint('muster','Exit and meeting point','Where to meet and who guides EMS'))
}
function packetFields(){
 const data={...f()}, add=(k,...parts)=>{data[k]=lists(parts,f()[k])}
 const part=(label,k)=>A(k)?label+' '+A(k):''
 const units=gear.flatMap((g,i)=>useGear(i)?[lists(g,A('unit'+i),part('Operator', 'operator'+i),A('record'+i)&&!todayRecords().some(r=>r.id===A('record'+i))&&!failed(i)?'Recheck inspection':A('result'+i)||'Check not recorded')]:[])
 add('machine',units)
 add('work',P('models'))
 add('load',part('Load:', 'weight'),part('Rating:', 'rating'),A('plan'))
 add('area',P('area'),P('area').includes('Spotter')?A('spotter'):'')
 add('ppe',P('ppe'))
 add('energy',!energyWork()&&A('isolate')==='No'&&!P('power').length&&!A('sources')&&!A('owner')&&!A('procedure')&&!f().energy?'None identified':A('isolate')==='Check with site'?'Check with site':'',P('power'),A('sources'),part('Locks:','owner'),part('Procedure:','procedure'))
 add('heat',A('temp'),P('heat'))
 add('ground',A('responder'),A('lower'))
 add('backup',P('comms'))
 return data
}
function warnings(){
 const a=[]
 if(!f().job?.trim())a.push('Customer or job name missing.')
 if(!f().date?.trim()||stale())a.push('Check the work date.')
 if(!f().loc?.trim())a.push('Confirm the emergency location.')
 if(!f().aid||!f().muster)a.push('Check first aid and the meeting point.')
 if(has(5,6,38)&&!useGear(0)&&!useGear(1))a.push('Confirm the lift type under Equipment.')
 gear.forEach((g,i)=>{
  if(!useGear(i))return
  if(failed(i))a.push(g+' failed its check. Keep it out of service.')
  else if(!A('unit'+i)||!A('operator'+i)||!['Passed','No failures reported'].includes(A('result'+i)))a.push(g+': verify unit, operator and check result.')
  if(!groupsByGear[i].every(n=>has(n)))a.push('Review the suggested '+g.toLowerCase()+' sheets under Equipment.')
  if(A('record'+i)&&!todayRecords().some(r=>r.id===A('record'+i)))a.push(g+': inspection link unavailable for today. Recheck.')
 })
 if(liftWork()&&(!A('weight')||!A('rating')||!A('plan'))&&!f().load)a.push('Check actual loads, ratings and lift plan.')
 if((elevated()||A('groundPlan')==='Yes')&&(!A('responder')||A('lower')!=='Lowering checked'||!f().backup))a.push('Confirm ground coverage, lowering check and backup rescue before elevation.')
 if((energyWork()||A('isolate')==='Yes')&&(!A('sources')||!A('owner')||!A('procedure'))&&!f().energy)a.push('Check energy sources, lock owners and procedure.')
 return a
}
function summary(){
 let data=packetFields(),alerts=warnings()
 return '<h2>Review and sign</h2>'+help('Check each sheet with the crew. Blank lines can be completed on paper. A PDF does not release the work.')+
 (alerts.length?'<aside><b>Check before work</b><ul>'+alerts.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul></aside>':'')+
 panel('Today’s plan', [ ['job','Job'],['date','Shift'],['loc','Location'],['site','Site contact'],['fan','Fans'],['work','Scope'],...fields.slice(0,-1).map((k,i)=>[k,labels[i]])].map(([k,t])=>'<div class="answer"><b>'+t+'</b>'+esc(data[k]||'—')+'</div>').join('')+help('Tap a step above to edit. Changes clear existing signatures.'))+
 button('selected','Review '+state.sel.length+' task sheets','wide')+
 hint('change','Anything change?','New hazard, correction, person responsible and rebrief time')+
 panel('Briefing',basic('review','Reviewed by and time')+basic('crew','Crew initials or roster')+help('Enter names before signing. Use a separate roster for more than three people.')+
 Array.from({length:state.roster},(_,i)=>basic('name'+i,'Person '+(i+1)+' · Name and company')+basic('role'+i,'Assignment')).join('')+
 (state.roster<3?button('more','Add another person','wide'):'')+'<div id="pads"></div>')
}
function showPads(){
 $('pads').replaceChildren()
 for(let i=0;i<state.roster;i++){
  let k='sig'+i
  $('pads').append(safety.signature('Signature '+(i+1),state.ink[k]||[],paths=>{state.ink[k]=paths;save()}))
 }
}
function stale(){return /^\d{4}-\d\d-\d\d/.test(f().date||'')&&!f().date.startsWith(safety.today())}
function render(top=false){
 paintHeader()
 $('steps').innerHTML=steps.map((s,i)=>'<button data-do="step:'+i+'" '+(i===step?'aria-current="step"':'')+'>'+s+'</button>').join('')
 $('notice').innerHTML=stale()?'<aside>Saved plan for '+esc(f().date)+'. Start fresh to clear yesterday’s sign-off and checks.'+button('today','Start today’s JSA','wide')+'</aside>':''
 $('view').innerHTML='<div class="kicker">Step '+(step+1)+' of 5</div>'+[work,equipment,site,emergency,summary][step]()
 if(step===4)showPads()
 $('bar').innerHTML=(step?button('back','Back'):'')+'<button id="count" data-do="selected">'+state.sel.length+' sheets</button>'+button(step===4?'build':'next',step===4?'Make PDF':'Next →','primary')
 if(top)scrollTo(0,0)
}
function refresh(){
 const pos=scrollY,open=[...document.querySelectorAll('#view details')].map(el=>el.open)
 render()
 document.querySelectorAll('#view details').forEach((el,i)=>{if(open[i])el.open=true})
 scrollTo(0,pos)
}
function chooseGear(){
 const suggested=[]
 if(has(5))suggested.push(0)
 if(has(6))suggested.push(1)
 if(has(4))suggested.push(2,3)
 if(has(7))suggested.push(4)
 if(has(15))suggested.push(5)
 return suggested.length&&!P('gear').length?help('On your sheets: '+suggested.map(i=>gear[i]).join(' / ')+'. Confirm below.'):''
}
function selection(k,v,single){
 const before=A(k)
 if(k==='groundPlan'&&v==='No'){
  delete state.answers.lower;delete state.answers.responder;state.picks.comms=[];f().ground='';f().backup=''
 }
 if(k==='loads'&&v==='No'){
  for(const h of ['weight','rating','plan'])delete state.answers[h]
  f().load=''
 }
 if(single)state.answers[k]=before===v?'':v
 else state.picks[k]=P(k).includes(v)?P(k).filter(x=>x!==v):P(k).concat(v)
 if(energyWork()&&A('isolate')==='No')delete state.answers.isolate
 if(k==='gear'&&!P(k).includes(v)){
  let i=gear.indexOf(v)
  for(let h of ['unit','operator','record','result'])delete state.answers[h+i]
 }
 if(k==='isolate'&&A(k)==='No'){
  for(let h of ['sources','owner','procedure'])delete state.answers[h]
  state.picks.power=[];f().energy=''
 }
}
function files(){
 dialog('Draft options',help('One draft per project on this device. Save an editable job file before starting over. Filed PDFs stay in Job history.')+
 button('export','Save job file','wide primary')+button('import','Open job file','wide')+button('today','Start today’s JSA','wide')+button('reset','Start over on this job','wide')+
 '<a class="btn wide" href="index.html#history">Job history</a>')
}
function fresh(carry){
 if(!confirm(carry?'Keep the job, address, site contact, first aid, meeting point and fan models? Tasks, checks and signatures will reset. Verify carried details today.':'Replace this draft with a blank plan for the current project? Save a job file first if needed.'))return
 let next=initial()
 if(carry){
  for(let k of ['job','site','loc','aid','muster'])if(f()[k])next.fields[k]=f()[k]
  next.picks.models=P('models')
 }
 next.fields.date=safety.today()
 state=next;step=0;$('popup').close();save();render(true)
}
const filename=()=>('Fan-Guys-'+(f().job||'JSA')+'-'+(f().date||day)).replace(/[^A-Za-z0-9-]+/g,'-').slice(0,110)
function make(){
 clearOutput()
 if(!state.sel.length){taskList(false);return}
 let blob
 try{blob=packet(packetFields())}catch(e){$('out').textContent=e.message;return}
 url=URL.createObjectURL(blob)
 const name=filename()+'.pdf'
 $('out').innerHTML='<div class="row"><a class="btn" target="_blank" rel="noopener" href="'+url+'">Open '+lastPages+' pages</a><button id="savePDF">Save PDF</button><button id="filePDF" class="primary">File in history</button><button id="share">Share</button></div>'
 $('savePDF').onclick=()=>safety.download(blob,name)
 $('share').onclick=()=>safety.share(blob,name)
 $('filePDF').onclick=async e=>{
  const b=e.target;b.disabled=true
  try{
   await safety.add({type:'Daily JSA',job:project.id,title:f().job||project.title||'Field job',note:state.sel.map(tag).join(', '),blob,filename:name,day:f().date||day})
   b.textContent='Filed ✓'
  }catch{b.disabled=false;alert('Unable to file on this device. Save the PDF to Files.')}
 }
}
$('import').onchange=async e=>{
 let file=e.target.files[0];if(!file)return
 try{
  const next=parse(await file.text())
  if(confirm('Replace this draft with '+(next.fields.job||'the saved file')+'? It will be filed under '+(project.title||'unassigned jobs')+'.')){
   state=next;step=0;$('popup').close();save();render(true)
  }
 }catch{alert('Use a JSON job file saved by Daily JSA.')}finally{e.target.value=''}
}
document.addEventListener('input',e=>{
 const el=e.target,{source,key:k}=el.dataset
 if(!k)return
 if(!edit()){el.value=state[source][k]||'';return}
 state[source][k]=el.value
 if(source==='answers'&&/^(unit|operator)\d$/.test(k)){
  const i=k.slice(-1)
  if(k.startsWith('unit')&&(A('record'+i)||A('result'+i))){
   delete state.answers['record'+i];delete state.answers['result'+i]
   let pos=el.selectionStart;refresh()
   let target=document.querySelector('[data-key="'+k+'"]');target.focus();target.setSelectionRange(pos,pos)
  }
 }
 save()
})
document.addEventListener('change',e=>{
 if(e.target.dataset.task){
  if(!edit()){e.target.checked=!e.target.checked;return}
  toggleTask(+e.target.dataset.task,e.target.checked);drawRows()
 }
})
$('popup').onclose=()=>{if(!$('popup').open)refresh()}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return
 const {one,many,choice}=b.dataset
 if(one||many){
  if(one==='groundPlan'&&choice==='No'&&(A('lower')||A('responder')||P('comms').length||f().ground||f().backup)&&!confirm('Clear lift rescue details?'))return
  if(one==='loads'&&choice==='No'&&(A('weight')||A('rating')||A('plan')||f().load)&&!confirm('Clear load and lift details?'))return
  if(one==='isolate'&&choice==='No'&&(A('sources')||f().energy||A('owner')||A('procedure')||P('power').length)&&!confirm('Clear existing energy details?'))return
  if(!edit())return
  selection(one||many,choice,!!one);save();refresh();return
 }
 if(!b.dataset.do)return
 let [act,arg]=b.dataset.do.split(':'),i=+arg
 switch(act){
  case 'files':return files()
  case 'export':return safety.download(new Blob([JSON.stringify(state)],{type:'application/json'}),filename()+'.json')
  case 'import':return $('import').click()
  case 'today':return fresh(true)
  case 'reset':return fresh(false)
  case 'job':return dialog('Job details',jobFields())
  case 'close':return $('popup').close()
  case 'tasks':case 'selected':return taskList(act==='selected'&&!!state.sel.length)
  case 'review':return review(i)
  case 'return':return taskList(only,false)
  case 'include':if(!has(i)){if(!edit())return;toggleTask(i,true)}return taskList(only,false)
  case 'all':if(edit()){state.sel=jobs.map(j=>j.id);state.picks.manual=state.sel.map(String);tidy();save();taskList(true)}return
  case 'clear':if(confirm('Clear the selected tasks?')&&edit()){state.sel=[];state.picks.manual=[];state.bundles=[];save();taskList(false)}return
  case 'step':case 'next':case 'back':
   step=act==='step'?i:step+(act==='next'?1:-1);render(true);return
  case 'build':return make()
  case 'more':state.roster=Math.min(state.roster+1,3);save();refresh();return
 }
 if(!edit())return
 switch(act){
  case 'layout':state.picks.models=layoutTypes.slice();break
  case 'group':toggleGroup(i);break
  case 'gearTasks':gear.forEach((g,j)=>{if(useGear(j))state.sel.push(...groupsByGear[j])});tidy();break
  case 'record':{
   applyRecord(arg)
   break
  }
  case 'detach':for(let k of ['record','result'])delete state.answers[k+i];break
 }
 save();refresh()
})
async function loadRecords(){
 try{inspections=(await safety.query(s=>s.getAll())).filter(r=>r.type==='Equipment inspection').sort((a,b)=>b.created-a.created)}catch{inspectionError=true}
 if(step===1&&!$('view').contains(document.activeElement))refresh()
}
render();loadRecords()
window.addEventListener('pageshow',e=>{if(e.persisted){if(safety.job().id!==project.id){location.reload();return}loadRecords()}})

function fit(v,box,info){
 let [x,y,w,h,label]=box,s=v.replace(/[\r\n\t]+/g,' ').replace(/[’‘]/g,"'").replace(/[“”]/g,'"').replace(/[–—]/g,'-').replace(/•/g,'*').replace(/…/g,'...').trim()
 if(!s)return ''
 if(/[^\x20-\x7e\xa0-\xff]/.test(s))throw Error(info+' / '+label+' contains a symbol this PDF cannot display. Use plain text.')
 let lines=[]
 for(let size=10;size>=7;size-=.5){
  const width=t=>Array.from(t).reduce((a,c)=>a+widths[c.charCodeAt(0)]*size/1000,0);
  lines=[''];for(let word of s.split(/ +/)){
   let line=lines[lines.length-1],next=line?line+' '+word:word;if(width(next)>w)lines.push(word);else lines[lines.length-1]=next
  }
  if(lines.length*size*1.14<=h-3&&lines.every(q=>width(q)<=w)){
   return lines.map((l,i)=>'BT /F1 '+size+' Tf 0.06 0.13 0.18 rg 1 0 0 1 '+x+' '+(y+h-3-size-i*size*1.14).toFixed(2)+' Tm <'+Array.from(l).map(c=>c.charCodeAt(0).toString(16).padStart(2,'0')).join('')+'> Tj ET\n').join('')
  }
 }
 throw Error('Please shorten '+info+' / '+label+'. Your entry was kept.')
}
function packet(f){
 let sel=state.sel,extra=new Map()
 function content(value,box,info){
  try{return fit(value,box,info)}
  catch(e){
   if(!e.message.startsWith('Please shorten'))throw e
   const key=box[4]+'\n'+value
   if(!extra.has(key))extra.set(key,{info,label:box[4],value,id:extra.size+1})
   return fit('See note '+extra.get(key).id,box,info)
  }
 }
 const docs=[0,...sel].map(n=>{
  let [stream,fields]=base[n];let data=n?{job:f.job,loc:f.fan,date:f.date,ppe:state.notes[n+'notesppe']||f.ppe,permit:state.notes[n+'notespermit'],change:state.notes[n+'noteschange'],lead:f.review,crew:f.crew}:{...f,task:sel.map(tag).join(' ')+(f.work?' - '+f.work:'')};
  let strokes=''
  if(!n&&state.ink)for(const k of ['sig0','sig1','sig2']){
   let [x,y,w,h]=fields[k];
   for(const line of state.ink[k]||[]){
    strokes+='0.07 0.12 0.16 RG 0.85 w '+line.map(([a,b],i)=>(x+a*w).toFixed(2)+' '+(y+h-b*h).toFixed(2)+(i?' l':' m')).join(' ')+' S\n'
   }
  }
  return stream.replaceAll('\\177','\\225')+'\n'+strokes+Object.keys(fields).map(k=>content(data[k]||'',fields[k],n?tag(n):'Briefing')).join('')
 })
 // Keep every long entry in the PDF, including multi-machine records.
 let y=0,body=''
 function room(h){
  if(y>=h+56)return
  if(body)docs.push(body)
  body=fit("FAN GUYS LLC   /   DAILY JSA   /   CONTINUED    "+(f.date||''),[35,730,540,27,'Date'],'Briefing')
  y=717
 }
 for(const {info,label,value,id} of extra.values()){
  room(65)
  body+=fit('Note '+id+'   /   '+info+'   /   '+label,[35,y-24,540,24,'Notes'],info)
  y-=24
  const lines=value.replace(/\s+/g,' ').match(/.{1,86}(?: |$)|.{1,86}/g)||[]
  for(const line of lines){
   room(18)
   body+=fit(line,[46,y-18,522,18,label],info);y-=18
  }
  y-=12
 }
 if(body)docs.push(body)
 lastPages=docs.length
 let a=['','<< /Type /Catalog /Pages 2 0 R >>','','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'],pages=[];
 for(let stream of docs){let p=a.length;pages.push(p+' 0 R');a.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+(p+1)+' 0 R >>','<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream')}
 a[2]='<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.join(' ')+'] >>'
 let doc='%PDF-1.4\n',xref='xref\n0 '+a.length+'\n0000000000 65535 f \n'
 for(let i=1;i<a.length;i++){xref+=String(doc.length).padStart(10,'0')+' 00000 n \n';doc+=i+' 0 obj\n'+a[i]+'\nendobj\n'}
 if(/[^\x00-\x7F]/.test(doc))throw Error('PDF text encoding problem')
 return new Blob([doc+xref+'trailer\n<< /Size '+a.length+' /Root 1 0 R >>\nstartxref\n'+doc.length+'\n%%EOF\n'],{type:'application/pdf'})
}
