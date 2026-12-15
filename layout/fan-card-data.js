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
 function matching(store,plan){
  if(!store||!plan||plan.readOnly||!plan.storeJobId||typeof plan.job!=='string'||plan.planId!==plan.job)return null;
  if(store.current()?.id!==plan.storeJobId)return null;
  const state=JSON.parse(store.getItem('fanlayout.v1')||'null');
  if(state?.current!==plan.planId)return null;
  const fans=state.jobs?.[plan.planId]?.fans;
  return Array.isArray(fans)?{state,fans}:null;
 }
 function read(fan){
  if(!fan)return null;
  const s=fan.steel??{};
  return clean({notes:fan.notes??'',steel:{truss:s.truss??null,unit:s.unit??(s.truss?'ft':'in'),mount:s.mount??''}});
 }
 function readSaved(store,plan,id){
  if(id==null)return null;
  try{return read(matching(store,plan)?.fans.find(f=>f.id===id));}catch{return null;}
 }
 function save(store,plan,id,edit,expected){
  if(id==null||!clean(edit))return false;
  try{
   const match=matching(store,plan);
   const f=match?.fans.find(f=>f.id===id);
   if(expected!==undefined&&(!clean(expected)||JSON.stringify(read(f))!==JSON.stringify(clean(expected))))return false;
   if(!apply(f,edit))return false;
   store.setItem('fanlayout.v1',JSON.stringify(match.state));return true;
  }catch{return false;}
 }
 root.FG3DFanCard={apply,clean,readSaved,save};
})(globalThis);
