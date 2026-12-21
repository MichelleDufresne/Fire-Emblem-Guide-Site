import {pageHeader,renderSidebar,markSidebarItem,revealSidebarItem,setHistoryControls,workspaceEvents} from '../shell.js';
import {HOUSES,backup,exportGame,chooseSave,clearProgress,folderControl} from '../games.js';
import {routes,stats,categories,campaignChapters,freshRun,freshState,freshMember,sealFor,combinedGrowth,remainingSeals,validateState} from './model.js';
import {esc,title,portrait,opt,external,valueHTML,factsHTML,statTable,assembleCatalog,classBadge,classSprite,skillsHTML} from './view.js';
import {namedClassColor} from '../features/class-colors.js';
import {growthView,minimumLevel,passRate} from './planner.js';

const events=workspaceEvents();
const db=await fetch(new URL('./catalog.json',import.meta.url)).then(r=>{if(!r.ok)throw Error('Three Houses catalog unavailable');return r.json()});
const characters=new Map(db.characters.map(c=>[c.id,c]));
const jobs=new Map(db.classes.map(c=>[c.id,c]));
const catalog=assembleCatalog(db);
const key='fire-emblem-three-houses-v1';
const pages=['Campaign','Party','Growth plans','Recruitment','Battle maps','Reference'];
const navigation=[['Party','Party'],['Growth plans','Growth plan'],['Battle maps','Map'],['Recruitment','Recruitment'],['Campaign','Campaign'],['Reference','Reference']];
const main=document.querySelector('#game-content'), dialog=document.querySelector('#dialog');
const stored=localStorage.getItem(key);
let state=stored?validateState(JSON.parse(stored),characters,jobs):freshState();
let chapterId='',query='',group='classes',selected='',memberId='',affiliation='',noticeTimer;
const undo=[],redo=[];
const run=()=>state.runs.find(r=>r.id===state.active);
const route=()=>routes[run().route];
const visiblePage=()=>pages.includes(state.page)?state.page:'Campaign';
function save(clear=false){
  localStorage.setItem(key,JSON.stringify(state));
  backup(HOUSES,{journal:state},clear);
}
function replaceJournal(next,clear=false){
  const previous=state;
  state=next;
  try{save(clear)}catch(error){state=previous;throw error}
  undo.length=0;redo.length=0;resetView();render();window.scrollTo(0,0);
  notify(clear?'Three Houses progress cleared.':'Three Houses journal imported.');
}
function mutate(fn){
  const before=JSON.stringify(state);
  fn();
  try {save()} catch(error){state=JSON.parse(before);notify('Could not save this change.');return}
  undo.push(before);if(undo.length>40)undo.shift();redo.length=0;
  render();
}
function move(from,to){
  if(!from.length)return;
  to.push(JSON.stringify(state));state=JSON.parse(from.pop());resetView();save();render();
}
function notify(message){
  const box=document.querySelector('#toast');
  box.textContent=message;box.classList.add('visible');clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>box.classList.remove('visible'),3500);
}
function resetView(){chapterId='';selected='';memberId='';affiliation='';query=''}
function go(page){
  if(page===visiblePage())return;
  resetView();state.page=page;save();render();window.scrollTo(0,0);
}
function routeBadge(theme){
  return '<span class="route-badge" style="--route-color:'+theme.color+'">'+esc(theme.house)+'</span>';
}
function render(){
  const r=run(),theme=route();
  const scroll=renderSidebar(navigation,visiblePage(),
    `<div class="nav-label">Playthroughs<button data-new-run aria-label="New playthrough">New</button></div>${state.runs.map(s=>`<button class="th-slot" data-run="${esc(s.id)}" style="--route-color:${routes[s.route].color}">${portrait(characters.get(routes[s.route].leader))}<span>${esc(s.name)}<small>${routeBadge(routes[s.route])}</small></span></button>`).join('')}`,
    `<button data-export>Export</button><button data-import>Import</button><button data-clear-progress>Clear progress</button>${folderControl(HOUSES)}`);
  const slot=scroll.querySelector(`[data-run="${CSS.escape(r.id)}"]`);
  if(!slot.classList.contains('active')){markSidebarItem(slot);revealSidebarItem(slot)}
  setHistoryControls({undo:undo.length,redo:redo.length});
  main.innerHTML=pageHeader(navigation.find(([page])=>page===visiblePage())[1],visiblePage(),routeBadge(theme)+' '+esc(r.name),'<button class="btn" data-new-run>New playthrough</button>')+'<section class="th-screen" id="th-body" data-house-page="'+visiblePage()+'"></section>';
  renderBody();
}
function renderBody(){
  const body=document.querySelector('#th-body');
  const draw={'Campaign':campaign,'Party':party,'Growth plans':growth,'Recruitment':recruitment,'Battle maps':()=>library(true),'Reference':()=>library(false)};
  body.innerHTML=draw[visiblePage()]();
}

