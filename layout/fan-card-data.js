/* One field format for Layout 3D, 2D notes, and the Steel Punch List. */
(function(root){
 'use strict';
 function clean(edit){
  const s=edit?.steel;
  if(typeof edit?.notes!=='string'||edit.notes.length>4000||!s||
     !(s.truss===null||Number.isInteger(s.truss)&&s.truss>0&&s.truss<=96000)||
     !['ft','in'].includes(s.unit)||!['','truss','center'].includes(s.mount))return null;
  return {notes:edit.notes,steel:{truss:s.truss,unit:s.unit,mount:s.mount}};
 }
 function apply(fan,edit){
  const v=clean(edit);if(!fan||!v)return false;
  fan.notes=v.notes;fan.steel=v.steel;return true;
 }
 function save(store,plan,id,edit){
  if(!store||!plan||plan.readOnly||!plan.storeJobId||typeof plan.job!=='string'||plan.planId!==plan.job||!clean(edit))return false;
  try{
   if(store.current()?.id!==plan.storeJobId)return false;
   const state=JSON.parse(store.getItem('fanlayout.v1')||'null');
   if(state?.current!==plan.job)return false;
   const f=state.jobs?.[plan.job]?.fans?.find(f=>f.id===id);
   if(!apply(f,edit))return false;
   store.setItem('fanlayout.v1',JSON.stringify(state));return true;
  }catch{return false;}
 }
 root.FG3DFanCard={apply,clean,save};
})(globalThis);
