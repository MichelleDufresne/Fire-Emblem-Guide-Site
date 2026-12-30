import { createCatalog, controlsHTML, listHTML, characterDetails, learnableHTML, portraitFor, allPortraitsEra } from './view.js';

const state={route:'kai',query:'',status:'all',maxRenown:'',playthrough:'first',expanded:new Set(),allLevels:new Set(),detailTabs:new Map(),learningOptions:new Map(),laterPortraits:new Set()};
let catalog,loading;
function load(){
  if(catalog)return Promise.resolve(catalog);
  if(!loading)loading=fetch('./recruitment/data.json?v=1.3.1-framing').then(response=>{if(!response.ok)throw Error('Recruitment data could not be loaded.');return response.json();}).then(data=>catalog=createCatalog(data)).catch(error=>{loading=null;throw error;});
  return loading;
}
export function mountRecruitment(root){
  let disposed=false,controller=new AbortController();
  const topbar=root.closest('main').querySelector('.topbar');
  const measure=()=>{const scale=root.getBoundingClientRect().width/root.offsetWidth||1;root.style.setProperty('--rg-top',topbar.getBoundingClientRect().height/scale+'px');};
  const observer=new ResizeObserver(measure);observer.observe(topbar);observer.observe(root);
  function results(){root.querySelector('.rg-results').innerHTML=listHTML(catalog,state);}
  function draw(){root.innerHTML=controlsHTML(catalog,state)+'<div class="rg-results">'+listHTML(catalog,state)+'</div>';}
  function reset(){Object.assign(state,{query:'',status:'all',maxRenown:'',playthrough:'first'});draw();}
  function redrawDetail(row,attribute,value,learningOnly=false){
    const c=catalog.characters.get(row.dataset.rgCharacter),y=window.scrollY;
    const current=document.activeElement,selection=current?.matches('[data-rg-skill-search]')?[current.selectionStart,current.selectionEnd]:null;
    if(learningOnly)row.querySelector('.rg-learning').outerHTML=learnableHTML(c,catalog,state);
    else row.querySelector('.rg-detail-host').innerHTML=characterDetails(c,catalog,state);
    const focus=[...row.querySelectorAll(`[${attribute}]`)].find(el=>el.getAttribute(attribute)===value);
    focus?.focus({preventScroll:true});if(selection&&focus?.matches('input'))focus.setSelectionRange(...selection);
    window.scrollTo({top:y,behavior:'instant'});
  }
  function updateLearning(target,change,attribute,value){
    const row=target.closest('[data-rg-character]'),id=row.dataset.rgCharacter;
    state.learningOptions.set(id,{...state.learningOptions.get(id),...change});
    redrawDetail(row,attribute,value,true);
  }
  function markEra(scope,era){
    for(const button of scope.querySelectorAll('[data-rg-era]')){
      button.setAttribute('aria-pressed',String(button.dataset.rgEra===era));
    }
  }
  function changePortraits(button){
    const row=button.closest('[data-rg-character]'),later=button.dataset.rgEra==='later';
    const ids=row?[row.dataset.rgCharacter]:catalog.laterIds;
    for(const id of ids){
      if(later)state.laterPortraits.add(id);
      else state.laterPortraits.delete(id);
    }
    // Keep open skill panels, focus and scroll in place, including collapsed rows with cached details.
    for(const entry of row?[row]:root.querySelectorAll('[data-rg-character]')){
      const c=catalog.characters.get(entry.dataset.rgCharacter);
      if(!c.laterPortrait)continue;
      const {era,thumbnail,art,alt}=portraitFor(c,state);
      for(const image of entry.querySelectorAll('.rg-avatar,.rg-profile-art img')){
        const src=image.classList.contains('rg-avatar')?thumbnail:art;
        if(image.getAttribute('src')!==src){image.src=src;image.alt=alt;}
      }
      markEra(entry,era);
    }
    markEra(root.querySelector('.rg-all-portraits'),allPortraitsEra(catalog,state));
  }
  function bind(){
    root.addEventListener('click',event=>{
      const era=event.target.closest('[data-rg-era]');
      if(era){changePortraits(era);return;}
      const detailTab=event.target.closest('[data-rg-detail-tab]');
      if(detailTab){const row=detailTab.closest('[data-rg-character]');state.detailTabs.set(row.dataset.rgCharacter,detailTab.dataset.rgDetailTab);redrawDetail(row,'data-rg-detail-tab',detailTab.dataset.rgDetailTab);return;}
      const skill=event.target.closest('[data-rg-skill]');
      if(skill){const id=skill.closest('[data-rg-character]').dataset.rgCharacter,selected=state.learningOptions.get(id)?.selected;updateLearning(skill,{selected:selected===skill.dataset.rgSkill?null:skill.dataset.rgSkill},'data-rg-skill',skill.dataset.rgSkill);return;}
      const close=event.target.closest('[data-rg-skill-close]');
      if(close){const selected=state.learningOptions.get(close.closest('[data-rg-character]').dataset.rgCharacter)?.selected;updateLearning(close,{selected:null},'data-rg-skill',selected);return;}
      const clear=event.target.closest('[data-rg-skill-reset]');
      if(clear){updateLearning(clear,{query:'',selected:null},'data-rg-skill-search','');return;}
      const route=event.target.closest('[data-rg-route]');
      if(route){state.route=route.dataset.rgRoute;state.status='all';draw();return;}
      if(event.target.closest('[data-rg-reset]'))reset();
      if(event.target.closest('[data-rg-collapse]')){state.expanded.clear();results();}
    },{signal:controller.signal});
    root.addEventListener('input',event=>{
      if(event.target.matches('[data-rg-skill-search]')){updateLearning(event.target,{query:event.target.value,selected:null},'data-rg-skill-search','');return;}
      if(event.target.matches('[data-rg-search]')){state.query=event.target.value;results();}
      if(event.target.matches('[data-rg-renown]')&&event.target.checkValidity()){state.maxRenown=event.target.value;results();}
    },{signal:controller.signal});
    root.addEventListener('change',event=>{
      if(event.target.matches('[data-rg-status]')){state.status=event.target.value;results();}
      if(event.target.matches('[data-rg-playthrough]')){state.playthrough=event.target.value;results();}
      if(event.target.matches('[data-rg-levels]')){
        const id=event.target.dataset.rgLevels;event.target.checked?state.allLevels.add(id):state.allLevels.delete(id);
        const row=event.target.closest('[data-rg-character]'),c=catalog.characters.get(id),y=window.scrollY;
        row.querySelector('.rg-detail-host').innerHTML=characterDetails(c,catalog,state);
        row.querySelector('[data-rg-levels]').focus({preventScroll:true});window.scrollTo({top:y,behavior:'instant'});
      }
    },{signal:controller.signal});
    root.addEventListener('toggle',event=>{
      const row=event.target;if(!row.matches('[data-rg-character]')||!row.isConnected)return;
      const id=row.dataset.rgCharacter;
      if(row.open){state.expanded.add(id);const host=row.querySelector('.rg-detail-host');if(!host.hasChildNodes())host.innerHTML=characterDetails(catalog.characters.get(id),catalog,state);}
      else state.expanded.delete(id);
    },{capture:true,signal:controller.signal});
    root.addEventListener('keydown',event=>{
      const detailTab=event.target.closest('[data-rg-detail-tab]');
      if(detailTab&&['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){
        event.preventDefault();const tabs=[...detailTab.parentElement.querySelectorAll('[data-rg-detail-tab]')],i=tabs.indexOf(detailTab),next=event.key==='Home'?0:event.key==='End'?tabs.length-1:(i+(event.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;
        tabs[next].click();return;
      }
      if(event.key==='Escape'&&event.target.closest('.rg-learning')){
        const row=event.target.closest('[data-rg-character]'),selected=state.learningOptions.get(row.dataset.rgCharacter)?.selected;
        if(selected){event.preventDefault();updateLearning(event.target,{selected:null},'data-rg-skill',selected);}return;
      }
      const tab=event.target.closest('[data-rg-route]');if(!tab||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
      event.preventDefault();const tabs=[...root.querySelectorAll('[data-rg-route]')],i=tabs.indexOf(tab),next=event.key==='Home'?0:event.key==='End'?tabs.length-1:(i+(event.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;
      tabs[next].click();root.querySelector(`[data-rg-route="${state.route}"]`).focus();
    },{signal:controller.signal});
  }
  if(catalog){draw();bind();}
  else{
    root.innerHTML='<div class="rg-loading" role="status">Loading recruitment guide…</div>';
    const start=()=>load().then(()=>{if(!disposed&&root.isConnected){draw();bind();}}).catch(error=>{if(!disposed){root.innerHTML='<div class="rg-loading" role="alert"><p>'+error.message+'</p><button data-rg-retry>Retry</button></div>';root.querySelector('[data-rg-retry]').onclick=start;}});
    start();
  }
  return ()=>{disposed=true;controller.abort();observer.disconnect();};
}