function growth(){
  memberId=Object.hasOwn(run().party,memberId)?memberId:Object.keys(run().party)[0]||'';
  return growthView(run(),characters.get(memberId),jobs);
}
function modal(label,body){
  dialog.className='th-modal';
  dialog.innerHTML=`<div class="th-panel-title"><h2>${esc(label)}</h2><button class="btn small" data-close aria-label="Close">×</button></div>${body}`;
  dialog.showModal();
}
function updateExam(){
  const out=document.querySelector('#th-pass');
  if(!out)return;
  const a=document.querySelector('#th-short'),b=document.querySelector('#th-luck');
  if(!a.value||!b.value||!a.validity.valid||!b.validity.valid){out.textContent='';return}
  const value=passRate(jobs.get(document.querySelector('#th-step').elements.job.value),Number(a.value),Number(b.value));
  out.textContent=value+'%'+(value<30?' · Below exam minimum':'');
}
function toggle(list,id){const index=list.indexOf(id);if(index===-1)list.push(id);else list.splice(index,1)}
events.on(document,'click',event=>{
  const el=event.target.closest('button');
  if(!el)return;
  const d=el.dataset,r=run();
  if(d.page){go(d.page);return}
  if(d.run){if(d.run!==state.active){resetView();state.active=d.run;save();render();window.scrollTo(0,0)}return}
  if('newRun' in d){modal('New playthrough',`<form id="th-new" class="th-form"><label>Route<select name="route">${Object.entries(routes).map(([id,t])=>opt(id,t.name+' · '+t.house,r.route)).join('')}</select></label><label>Playthrough name<input name="name" maxlength="80" placeholder="Use route name"></label><button class="btn small primary">Create playthrough</button></form>`);return}
  if('close' in d){dialog.close();return}
  if(d.history==='undo'){move(undo,redo);return}
  if(d.history==='redo'){move(redo,undo);return}
  if('export' in d){exportGame(HOUSES,{journal:state});return}
  if('import' in d){chooseSave(HOUSES,payload=>validateState(payload.journal,characters,jobs),payload=>replaceJournal(payload.journal),notify);return}
  if('clearProgress' in d){clearProgress(HOUSES,()=>replaceJournal(freshState(),true),notify);return}
  if(d.chapter){chapterId=d.chapter;renderBody();return}
  if(d.finishChapter){mutate(()=>{toggle(r.completed,d.finishChapter);chapterId=''});return}
  if('select' in d){selected=d.select;updateResults();return}
  if(d.mapArt){modal('Battle map',`<img class="th-large-map" alt="Battle map" src="./three-houses/${esc(d.mapArt)}">`);return}
  if(d.mark){mutate(()=>toggle(r.marks,d.mark));return}
  if(d.add){mutate(()=>{r.party[d.add]=freshMember(characters.get(d.add),r.route)});return}
  if(d.remove){mutate(()=>{delete r.party[d.remove]});notify('Removed from party. Undo restores the plan.');return}
  if(d.plan){go('Growth plans');memberId=d.plan;renderBody();return}
  if('step' in d){mutate(()=>{const s=r.party[memberId].steps[Number(d.step)];s.done=!s.done});return}
  if('removeStep' in d){mutate(()=>r.party[memberId].steps.splice(Number(d.removeStep),1));return}
});
function updateResults(typing=false){
  const oldList=main.querySelector('.th-list'),scroll=oldList?.scrollTop||0;
  renderBody();
  const list=main.querySelector('.th-list');if(list)list.scrollTop=typing?0:scroll;
  if(typing){const input=main.querySelector('[data-search]');input.focus();input.setSelectionRange(input.value.length,input.value.length)}
}
events.on(document,'input',e=>{
  if(e.target.matches('[data-search]')){query=e.target.value;selected='';updateResults(true)}
  if(e.target.matches('#th-short,#th-luck'))updateExam();
});
events.on(document,'change',e=>{
  if(e.target.id==='th-category'){group=e.target.value;selected='';query='';renderBody()}
  if(e.target.id==='th-affiliation'){affiliation=e.target.value;selected='';renderBody()}
  if(e.target.id==='th-member'){memberId=e.target.value;renderBody()}
  if(e.target.matches('.th-class-select select')){
    const job=jobs.get(e.target.value),control=e.target.parentElement;
    control.querySelector(':scope > img').outerHTML=classSprite(job);
    control.style.setProperty('--class-color',namedClassColor(job.name));
  }
  if(e.target.matches('#th-step select')){const level=e.target.form.elements.level;level.value=Math.max(Number(level.value),minimumLevel(jobs.get(e.target.value)));updateExam()}
});
events.on(document,'submit',e=>{
  if(e.target.method==='dialog')return;
  e.preventDefault();
  const form=e.target,r=run(),v=Object.fromEntries(new FormData(form));
  if(form.id==='th-new'){dialog.close();mutate(()=>{const slot=freshRun(v.route,v.name.trim()||routes[v.route].name);state.runs.push(slot);state.active=slot.id;state.page='Campaign';resetView()})}
  if(form.id==='th-notes'){mutate(()=>{r.notes=v.notes});notify('Notes saved')}
  if(form.id==='th-profile'){
    if(Number(v.target)<Number(v.level)){notify('Target level must be at least the current level.');return}
    mutate(()=>Object.assign(r.party[memberId],{job:v.job,level:Number(v.level),target:Number(v.target)}));
  }
  if(form.id==='th-step'){
    const min=minimumLevel(jobs.get(v.job));
    if(Number(v.level)<min){notify('This certification starts at level '+min+'.');return}
    mutate(()=>{const steps=r.party[memberId].steps;steps.push({job:v.job,level:Number(v.level),done:false});steps.sort((a,b)=>a.level-b.level)});
  }
});
function markButton(keyName){
  const done=run().marks.includes(keyName);
  return `<button class="btn small ${done?'marked':''}" data-mark="${esc(keyName)}" aria-pressed="${done}">${done?'Completed':'Mark complete'}</button>`;
}
function campaign(){
  const r=run(),rows=campaignChapters(db,r.route),done=new Set(r.completed);
  const current=rows.find(c=>!done.has(c.id));
  const ch=rows.find(c=>c.id===chapterId)||current||rows.at(-1);
  const cal=db.chapterLinks[r.route+':'+ch.index];
  const battle=db.archive.battles.find(b=>b.id===(cal?.battle??(r.route==='cindered_shadows'?String(85+ch.index):'')))||db.archive.battles.find(b=>b.name===ch.mission);
  const art=battle?.map;
  const completion=rows.filter(c=>done.has(c.id)).length;
  return `<div class="th-campaign"><div class="th-panel th-chapters"><div class="th-panel-title"><h2>${route().name}</h2><strong>${completion}/${rows.length}</strong></div><progress max="${rows.length}" value="${completion}"></progress>
    <div class="th-chapter-list">${rows.map(c=>`<button data-chapter="${esc(c.id)}" aria-current="${c.id===ch.id?'step':'false'}"><span>${c.index===0?'P':c.index}</span><strong>${esc(c.title)}</strong>${done.has(c.id)?'<small>Done</small>':''}</button>`).join('')}</div></div>
    <article class="th-panel th-mission"><div class="th-panel-title"><div><small>${ch.index?'Chapter '+ch.index:'Prologue'}</small><h2>${esc(ch.title)}</h2></div><button class="btn small primary" data-finish-chapter="${esc(ch.id)}">${done.has(ch.id)?'Completed':'Mark complete'}</button></div>
    ${art?`<button class="th-map-thumb" data-map-art="${esc(art)}" aria-label="Enlarge battle map"><img src="./three-houses/${esc(art)}" alt="${esc(ch.mission)} battlefield"></button>`:''}
    ${factsHTML({mission:ch.mission,victory:ch.winCondition,defeat:ch.defeatCondition,units:ch.units,rewards:ch.obtainableItems})}
    ${cal?.events?.length?`<details><summary>Calendar · ${cal.events.length} events</summary>${cal.events.map((event,i)=>`<div class="th-event"><span>${esc(event)}</span>${markButton('calendar:'+ch.id+':'+i)}</div>`).join('')}</details>`:''}
    <footer>${cal?external(cal.url,'Calendar'):''} ${battle?external(battle.url,'Battle data'):''} ${external(ch.url,'Chapter guide')}</footer></article></div>`;
}
function party(){
  const r=run(),entries=Object.entries(r.party),seals=remainingSeals(r.party,jobs);
  return `<div class="th-panel"><div class="th-panel-title"><h2>Roster <small>${entries.length}</small></h2><button class="btn small primary" data-page="Recruitment">Add character</button></div>
    ${entries.length?`<div class="th-party-list">${entries.map(([id,m])=>{
      const c=characters.get(id),next=m.steps.find(s=>!s.done);
      return `<div class="th-party-line">${portrait(c)}<strong>${esc(c.name)}</strong><span class="th-class-level"><b class="level-from">Lv. ${m.level}</b> ${classBadge(jobs.get(m.job))}</span><span class="th-class-level">${next?`<b class="level-from">Lv. ${next.level}</b> → ${classBadge(jobs.get(next.job))}`:'No certification planned'}</span><button class="btn small" data-plan="${id}">Growth plan</button><button class="btn small" data-remove="${id}" aria-label="Remove ${esc(c.name)}">×</button></div>`;
    }).join('')}</div>`:'<p class="th-empty">Add a character to track levels and certifications.</p>'}
    ${Object.keys(seals).length?`<p class="th-seals"><strong>Seals still needed</strong> ${Object.entries(seals).map(([s,n])=>esc(s)+' × '+n).join(' · ')}</p>`:''}</div>
    <form class="th-panel th-note" id="th-notes"><label for="th-note">Field notes</label><textarea id="th-note" name="notes" rows="3">${esc(r.notes)}</textarea><button class="btn small">Save notes</button></form>`;
}

