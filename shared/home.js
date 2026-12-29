(function(){
 'use strict';
 const fromTool=location.hash.match(/^#(layout|survey|materials)-(jobs|new-job|name-draft|edit-job)$/);
 const returnTool=fromTool?.[1], toolAction=fromTool?.[2];
 const $=id=>document.getElementById(id), S=FGTStore, panel=$('panel'),content=$('panelContent');
 function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
 function button(text,fn,cls='secondary'){let b=el('button',text,cls);b.type='button';b.onclick=fn;return b;}
 function toast(text){$('homeToast').textContent=text;$('homeToast').classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('homeToast').classList.remove('show'),5000);}
 function open(title){$('panelTitle').textContent=title;content.replaceChildren();if(!panel.open)panel.showModal();}
 function close(){panel.close();} $('closePanel').onclick=close;panel.addEventListener('click',e=>{if(e.target===panel){const r=panel.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();}});
 const steps=[
  ['layout','Fan Layout','Place fans and mark wiring routes on the plan.'],
  ['survey','Site survey','Record site conditions, measurements and photos.'],
  ['materials','Materials','Count and share what the crew needs.'],
  ['estimate','Job estimate','Price labor, materials and travel.']
 ];
 function render(){
   const j=S.current(),resume=$('projectResume'),progress=$('projectProgress');
   document.body.classList.toggle('has-project',!!j);
   $('jobCount').textContent=S.jobs().filter(j=>!j.archived).length;
   $('projectName').textContent=j?j.name:'What job are you working on?';
   $('projectAddress').textContent=j?[j.customer,[j.street,j.city,[j.state,j.zip].filter(Boolean).join(' ')].filter(Boolean).join(', ')].filter(Boolean).join(' · '):'Enter the job details once. Your layout, survey, materials and estimate stay with this job.';
   $('editProject').textContent=j?'Edit job details':'';
   $('editProject').hidden=!j;
   const last=j&&S.readRaw('fgt2:'+j.id+':last-tool',null);
   const next=steps.find(([key])=>key===last)||steps[0];
   resume.href=j?next[0]+'/':'#new-job';
   resume.firstElementChild.textContent=j?(last&&next[0]===last?'Continue ': 'Start ')+next[1].toLowerCase():'New job';
   resume.onclick=e=>{if(!j){e.preventDefault();edit();}};
   progress.replaceChildren();
   if(j) for(const [key,label,detail] of steps){
     const row=el('a',undefined,'project-step job-step');row.href=key+'/';
     const icon=el('img');icon.src='review-style/field-art/'+key+'.svg';icon.alt='';
     const body=el('span');body.append(el('strong',label),el('small',detail));
     row.append(icon,body,el('b','→'));progress.append(row);
   }
   $('heroResume').onclick=()=>j?location.assign(resume.href):edit();
   $('recoveryBanner').hidden=!S.legacy().length||S.readRaw('fgt2:recovery-dismissed',false);
 }

 $('editProject').onclick=()=>edit(S.current());
 function field(form,label,name,value='',kind='text'){const l=el('label',undefined,'form-field');l.append(document.createTextNode(label));let i=el(kind==='textarea'?'textarea':'input');if(kind!=='textarea')i.type=kind;i.name=name;i.value=value||'';l.append(i);form.append(l);return i;}
 function edit(job){open(job?'Edit job details':'New job');const f=el('form');const customer=field(f,'Customer','customer',job?.customer);const street=field(f,'Street address','street',job?.street);f.autocomplete='on';street.autocomplete='section-job shipping address-line1';
 let row=el('div',undefined,'form-two');
 const city=field(row,'City','city',job?.city),state=field(row,'State','state',job?.state);
 state.maxLength=2;state.autocapitalize='characters';const zip=field(row,'ZIP','zip',job?.zip);zip.inputMode='numeric';zip.maxLength=10;f.append(row);
 city.autocomplete='section-job shipping address-level2';state.autocomplete='section-job shipping address-level1';zip.autocomplete='section-job shipping postal-code';
 const addrHelp=el('small','Pick a saved address or paste a full street address with city, state and ZIP.','job-name-help');
 street.setAttribute('aria-describedby','fgt-address-help');addrHelp.id='fgt-address-help';f.append(addrHelp);
 const savedAddress=el('div',undefined,'saved-addresses');savedAddress.setAttribute('aria-label','Saved street addresses');savedAddress.hidden=true;f.insertBefore(savedAddress,row);
 const addressKey=j=>[j.street,j.city,j.state,j.zip].map(x=>String(x||'').trim().toLowerCase()).join('|');
 const localAddresses=[...new Map(S.jobs().filter(j=>j.street?.trim()&&j.city?.trim()&&j.state?.trim()&&/^\d{5}(?:-\d{4})?$/.test(j.zip?.trim()||'')).map(j=>[addressKey(j),j])).values()];
 let acceptedStreet='';
 const suggestAddress=()=>{
  const q=street.value.trim().toLowerCase();
  const matches=q.length<3||q===acceptedStreet?[]:localAddresses.filter(j=>j.street.toLowerCase().includes(q)).slice(0,5);
  savedAddress.replaceChildren();savedAddress.hidden=!matches.length;
  for(const j of matches){const pick=button([j.street,[j.city,j.state+' '+j.zip].join(', ')].join(' · '),()=>{
   street.value=j.street;city.value=j.city;state.value=j.state;zip.value=j.zip;
   acceptedStreet=street.value.trim().toLowerCase();savedAddress.hidden=true;savedAddress.replaceChildren();nameHint();zip.focus();
  },'saved-address-btn');savedAddress.append(pick);}
 };
 street.addEventListener('input',suggestAddress);street.addEventListener('focus',suggestAddress);
 // Split a full U.S. address copied from a map or work order. Never infer a ZIP from a city.
 street.addEventListener('paste',e=>{
  const str=(e.clipboardData?.getData('text')||'').replace(/\r?\n/g,', ').trim();
  const address=str.match(/^(.+?),\s*([^,]+?),\s*([a-z]{2})\s+(\d{5}(?:-\d{4})?)(?:,?\s+(?:USA|United States))?$/i);
  if(!address)return;
  e.preventDefault();street.value=address[1].trim();city.value=address[2].trim();state.value=address[3].toUpperCase();zip.value=address[4];
  acceptedStreet=street.value.trim().toLowerCase();suggestAddress();nameHint();
 });


 if(window.FGCitySuggest)FGCitySuggest(city,state);
 const name=field(f,'Job name (optional)','name',job?.autoName||job?.placeholder||toolAction==='name-draft'?'':job?.name);
 name.id='fgt-custom-name';name.setAttribute('aria-describedby','fgt-job-name-help');
 const hint=el('small',undefined,'job-name-help');hint.id='fgt-job-name-help';f.append(hint);
 const generated=()=>S.defaultJobName({customer:customer.value,city:city.value,state:state.value});
 const nameHint=()=>{name.placeholder=generated()||'Customer · City, ST';hint.textContent=generated()?'Default: '+generated():'Leave blank to use Customer · City, ST.';};
 [city,state,customer,street,zip].forEach(i=>{i.addEventListener('input',nameHint);i.addEventListener('change',nameHint);});nameHint();field(f,'Notes','notes',job?.notes,'textarea');let actions=el('div',undefined,'dialog-actions');const save=el('button','Save job','primary');save.type='submit';actions.append(save);if(job)actions.append(button('Archive',()=>{let list=S.jobs();list.find(j=>j.id===job.id).archived=true;S.saveJobs(list);const next=list.find(j=>!j.archived&&j.id!==job.id);if(next)S.switchJob(next.id);else S.removeItem('fgt-current');close();render();toast('Archived. Your saved work is retained.');}));f.append(actions);f.onsubmit=e=>{e.preventDefault();let d=Object.fromEntries(new FormData(f));d.name=d.name.trim();d.autoName=!d.name;d.name=d.name||generated();d.customer=d.customer.trim();d.street=d.street.trim();d.zip=d.zip.trim();d.city=d.city.trim();d.state=d.state.trim().toUpperCase();if(!d.name){toast('Enter a customer, city, or job name.');customer.focus();return;}try{if(job){let list=S.jobs(),j=list.find(j=>j.id===job.id);Object.assign(j,d,{placeholder:false,updated:Date.now()});S.saveJobs(list);if(returnTool){location.assign(returnTool+'/');return;}}else {S.create(d);if(returnTool){location.assign(returnTool+'/');return;}}close();render();toast('Job saved on this device');}catch(e){toast(e.message);}};content.append(f);}
 function jobs(){open('Choose a job');const list=S.jobs().filter(j=>!returnTool||(!j.placeholder&&!(j.name==='Untitled job'&&!j.customer&&!j.city&&!j.street)));if(!list.length)content.append(el('p','No projects yet. Create one to get started.','dialog-note'));for(const j of [...list].sort((a,b)=>(b.updated||0)-(a.updated||0))){let row=el('div',undefined,'job-row'),info=el('div');info.append(el('strong',j.name),el('small',j.archived?'Archived · saved work retained':j.customer||'Local project'));row.append(info);if(j.archived)row.append(button('Restore',()=>{const all=S.jobs();const restored=all.find(x=>x.id===j.id);if(restored){restored.archived=false;S.saveJobs(all);}jobs();render();}));else row.append(button(S.current()?.id===j.id?'Open ↗︎':'Switch ↗︎',()=>{S.switchJob(j.id);if(returnTool){location.assign(returnTool+'/');return;}close();render();toast('Project selected');}));row.append(button('Edit',()=>edit(j)));content.append(row);}content.append(button('+ New job',()=>edit(), 'primary'));}
 async function backup(){try{toast('Preparing all jobs and photos…');const b=await S.backup();open('Your full backup');content.append(el('p',b.inventory.jobs+' projects · '+b.inventory.photos+' photos. Includes projects, the standalone materials list, rates and layouts. Use Safety Center → Safety backup for safety records. AI keys are excluded.','dialog-note'));if(b.inventory.missingPhotos.length)content.append(el('p','Missing photo files: '+b.inventory.missingPhotos.length+'. The references are retained, but these files are not on this device.','dialog-note'));const blob=new Blob([JSON.stringify(b)],{type:'application/json'}),name='FanGuys-full-backup-'+new Date().toISOString().slice(0,10)+'.json';content.append(button('Download backup ↓',()=>{const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);toast('Download requested. Check Files or Downloads.');},'primary'));if(navigator.canShare){const file=new File([blob],name,{type:'application/json'});if(navigator.canShare({files:[file]}))content.append(button('Share / Save to Files',async()=>{try{await navigator.share({files:[file],title:'Fan Guys full backup'});}catch(e){if(e.name!=='AbortError')toast(e.message);}}));}}catch(e){toast('Backup failed: '+e.message);}}
 const models=[['ztech','Z-Tech'],['zchill','Z-Chill'],['taz','TAZ'],['taz36','36″ TAZ']],types=['turnkey','mech_hook','mech_hang'];
 function settings(){open('Settings & rates');content.append(el('p','Private to this device. No account. No server. Export backups regularly.','dialog-note'));const f=el('form'),table=el('table',undefined,'rates-table'),head=el('tr');['Per fan','Turnkey','Mech + hook','Hang only'].forEach(n=>head.append(el('th',n)));table.append(head);const rates=S.readRaw('fgt-rates',{});for(const [id,name]of models){let row=el('tr');row.append(el('td',name));for(const t of types){let cell=el('td'),input=el('input');input.type='number';input.min='0';input.step='.01';input.placeholder='Unset';input.name=id+':'+t;input.setAttribute('aria-label',name+' '+t);const v=rates[id]?.[t];input.value=Number.isFinite(v)?v:'';cell.append(input);row.append(cell);}table.append(row);}f.append(table);f.append(el('p','Blank means missing. Zero is an intentional no-charge rate and requires confirmation.','dialog-note'));let save=el('button','Save rates','primary');save.type='submit';f.append(save);f.onsubmit=e=>{e.preventDefault();const r={},data=new FormData(f);let hasZero=false;for(const [k,v]of data){const [id,t]=k.split(':');r[id]??={};r[id][t]=v===''?null:Number(v);if(v!==''&&Number(v)===0)hasZero=true;}if(hasZero&&!confirm('Confirm the entered $0 rates are intentional? Blank fields remain missing.'))return;try{S.setItem('fgt-rates',JSON.stringify(r));S.setItem('fgt-rates-reviewed-v2','true');toast('Labor rates saved');}catch(e){toast('Could not save rates');}};content.append(f);content.append(el('h3','Your data'));let actions=el('div',undefined,'dialog-actions');actions.append(button('Full backup with photos',backup),button('Restore backup',()=>$('backupInput').click()),button('Recover legacy drafts',recover));content.append(actions);content.append(el('h3','Appearance'));content.append(button('Toggle daylight / dark',theme));content.append(el('h3','Offline pack'));let offline=el('p',$('offlineState').textContent+'. External manuals, videos, images and AI need a connection unless already cached.','dialog-note');content.append(offline);content.append(button('Check for app updates',async()=>{try{const r=await navigator.serviceWorker.getRegistration();if(r){await r.update();toast(r.waiting?'Update ready. Close all app tabs and reopen after saving.':'Update check finished.');}else toast('Offline pack not installed yet. Reload while online.');}catch(e){toast('Cannot check updates without a connection.');}}));}
 function stopped(title,msg){open(title);content.append(el('p',msg,'dialog-note'));content.append(button('OK',close,'primary'));}
 $('backupInput').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{let b;try{b=JSON.parse(await file.text());}catch(_){throw Error('That file is not a Fan Guys backup (it could not be read as JSON).');}if(b&&b.type==='layoutpro-job')throw Error('That is a single Layout plan file. Open Layout, tap ••• and choose Open file.');if(b&&b.jobs&&!b.app)throw Error('That is a Layout-only backup. Open Layout, tap ••• and choose Open file.');if(b.version===1){const info=S.validateLiveBackup(b);open('Import live Home backup');content.append(el('p',info.jobs+' jobs and '+info.photos+' Layout photos. This is a backup from the earlier version. It will be added as a new project named Restored backup. Your current projects are not changed.','dialog-note'));content.append(button('Import live backup',async()=>{try{const r=await S.importLiveBackup(b);render();stopped('Backup restored',(r&&r.project?'Added as project "'+r.project+'". ':'')+'Open Layout and check your plans.'+(r&&r.missingPhotos?' '+r.missingPhotos+' fan photo(s) were not in this older backup and are not on this phone, so those spots will show no picture.':''));}catch(err){stopped('Import stopped','Import failed: '+err.message);}},'primary'));}else{const list=S.validateBackup(b);open('Review backup restore');content.append(el('p',list.length+' project records and '+Object.keys(b.photos||{}).length+' photos. Matching saved records will be replaced.','dialog-note'));content.append(button('Back up current data',backup));content.append(button('Restore these records',async()=>{if(!confirm('Replace matching records with this backup?'))return;try{await S.restore(b);close();render();toast('Backup restored.');}catch(err){stopped('Restore stopped','Restore failed: '+err.message);}},'primary'));}}catch(err){stopped('Restore stopped',err.message);}e.target.value='';};
 function recover(){open('Recover previous work');content.append(el('p','Your original drafts stay untouched. Choose the project each draft belongs to. Existing tool records are never overwritten.','dialog-note'));const destination=el('select');destination.setAttribute('aria-label','Recovery destination project');destination.append(el('option','Create a new recovered project'));destination.firstChild.value='';S.jobs().filter(j=>!j.archived).forEach(j=>{let o=el('option',j.name);o.value=j.id;destination.append(o);});let targetLabel=el('label',undefined,'form-field');targetLabel.append(document.createTextNode('Destination project'),destination);content.append(targetLabel);const names={'fg_sitesurvey_autosave_v1':'Survey','fg_estimator_autosave_v1':'Estimate','fg_materials_autosave_v1':'Materials','fanlayout.v1':'Layout','fanGuysParamCaptures':'VFD captures'};for(const rec of S.legacy()){let options=rec.key==='fanlayout.v1'?Object.keys(rec.data.jobs||{}):[null];for(const name of options){let row=el('div',undefined,'job-row');row.append(el('div',names[rec.key]+(name?' · '+name:'')));row.append(button('Recover',()=>{try{let j=destination.value?S.jobs().find(j=>j.id===destination.value):S.create({name:'Recovered '+(name||names[rec.key]),customer:''});S.recover(rec.key,j.id,name);S.switchJob(j.id);render();toast('Recovered into '+j.name);row.querySelector('button').disabled=true;}catch(e){toast(e.message);}}));content.append(row);}}content.append(button('Hide reminder (originals retained)',()=>{S.setItem('fgt2:recovery-dismissed','true');close();render();}));}
 function theme(){const light=document.documentElement.dataset.theme!=='light';document.documentElement.dataset.theme=light?'light':'dark';S.setItem('fgt-theme',JSON.stringify(light?'light':'dark'));}
 document.documentElement.dataset.theme=S.readRaw('fgt-theme','dark');$('themeButton').onclick=theme;
 const actions={home:()=>window.scrollTo({top:0,behavior:'smooth'}),jobs,settings,backup,recover};document.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>actions[b.dataset.action]());
 $('spinFan').onclick=()=>{document.querySelector('.fan-art').classList.add('fast');clearTimeout(window.fanTimer);window.fanTimer=setTimeout(()=>document.querySelector('.fan-art').classList.remove('fast'),7000);};
 async function offlineState(){if(!navigator.onLine){$('offlineState').textContent='Offline · on this device';return;}try{if(!('serviceWorker'in navigator)){throw Error('unavailable');}const reg=await navigator.serviceWorker.register('sw.js');if(reg.active){$('offlineState').textContent='Offline pack installed';$('offlineState').classList.add('ready');}else{$('offlineState').textContent='Preparing offline pack';navigator.serviceWorker.ready.then(()=>{$('offlineState').textContent='Offline pack installed';$('offlineState').classList.add('ready');});}}catch(e){$('offlineState').textContent='Offline pack unavailable';}}
 window.addEventListener('online',offlineState);window.addEventListener('offline',offlineState);window.addEventListener('storage',render);render();offlineState();if(location.hash==='#jobs'||toolAction==='jobs')jobs();else if((location.hash==='#edit-job'||toolAction==='edit-job')&&S.current())edit(S.current());else if(toolAction==='name-draft')edit(S.current());else if(location.hash==='#new-job'||toolAction==='new-job')edit();
 window.addEventListener('pageshow',e=>{if(e.persisted)render();});
})();
