/* Presentation helpers; no job storage or calculator edits. */
(function(){
 const ids={survey:'survey',estimate:'estimate',layout:'layout',materials:'materials',tech:'tech',safety:'safety'};
 const addNav=()=>{
   for(const a of document.querySelectorAll('.workspace-nav>a')){
     let pathname;try{pathname=new URL(a.href).pathname}catch{continue}
     const k=Object.keys(ids).find(x=>pathname.endsWith('/'+x+'/'));
     if(!k||a.querySelector('.fg-nav-icon'))continue;
     const im=document.createElement('img');im.alt='';im.className='fg-nav-icon';im.src='../review-style/field-art/'+k+'.svg';im.setAttribute('aria-hidden','true');
     a.prepend(im);
   }
 };
 function applyHome(){
   const text=(id,fn)=>{
     const n=document.getElementById(id);if(!n)return;
     const clean=()=>{const first=n.firstChild;if(!first||first.nodeType!==3)return;const s=fn(first.nodeValue);if(s!==first.nodeValue)first.nodeValue=s;if(id==='heroResume'&&n.lastElementChild&&n.lastElementChild.textContent!=='→')n.lastElementChild.textContent='→'};
     new MutationObserver(clean).observe(n,{subtree:true,childList:true,characterData:true});clean();
   };
   text('heroResume',s=>s==='Resume project'?'Open survey':s==='Start a project'?'New project':s);
   text('projectName',s=>s==='Your next job starts here.'?'No project selected':s);
   text('projectAddress',s=>s.startsWith('Create a project to keep')?'Create a project to save the survey, estimate, plan and materials list together.':s);
 }
 function init(){
   if(document.body.dataset.fgPreview==='home'){applyHome();return}
   addNav();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
