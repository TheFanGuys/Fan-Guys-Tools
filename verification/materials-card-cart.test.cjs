const {readFileSync}=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),test=require('node:test'),path=require('node:path');
const root=path.join(__dirname,'..'), Babel=require(root+'/shared/vendor/babel.min.js');
const html=readFileSync(root+'/materials/index.html','utf8');
const React={createElement:(type,props,...children)=>({type,props,children}),useState(){},useEffect(){},useCallback(){}};
const ctx={window:{},document:{getElementById:()=>({})},React,ReactDOM:{createRoot:()=>({render(){}})}};
vm.createContext(ctx);
const inline=html.match(/<script type="text\/babel">([\s\S]*?)<\/script>/)[1];
vm.runInContext(Babel.transform(inline,{presets:['react']}).code,ctx);
const {CardCartControl,adjustMaterialQuantity}=ctx;
test('shelf buttons add repeatedly, remove one, and return to Add at zero',()=>{
 const key='4 in. square flat blank steel cover';
 let q={};
 const onAdjust=(k,d)=>q=adjustMaterialQuantity(q,k,d);
 const render=()=>CardCartControl({item:{name:key,countUnit:'cover'},cartKey:key,quantities:q,onAdjust});
 assert.equal(render().type,'button');render().props.onClick();
 render().children[2].props.onClick();render().children[2].props.onClick();
 assert.equal(q[key],3);assert.equal(render().children[1].children[0],'3 covers');
 render().children[0].props.onClick();assert.equal(q[key],2);
 render().children[0].props.onClick();render().children[0].props.onClick();
 assert.equal(q[key],0);assert.equal(render().children[0],'Add to job cart');
 onAdjust(key,-1);assert.equal(q[key],0);
});
test('cart adjustment preserves exact variants and new/refurbished separation',()=>{
 const q={'7/8 in. step bit':4,'1/2 in. step bit':1,'QO220':2,'Refurbished QO220':3};
 const updated=adjustMaterialQuantity(q,'Refurbished QO220',-1);
 assert.equal(updated['QO220'],2);assert.equal(updated['Refurbished QO220'],2);
 assert.equal(adjustMaterialQuantity(updated,'1/2 in. step bit',-1)['7/8 in. step bit'],4);
 assert.equal(q['Refurbished QO220'],3);
});
test('shelf controls retain feet and packs and follow box-clip nut behavior',()=>{
 const buttons=Cart=>Cart.children[1].children[0];
 assert.equal(buttons(CardCartControl({item:{name:'SOOW',byFt:true},cartKey:'SOOW',quantities:{SOOW:23}})),'23 ft');
 assert.equal(buttons(CardCartControl({item:{name:'Screws',pack:25},cartKey:'Screws',quantities:{Screws:2}})),'2 packs');
 const clip='Caddy Box Clip M24S',nut='1/4" Nut';
 assert.equal(adjustMaterialQuantity({[clip]:3,[nut]:3},clip,-1)[nut],2);
 assert.equal(adjustMaterialQuantity({[clip]:3,[nut]:8},clip,-1)[nut],8);
});
