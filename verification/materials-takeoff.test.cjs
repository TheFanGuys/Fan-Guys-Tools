const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),test=require('node:test'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const Babel=require(root+'/shared/vendor/babel.min.js');
const html=fs.readFileSync(root+'/materials/index.html','utf8');
const doc={currentScript:null,getElementById:()=>({})};
const ctx={window:{},document:doc,React:{createElement:()=>({}),useState(){},useEffect(){},useCallback(){}},ReactDOM:{createRoot:()=>({render(){}})}};
vm.createContext(ctx);
for(const f of ['material-photos.js','job-handoff.js'])vm.runInContext(fs.readFileSync(root+'/shared/'+f,'utf8'),ctx);
vm.runInContext(Babel.transform(html.match(/<script type="text\/babel">([\s\S]*?)<\/script>/)[1],{presets:['react']}).code,ctx);
const js=x=>vm.runInContext(x,ctx);
const plain=x=>JSON.parse(JSON.stringify(x));
const survey={emt:'1/2" EMT',conduit:111,emt2:'3/4" EMT',conduit2:40,fa:1201,faType:"12/2",faRoll:"1,000 ft",data:450,dataType:'Cat6',dataRoll:'500 ft',power:502,powerGauge:'12',powerColors:['Black','Red'],box:4,plate:6};
ctx.survey=survey;
const getLines='window.FGSurveyTakeoff.takeoff(survey).items';
test('takeoff totals independent EMT sizes, cable stock, and each selected THHN color',()=>{
 const lines=plain(js(getLines));assert.deepEqual(lines.map(l=>l.qty),[12,4,2,1,2,2,4,6]);
 const rows=plain(js('surveyCartRows({},'+getLines+')'));
 assert(rows.every(r=>r.name&&!r.existing));assert(rows.some(r=>r.quantity==='2 reels · 2,000 ft'));assert(rows.some(r=>/black/i.test(r.name)));assert(rows.some(r=>/\bred\b/i.test(r.name)));
});
test('short on-hand quantity and saved carts are not duplicated on import',()=>{
 const rows=plain(js('surveyCartRows({},'+getLines+')'));
 ctx.seed={[rows[0].name]:1,[rows.at(-1).name]:8,'Manual entry':5};
 const cart=plain(js('applySurveyCart(seed,'+getLines+')'));
 assert.equal(cart[rows[0].name],1);assert.equal(cart[rows.at(-1).name],8);assert.equal(cart['Manual entry'],5);
 ctx.cart=cart;assert.deepEqual(plain(js('applySurveyCart(cart,'+getLines+')')),cart);
});
test('unselected cable and conductor specifications are not inferred',()=>{
 const r=plain(js('window.FGSurveyTakeoff.takeoff({fa:25,data:150,power:40})'));
 assert.equal(r.items.length,0);assert.equal(r.review.length,3);
});
test('real assets for nuts, tape, drills, blades and breaker are cached',()=>{
 const photos=js('window.FGMaterialPhotos');const sw=fs.readFileSync(root+'/sw.js','utf8');
 for(const k of ['150015','180159','6132-BA-10','48-89-2309','DWDRSD11/16','48-39-0631','BAB3030H','52C1-50R']){
  const url=photos[k]||js('window.FGNonStorePartRefs['+JSON.stringify(k)+'].image');const rel=url.replace(/^\.\.\//,'');
  assert(fs.statSync(root+'/'+rel).size>100);assert(sw.includes('./'+rel));
 }
});
test('box and plate are distinct browse rows; historical set retained',()=>{
 const list=plain(js('visibleMaterials(MATERIALS.find(g=>g.category==="Boxes & Covers"),"cards",false,{},"")'));
 assert.deepEqual(list.map(r=>r.countUnit),["box","cover"]);
 assert.equal(js('lists("Boxes & Covers").filter(o=>o.boxSet).length'),1);
});
test('fire alarm covers the requested sizes; exact blade lengths are distinct',()=>{
 assert.deepEqual(plain(js('configPick(configured.get("Fire Alarm Cable · 2 Conductor"),{}).fields[0].values')),["18/2","16/2","14/2","12/2"]);
 assert.deepEqual(plain(js('configPick(configured.get("Milwaukee Portable Band Saw Blades"),{}).fields[0].values')),['27"','30 9/16"','32 7/8"','35 3/8"','44 7/8"']);
});
test('Gold titanium card covers 29 sizes with a separate exact reference per diameter',()=>{
 const g=plain(js('configured.get("Milwaukee Gold Titanium Drill Bits").options'));
 assert.equal(g.length,29);
 assert.equal(g[0].attrs.dia,'1/16"');assert.equal(g[0].references[0].mpn,'48-89-4601');
 assert.equal(g.at(-1).attrs.dia,'1/2"');assert.equal(g.at(-1).references[0].mpn,'48-89-4629');
 assert.equal(new Set(g.map(o=>o.references[0].mpn)).size,29);
 assert(g.every(o=>js('!!window.FGMaterialPhotos['+JSON.stringify(o.references[0].mpn)+']')));
 assert.equal(js('visibleMaterials(MATERIALS.find(g=>g.category==="Bits & Blades"),"cards",false,{},"48-89-4601")[0].name'),'Milwaukee Gold Titanium Drill Bits');
});
test('Unibits offer exactly three ranges, each with a photo and matching manufacturer references',()=>{
 const opts=plain(js('configured.get("Unibits / Step Drill Bits").options'));
 assert.deepEqual(opts.map(o=>o.attrs.dia),['1/2"','7/8"','1 1/8"']);
 assert.deepEqual(opts.map(o=>o.references[0].mpn),['48-89-9201','48-89-9244','48-89-9249']);
 assert.match(opts[0].note,/Black oxide/);
 assert.match(opts[2].note,/Two hole sizes/);
 assert.equal(js('visibleMaterials(MATERIALS.find(g=>g.category==="Bits & Blades"),"cards",false,{},"48-89-9203").length'),0);
 assert.match(js(`buildText('Job','Address',{'Step Drill Bit #3 · 1/4"–3/4"':2},[])`),/Step Drill Bit #3/);
 assert(opts.every(o=>o.references.some(r=>js('!!window.FGMaterialPhotos['+JSON.stringify(r.mpn)+']'))));
 assert.equal(js('visibleMaterials(MATERIALS.find(g=>g.category==="Bits & Blades"),"cards",false,{},"unibits")[0].name'),'Unibits / Step Drill Bits');
});
test('Single-phase breakers offer 20 or 30 A across verified mounting styles and families',()=>{
 const opts=plain(js('configured.get("Single-phase 2-pole breakers").options'));
 assert.equal(opts.length,20);
 assert.equal(new Set(opts.map(o=>o.mpn)).size,20);
 assert(opts.every(o=>o.twoPole&&o.spec.includes("2-pole")&&o.spec.includes("240 V")));
 const find=(mount,amps,family)=>js('configPick(configured.get("Single-phase 2-pole breakers"),'+JSON.stringify({mount,amps,family})+').option.mpn');
 assert.equal(find('Bolt-on','30 A','Siemens BL'),'B230');
 assert.equal(find('Plug-on (push-on)','20 A','GE / ABB Q-Line THQL'),'THQL2120');
 assert.equal(find('Bolt-on','30 A','Square D QOB'),'QOB230');
 assert.equal(find('Plug-on (push-on)','30 A','Eaton / Cutler-Hammer BR'),'BR230');
 assert(opts.every(o=>js('!!window.FGRefurbSources['+JSON.stringify(o.mpn)+']')));
 assert.equal(js('visibleMaterials(MATERIALS.find(g=>g.category===TWO_POLE),"cards",false,{},"BR230")[0].name'),'Single-phase 2-pole breakers');
 assert.equal(js('aisles.find(o=>o.id==="breakers").groups.includes(TWO_POLE)'),true);
});
test('Pan-head machine screws browse with bolts and keep existing cart keys',()=>{
 const card="1/4-20 Phillips Pan-Head Machine Screws";
 ctx.savedMachine='1/4"-20 × 1/2" Phillips pan-head machine screw';
 assert.equal(js('configured.get('+JSON.stringify(card)+').category'),'Bolts, Nuts & Washers');
 assert.equal(js('visibleMaterials(MATERIALS.find(g=>g.category==="Bolts, Nuts & Washers"),"cards",false,{},"3312")[0].name'),card);
 assert.equal(js('visibleMaterials(MATERIALS.find(g=>g.category==="Fasteners & Anchors"),"cards",false,{},"3312").length'),0);
 assert.match(js('buildText("Job","Address",{[savedMachine]:3},[])'),/BOLTS, NUTS & WASHERS[^]*3 pieces[^]*Phillips pan-head/);
});

test('seven Grade 8 flat washer sizes share one card and use specific counter references',()=>{
 const config=plain(js('configured.get("Grade 8 SAE Flat Washers")'));
 assert.deepEqual(config.options.map(o=>o.attrs.dia),['1/4"','5/16"','3/8"','7/16"','1/2"','5/8"','3/4"']);
 assert(config.options.every(o=>o.countUnit==='washer'&&o.references[0].mpn&&o.references[0].url.startsWith('https://industrialassortments.com/')));
 assert.equal(new Set(config.options.map(o=>o.references[0].mpn)).size,7);
 assert.equal(config.options[2].name,'3/8" hardened washer (SAE)');
 assert.equal(config.options[4].name,'1/2" hardened washer (SAE)');
 assert.equal(config.options[4].references[0].mpn,'T12FWYZ8');
 assert.equal(config.prefs.dia,'1/2"');
 const section='MATERIALS.find(g=>g.category==="Grade 8 Hardware")';
 const visible=plain(js('visibleMaterials('+section+',"cards",false,{},"")'));
 assert.equal(visible.filter(r=>/washer/i.test(typeof r==='string'?r:r.name)).length,1);
 assert.equal(plain(js('visibleMaterials('+section+',"cards",false,{},"T34FWYZ8")')).length,1);
 assert.equal(plain(js('visibleMaterials('+section+',"cards",true,{"1/2\\" hardened washer (SAE)":4},"")'))[0].name,'1/2" hardened washer (SAE)');
 const picture=config.options[4].references[0].image.replace(/^\.\.\//,'');
 assert(fs.statSync(root+'/'+picture).size>100);
 assert(fs.readFileSync(root+'/sw.js','utf8').includes('./'+picture));
});

test('all six aisle images share the shelf format; exact product assets stay distinct',()=>{
 const source=fs.readFileSync(root+'/materials/index.html','utf8');
 const css=fs.readFileSync(root+'/review-style/supply-house-v3.css','utf8');
 const sw=fs.readFileSync(root+'/sw.js','utf8');
 const bays=plain(js('aisles.map(a=>a.art)'));
 assert.equal(bays.length,6);
 for(const key of bays){
  const asset='review-style/field-art/bin-'+key+'.webp';
  assert(fs.statSync(root+'/'+asset).size>100);
  assert(sw.includes('./'+asset));
 }
 assert(source.includes('src={"../review-style/field-art/bin-"+a.art+".webp"}'));
 assert(source.includes('src={realBreaker} alt="Eaton BAB3030H'));
 assert(source.includes('../review-style/supply-house-v3.css'));
 assert(sw.includes('./review-style/supply-house-v3.css'));
 assert.match(css,/\.bin-face>img\{[^}]*padding:0;[^}]*object-fit:cover/);
 assert.match(css,/\.bin-breakers \.bin-face>img,\.bin-bits \.bin-face>img\{transform:scale\(1\.42\)/);
 assert(!/\.bin-(?:breakers|bits) \.bin-face[^{}]*\{[^{}]*object-fit:contain/.test(css));
});