function recruitment(){
  const r=run(),groups=[...new Set(db.characters.map(c=>c.affiliation))];
  const matches=db.characters.filter(c=>(!affiliation||c.affiliation===affiliation)&&[c.name,c.zh].join(' ').toLowerCase().includes(query.toLowerCase()));
  const c=matches.find(c=>c.id===selected)||matches[0];
  const sideMode=r.route==='cindered_shadows',sideProfile=c?.sideStory;
  const canAdd=c&&c.id!=='rhea'&&(!sideMode||sideProfile);
  let requirement=c?.autoRecruitmentCondition||c?.recruitment;
  if(requirement==='NONE')requirement='House selection or story progression';
  if(requirement==='YOU')requirement='Player character';
  if(sideMode)requirement=sideProfile?'Joins in side story chapter '+sideProfile.chapter+' at level '+sideProfile.level+'.':'Unavailable in Cindered Shadows.';
  return `<div class="th-discovery"><div class="th-panel th-index"><div class="th-filters"><input data-search aria-label="Search characters" placeholder="Search characters" value="${esc(query)}"><select id="th-affiliation" aria-label="Affiliation">${opt('','All affiliations',affiliation)+groups.map(a=>opt(a,title(a),affiliation)).join('')}</select></div>
    <div class="th-list">${matches.map(x=>`<button data-select="${x.id}" aria-current="${c?.id===x.id}">${portrait(x)}<span>${esc(x.name)}</span>${r.party[x.id]?'<small>In party</small>':''}</button>`).join('')||'<p>No matches.</p>'}</div></div>
    ${c?`<article class="th-panel th-detail"><header>${portrait(c)}<div><small>${esc(title(c.affiliation))}</small><h2>${esc(c.name)}</h2></div>
    ${r.party[c.id]?`<button class="btn small" data-plan="${c.id}">Growth plan</button>`:canAdd?`<button class="btn small primary" data-add="${c.id}">Add to party</button>`:''}</header>
    ${factsHTML({recruitment:requirement,startingClass:sideMode?(sideProfile?title(sideProfile.job):null):title(c.startingClass),personalAbility:c.personalAbility,crests:c.crests},jobs)}
    ${statTable([[sideMode?'Side story stats':'Base stats',sideMode?(sideProfile?.stats||{}):c.baseStats],['Personal growth %',c.growthRates]])}
    ${[['Skills',c.skills],['Recruitment by chapter',c.variableRecruitment],['Spells',c.learnedMagic],['Abilities',c.learnedAbilities],['Combat arts',c.learnedCombatArts],['Supports',c.supports],['Gifts',c.gifts],['Disliked gifts',c.dislikedGifts],['Lost items',c.lostItems],['Tea',c.teatime]].filter(([,v])=>v&&Object.keys(v).length).map(([k,v])=>`<details open><summary>${k}</summary><div>${k==='Skills'?skillsHTML(v):valueHTML(v,jobs)}</div></details>`).join('')}
    <footer>${external(sideMode&&sideProfile?sideProfile.url:'https://www.fe3h.com/characters/'+c.id,'Character guide')}</footer></article>`:''}</div>`;
}

