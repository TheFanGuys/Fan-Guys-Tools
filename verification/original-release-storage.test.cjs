const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),test=require('node:test'),crypto=require('node:crypto');
const deps=process.env.FGT_INDEXEDDB_TEST_LIB||'./vendor/fake-indexeddb';
const {IDBFactory}=require(deps);
const storage=fs.readFileSync(path.join(__dirname,'../shared/store.js'),'utf8');
const app='/Fan-Guys-Tools/';
const job={id:'field-job',name:'Existing warehouse'};
const cart={quantities:{'1/2" EMT':4},customs:[]};
const original=()=>new Map([
 ['fgt-jobs',JSON.stringify([job])],['fgt-current',JSON.stringify(job.id)],
 ['fgt2:field-job:fg_materials_autosave_v1',JSON.stringify(cart)],
 ['fgt2:field-job:fanlayout.v1',JSON.stringify({current:'Plan',jobs:{Plan:{fans:[{id:'f',photos:[{id:'pic'}]}]}}})],
 ['fgt-last-tool','materials'],['v2:fgt-jobs','untouched separate app']
]);
function load(data,indexedDB,route='',search=''){
 const window={localStorage:{get length(){return data.size},key:i=>[...data.keys()][i],getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)},addEventListener(){},dispatchEvent(){}};
 const ctx={window,indexedDB,crypto:{randomUUID:crypto.randomUUID},URLSearchParams,CustomEvent:class{},location:{pathname:app+route,search}};vm.createContext(ctx);vm.runInContext(storage,ctx);return window.FGTStore;
}
const photo='data:image/jpeg;base64,YQ==',standalone='fgt-materials-standalone-v1',material='fg_materials_autosave_v1';
test('Materials starts a standalone list with no project folder',()=>{
 const data=new Map(),idb=new IDBFactory(),store=load(data,idb,'materials/');
 assert.equal(store.standaloneMaterials,true);assert.equal(store.jobs().length,0);
 store.setItem(material,JSON.stringify(cart));assert.equal(data.get(standalone),JSON.stringify(cart));assert.equal(data.has('fgt-jobs'),false);
 assert.equal(load(data,idb,'materials/').getItem(material),JSON.stringify(cart));
});
test('Standalone list does not change chosen project or its Materials quantities',()=>{
 const data=original(),idb=new IDBFactory();const anonymous=load(data,idb,'materials/','?standalone=1');
 assert.equal(anonymous.standaloneMaterials,true);
 anonymous.setItem(material,JSON.stringify({quantities:{'3/4" EMT':9}}));
 const project=load(data,idb,'materials/');assert.equal(project.current().id,job.id);assert.equal(project.standaloneMaterials,false);assert.equal(project.getItem(material),JSON.stringify(cart));
});
test('Full backup and restore round trip preserves original projects, photos, preferences and standalone list',async()=>{
 const db=new IDBFactory(),data=original();data.set(standalone,JSON.stringify({quantities:{'3/4" EMT':9}}));
 const home=load(data,db);
 assert.equal(home.releaseNamespace,'');assert.equal(home.photoDatabase,'fanlayout_photos');
 await home.restore({app:'Fan Guys Tools',version:2,data:{},photos:{pic:photo}});
 const packet=JSON.parse(JSON.stringify(await home.backup()));
 assert.equal(packet.photos.pic,photo);assert.equal(packet.data['fgt-last-tool'],'materials');assert.ok(packet.data[standalone]);assert.ok(!packet.data['v2:fgt-jobs']);
 const dstData=new Map([['fgt-jobs',JSON.stringify([{id:'unrelated',name:'Keep this job'}])]]);
 const dst=load(dstData,new IDBFactory());await dst.restore(packet);
 const reread=JSON.parse(JSON.stringify(await dst.backup()));
 assert.equal(reread.photos.pic,photo);assert.equal(reread.data[standalone],packet.data[standalone]);
 assert.equal(dst.current().id,job.id);assert.equal(dst.jobs().length,2);assert.equal(dst.getFor(job.id,material).quantities['1/2" EMT'],4);
});
test('A backup missing a referenced photo is blocked without overwriting saved data',async()=>{
 const data=original(),db=new IDBFactory(),home=load(data,db);
 await assert.rejects(home.backup(),/photo.*missing/i);
 const before=new Map(data);
 await assert.rejects(home.restore({app:'Fan Guys Tools',version:2,data:{'fgt2:field-job:fanlayout.v1':data.get('fgt2:field-job:fanlayout.v1')},photos:{}}),/photo/i);
 assert.deepEqual(data,before);
});
