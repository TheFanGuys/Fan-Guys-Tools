(function(){
 const script=document.currentScript;const base=new URL('../',script?script.src:location.href);const tool=location.pathname.split('/').filter(Boolean).slice(-1)[0]==='index.html'?location.pathname.split('/').filter(Boolean).slice(-2)[0]:location.pathname.split('/').filter(Boolean).slice(-1)[0];
 const names={tech:'Tech Pro',layout:'Fan Layout',survey:'Site survey',materials:'Materials',estimate:'Job estimate',safety:'Safety Center'};
 function init(){
  if(!names[tool])return;
  document.body.dataset.tool=tool;const standalone=tool==='materials'&&FGTStore.standaloneMaterials;const j=standalone?null:FGTStore.current();
  const header=document.createElement('header');header.className='workspace-header';
  const back=document.createElement('a');back.href=base.href;back.className='workspace-back';back.textContent='‹ Job';back.setAttribute('aria-label','Back to current job');
  const title=document.createElement('div');title.className='workspace-title';const small=document.createElement('small');small.textContent=names[tool];const strong=document.createElement('strong');strong.textContent=j?j.name:standalone?'Standalone list':'Workspace';title.append(small,strong);
  const meta=document.createElement('small');meta.className='job-meta';
  if(j){meta.textContent=[j.customer,window.FGT?.jobAddress(j)].filter(Boolean).join(' · ');meta.title=meta.textContent;if(meta.textContent)title.append(meta);
   if(tool!=='tech'&&tool!=='safety'&&!location.hash.startsWith('#v='))try{FGTStore.setItem('fgt2:'+j.id+':last-tool',JSON.stringify(tool));}catch{}
  }
  const edit=document.createElement('a');edit.className='job-edit';const returnable=['layout','survey','materials'].includes(tool);edit.href=base.href+(returnable?'#'+tool+(j?'-edit-job':'-new-job'):(j?'#edit-job':'#new-job'));edit.textContent=j?'Edit job':standalone?'Choose project':'New job';if(standalone)edit.href=base.href+'#materials-jobs';
  const status=document.createElement('span');status.id='workspace-status';status.textContent='On device';status.title='Your job records are stored on this device';
  const theme=document.createElement('button');theme.type='button';theme.className='workspace-theme';theme.textContent='◐';theme.setAttribute('aria-label','Toggle daylight theme');theme.onclick=()=>{let light=document.documentElement.dataset.theme!=='light';document.documentElement.dataset.theme=light?'light':'dark';document.body.classList.toggle('light',light);FGTStore.setItem('fgt-theme',JSON.stringify(light?'light':'dark'));window.dispatchEvent(new CustomEvent('fgt-theme-change',{detail:light?'light':'dark'}));};
  if(tool==='safety'){
    edit.textContent='Switch jobs';edit.href='#jobs';edit.onclick=e=>{e.preventDefault();window.dispatchEvent(new Event('safety-projects'))};
    header.append(back,title,edit,theme);
  }else header.append(back,title,edit,status,theme);document.body.prepend(header);
  let light=FGTStore.readRaw('fgt-theme','dark')==='light';document.documentElement.dataset.theme=light?'light':'dark';document.body.classList.toggle('light',light);
  const nav=document.createElement('nav');nav.className='workspace-nav';nav.setAttribute('aria-label','Job tools');Object.entries(names).forEach(([id,name])=>{const a=document.createElement('a');a.href=new URL(id+'/',base).href;a.textContent=id==='survey'?'Survey':id==='estimate'?'Estimate':id==='layout'?'Layout':id==='materials'?'Materials':id==='safety'?'Safety':'Tech Pro';if(id===tool)a.setAttribute('aria-current','page');nav.append(a);});document.body.append(nav);
  if(tool==='survey'&&(!j||j.placeholder||(j.name==='Untitled job'&&!j.customer&&!j.city&&!j.street))){
    const gate=document.createElement('dialog');gate.className='workspace-project-gate';gate.setAttribute('aria-labelledby','job-gate-title');
    const h=document.createElement('h2');h.id='job-gate-title';h.textContent='Create a project folder?';
    const msg=document.createElement('p');msg.textContent=tool==='survey'?'Save this survey with the right layout and materials.':'Save this materials list with the right job.';
    const row=document.createElement('div');
    for(const [label,hash] of [['Create project',j?'#'+tool+'-name-draft':'#'+tool+'-new-job'],['Choose existing','#'+tool+'-jobs'],['Back to workspace','']]){
      const a=document.createElement('a');a.href=base.href+hash;a.textContent=label;row.append(a);
    }
    gate.append(h,msg,row);gate.addEventListener('cancel',e=>{e.preventDefault();location.assign(base.href);});document.body.append(gate);gate.showModal();
  }
  if(tool==='estimate'&&!document.getElementById('sched-edit')){const scope=document.getElementById('install-pills')?.closest('.section'),fans=document.getElementById('fan-grid')?.closest('.section'),app=document.getElementById('app');if(app&&fans)app.prepend(fans);if(app&&scope)app.prepend(scope);}
  window.addEventListener('fgt-save',e=>{status.textContent=e.detail.ok?'Saved on device':'Save failed';status.classList.toggle('failed',!e.detail.ok);if(!e.detail.ok)alert(e.detail.message);});
  // Hide a second layout-level project list: the workspace owns project identity.
  if(tool==='layout'){const btn=document.getElementById('mJobs');if(btn){btn.onclick=()=>location.assign(base.href+'#layout-jobs');} }
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
 if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register(new URL('sw.js',base)).catch(()=>{}));
})();