function library(isBattle){
  const rows=isBattle?db.archive.battles:catalog[group],r=run(),prefix=isBattle?'battles':group;
  const matches=rows.filter(x=>(x.name+' '+(x.group||'')).toLowerCase().includes(query.toLowerCase()));
  const item=matches.find(x=>x.id===selected)||matches[0];
  const classPage=!isBattle&&group==='classes';
  return `<div class="th-discovery"><div class="th-panel th-index"><div class="th-filters">${isBattle?'':`<select id="th-category" aria-label="Reference category">${Object.entries(categories).map(([id,n])=>opt(id,n,group)).join('')}</select>`}<input data-search aria-label="Search records" placeholder="Search ${isBattle?'battles':categories[group].toLowerCase()}" value="${esc(query)}"></div>
    <div class="th-list">${matches.map(x=>`<button data-select="${esc(x.id)}" aria-current="${x.id===item?.id}">${classPage?classBadge(x):`<span>${esc(x.name)}</span>`}${r.marks.includes(prefix+':'+x.id)?'<small>Saved</small>':''}</button>`).join('')||'<p>No matches.</p>'}</div></div>
    ${item?`<article class="th-panel th-detail"><header><div><small>${esc(title(item.group)||(isBattle?'Battle map':categories[group]))}</small><h2>${classPage?classBadge(item):esc(item.name)}</h2></div>${markButton(prefix+':'+item.id)}</header>
    ${item.map?`<button class="th-map-thumb" data-map-art="${esc(item.map)}" aria-label="Enlarge battle map"><img src="./three-houses/${esc(item.map)}" alt="${esc(item.name)} battlefield"></button>`:''}
    ${item.facts?factsHTML(item.facts,jobs):''}
    <footer>${external(item.url,isBattle?'Full battle data':'Open source record')}</footer></article>`:''}</div>`;
}


export function mount(){
  events.mount();
  if(!localStorage.getItem(key))save();
  render();
}
export function unmount(){events.unmount();clearTimeout(noticeTimer)}
