const assert=require('node:assert/strict');
require('../layout/fan-card-data.js');
const kit=globalThis.FG3DFanCard, edit={notes:'Double-check steel',steel:{truss:1192,unit:'ft',mount:'truss'}};
const state={current:'Shop',jobs:{Shop:{fans:[{id:'a',x:2,y:3,dia:'24',volt:'480V'},{id:'b',notes:'Keep'}]},Other:{fans:[{id:'a',notes:'Other job'}]}}};
let json=JSON.stringify(state);
const store={current:()=>({id:'project-1'}),getItem:()=>json,setItem:(k,v)=>{assert.equal(k,'fanlayout.v1');json=v;}};
const plan={job:'Shop',planId:'Shop',storeJobId:'project-1'};
assert.equal(kit.save(store,plan,'a',edit),true);
assert.deepEqual(JSON.parse(json).jobs.Shop.fans[0],{...state.jobs.Shop.fans[0],...edit});
assert.deepEqual(JSON.parse(json).jobs.Other,state.jobs.Other);
assert.deepEqual(JSON.parse(json).jobs.Shop.fans[1],state.jobs.Shop.fans[1]);
for(const bad of [{...plan,readOnly:true},{...plan,storeJobId:'other'},{...plan,planId:'Other'}])
 assert.equal(kit.save(store,bad,'a',edit),false);
assert.equal(kit.save(store,plan,'missing',edit),false);
assert.equal(kit.save({...store,setItem(){throw Error('Quota');}},plan,'a',edit),false);
for(const truss of [-1,0,96001,1.5])assert.equal(kit.clean({...edit,steel:{...edit.steel,truss}}),null);
assert.equal(kit.save(store,plan,'a',{notes:'',steel:{truss:null,unit:'in',mount:''}}),true);
assert.equal(JSON.parse(json).jobs.Shop.fans[0].steel.truss,null);
console.log('3D fan edits: shared schema, scoped storage, read-only, validation, clearing and save failure passed.');
