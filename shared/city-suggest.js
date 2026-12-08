/* 2025 U.S. Census Gazetteer, National Places. Runs locally; input is never sent to a geocoder. */
(function(root){
  const file=new URL('us-places.json',document.currentScript.src);
  const key=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  let request;
  const load=()=>request??=(fetch(file).then(r=>{if(!r.ok)throw Error('Offline city list unavailable');return r.json();}).then(rows=>rows.map(([city,state,inc])=>({city,state,inc,id:key(city)}))).catch(e=>{request=null;throw e;}));
  root.FGCitySuggest=(input,state)=>{
    const label=input.parentElement,field=document.createElement('div'),box=document.createElement('div'),optionsId='fgt-city-options';
    label.before(field);field.append(label);
    field.classList.add('city-field');
    box.className='city-options';box.id=optionsId;box.setAttribute('role','listbox');box.setAttribute('aria-label','City suggestions');box.hidden=true;
    field.append(box);if(!input.autocomplete)input.autocomplete='address-level2';input.setAttribute('role','combobox');input.setAttribute('aria-autocomplete','list');input.setAttribute('aria-controls',optionsId);input.setAttribute('aria-expanded','false');
    let generation=0,list=[],selected=-1;
    function close(){generation++;list=[];selected=-1;box.hidden=true;input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');box.replaceChildren();}
    function choose(item){
      input.value=item.city;state.value=item.state;close();
      input.dispatchEvent(new Event('change',{bubbles:true}));
      state.dispatchEvent(new Event('change',{bubbles:true}));
    }
    function highlight(i){
      selected=i;[...box.children].forEach((b,k)=>b.setAttribute('aria-selected',String(k===i)));
      if(i>=0)input.setAttribute('aria-activedescendant',optionsId+'-'+i);
    }
    async function suggest(){
      const [typed,rawState]=input.value.split(',',2),query=key(typed.trim()),region=(rawState||state.value).trim().toUpperCase(),token=++generation;
      if(query.length<2){close();return;}
      try {
        const rows=await load();
        if(token!==generation||document.activeElement!==input||!input.isConnected)return;
        list=rows.filter(x=>x.id.startsWith(query)).sort((a,b)=>{
          const score=x=>(x.id===query?16:0)+(x.state===region?12:0)+(x.inc?2:0);
          return score(b)-score(a)||a.city.localeCompare(b.city)||a.state.localeCompare(b.state);
        }).slice(0,7);
        if(!list.length){close();return;}
        selected=-1;box.replaceChildren();
        list.forEach((item,i)=>{
          const b=document.createElement('button');b.type='button';b.setAttribute('role','option');b.setAttribute('aria-selected','false');b.tabIndex=-1;b.id=optionsId+'-'+i;
          b.textContent=item.city+', '+item.state;
          b.addEventListener('mousedown',e=>e.preventDefault());
          b.addEventListener('click',()=>choose(item));
          box.append(b);
        });
        box.hidden=false;input.setAttribute('aria-expanded','true');input.removeAttribute('aria-activedescendant');
      }catch{if(token===generation)close();}
    }
    input.addEventListener('input',suggest);
    input.addEventListener('focus',suggest);
    input.addEventListener('keydown',e=>{
      if(box.hidden)return;
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();highlight(selected<0?(e.key==='ArrowDown'?0:list.length-1):(selected+(e.key==='ArrowDown'?1:list.length-1))%list.length);}
      else if(e.key==='Enter'&&selected>=0){e.preventDefault();choose(list[selected]);}
      else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}
      else if(e.key==='Tab')close();
    });
    field.addEventListener('focusout',()=>setTimeout(()=>{if(!field.contains(document.activeElement))close();},120));
    load().catch(()=>{});
  };
})(window);
