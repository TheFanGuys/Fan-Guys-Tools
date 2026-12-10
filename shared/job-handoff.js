(function(root){
 "use strict";
 const sizes=['1/2" EMT','3/4" EMT'];
 const colors=["Black","Red","Blue","White","Green","Brown","Orange","Yellow"];
 const faTypes=["18/2","16/2","14/2","12/2"];
 const dataTypes=["Cat5e","Cat6"];
 const stock500="500 ft",stock1000="1,000 ft";
 const stock=[stock500,stock1000];
 const ftSpec={fa:"Fire alarm cable",data:"Data / control cable",power:"THHN wire"};
 const hardware={
  box:'4 in. square × 2-1/8 in. deep unpainted steel box, 30.3 cu in.',
  plate:'4 in. square flat blank steel cover'
 };
 function takeoff(r){
  if(!r)return {items:[],review:[]};
  const items=[],review=[];
  const suggest=(kind,id,feet,stockFt)=>{
   if(Number.isFinite(feet)&&feet>0)items.push({kind,id,qty:Math.ceil(feet/stockFt),feet});
  };
  if(sizes.includes(r.emt))suggest("emt",r.emt,r.conduit,10);
  if(sizes.includes(r.emt2)&&r.emt2!==r.emt)suggest("emt",r.emt2,r.conduit2,10);
  for(const [kind,types] of [["fa",faTypes],["data",dataTypes]]){
   const type=r[kind+"Type"],roll=r[kind+"Roll"];
   if(r[kind]>0&&types.includes(type)&&stock.includes(roll)&&(kind!=="fa"||type==="18/2"||roll===stock1000))suggest(kind,[type,roll],r[kind],roll===stock500?500:1000);
   else if(r[kind]>0)review.push(ftSpec[kind]+" · "+r[kind]+" ft: select cable size and stock length in Survey.");
  }
  const selected=colors.filter(color=>(r.powerColors||[]).includes(color));
  if(r.power>0){
   if(["10","12"].includes(r.powerGauge)&&selected.length){
    for(const color of selected)suggest("power",r.powerGauge+":"+color,r.power,500);
   }else review.push(ftSpec.power+" · "+r.power+" ft: select the gauge and conductor colors in Survey.");
  }
  for(const [kind,id] of Object.entries(hardware))if(Number.isSafeInteger(r[kind])&&r[kind]>0)items.push({kind,id,qty:r[kind]});
  return {items,review};
 }
 root.FGSurveyTakeoff={takeoff};
 const S=root.FGTStore, mode=document.currentScript?.dataset.tool;
 if(!S||!mode||(mode==='materials'&&S.standaloneMaterials))return;
 const job=S.current();
 if(!job)return;
 const draftKey='fgt_handoff_draft_v1', finalKey='fgt_handoff_final_v1';
 const get=k=>S.getFor(job.id,k), save=(k,v)=>S.setItem(k,JSON.stringify(v));
 const labels={zchill:'Z-Chill',ztech:'Z-Tech',taz:'TAZ',taz36:'36″ TAZ'};
 const scopes={turnkey:'Turnkey',mech_hook:'Mechanical + hookup',mech_hang:'Hang only'};
 const n=(v)=>v!==''&&v!=null&&Number.isFinite(+v)&&+v>=0?+v:null;
 const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x;};
 const button=(label,click)=>{const b=el('button',label,'handoff-button');b.type='button';b.onclick=click;return b;};
 function getPlan(){
  const plans=get('fanlayout.v1');
  if(!plans?.current||!plans.jobs?.[plans.current])return null;
  const p=plans.jobs[plans.current];
  if(!p.fans?.length&&!p.walls?.length&&!p.devices?.length)return null;
  return p;
 }
 function gather(p){
  const models={};
  const rows=(p?.fans||[]).map(f=>{
   const name=p.brands?.[f.brand]?.name||'Unidentified', text=name.toLowerCase();
   const model=/z[ -]?chill/.test(text)?'zchill':/z[ -]?tech/.test(text)?'ztech':/taz/.test(text)?(/36/.test(text)?'taz36':'taz'):'';
   if(model&&f.status==='New')models[model]=(models[model]||0)+1;
   return {id:f.id,label:f.label||f.id,name,model,status:f.status||'Not set',volt:f.volt||'',control:f.control||'',fa:f.fa||'Not set'};
  });
  return {rows,models,untyped:rows.filter(f=>f.status==='New'&&!f.model).length,
   layout:p?.job||'',walls:p?.walls?.length||0,devices:(p?.devices||[]).map(d=>d.label||d.type),routes:p?.surveyRoutes||{}};
 }
 function fingerprint(p,d){
  let h=2166136261;
  const data=JSON.stringify([p?.job,p?.fans?.map(f=>[f.id,f.label,f.status,f.x,f.y,f.reloX,f.reloY,f.brand,f.fa,f.volt,f.control]),
   p?.brands?.map(b=>b.name),p?.walls,p?.devices,p?.links,p?.surveyRoutes,
   d.scope||'',d.emt||'',d.conduit||'',d.power||'',d.fa||'',d.note||'']);
  const extras=['emt2','conduit2','faType','faRoll','data','dataType','dataRoll','powerGauge','powerColors','box','plate'];
  const entry=extras.filter(k=>Array.isArray(d[k])?d[k].length:d[k]!==undefined&&d[k]!=='').map(k=>[k,d[k]]);
  const input=data+(entry.length?JSON.stringify(entry):'');
  for(let i=0;i<input.length;i++)h=Math.imul(h^input.charCodeAt(i),16777619);
  return (h>>>0).toString(16);
 }
 function summary(r){
  const out=[];
  for(const [k,count] of Object.entries(r.models||{}))out.push(count+' '+labels[k]);
  if(r.untyped)out.push(r.untyped+' new fans without an estimate model');
  return out.join(' · ')||'No new fan quantities identified.';
 }
 function materialLines(r){
  const bits=[];
  if(r.conduit!==null && r.conduit!==undefined)bits.push((r.emt||'EMT size not set')+': '+r.conduit+' ft'+(r.emt?' / '+Math.ceil(r.conduit/10)+' sticks':''));
  if(r.power!==null&&r.power!==undefined)bits.push('Power wire: '+r.power+' ft');
  if(r.fa!==null&&r.fa!==undefined)bits.push('Fire alarm cable: '+r.fa+' ft');
  if(r.emt2&&r.conduit2!=null)bits.push(r.emt2+': '+r.conduit2+' ft / '+Math.ceil(r.conduit2/10)+' sticks');
  if(r.data!=null)bits.push('Data / control cable: '+r.data+' ft');
  return bits;
 }
 function makePanel(title,description){
  const x=el('section',undefined,'job-handoff');x.append(el('h2',title),el('p',description));
  return x;
 }
 function currentFinal(){
  const rev=get(finalKey)||null;
  return {rev,stale:!!rev&&rev.sig!==fingerprint(getPlan(),get(draftKey)||{})};
 }
 function survey(){
  const host=document.querySelector('#page-job .page-header');if(!host)return;
  const p=getPlan(),g=gather(p);
  const x=makePanel('Finalize Survey','Review the Layout counts and record what the crew needs. Materials and Estimate only read the finalized version.');
  host.after(x);
  if(p){
   x.append(el('p',g.layout+' · '+g.rows.length+' fans · '+g.walls+' wall segments · '+g.devices.length+' devices'));
   const list=el('details');list.append(el('summary','Check Layout fan IDs and devices'));
   const items=el('ul');g.rows.forEach(f=>items.append(el('li','#'+f.label+' · '+[f.name,f.status,f.volt,f.control,'FA: '+f.fa].filter(Boolean).join(' · '))));
   g.devices.forEach(v=>items.append(el('li','Device: '+v)));
   list.append(items);x.append(list,el('p',summary(g)));
   const measured=p.fans.filter(f=>Number.isInteger(f.steel?.truss)&&f.steel.truss>0||f.steel?.mount);
   if(measured.length){
    const pane=el('details');pane.append(el('summary','Steel measurements from Layout'));const ul=el('ul');
    for(const f of measured){const r=f.steel,i=Math.floor((r.truss||0)/16),rem=(r.truss||0)%16;let a=rem,b=16;while(a&&a%2===0){a/=2;b/=2;}const frac=rem?' '+a+'/'+b:'';const n=r.truss?(r.unit==='in'?i+frac+'″':Math.floor(i/12)+'′ '+(i%12)+frac+'″'):'Not measured';ul.append(el('li',(f.label||f.id)+' · '+n+(r.mount==='truss'?' · Next to truss':r.mount==='center'?' · Centered on steel':'')));}
    pane.append(ul);x.append(pane);
   }

   if(g.routes.faN||g.routes.coN)x.append(el('p',[
    g.routes.faN?g.routes.faFt+' ft fire alarm':'',g.routes.coN?g.routes.coFt+' ft data / controls':''
   ].filter(Boolean).join(' · ')+' drawn on Layout. Bring those lengths into the draft, then check drops and field measurements.'));
  }else{
   const a=el('a','Open Layout →');a.href='../layout/';x.append(el('p','No saved layout yet. You can still record materials measured on site.'),a);
  }
  const d={...(get(draftKey)||{})}, wrap=el('div',undefined,'handoff-fields'), live=el('p');live.setAttribute('role','status');
  function add(label,id,opts){
   const l=el('label',label),ctl=el(opts?'select':'input');ctl.id='handoff-'+id;
   if(opts)for(const [v,t] of opts){const o=el('option',t);o.value=v;ctl.append(o);}
   else if(id!=='note'){ctl.type='number';ctl.min='0';ctl.step=id==='box'||id==='plate'?'1':'any';ctl.inputMode='decimal';}
   else{ctl.maxLength=240;}
   ctl.value=d[id]??'';
   ctl.addEventListener('input',()=>{d[id]=ctl.value;try{save(draftKey,d);refresh();}catch{live.textContent='Could not save these edits on this device.';}});
   l.append(ctl);wrap.append(l);return ctl;
  }
  const scope=add('Estimate install scope','scope',[['','Choose a scope'],...Object.entries(scopes)]);
  const emtOptions=[['','Not set'],[sizes[0],'½″ EMT'],[sizes[1],'¾″ EMT']];
  const emt=add('EMT size','emt',emtOptions);
  const conduit=add('Conduit to supply (ft)','conduit');
  const emt2=add('Second EMT size (optional)','emt2',emtOptions);
  const conduit2=add('Second EMT length (ft)','conduit2');
  const power=add('THHN to supply per selected color (ft)','power');
  add('THHN wire gauge','powerGauge',[['','Not set'],['10','#10'],['12','#12']]);
  const colorGroup=el('fieldset',undefined,'handoff-colors');
  colorGroup.append(el('legend','THHN conductor colors'));
  colors.forEach(color=>{
   const label=el('label'),check=el('input');check.type='checkbox';
   check.checked=(d.powerColors||[]).includes(color);
   check.addEventListener('change',()=>{
    d.powerColors=colors.filter(c=>c===color?check.checked:(d.powerColors||[]).includes(c));save(draftKey,d);refresh();
   });
   label.append(check,document.createTextNode(color));colorGroup.append(label);
  });
  wrap.append(colorGroup);
  const fa=add('Fire alarm cable to supply (ft)','fa');
  const typeOpts=values=>[['','Not set'],...values.map(k=>[k,k])];
  const faSize=add('Fire alarm wire size (FPLP)','faType',typeOpts(faTypes));
  const faRoll=add('Fire alarm stock length','faRoll',typeOpts(stock));
  function faStock(){
   const unavailable=faSize.value&&faSize.value!=="18/2";
   faRoll.options[1].disabled=!!unavailable;
   if(unavailable&&faRoll.value===stock500){faRoll.value=stock1000;d.faRoll=faRoll.value;save(draftKey,d);}
  }
  faSize.addEventListener('input',faStock);faStock();
  const data=add('Data / control cable to supply (ft)','data');
  add('Data cable type','dataType',typeOpts(dataTypes));
  add('Data cable stock length','dataRoll',typeOpts(stock));
  const box=add('4″ steel square boxes (count)','box');
  const plate=add('4″ blank covers (count)','plate');
  add('Note for Materials and Estimate','note');
  if(g.routes.faN||g.routes.coN){
   const status=el('p');status.setAttribute('role','status');
   x.append(button('Use Layout wire lengths',()=>{
    let used=0;
    for(const [input,id,ft] of [[fa,'fa',g.routes.faEst],[data,'data',g.routes.coEst]]){
     if(!input.value&&ft>0){input.value=ft;d[id]=input.value;used++;}
    }
    save(draftKey,d);refresh();
    status.textContent=used?'Copied Layout estimates into empty fields. Confirm the routing and drops before finalizing.':'Kept your entered lengths.';
   }),status);
  }
  function refresh(){
   const {rev,stale}=currentFinal();
   live.textContent=rev?(stale?'Draft changed. Finalize again before sending new numbers.':'Finalized. Materials and Estimate can use these figures.'):'Draft only. Nothing has been sent.';
  }
  const submit=button('Finalize Survey',()=>{
   const latest=getPlan();if(fingerprint(latest,d)!==fingerprint(p,d)){live.textContent='Layout changed while this page was open. Reopen Survey to review the latest plan.';return;}
   const structured=[conduit,conduit2,power,fa,data,box,plate];
   if(structured.some(f=>!f.validity.valid)){live.textContent='Enter nonnegative lengths or leave the unknown fields blank.';return;}
   if(Object.keys(g.models).length&&!scopes[scope.value]){live.textContent='Choose an install scope for the Estimate fan counts.';scope.focus();return;}
   if(n(d.conduit)>0&&!emt.value){live.textContent='Choose the EMT size for the entered conduit length.';emt.focus();return;}
   if(n(d.conduit2)>0&&(!emt2.value||emt2.value===emt.value)){live.textContent='Choose a different size for the second EMT length.';emt2.focus();return;}
   if(!p&&structured.every(f=>f.value==='')&&!d.note?.trim()){live.textContent='Add a layout or enter a measured quantity first.';return;}
   try{
    const record={jobId:job.id,layout:g.layout,models:g.models,untyped:g.untyped,scope:scopes[d.scope]?d.scope:'',
      emt:d.emt||'',conduit:n(d.conduit),emt2:d.emt2||'',conduit2:n(d.conduit2),
      power:n(d.power),powerGauge:d.powerGauge||'',powerColors:d.powerColors||[],
      fa:n(d.fa),faType:d.faType||'',faRoll:d.faRoll||'',data:n(d.data),dataType:d.dataType||'',dataRoll:d.dataRoll||'',
      box:n(d.box),plate:n(d.plate),note:d.note?.trim()||'',sig:fingerprint(latest,d),when:Date.now()};
    save(draftKey,d);save(finalKey,record);refresh();
   }catch{live.textContent='Could not save the finalized survey.';}
  });
  x.append(wrap,submit,live);refresh();
 }
 function downstream(){
  const {rev,stale}=currentFinal();
  const x=makePanel('From finalized Survey','Draft survey values do not change this tool.');
  const hook=document.getElementById('job-handoff-anchor');
  if(!hook)return;
  hook.append(x);
  const a=el('a','Open Survey →');a.href='../survey/';
  if(!rev||rev.jobId!==job.id){x.append(el('p','No finalized Survey for this job yet.'),a);return;}
  const lines=materialLines(rev);
  x.append(el('p',stale?'Survey or Layout changed. Re-finalize before using new figures.':'Finalized '+new Date(rev.when).toLocaleString()+'.'));
  if(rev.layout)x.append(el('p','Layout: '+rev.layout));
  x.append(el('p',summary(rev)));
  if(lines.length)x.append(el('p',lines.join(' · ')));
  if(rev.note)x.append(el('p',rev.note));
  const msg=el('p');msg.setAttribute('role','status');
  if(!stale&&mode==='estimate'&&scopes[rev.scope]&&Object.keys(rev.models||{}).length){
   x.append(button('Fill empty '+scopes[rev.scope]+' fan counts',()=>{
    const result=typeof root.FGApplySurveyEstimate==='function'?root.FGApplySurveyEstimate(rev):0;
    msg.textContent=result?'Filled '+result+' empty model counts in '+scopes[rev.scope]+'. Existing counts and rates were kept.':'No empty matching model counts were changed.';
   }));
  }
  if(!stale&&mode==='materials'){
   const calculated=takeoff(rev);
   for(const line of calculated.review)x.append(el('p',line));
   if(calculated.items.length){
    const review=el('details');review.append(el('summary','Review Survey takeoff'));
    const body=el('div',undefined,'takeoff-review');review.append(body);
    const draw=()=>{
     body.replaceChildren();
     const rows=root.FGSurveyCart?.review(calculated.items);
     if(!rows){body.append(el('p','Materials is still loading.'));return;}
     const checks=[];
     for(const row of rows){
      const label=el('label'),check=el('input');check.type='checkbox';check.checked=!row.existing&&!!row.name;check.disabled=!check.checked;
      checks.push([check,row]);
      label.append(check,document.createTextNode((row.name||'No catalog match')+' · '+row.quantity+(row.feet?' for '+row.feet+' ft measured':'')+(row.existing?' · already in cart':'')+(row.reason?' · '+row.reason:'')));
      body.append(label);
     }
     const fill=button('Add checked items to job cart',()=>{
      const latest=currentFinal();
      if(latest.stale||latest.rev?.sig!==rev.sig){msg.textContent='Survey changed. Reopen Materials to get the new takeoff.';return;}
      const picked=checks.filter(([check])=>check.checked).map(([,row])=>row);
      const total=root.FGSurveyCart.apply(picked);
      msg.textContent=total?'Added '+total+' lines. Existing cart quantities were kept.':'No empty lines were changed.';
      const checkedKeys=new Set(picked.map(r=>r.name));
      checks.filter(([,r])=>checkedKeys.has(r.name)).forEach(([c])=>{c.checked=false;c.disabled=true;});
      fill.disabled=true;
     });
     checks.forEach(([c])=>c.addEventListener('change',()=>{fill.disabled=!checks.some(([c])=>c.checked);}));
     fill.disabled=!checks.some(([c])=>c.checked);body.append(fill);
    };
    review.addEventListener('toggle',()=>{if(review.open)draw();});
    x.append(review);
   }
  }
  x.append(msg,a);
 }
 function init(){if(mode==='survey')survey();else downstream();}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})(window);
