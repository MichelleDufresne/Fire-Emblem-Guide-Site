import { characters, classes, mounts } from './data.js';
import { annaId, annaJoins, annaStart } from './features/salvation.js';
import { findSeeds, ratesFor, canUseClass } from './engine.js';
import { portraits, routes, routeOrder, recruitment } from './character-meta.js';
import { createPlan, resetPlanSteps, applyPlanClass, applyPlanMount, compareClassStats, displayPlanStats, seedPlanSettings, prepareSteps, setPlanStepKind, simulatePlan } from './plan-model.js';
import { mountStickyHeader } from './features/growth/sticky-header.js';
import { createClassPreview, createMountPreview, compareGrowthRows, gainComparisonHTML } from './features/growth/class-preview.js';
import { bindClassPickerState } from './features/growth/class-picker-state.js';
import { examCellHTML } from './features/growth/exam.js';
import { planSkipClickIndex } from './features/growth/step-click.js';
import { planProgress, markPlanSteps, completionButton, progressHTML } from './features/growth/progress.js';
import { planSections, setPlanGroup, removePlanGroup, movePlans, reorderPlans } from './features/growth/plan-groups.js';
import { renderLicensePanel } from './features/growth/license-panel.js';
import { linkedPlans, setPartyPlanLinks, linkPlanToParty, planSkipGroups, planActionGroups } from './features/party/plans.js';
import { linkedPlansHTML, planLinkChoicesHTML, planChoicesHTML } from './features/party/plan-view.js';
import { renderPartyExamRates } from './features/party/exam-rates.js';
import { advancePlanFocus } from './features/party/plan-focus.js';
import { mountInfo, mountTypeInfo, mountFamilies, compatibleMount } from './features/growth/mounts.js';
import { mountRecord, rarityLabels } from './features/mounts/catalog.js';
import { mountBadge, mountTooltip, mountChips, mountPreview, mountDetails } from './features/mounts/view.js';
import { classIcons } from './class-icons.js';
import { classColor } from './features/class-colors.js';
import { mountRecruitment } from './features/recruitment/index.js';
import { history, journalSnapshot, restoreJournal } from './features/history.js';
import { bindWeaveFeedback, dismissPicker, playCue, pulse, reveal } from './features/feedback.js';
import { createSidebarState } from './features/sidebar-state.js';

const icons = {
  folderPlus:'M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6ZM12 10v7M8.5 13.5h7',
  party:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M16 3a4 4 0 0 1 0 8M22 21v-2a4 4 0 0 0-3-3.87M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  seed:'M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  map:'M3 6 9 3l6 3 6-3v15l-6 3-6-3-6 3V6M9 3v15M15 6v15',
  recruitment:'M12 5C9 2 4 3 2 4v16c4-2 7-1 10 1 3-2 6-3 10-1V4c-2-1-7-2-10 1ZM12 5v16',
  plan:'M4 19V5M4 19h16M8 14l4-5 4 2 4-6',
  plus:'M12 5v14M5 12h14',grip:'M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01',check:'m5 12 4 4L19 6',close:'m6 6 12 12M6 18 18 6',
  search:'M20 20l-5-5M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0',
  more:'M5 12h.01M12 12h.01M19 12h.01',chevron:'m9 6 6 6-6 6',
  edit:'m15 5 4 4M4 20l4-1L20 7a2.8 2.8 0 0 0-4-4L3 16l-1 6',
  trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7',
  note:'M8 4H5v17h14V4h-3M9 3h6v4H9zM9 12h6M9 16h4',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l3 2',
  download:'M12 3v12m-4-4 4 4 4-4M4 16v5h16v-5',
  undo:'M9 5 4 10l5 5M4 10h9a6 6 0 0 1 6 6',
  redo:'m15 5 5 5-5 5M20 10h-9a6 6 0 0 0-6 6',
  leaf:'M20 4C9 2 3 8 5 15s14 6 15-11ZM5 19 15 9'
};
const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[name]}"/></svg>`;
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => crypto.randomUUID();
const stats = ['HP','Str','Mag','Spd','Dex','Def','Res','Lck','Cha'];
const partyPalette = ['#237c65','#386bbb','#795bb2','#b85072','#b18539','#24878d','#a96842','#5c6e83','#42965a','#5366c4','#a157ab','#ca6151','#c49b30','#268ba9','#93734d','#6e6e9b','#337c50','#487fce','#986ac3','#bc648f','#a09338','#398e83','#b27b60','#45586e'];
import { WEAVE, exportGame, chooseSave, clearProgress, backup, folderControl } from './games.js';
import { freshJournal, validateJournal } from './weave-journal.js';
import { cssScale, pageHeader, renderSidebar, markSidebarItem, revealSidebarItem, setHistoryControls, workspaceEvents } from './shell.js';
const events=workspaceEvents();
const storageKey = 'emblem-journal-v1';
let state = JSON.parse(localStorage.getItem(storageKey) || 'null') || freshJournal();
state.groups ||= [];
let filter = 'all', query = '', planResult = null, seedResults = null, running = false, controller = null, toastTimer;
let selectedRows=new Set(),selectionScope='party',selectionDrag=null,selectionMenu=null,suppressSelectionClick=false;
const selectionSurfaces=[
  {kind:'party',root:'.party-canvas',rows:'[data-person-row]',key:'personRow'},
  {kind:'plan',root:'.plan-canvas',rows:'[data-plan-row]',key:'planRow'},
  {kind:'seed',root:'.seed-canvas',rows:'[data-observation-row]',key:'observationRow'},
  {kind:'lists',root:'[data-sort-list="lists"]',rows:'[data-sort-id]',key:'sortId'},
  {kind:'plans',root:'[data-sort-list="plans"]',rows:'[data-sort-id]',key:'sortId'},
  {kind:'notes',root:'#journal',rows:'[data-note-row]',key:'noteRow'}
];
const main = document.querySelector('#game-content');
const dialog = document.querySelector('#dialog');
const person = id => state.people.find(p=>p.id===id);
const charactersById=new Map(characters.map(c=>[c.id,c])),jobsById=new Map(classes.map(c=>[c.id,c]));
const preset=id=>charactersById.get(id);
const fixedAlly=p=>preset(p?.presetId)?.fixedLevel;
function assignPreset(p,c){
  if(c?.fixedLevel){
    p.beforeFixedLevel ||= {level:p.level,target:p.target,classId:p.classId,customClass:p.customClass};
    Object.assign(p,{level:c.level,target:c.level,classId:c.classId,customClass:''});
  }else if(p.beforeFixedLevel){
    Object.assign(p,p.beforeFixedLevel);
    delete p.beforeFixedLevel;
  }
  if(c?.id===annaId&&!p.classId&&!p.customClass&&p.level==null){
    p.level=annaJoins[0].level;
    p.classId=c.classId;
  }
  p.presetId=c?.id||'';
}
function refreshPresetRow(row,p){
  row.querySelector('.portrait-button').innerHTML=portrait(p.presetId,p.name);
  const fixed=!!fixedAlly(p);
  for(const field of ['level','target','className']){
    const input=row.querySelector(`[data-field="${field}"]`);
    input.readOnly=fixed;
    input.value=field==='className'?(p.customClass||label(job(p.classId))):(p[field]??'');
  }
  const art=row.querySelector('.class-art');
  art.disabled=fixed;
  art.innerHTML=classIcon(p.classId)||icon('chevron');
  art.parentElement.style.setProperty('--class-color',classColor(p.classId,p.customClass));
}
const job=id=>jobsById.get(id);
const classIcon = id => classIcons[id] ? `<img class="class-icon" src="${classIcons[id]}" alt="" loading="lazy" decoding="async" draggable="false">` : '';
function nextPartyColor(kind){
  state.colorCursor ||= {};
  const index=state.colorCursor[kind]??state[kind].length;
  state.colorCursor[kind]=index+1;
  return partyPalette[index%partyPalette.length];
}
const label = p => p?.en || p?.name || '';
const characterLabel = label;
const portrait = (id, name='', extra='') => portraits[id]?`<img class="portrait ${extra}" src="${portraits[id]}" alt="${esc(label(preset(id))||name)}" loading="lazy" decoding="async" draggable="false">`:`<span class="avatar ${extra}">${esc(name.slice(0,1)||'+')}</span>`;
const matchCharacter = value => characters.find(c=>[c.id,c.name,c.en,label(c)].some(name=>name.toLocaleLowerCase()===value.trim().toLocaleLowerCase()));
const className = p => p.customClass || job(p.classId)?.en || job(p.classId)?.name || 'Set class';
let saveTimer, historyPending = false, historyMerge = '';
const editTargets = new WeakMap();
let editTargetId = 0;
function captureHistory() {
  historyPending = false;
  history.record('journal', journalSnapshot(state), { label: state.page === 'plan' ? 'Edit growth plan' : state.page === 'seed' ? 'Edit seed records' : 'Edit party', mergeKey: historyMerge });
}
function queueHistory() {
  const target = document.activeElement;
  const typing = target?.matches('textarea,input:not([type="checkbox"]):not([type="radio"]):not([type="button"])');
  if (typing && !editTargets.has(target)) editTargets.set(target, ++editTargetId);
  historyMerge = typing ? `input:${editTargets.get(target)}` : '';
  if (!historyPending) { historyPending = true; queueMicrotask(() => { if (historyPending) captureHistory(); }); }
}
function weavePayload(){return {journal:state,map:JSON.parse(localStorage.getItem('emblem-map-v1')||'null')}}
const flushSave=(clear=false)=>{clearTimeout(saveTimer);saveTimer=null;localStorage.setItem(storageKey,JSON.stringify(state));backup(WEAVE,weavePayload(),clear===true)};
events.on(window,'map-saved',()=>backup(WEAVE,weavePayload()));
const save=()=>{queueHistory();clearTimeout(saveTimer);saveTimer=setTimeout(flushSave,120)};
events.on(window,'pagehide',flushSave);
function moveHistory(action, fromShortcut = false) {
  if (historyPending) captureHistory();
  const label = history.status[action];
  if (history[action]()) {
    if(fromShortcut)playCue(action==='undo'?'back':'select');
    toast(`${action==='undo'?'Undone':'Redone'}: ${label}`);
  }
}
let unsubscribeHistory;
events.on(document,'click',event=>{const button=event.target.closest('[data-history]');if(button)moveHistory(button.dataset.history)});
events.on(document,'focusout',()=>history.breakMerge());
events.on(document,'keydown',event=>{
  if (!(event.ctrlKey||event.metaKey)||event.altKey||event.isComposing||event.defaultPrevented) return;
  if (event.target.closest('input,textarea,select,[contenteditable="true"],[role="textbox"]')) return;
  const key=event.key.toLowerCase();
  const action=key==='z'?(event.shiftKey?'redo':'undo'):key==='y'?'redo':null;
  if(action){event.preventDefault();moveHistory(action,true)}
});
const defaultClass = () => classes.find(c=>/平民|無職/.test(c.name+' '+c.id))?.id || classes[0].id;
function retainView(draw){
  const x=window.scrollX,y=window.scrollY,minHeight=document.body.style.minHeight;
  const scrolls=contentScrolls();
  const open=document.querySelector('.advanced')?.open;
  document.body.style.minHeight=document.documentElement.scrollHeight/cssScale()+'px';
  draw();
  for(const s of scrolls){const el=document.querySelectorAll(s.selector)[s.index];if(el){el.scrollLeft=s.left;el.scrollTop=s.top}}
  if(open&&document.querySelector('.advanced'))document.querySelector('.advanced').open=true;
  document.body.style.minHeight=minHeight;
  window.scrollTo({left:x,top:y,behavior:'instant'});
}
function recordGrowth() {
  return state.growth[state.activeGrowth] ||= freshGrowth(state.activeGrowth);
}
function freshGrowth(id,route=''){
  const c=preset(id),join=recruitment[id]?.[route];
  if(id===annaId)return {characterId:id,route:'救世篇',...annaStart(job(c.classId)),observations:Array.from({length:5},()=>Array(9).fill(0))};
  return {characterId:id,route,classId:join?.jobId||c.classId,mountId:'',level:join?.level||c.level,minimum:c.minimum[0],phase:0,
    observations:Array.from({length:5},()=>Array(9).fill(0)),rates:null,stats:join?[0,1,2,4,3,6,7,5,8].map(i=>join.stats[i]):c.base.slice()};
}
function addPlan(config,overrides={}){
  const plan=createPlan(config,{name:label(preset(config.characterId)),...overrides});
  state.plans.push(plan);state.activePlan=plan.id;state.activeGrowth=plan.characterId;return plan;
}
function activePlan(){
  const plan=state.plans.find(p=>p.id===state.activePlan)||linkedPlans(state,state.activeList)[0]||state.plans[0];
  if(!plan)return addPlan(recordGrowth());
  state.activePlan=plan.id;
  return plan;
}
function growth(){return state.page==='plan'?activePlan():recordGrowth()}
function migrateState(){
  const currentCharacter=state.activeGrowth,currentPlan=state.activePlan;
  state.groups ||= [];state.plans ||= [];state.quickCharacters ||= [];state.licenseSupply ||= {};
  for(const g of Object.values(state.growth))if(g.plan){
    const old=g.plan;let previous=old.classId;
    const steps=old.steps.map(step=>{const classEdited=step.classId!==previous;previous=step.classId;return {...step,kind:'level',classEdited}});
    addPlan(old,{seed:old.seed,targetLevel:Math.min(99,Math.max(45,old.level+(old.count||10))),steps,completed:old.completed||0});delete g.plan;
  }
  state.activeGrowth=currentCharacter;state.activePlan=currentPlan||state.plans.find(p=>p.characterId===currentCharacter)?.id;
  state.plans.filter(plan=>plan.steps?.length).forEach(prepareSteps);
}
const availableClasses = g => classes.filter(c=>canUseClass(g.characterId,c.id,g.phase));
const routeTabs=[['凯伊','Cai','PID_カイ'],['赛奥朵拉','Theodora','PID_セオドラ'],['迪托利希','Dietrich','PID_ディートリヒ'],['蕾达','Leda','PID_レダ'],['隐藏角色','Hidden','']];
const routeColors={'凯伊':'#237c65','赛奥朵拉':'#a65a7e','迪托利希':'#a47735','蕾达':'#7061ac'};
const routeLabel=route=>route==='救世篇'?'Salvation':routeTabs.find(r=>r[0]===route)?.[1]||route;
const routeKey=route=>routeTabs.find(r=>r[1].toLowerCase()===route.toLowerCase())?.[0]||route;
const routeBadge=route=>`<span class="route-badge" style="--route-color:${routeColors[route]||'#64788b'}">${esc(routeLabel(route)||'No route')}</span>`;
const routeDatalist=()=>`<datalist id="route-names">${routeTabs.slice(0,4).map(([,en])=>`<option value="${en}"></option>`).join('')}</datalist>`;
function partySubtitle(list,people){return `<button class="route-edit" data-action="edit-list" aria-label="Edit party route">${routeBadge(list.route)}</button><span>${people.length} characters</span><span class="sep">/</span><span>${people.filter(isDone).length} completed</span>`}
function chooseCharacter(target,planGroupId=''){
  const forGrowth=['seed','plan','new-plan'].includes(target);
  let route=state.page==='party'?(state.lists.find(l=>l.id===state.activeList)?.route||''):'',search='';
  if(route==='狄托利希')route='迪托利希';
  if(!routeOrder[route])route='';
  modal('Choose character',`<div class="character-picker"><label class="search picker-search"><input id="character-search" aria-label="Search character names" placeholder="Search name or nickname" autofocus></label><div class="route-tabs" id="route-tabs"></div><div class="quick-characters" id="quick-characters"></div><div class="character-results" id="character-results"></div></div>`);
  dialog.classList.add('character-dialog');
  function select(id){
    if(forGrowth&&preset(id)?.fixedLevel)return;
    const c=preset(id);state.quickCharacters=[id,...state.quickCharacters.filter(x=>x!==id)].slice(0,12);
    if(target==='new-plan'){
      addPlan(freshGrowth(id,route),planGroupId?{planGroupId}:{});
      planParty=null;state.page='plan';planResult=null;
    }
    else if(target==='seed'){cancelSearch();state.activeGrowth=id;state.growth[id] ||= freshGrowth(id,route);seedResults=null;}
    else if(target==='plan'){const old=activePlan();if(old.characterId!==id){addPlan(freshGrowth(id,route));planResult=null;}}
    else {const p=person(target),old=preset(p.presetId);if(!p.name||[old?.name,old?.en,label(old)].includes(p.name))p.name=label(c);assignPreset(p,c);}
    save();dialog.close();render();if(target==='new-plan')window.scrollTo(0,0);if(state.page==='plan'&&activePlan().seed!=='')calculatePlan();
  }
  function draw(){
    document.querySelector('#route-tabs').innerHTML=`<button data-picker-route="" class="${!route?'active':''}">All</button>`+routeTabs.map(([id,en,pid])=>`<button data-picker-route="${id}" class="${route===id?'active':''}">${pid?portrait(pid):''}<span>${en}</span></button>`).join('');
    const quick=[...new Set([...state.people.filter(p=>p.list===state.activeList).map(p=>p.presetId),...state.quickCharacters])].filter(id=>preset(id)?.playable&&(!forGrowth||!preset(id).fixedLevel));
    document.querySelector('#quick-characters').innerHTML=quick.length?`<span>Party & recent</span><div>${quick.map(id=>`<button data-picker-id="${id}" title="${esc(label(preset(id)))}">${portrait(id)}<small>${esc(preset(id).en)}</small></button>`).join('')}</div>`:'';
    const ids=route?routeOrder[route]:characters.map(c=>c.id);
    const candidates=[...new Set(ids)].map(preset).filter(c=>c?.playable&&[label(c),c.name,c.fixedLevel?'神将 神位 DLC Wave 2':'',...state.people.filter(p=>p.presetId===c.id).map(p=>p.name)].join(' ').toLocaleLowerCase().includes(search));
    document.querySelector('#character-results').innerHTML=candidates.map(c=>`<button class="character-option" data-picker-id="${c.id}" ${forGrowth&&c.fixedLevel?'disabled title="Fixed level and class. Available in Party and Recruitment."':''}>${portrait(c.id)}<span><strong>${esc(c.en)}</strong>${c.fixedLevel?'<small>Fixed Lv. 60</small>':c.id===annaId?'<small>Part III · Lv. 42+</small>':''}</span></button>`).join('')||'<div class="empty">No characters found.</div>';
  }
  dialog.onclick=e=>{const pick=e.target.closest('[data-picker-id]');if(pick)select(pick.dataset.pickerId);const tab=e.target.closest('[data-picker-route]');if(tab){route=tab.dataset.pickerRoute;draw()}};
  document.querySelector('#character-search').oninput=e=>{search=e.target.value.trim().toLocaleLowerCase();draw()};draw();document.querySelector('#character-search').focus();
}
function toast(message,undo) {
  const el=document.querySelector('#toast'); clearTimeout(toastTimer);
  el.innerHTML=esc(message)+(undo?'<button id="toast-undo">Undo</button>':'');
  el.classList.add('visible');
  if(undo) {
    if(historyPending)captureHistory();
    const id=history.status.id;
    document.querySelector('#toast-undo').onclick=()=>{if(history.status.id===id)moveHistory('undo');else toast('Use Undo to reverse your latest change.');};
  }
  toastTimer=setTimeout(()=>el.classList.remove('visible'),4500);
}
const navigation=[['party','Party'],['plan','Growth plan'],['map','Map'],['supplies','Theodora’s Supplies'],['recruitment','Recruitment'],['seed','Seed finder']];
const sidebarState=createSidebarState(state);
const {expandedParties,collapsedSections}=sidebarState;
let planParty=sidebarState.planParty;

function sidebarSection(kind,title,action,label,rows){
  return `<div class="nav-label">
    <button data-disclosure="${kind}" aria-controls="sidebar-${kind}">${icon('chevron')}${title}</button>
    ${kind==='plans'?`<button data-new-plan-group aria-label="New plan group" title="New plan group">${icon('folderPlus')}<span>Group</span></button>`:''}
    <button data-action="${action}" aria-label="${label}" title="${label}">${kind==='plans'?icon('plus'):''}<span>New</span></button></div>
    <div id="sidebar-${kind}" data-sort-list="${kind}">${rows.join('')}</div>`;
}
function sidebarParty(list){
  const id=esc(list.id),name=esc(list.name),plans=linkedPlans(state,list.id);
  const count=state.people.filter(p=>p.list===list.id).length;
  const links=plans.length?`
    <button data-disclosure="links" aria-controls="links-${id}" aria-label="Linked plans for ${name}" title="Linked plans (${plans.length})">${icon('chevron')}</button>
    <div class="sidebar-party-plans" id="links-${id}">${plans.map(plan=>`
      <button data-open-plan="${esc(plan.id)}" title="${esc(plan.name)}"><span>${esc(plan.name)}</span><small></small></button>`).join('')}</div>`:'';
  return `<div class="sidebar-item" data-sort-id="${id}">
    <button class="sidebar-grip" data-sidebar-drag="lists" aria-label="Move party ${name}">${icon('grip')}</button>
    <button class="list-button" data-list="${id}" title="${name}" style="--item-color:${list.color||'#237c65'}">
      <span class="list-dot"></span><span class="sidebar-name">${name}<small>${routeBadge(list.route)}</small></span><span class="count">${count}</span>
    </button>${links}</div>`;
}
function sidebarPlan(plan){
  const id=esc(plan.id),name=esc(plan.name);
  return `<div class="sidebar-item" data-sort-id="${id}">
    <button class="sidebar-grip" data-sidebar-drag="plans" aria-label="Move plan ${name}">${icon('grip')}</button>
    <button class="list-button plan-link" data-open-plan="${id}" title="${name}">${portrait(plan.characterId)}<span class="sidebar-name">${name}<small></small></span></button></div>`;
}
function sidebarPlans(){
  if(!state.planGroups?.length)return state.plans.map(sidebarPlan);
  return planSections(state).map(group=>{
    const id=esc(group.id),name=esc(group.name);
    return `<div class="plan-group" data-plan-group="${id}">
      <div class="plan-group-head">
        <button data-disclosure="group-${id}" aria-controls="plan-group-${id}" title="${name}">
          ${icon('chevron')}<span>${name}</span><small>${group.plans.length}</small>
        </button>
        ${id?`<button data-edit-plan-group="${id}" aria-label="Edit group ${name}" title="Edit group">${icon('edit')}</button>`:''}
        <button data-add-group-plan="${id}" aria-label="New plan in ${name}" title="New plan in ${name}">${icon('plus')}</button>
      </div>
      <div class="plan-group-items" id="plan-group-${id}">${group.plans.map(sidebarPlan).join('')}</div>
    </div>`;
  });
}
function updatePlanLabel(plan){
  const key=`[data-open-plan="${CSS.escape(plan.id)}"]`;
  const level=document.querySelector('.plan-link'+key+' small');
  if(level)level.textContent='Lv. '+plan.level+' → '+plan.targetLevel+(plan.route?' · '+routeLabel(plan.route):'');
  const counts=document.querySelectorAll('.sidebar-party-plans:not([hidden]) '+key+' small');
  if(counts.length){
    const skips=planSkipGroups(plan).reduce((sum,group)=>sum+group.steps.length,0);
    for(const count of counts)count.textContent=skips+' skips';
  }
}
function syncDisclosures(scroll){
  for(const button of scroll.querySelectorAll('[data-disclosure]')){
    const kind=button.dataset.disclosure;
    const open=kind==='links'?expandedParties.has(button.closest('[data-sort-id]').dataset.sortId):!collapsedSections.has(kind);
    button.setAttribute('aria-expanded',String(open));
    document.getElementById(button.getAttribute('aria-controls')).hidden=!open;
  }
  sidebarState.persist(planParty);
}
function selectSidebarItem(reveal=false){
  const scroll=document.querySelector('.sidebar-scroll');
  let target=null;
  if(state.page==='party')target=scroll.querySelector(`[data-list="${CSS.escape(state.activeList)}"]`);
  if(state.page==='plan'){
    const plan=`[data-open-plan="${CSS.escape(state.activePlan)}"]`;
    const group=planParty&&expandedParties.has(planParty)&&document.getElementById('links-'+planParty);
    target=(group&&group.querySelector(plan))||scroll.querySelector('.plan-link'+plan);
  }
  if(target&&reveal){
    collapsedSections.delete(target.closest('[data-sort-list]').dataset.sortList);
    const section=target.closest('[data-plan-group]');
    if(section)collapsedSections.delete('group-'+section.dataset.planGroup);
  }
  syncDisclosures(scroll);
  markSidebarItem(target);
  if(reveal)revealSidebarItem(target);
}
function sidebar(){
  renderSidebar(navigation,state.page,
    sidebarSection('lists','Your parties','add-list','New party',state.lists.map(sidebarParty))+
    sidebarSection('plans','Growth plans','new-plan','New growth plan',sidebarPlans()),
    `<button data-action="export">Export</button><button data-action="import">Import</button><button data-clear-progress>Clear progress</button>${folderControl(WEAVE)}<a href="https://fireemblem.top/growth-seed" target="_blank" rel="noreferrer">Wiki</a>`);
  document.querySelector('#sidebar .nav').style.setProperty('--page-index',navigation.findIndex(([id])=>id===state.page));
  selectSidebarItem();
  state.plans.forEach(updatePlanLabel);
}
function shell(title,sub,buttons='') {
  const titles={party:'Party',seed:'Seed finder',plan:'Growth plan',map:'Map',supplies:'Theodora’s Supplies',recruitment:'Recruitment'};
  return pageHeader(titles[state.page],title,sub,buttons);
}
const pageViews=new Map();
let visibleViewKey='';
function contentScrolls(){
  return ['.table-scroll','.rg-table-scroll','#journal'].flatMap(selector=>[...main.querySelectorAll(selector)].map((el,index)=>({selector,index,left:el.scrollLeft,top:el.scrollTop})));
}
function currentViewKey(){return state.page+':'+(state.page==='party'?state.activeList:state.page==='plan'?state.activePlan:state.page==='seed'?state.activeGrowth:'')}
function rememberPageView(){
  if(!visibleViewKey)return;
  // Navigation state may already point to the next page; the DOM still belongs to this key.
  const scrolls=contentScrolls();
  pageViews.set(visibleViewKey,{x:window.scrollX,y:window.scrollY,scrolls,
    query:document.querySelector('#party-search')?.value||'',filter:document.querySelector('[data-filter].active')?.dataset.filter||'all'});
}
function render() {
  if(state.page==='plan')activePlan();
  const previous=visibleViewKey, next=currentViewKey(),changing=next!==previous;
  if(changing)rememberPageView();
  const view=pageViews.get(next);
  if(changing&&state.page==='party'){query=view?.query||'';filter=view?.filter||'all'}
  retainView(draw_render);
  visibleViewKey=currentViewKey();
  if(changing){
    // A mount restores the layout. Only deliberate navigation opens a hidden parent.
    if(previous)selectSidebarItem(true);
    else revealSidebarItem();
    if(!view)document.querySelectorAll('.table-scroll,.rg-table-scroll,#journal').forEach(element=>{element.scrollLeft=0;element.scrollTop=0});
    for(const scroll of view?.scrolls||[]){const element=document.querySelectorAll(scroll.selector)[scroll.index];if(element){element.scrollLeft=scroll.left;element.scrollTop=scroll.top}}
    window.scrollTo({left:view?.x||0,top:view?.y||0,behavior:'instant'});
    if(previous){
      // Keep the scrolled table in place while its sticky header measures it.
      const index=page=>navigation.findIndex(([id])=>id===page);
      const direction=Math.sign(index(state.page)-index(previous.split(':')[0]));
      reveal(main,0,window.scrollY?0:direction*10);
      reveal(main.querySelector('.page-header'),direction?0:12,0);
    }
  }
}
let disposeMap=null,disposePlanHeader=null,disposeRecruitment=null,mapDestination;
function draw_render() {
  const mapPage=state.page==='map'||state.page==='supplies';
  disposeMap?.();disposeMap=null;document.querySelector('#main').classList.toggle('map-page',mapPage);
  disposeRecruitment?.();disposeRecruitment=null;
  disposePlanHeader?.();disposePlanHeader=null;
  closeClassPicker();clearRowSelection();
  delete main.dataset.planId;
  main.style.setProperty('--accent',state.page==='party'?(state.lists.find(l=>l.id===state.activeList)?.color||'var(--party-accent)'):'var(--plan-accent)');
  sidebar();
  if(state.page==='party')renderParty();
  if(state.page==='seed')renderSeed();
  if(state.page==='plan')renderPlan();
  if(mapPage)renderMap();
  if(state.page==='recruitment'){
    main.innerHTML=shell('Recruitment guide','Fire Emblem · Fortune’s Weave')+'<div id="recruitment-root"></div>';
    disposeRecruitment=mountRecruitment(document.querySelector('#recruitment-root'));
  }
}
async function renderMap(){
  const supplies=state.page==='supplies';
  const destination=supplies?{supplies:true}:mapDestination;
  const scroll=pageViews.get(currentViewKey());
  mapDestination=undefined;
  const header=supplies?shell('Theodora’s Supplies','Part I · Gathering guide','<button class="btn" data-page="map">Back to map</button>'):shell('Atlas','Fire Emblem · Fortune’s Weave');
  main.innerHTML=header+'<div id="map-root"></div>';
  if(!document.querySelector('#map-style')){const link=document.createElement('link');link.id='map-style';link.rel='stylesheet';link.href='./map.css?v=1.3.1-supplies';document.head.append(link)}
  const root=document.querySelector('#map-root'),{mountMap}=await import('./map.js');
  if(root.isConnected){
    const dispose=await mountMap(root,destination);
    if(root.isConnected){
      disposeMap=dispose;
      if(scroll)window.scrollTo({left:scroll.x,top:scroll.y,behavior:'instant'});
    }else dispose?.();
  }
}
function isDone(p){return Boolean(p.completed)}
function renderParty() {retainView(draw_renderParty)}
function draw_renderParty() {
  const list=state.lists.find(l=>l.id===state.activeList);
  const people=state.people.filter(p=>p.list===list.id);
  main.innerHTML=shell(`<input class="party-title" id="party-name" aria-label="Party name" value="${esc(list.name)}">`,partySubtitle(list,people), `<button class="btn" data-action="add-list">New party</button><button class="btn" data-link-party-plans>Link plans</button><button class="icon-button" data-action="edit-list" title="Edit party" aria-label="Edit party">${icon('more')}</button><button class="btn primary" data-action="add-person">Add character</button>`)+
    `<section class="card party-roster"><div class="toolbar"><label class="search"><input id="party-search" aria-label="Search characters" placeholder="Search characters" value="${esc(query)}"></label><div class="segmented">${[['all','All'],['active','Active'],['done','Done']].map(([id,t])=>`<button data-filter="${id}" class="${filter===id?'active':''}">${t}</button>`).join('')}</div></div><div class="table-scroll"><div class="party-canvas"><table class="party-table"><thead><tr><th>Character</th><th>Level</th><th>Target</th><th>Class</th><th>Notes</th><th>Status</th></tr></thead><tbody id="party-rows"></tbody></table></div></div><datalist id="character-presets">${characters.map(c=>`<option value="${esc(label(c))}">`).join('')}</datalist></section>
    <section class="party-plans" id="party-plans" aria-label="Linked growth plans"></section>
    <section class="journal-area"><div class="section-heading"><h2>Field notes</h2><span class="meta">${state.entries.filter(e=>e.list===list.id&&e.done).length} completed</span></div><div class="journal-scroll" id="journal"></div>
    <form class="composer" id="note-form"><textarea name="text" aria-label="Next action" placeholder="Record your next action…" required></textarea><div class="composer-footer"><div class="composer-controls"><select name="personId" aria-label="Character for action"><option value="">Free note</option>${people.map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select><select name="kind" aria-label="Action type"><option value="note">Note</option><option value="level">Set level</option><option value="class">Change class</option></select><input name="level" type="number" min="1" max="99" placeholder="Lv." aria-label="New level" hidden><input name="className" list="class-names" placeholder="Class" aria-label="New class" hidden></div><button type="submit" class="btn primary">Add note</button></div></form><datalist id="class-names">${classes.map(c=>`<option value="${esc(label(c))}">`).join('')}</datalist><p class="keyboard-note">Ctrl + Enter to add</p></section>`;
  renderPartyRows(); renderPartyPlans(); renderJournal();
  document.querySelector('#party-name').oninput=e=>{list.name=e.target.value;save();sidebar()};
  document.querySelector('#party-search').oninput=e=>{query=e.target.value;renderPartyRows()};
  const form=document.querySelector('#note-form');
  form.elements.kind.onchange=()=>{form.elements.level.hidden=form.elements.kind.value!=='level';form.elements.className.hidden=form.elements.kind.value!=='class';form.elements.level.required=form.elements.kind.value==='level';form.elements.className.required=form.elements.kind.value==='class';form.elements.personId.required=form.elements.kind.value!=='note'};
  form.onsubmit=e=>{e.preventDefault();const f=new FormData(form);state.entries.push({id:uid(),list:list.id,text:f.get('text').trim(),personId:f.get('personId'),kind:f.get('kind'),level:Number(f.get('level')),className:f.get('className'),done:false,time:Date.now()});save();form.elements.text.value='';renderJournal();form.elements.text.focus()};
  form.elements.text.onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter')form.requestSubmit()};
}
const partyPlanUI={esc,icon,portrait,characterName:id=>label(preset(id))||'Character',jobName:id=>job(id)?.en||job(id)?.name||'Class',mountName:id=>mountInfo(id)?.en||mountInfo(id)?.name||'Mount',routeLabel};
function renderPartyPlans(advancePlanId=null){
  const root=document.querySelector('#party-plans');if(!root)return;
  const collapsed=new Set([...root.querySelectorAll('[data-linked-plan]:not([open])')].map(node=>node.dataset.linkedPlan));
  const focused=root.contains(document.activeElement)?document.activeElement:null;
  const focusPlan=focused?.dataset.partyPlan,focusAction=focused?.dataset.partyAction,focusControl=focused?.dataset.partyControl;
  retainView(()=>{
    root.innerHTML=linkedPlansHTML(state,state.activeList,partyPlanUI);
    root.querySelectorAll('[data-linked-plan]').forEach(node=>{if(collapsed.has(node.dataset.linkedPlan))node.open=false});
    if(focusPlan){
      const buttons=[...root.querySelectorAll('[data-party-step-complete]')].filter(button=>button.dataset.partyPlan===focusPlan&&button.dataset.partyAction===focusAction);
      (buttons.find(button=>button.dataset.partyControl===focusControl)||buttons.find(button=>button.dataset.partyControl==='complete'))?.focus({preventScroll:true});
    }
  });
  if(advancePlanId)advancePlanFocus(root,advancePlanId,window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  void renderPartyExamRates(root,linkedPlans(state,state.activeList));
}
function choosePartyPlans(){
  const list=state.lists.find(list=>list.id===state.activeList);if(!list)return;
  modal('Link growth plans',`<form id="party-plan-links" class="dialog-body plan-links-picker"><p>Choose plans for ${esc(list.name)}. Class changes, skipped level-ups and completion stay in sync.</p><label class="plan-link-search"><input type="search" id="plan-link-search" aria-label="Search growth plans" placeholder="Search plans, characters or routes"></label><div class="plan-link-choices">${planLinkChoicesHTML(state,list.id,partyPlanUI)}</div><p id="plan-link-empty" ${state.plans.length?'hidden':''}>${state.plans.length?'No matching plans.':'Create a growth plan first, then link it here.'}</p><div class="dialog-footer"><output id="plan-link-count" aria-live="polite"></output><button type="button" class="btn" data-cancel-plan-links>Cancel</button><button class="btn primary" type="submit">Save links</button></div></form>`);
  dialog.classList.add('plan-links-dialog');
  const form=dialog.querySelector('#party-plan-links');
  bindPlanPicker(form);
  form.onsubmit=e=>{
    e.preventDefault();setPartyPlanLinks(state,list.id,new FormData(form).getAll('planId'));
    expandedParties.add(list.id);
    save();dialog.close();sidebar();renderPartyPlans();toast('Plan links saved');
  };
}
function bindPlanPicker(form){
  const updateCount=()=>{form.querySelector('#plan-link-count').textContent=form.querySelectorAll('input[name="planId"]:checked').length+' selected'};
  form.onchange=updateCount;updateCount();
  form.querySelector('[data-cancel-plan-links]').onclick=()=>dialog.close();
  const searchBox=form.querySelector('#plan-link-search');
  if(!searchBox)return;
  searchBox.oninput=e=>{
    const search=e.target.value.trim().toLocaleLowerCase();let visible=0;
    form.querySelectorAll('[data-plan-link-option]').forEach(option=>{option.hidden=!option.dataset.search.includes(search);if(!option.hidden)visible++});
    form.querySelector('#plan-link-empty').hidden=visible>0;
  };
}
function savePlanGroups(label,groupId){
  clearRowSelection();
  collapsedSections.delete('plans');
  collapsedSections.delete('group-'+groupId);
  history.record('journal',journalSnapshot(state),{label});
  flushSave();
  sidebar();
  const header=document.getElementById('plan-group-'+groupId)?.previousElementSibling.querySelector('[data-disclosure]')
    || document.querySelector('[data-disclosure="plans"]');
  header.focus({preventScroll:true});revealSidebarItem(header);
}
function editPlanGroup(group=null,ids=[]){
  const selected=new Set(group?state.plans.filter(p=>p.planGroupId===group.id).map(p=>p.id):ids);
  modal(group?'Edit plan group':'New plan group',`<form id="plan-group-form" class="dialog-body plan-links-picker">
    <label class="field">Group name<input name="groupName" required autofocus value="${esc(group?.name)}" placeholder="Group name"></label>
    ${state.plans.length?`<p>Choose plans to move here. Each plan belongs to one group. Party links stay unchanged.</p>
    <label class="plan-link-search"><input type="search" id="plan-link-search" aria-label="Search growth plans" placeholder="Search plans, characters, routes or groups"></label>
    <div class="plan-link-choices">${planChoicesHTML(state,selected,partyPlanUI,true)}</div>
    <p id="plan-link-empty" hidden>No matching plans.</p>`:''}
    <div class="dialog-footer">
      ${group?'<button type="button" class="btn danger" data-remove-plan-group title="Keep all plans in Ungrouped">Delete group</button>':''}
      <output id="plan-link-count" aria-live="polite"></output>
      <button type="button" class="btn" data-cancel-plan-links>Cancel</button>
      <button class="btn primary" type="submit">${group?'Save group':'Create group'}</button>
    </div></form>`);
  dialog.classList.add('plan-links-dialog');
  const form=dialog.querySelector('#plan-group-form'),input=form.elements.groupName;
  bindPlanPicker(form);
  input.oninput=()=>input.setCustomValidity('');
  input.focus();input.select();
  form.onsubmit=e=>{
    e.preventDefault();
    const name=input.value.trim(),id=group?.id||uid();
    if(!name||name.toLowerCase()==='ungrouped'||state.planGroups?.some(g=>g.id!==id&&g.name.toLowerCase()===name.toLowerCase())){
      input.setCustomValidity(name?'Choose a different group name.':'Enter a group name.');
      input.reportValidity();return;
    }
    setPlanGroup(state,{id,name},new FormData(form).getAll('planId'));
    dialog.close();savePlanGroups(group?'Edit plan group':'Create plan group',id);
  };
  if(group)form.querySelector('[data-remove-plan-group]').onclick=()=>{
    removePlanGroup(state,group.id);
    dialog.close();savePlanGroups('Delete plan group','');
    toast('Group removed. All plans kept.',true);
  };
}
function choosePlanGroup(ids){
  if(!state.planGroups?.length){editPlanGroup(null,ids);return}
  modal('Move to group',`<div class="dialog-body group-targets">
    ${planSections(state).map(({id,name,plans})=>`<button data-move-to-group="${esc(id)}">${esc(name)}<small>${plans.length}</small></button>`).join('')}
    <button data-create-destination>${icon('plus')} New group</button></div>`);
  dialog.querySelector('[data-create-destination]').onclick=()=>{dialog.close();editPlanGroup(null,ids)};
  for(const button of dialog.querySelectorAll('[data-move-to-group]'))button.onclick=()=>{
    const id=button.dataset.moveToGroup;
    movePlans(state,ids,id);
    dialog.close();savePlanGroups('Move growth plans',id);
  };
}
events.on(document,'change',e=>{if(e.target.id==='mobile-list'){if(e.target.value==='new'){editList(true);e.target.value=state.activeList}else{state.activeList=e.target.value;save();render()}}});
function renderPartyRows(){
  document.querySelector('.party-roster').hidden=!state.people.some(p=>p.list===state.activeList);retainView(draw_renderPartyRows)}
function draw_renderPartyRows(){
  const people=state.people.filter(p=>p.list===state.activeList&&(filter==='all'||(filter==='done')===isDone(p))&&
    (p.name+' '+label(preset(p.presetId))+' '+className(p)+' '+p.note).toLowerCase().includes(query.toLowerCase()));
  clearRowSelection();
  document.querySelector('.party-canvas').classList.toggle('has-groups',people.some(p=>p.groupId));
  document.querySelector('#party-rows').innerHTML=people.map(p=>`<tr class="party-row ${p.completed?'completed-row':''} ${p.color?'colored-row':''}" data-person-row="${p.id}" data-group="${p.groupId||''}" style="--row-color:${p.color||state.groups.find(g=>g.id===p.groupId)?.color||'var(--accent)'};--completion-base:${p.color||state.groups.find(g=>g.id===p.groupId)?.color||'#6b7c91'}">
    <td><div class="person-cell"><button class="drag-handle" data-drag-person="${p.id}" title="Drag to reorder" aria-label="Reorder ${esc(p.name||'character')}">${icon('grip')}</button><button class="portrait-button" data-choose-character="${p.id}" aria-label="Choose portrait for ${esc(p.name||'character')}">${portrait(p.presetId,p.name)}</button><div class="character-fields"><input class="cell-input person-name" data-person="${p.id}" data-field="name" aria-label="Character name" placeholder="Name or nickname" list="character-presets" value="${esc(p.name)}"><input class="cell-input preset-input" data-person="${p.id}" data-field="presetId" aria-label="Character preset" list="character-presets" placeholder="Choose character" value="${esc(label(preset(p.presetId)))}"></div></div></td>
    <td><input class="cell-input number-input" type="number" min="1" max="99" data-person="${p.id}" data-field="level" aria-label="Current level" ${fixedAlly(p)?'readonly title="Fixed level"':''} placeholder="—" value="${p.level??''}"></td>
    <td><input class="cell-input number-input target-input" type="number" min="1" max="99" data-person="${p.id}" data-field="target" aria-label="Target level" ${fixedAlly(p)?'readonly title="Fixed level"':''} placeholder="—" value="${p.target??''}"></td>
    <td><div class="class-control class-tone" style="--class-color:${classColor(p.classId,p.customClass)}"><button class="class-art" ${fixedAlly(p)?'disabled':''} data-class-picker="person:${p.id}" aria-label="Choose class for ${esc(p.name)}">${classIcon(p.classId)||icon('chevron')}</button><input class="cell-input class-input" data-person="${p.id}" data-field="className" ${fixedAlly(p)?'readonly title="Fixed class"':''} aria-label="Class" placeholder="Class" list="class-names" value="${esc(p.customClass||label(job(p.classId)))}"></div></td>
    <td><input class="cell-input note-input" data-person="${p.id}" data-field="note" aria-label="Character notes" placeholder="Add a note" value="${esc(p.note)}"></td>
    <td><div class="row-actions"><button class="btn small complete-row ${p.completed?'checked':''}" data-toggle-done="${p.id}" aria-pressed="${Boolean(p.completed)}" title="${p.completed?'Click to undo completion':'Mark completed'}">${p.completed?'Done':'Complete'}</button><button class="icon-button" data-insert-person="${p.id}" title="Add character below" aria-label="Add character below ${esc(p.name||'this row')}">${icon('plus')}</button><button class="icon-button" data-delete-person="${p.id}" title="Delete character" aria-label="Delete ${esc(p.name||'character')}">${icon('trash')}</button></div></td>
  </tr>`).join('') || '<tr><td colspan="6" class="empty">No characters here.</td></tr>';
  renderGroupFrames();
}
function arrangePartyGroups(){
  const members=new Map(),people=state.people.filter(p=>p.list===state.activeList);
  for(const p of people)if(p.groupId){if(!members.has(p.groupId))members.set(p.groupId,[]);members.get(p.groupId).push(p)}
  const seen=new Set(),ordered=[];
  for(const p of people){
    if(!p.groupId)ordered.push(p);
    else if(!seen.has(p.groupId)){ordered.push(...members.get(p.groupId));seen.add(p.groupId)}
  }
  let index=0;state.people=state.people.map(p=>p.list===state.activeList?ordered[index++]:p);
}
function renderGroupFrames(){
  const canvas=document.querySelector('.party-canvas');if(!canvas)return;
  const bounds=canvas.getBoundingClientRect(),rows=[...canvas.querySelectorAll('[data-person-row]')],scale=cssScale();
  const groups=state.groups.filter(g=>g.list===state.activeList).map(group=>{
    const members=rows.filter(row=>row.dataset.group===group.id);
    return members.length?{group,first:members[0].getBoundingClientRect(),last:members.at(-1).getBoundingClientRect(),id:members[0].dataset.personRow}:null;
  }).filter(Boolean);
  const fragment=document.createDocumentFragment();
  for(const {group,first,last,id} of groups){
    const frame=document.createElement('div');frame.className='group-frame';frame.dataset.groupFrame=group.id;
    frame.style.setProperty('--group-color',group.color||'var(--accent)');
    Object.assign(frame.style,{top:(first.top-bounds.top)/scale+'px',left:(first.left-bounds.left)/scale+1+'px',width:first.width/scale-2+'px',height:(last.bottom-first.top)/scale+'px'});
    frame.innerHTML='<div class="group-label"><div class="group-tools"><button class="drag-handle" data-drag-person="'+id+'" title="Drag group" aria-label="Move group '+esc(group.title)+'">'+icon('grip')+'</button><button class="icon-button" data-ungroup="'+group.id+'" title="Ungroup" aria-label="Ungroup '+esc(group.title)+'">'+icon('close')+'</button></div><textarea class="group-title" data-group-title="'+group.id+'" aria-label="Group title" rows="2" placeholder="Group title">'+esc(group.title)+'</textarea></div>';
    fragment.append(frame);
  }
  canvas.querySelectorAll('.group-frame').forEach(frame=>frame.remove());canvas.append(fragment);
}
function paintRowSelection(){
  const surface=selectionSurfaces.find(s=>s.kind===selectionScope),root=document.querySelector(surface.root);
  document.querySelectorAll('.row-selected').forEach(row=>{if(!root?.contains(row)||!selectedRows.has(row.dataset[surface.key]))row.classList.remove('row-selected')});
  root?.querySelectorAll(surface.rows).forEach(row=>{if(selectedRows.has(row.dataset[surface.key]))row.classList.add('row-selected')});
}
function closeSelectionMenu(){selectionMenu?.remove();selectionMenu=null}
function clearRowSelection(){
  closeSelectionMenu();selectedRows.clear();
  if(selectionDrag){cancelAnimationFrame(selectionDrag.frame);selectionDrag.box.remove();selectionDrag=null}
  document.body.classList.remove('marquee-selecting');paintRowSelection();
}
function mergeSelectedRows(){
  const members=state.people.filter(p=>p.list===state.activeList&&selectedRows.has(p.id));if(!members.length)return;
  const names=[...new Set(members.map(p=>p.name).filter(Boolean))];
  const group={id:uid(),list:state.activeList,title:names.length===1?names[0]:'Group',color:nextPartyColor('groups')};
  state.groups.push(group);members.forEach(p=>p.groupId=group.id);
  state.groups=state.groups.filter(g=>state.people.some(p=>p.groupId===g.id));
  arrangePartyGroups();save();renderPartyRows();refreshPartySummary();
  const title=document.querySelector('[data-group-title="'+group.id+'"]');title.focus({preventScroll:true});title.select();
}
function updateSelectionBox(){
  const drag=selectionDrag,bounds=drag.canvas.getBoundingClientRect(),scale=cssScale();
  const x=Math.max(0,Math.min(drag.canvas.scrollWidth,(drag.clientX-bounds.left)/scale+drag.canvas.scrollLeft)),y=Math.max(0,Math.min(drag.canvas.scrollHeight,(drag.clientY-bounds.top)/scale+drag.canvas.scrollTop));
  const left=Math.min(drag.x,x),top=Math.min(drag.y,y),right=Math.max(drag.x,x),bottom=Math.max(drag.y,y);
  Object.assign(drag.box.style,{left:left+'px',top:top+'px',width:right-left+'px',height:bottom-top+'px'});
  selectedRows=new Set([...drag.canvas.querySelectorAll(drag.surface.rows)].filter(row=>{
    const r=row.getBoundingClientRect();return r.bottom>bounds.top+(top-drag.canvas.scrollTop)*scale&&r.top<bounds.top+(bottom-drag.canvas.scrollTop)*scale;
  }).filter(row=>row.getClientRects().length).map(row=>row.dataset[drag.surface.key]));
  paintRowSelection();
}
function scrollSelection(){
  if(!selectionDrag?.active)return;
  if(selectionDrag.dirty){selectionDrag.dirty=false;updateSelectionBox()}
  const y=selectionDrag.clientY,speed=y<60?-Math.min(16,(60-y)/3):y>innerHeight-60?Math.min(16,(y-innerHeight+60)/3):0;
  if(speed){const scroll=selectionDrag.canvas.closest('.sidebar-scroll,#journal');if(scroll)scroll.scrollTop+=speed;else window.scrollBy(0,speed);updateSelectionBox()}
  selectionDrag.frame=requestAnimationFrame(scrollSelection);
}
function finishSelection(cancel=false){
  if(!selectionDrag)return;
  if(selectionDrag.active&&selectionDrag.dirty)updateSelectionBox();
  const {box,frame,active}=selectionDrag;cancelAnimationFrame(frame);box.remove();selectionDrag=null;
  document.body.classList.remove('marquee-selecting');
  if(cancel||!active)selectedRows.clear();
  if(active&&!cancel){suppressSelectionClick=true;setTimeout(()=>suppressSelectionClick=false,0)}
  paintRowSelection();
}
function openContextMenu(e,html){
  e.preventDefault();closeSelectionMenu();
  playCue('open');
  selectionMenu=document.createElement('div');selectionMenu.className='row-context-menu';selectionMenu.setAttribute('role','menu');
  selectionMenu.innerHTML=html;
  document.body.append(selectionMenu);
  const scale=cssScale();
  selectionMenu.style.left=Math.min(e.clientX/scale,innerWidth/scale-selectionMenu.offsetWidth-8)+'px';
  selectionMenu.style.top=Math.min(e.clientY/scale,innerHeight/scale-selectionMenu.offsetHeight-8)+'px';
  selectionMenu.querySelector('button,input')?.focus({preventScroll:true});
  return selectionMenu;
}
function actionMenu(e,actions,targets=[],after=render){
  const colors=targets.length?`<div class="color-menu"><span>Color</span><div class="color-swatches">${partyPalette.map(color=>`<button aria-label="Color ${color}" data-color="${color}" style="background:${color}"></button>`).join('')}</div><label>Custom<input type="color" aria-label="Custom color" value="${targets[0].color||partyPalette[0]}"></label></div>`:'';
  const menu=openContextMenu(e,actions.map(([name],i)=>`<button role="menuitem" data-menu-action="${i}">${esc(name)}</button>`).join('')+colors);
  menu.querySelectorAll('[data-menu-action]').forEach(button=>button.onclick=()=>{closeSelectionMenu();actions[Number(button.dataset.menuAction)][1]()});
  const apply=color=>{targets.forEach(item=>item.color=color);save();closeSelectionMenu();after()};
  menu.querySelectorAll('[data-color]').forEach(button=>button.onclick=()=>apply(button.dataset.color));
  const custom=menu.querySelector('input[type=color]');if(custom)custom.onchange=e=>apply(e.target.value);
}
function duplicateParties(ids){
  for(const id of ids){
    const source=state.lists.find(l=>l.id===id),copy={...source,id:uid(),name:source.name+' · Copy',color:nextPartyColor('lists'),planIds:linkedPlans(state,id).map(plan=>plan.id)};
    const people=new Map(),groups=new Map();
    const copies=state.people.filter(p=>p.list===id).map(p=>{const next={...p,id:uid(),list:copy.id};people.set(p.id,next.id);return next});
    const frames=state.groups.filter(g=>g.list===id).map(g=>{const next={...g,id:uid(),list:copy.id};groups.set(g.id,next.id);return next});
    copies.forEach(p=>{if(p.groupId)p.groupId=groups.get(p.groupId)});
    const entries=state.entries.filter(n=>n.list===id).map(n=>({...n,id:uid(),list:copy.id,personId:people.get(n.personId)||''}));
    state.lists.push(copy);state.people.push(...copies);state.groups.push(...frames);state.entries.push(...entries);state.activeList=copy.id;
  }
  state.page='party';save();render();
}
function removeParties(ids){
  const old=structuredClone(state);
  state.lists=state.lists.filter(l=>!ids.includes(l.id));state.people=state.people.filter(p=>!ids.includes(p.list));
  state.groups=state.groups.filter(g=>!ids.includes(g.list));state.entries=state.entries.filter(n=>!ids.includes(n.list));
  if(!state.lists.length)state.lists.push({id:uid(),name:'My party',route:'',color:partyPalette[0]});
  if(ids.includes(state.activeList))state.activeList=state.lists[0].id;
  save();render();toast('Party removed',()=>{state=old;save();render()});
}
function editRoutes(items){
  modal('Route label',`<form class="dialog-body" id="route-form"><label class="field">Route<input name="route" list="route-names" value="${esc(items[0].route||'')}" placeholder="Choose a route or type a label"></label>${routeDatalist()}<div class="dialog-footer"><button class="btn primary">Save route</button></div></form>`);
  document.querySelector('#route-form').onsubmit=e=>{e.preventDefault();const route=new FormData(e.target).get('route').trim();items.forEach(item=>item.route=route);save();dialog.close();render()};
}
events.on(document,'contextmenu',e=>{
  if(e.target.closest('dialog,.class-drawer,.row-context-menu,#map-root'))return;
  if(e.target.closest('.plan-group-head'))return;
  const linked=e.target.closest('.sidebar-party-plans [data-open-plan]');
  const surface=linked?selectionSurfaces.find(s=>s.kind==='plans'):selectionSurfaces.find(s=>e.target.closest(s.root));
  const row=linked?document.querySelector(`.plan-link[data-open-plan="${CSS.escape(linked.dataset.openPlan)}"]`).closest('[data-sort-id]'):surface&&e.target.closest(surface.rows);
  let kind=surface?.kind;
  if(!kind&&selectedRows.size&&(main.contains(e.target)||e.target.closest('#sidebar')))kind=selectionScope;
  if(row&&(selectionScope!==kind||!selectedRows.has(row.dataset[surface.key]))){clearRowSelection();selectionScope=kind;selectedRows.add(row.dataset[surface.key]);paintRowSelection()}
  const ids=selectionScope===kind?[...selectedRows]:[];
  if(kind==='lists'&&ids.length){
    const items=state.lists.filter(l=>ids.includes(l.id));
    actionMenu(e,[['New party',()=>editList(true)],['Edit party',()=>editList(false,items[0].id)],['Route label',()=>editRoutes(items)],['Duplicate party',()=>duplicateParties(ids)],['Delete party',()=>removeParties(ids)]],items);return;
  }
  if(kind==='plans'&&ids.length){
    const items=state.plans.filter(p=>ids.includes(p.id));
    actionMenu(e,[
      ['New growth plan',()=>chooseCharacter('new-plan',items[0].planGroupId)],
      ['Move to group',()=>choosePlanGroup(ids)],
      ['Route label',()=>editRoutes(items)],
      ['Duplicate plan',()=>{items.forEach(p=>addPlan(p,{...structuredClone(p),id:uid(),name:p.name+' · Copy'}));state.page='plan';calculatePlan()}],
      ['Delete plan',()=>{const old=structuredClone(state);state.plans=state.plans.filter(p=>!ids.includes(p.id));if(ids.includes(state.activePlan)){state.activePlan=state.plans[0]?.id;state.page=state.plans.length?'plan':'party';planResult=null}save();render();if(state.page==='plan')calculatePlan();toast('Plan removed',()=>{state=old;save();render();if(state.page==='plan')calculatePlan()})}]
    ]);return;
  }
  if(kind==='plan'&&ids.length){
    const steps=ids.map(i=>activePlan().steps[Number(i)]);
    actionMenu(e,[['Complete selected',()=>completePlanSteps(ids.map(Number),true)],['Mark active',()=>completePlanSteps(ids.map(Number),false)],['Skip selected',()=>{setPlanStepKind(activePlan(),ids.map(Number),'exam');calculatePlan()}],['Restore selected',()=>{setPlanStepKind(activePlan(),ids.map(Number),'level');calculatePlan()}],['Change class',()=>chooseClass('steps',ids.map(Number))],['Show details',()=>{steps.forEach(s=>s.expanded=true);save();renderPlanOutput()}],['Hide details',()=>{steps.forEach(s=>s.expanded=false);save();renderPlanOutput()}]]);return;
  }
  if(kind==='seed'&&ids.length){
    const indexes=ids.map(Number).sort((a,b)=>a-b),g=recordGrowth();
    const update=()=>{cancelSearch();seedResults=null;clearRowSelection();save();renderSeed()};
    actionMenu(e,[['Clear selected',()=>{indexes.forEach(i=>g.observations[i]=Array(9).fill(0));update()}],['Duplicate records',()=>{const copy=indexes.map(i=>g.observations[i].slice());g.observations.splice(indexes.at(-1)+1,0,...copy);update()}],['Delete records',()=>{const old=structuredClone(g.observations);g.observations=g.observations.filter((_,i)=>!indexes.includes(i));update();toast('Records removed',()=>{g.observations=old;update()})}],['Paste records',pasteObservations]]);return;
  }
  if(kind==='notes'&&ids.length){
    const entries=state.entries.filter(n=>ids.includes(n.id));
    actionMenu(e,[['Complete selected',()=>{entries.forEach(completeEntry);save();renderParty()}],['Mark active',()=>{entries.forEach(n=>n.done=false);save();renderParty()}],['Delete notes',()=>{const old=state.entries;state.entries=old.filter(n=>!ids.includes(n.id));save();renderJournal();toast('Notes removed',()=>{state.entries=old;save();renderJournal()})}]]);return;
  }
  const group=e.target.closest('.group-frame');
  if(kind==='party'&&ids.length){
    const items=state.people.filter(p=>ids.includes(p.id));
    const done=value=>{items.forEach(p=>p.completed=value);save();renderPartyRows();refreshPartySummary()};
    actionMenu(e,[['Merge',mergeSelectedRows],['Complete selected',()=>done(true)],['Mark active',()=>done(false)],['Change class',()=>chooseClass('people',ids)]],items,()=>{renderPartyRows();sidebar()});return;
  }
  if(group){actionMenu(e,[],[state.groups.find(g=>g.id===group.dataset.groupFrame)],renderPartyRows);return}
  if(e.target.closest('input,textarea,select'))return;
  actionMenu(e,[['New party',()=>editList(true)],['New growth plan',()=>chooseCharacter('new-plan')],['Seed finder',()=>{state.page='seed';save();render()}],['Clear selection',clearRowSelection]]);
},true);

events.on(document,'click',e=>{
  if(!suppressSelectionClick)return;
  e.preventDefault();e.stopImmediatePropagation();suppressSelectionClick=false;
},true);
bindWeaveFeedback(events);
events.on(document,'scroll',closeSelectionMenu,true);
events.on(document,'input',e=>{if(e.target.dataset.groupTitle){state.groups.find(g=>g.id===e.target.dataset.groupTitle).title=e.target.value;save()}});
events.on(window,'resize',()=>{closeSelectionMenu();renderGroupFrames()});
function addPerson(afterId){
  const p={id:uid(),list:state.activeList,name:'',target:null,level:null,classId:'',customClass:'',presetId:'',note:'',completed:false,color:''};
  if(afterId&&person(afterId).groupId)p.groupId=person(afterId).groupId;
  const index=afterId?state.people.findIndex(p=>p.id===afterId)+1:state.people.length;
  state.people.splice(index,0,p);
  filter='all';query='';save();
  document.querySelector('#party-search').value='';
  document.querySelectorAll('[data-filter]').forEach(b=>b.classList.toggle('active',b.dataset.filter==='all'));
  renderPartyRows();refreshPartySummary();
  const field=document.querySelector('[data-person="'+p.id+'"][data-field="name"]');
  field.focus();
  reveal(field.closest('tr'),0,-6);
}
function savePartyOrder(){
  const rows=[...document.querySelectorAll('#party-rows [data-person-row]')];
  const visible=new Set(rows.map(row=>row.dataset.personRow));
  const ordered=rows.map(row=>person(row.dataset.personRow));
  let index=0;
  state.people=state.people.map(p=>visible.has(p.id)?ordered[index++]:p);
  arrangePartyGroups();
  save();refreshPartySummary();playCue('select');
}
let rowDrag=null,sidebarDrag=null;
function saveSidebarOrder(kind,row){
  const ids=[...row.parentElement.querySelectorAll(':scope > [data-sort-id]')].map(el=>el.dataset.sortId);
  if(kind==='plans')reorderPlans(state,row.closest('[data-plan-group]')?.dataset.planGroup||'',ids);
  else state.lists=ids.map(id=>state.lists.find(item=>item.id===id));
  save();sidebar();playCue('select');
}
function previewPlanDrop(){
  const drag=sidebarDrag;
  const scroll=drag.row.closest('.sidebar-scroll'),bounds=scroll.getBoundingClientRect();
  const y=Math.max(bounds.top+1,Math.min(bounds.bottom-1,drag.y));
  const speed=Math.max(-12,Math.min(12,Math.min(0,y-bounds.top-30)+Math.max(0,y-bounds.bottom+30)));
  const top=scroll.scrollTop;
  if(speed)scroll.scrollTop+=speed;
  if(scroll.scrollTop!==top)drag.frame=requestAnimationFrame(previewPlanDrop);
  drag.marker?.classList.remove('drop-target','drop-before','drop-after');
  const sections=[...scroll.querySelectorAll('[data-plan-group]')];
  const section=sections.find(el=>el.getBoundingClientRect().bottom>=y)??sections.at(-1);
  const head=section.querySelector('.plan-group-head');
  const items=section.querySelector('.plan-group-items');
  const rows=[...items.children].filter(el=>el!==drag.row);
  const onHeader=items.hidden||!rows.length||y<=head.getBoundingClientRect().bottom;
  const before=!onHeader&&rows.find(el=>{
    const rect=el.getBoundingClientRect();return y<rect.top+rect.height/2;
  });
  drag.marker=onHeader?head:before||rows.at(-1);
  drag.marker.classList.add(onHeader?'drop-target':before?'drop-before':'drop-after');
  drag.groupId=section.dataset.planGroup;
  drag.order=rows.map(row=>row.dataset.sortId);
  drag.order.splice(before?rows.indexOf(before):rows.length,0,drag.row.dataset.sortId);
}
function finishSidebarDrag(commit){
  if(!sidebarDrag)return;
  const {kind,active,row,next,marker,frame,order,groupId}=sidebarDrag;sidebarDrag=null;document.body.classList.remove('dragging-person');
  row.classList.remove('sidebar-dragging');
  if(marker){
    cancelAnimationFrame(frame);
    marker.classList.remove('drop-target','drop-before','drop-after');
    if(commit){
      movePlans(state,[row.dataset.sortId],groupId);
      reorderPlans(state,groupId,order);
      savePlanGroups('Move growth plan',groupId);
      playCue('select');
      revealSidebarItem(document.querySelector(`.plan-link[data-open-plan="${CSS.escape(row.dataset.sortId)}"]`));
    }
    return;
  }
  if(commit&&active)saveSidebarOrder(kind,row);
  else if(active)row.parentElement.insertBefore(row,next);
}
function rowBlock(row){
  return row.dataset.group?[...row.parentElement.querySelectorAll('[data-person-row]')].filter(other=>other.dataset.group===row.dataset.group):[row];
}
function moveDraggedRow(){
  const {rows,y}=rowDrag,parent=rows[0].parentElement,seen=new Set();
  const next=[...parent.children].find(other=>{
    if(rows.includes(other))return false;
    const key=other.dataset.group||other.dataset.personRow;if(seen.has(key))return false;seen.add(key);
    const block=rowBlock(other);return y<(block[0].getBoundingClientRect().top+block.at(-1).getBoundingClientRect().bottom)/2;
  });
  if(next!==rows.at(-1).nextElementSibling){rows.forEach(row=>parent.insertBefore(row,next||null));renderGroupFrames()}
}
function scrollDraggedRow(){
  if(!rowDrag?.active)return;
  if(rowDrag.dirty){rowDrag.dirty=false;moveDraggedRow()}
  const {y}=rowDrag;
  const speed=y<60?-Math.min(16,(60-y)/3):y>innerHeight-60?Math.min(16,(y-innerHeight+60)/3):0;
  if(speed){window.scrollBy(0,speed);moveDraggedRow()}
  rowDrag.frame=requestAnimationFrame(scrollDraggedRow);
}
function finishRowDrag(commit){
  if(!rowDrag)return;
  if(rowDrag.active&&rowDrag.dirty)moveDraggedRow();
  const {rows,handle,frame,active}=rowDrag;
  cancelAnimationFrame(frame);
  rows.forEach(row=>row.classList.remove('row-dragging'));document.body.classList.remove('dragging-person');rowDrag=null;
  if(!active)return;
  if(commit){savePartyOrder();renderPartyRows();document.querySelector('[data-drag-person="'+handle.dataset.dragPerson+'"]').focus({preventScroll:true})}else renderPartyRows();
}
events.on(document,'pointerdown',e=>{
  if(e.button!==0)return;
  if(e.target.closest('.row-context-menu'))return;
  closeSelectionMenu();
  const sidebarHandle=e.target.closest('[data-sidebar-drag]');
  if(sidebarHandle){e.preventDefault();clearRowSelection();const row=sidebarHandle.closest('[data-sort-id]');sidebarDrag={row,next:row.nextElementSibling,kind:sidebarHandle.dataset.sidebarDrag,startY:e.clientY,active:false};return}
  const handle=e.target.closest('[data-drag-person]');
  if(handle){
    e.preventDefault();clearRowSelection();
    const row=document.querySelector('[data-person-row="'+handle.dataset.dragPerson+'"]');
    rowDrag={rows:rowBlock(row),handle,startX:e.clientX,startY:e.clientY,y:e.clientY,active:false,frame:0};return;
  }
  const surface=selectionSurfaces.find(s=>e.target.closest(s.root))||selectionSurfaces.find(s=>{
    const root=document.querySelector(s.root);if(!root||!main.contains(e.target))return false;
    const r=root.getBoundingClientRect();return e.clientX>=r.left-40&&e.clientX<=r.right+40&&e.clientY>=r.top&&e.clientY<=r.bottom+16;
  });
  clearRowSelection();
  if(!surface||e.target.closest('select,a,.level-select,[data-disclosure],.sidebar-party-plans,.plan-group-head')||e.pointerType==='touch')return;
  const canvas=document.querySelector(surface.root);
  selectionScope=surface.kind;
  const canvasBounds=canvas.getBoundingClientRect();
  if(e.clientX<canvasBounds.left-40||e.clientX>canvasBounds.right+40||e.clientY>canvasBounds.bottom+16)return;
  const first=canvas.querySelector(surface.rows);if(!first||e.clientY<first.getBoundingClientRect().top)return;
  const input=e.target.closest('input,textarea'),inputBounds=input?.getBoundingClientRect();
  if(!input&&!e.target.closest('button'))e.preventDefault();
  const bounds=canvas.getBoundingClientRect(),box=document.createElement('div');box.className='row-marquee';box.hidden=true;canvas.append(box);
  selectionDrag={canvas,box,surface,input,inputBounds,pointerId:e.pointerId,x:Math.max(0,(e.clientX-bounds.left)/cssScale()+canvas.scrollLeft),y:(e.clientY-bounds.top)/cssScale()+canvas.scrollTop,clientX:e.clientX,clientY:e.clientY,startX:e.clientX,startY:e.clientY,active:false,frame:0};
});

events.on(document,'dragstart',e=>{if(selectionDrag)e.preventDefault()},true);
events.on(document,'pointermove',e=>{
  if(sidebarDrag){
    const {row,startY}=sidebarDrag;if(!sidebarDrag.active&&Math.abs(e.clientY-startY)<5)return;
    sidebarDrag.active=true;document.body.classList.add('dragging-person');row.classList.add('sidebar-dragging');e.preventDefault();
    if(row.closest('[data-plan-group]')){
      sidebarDrag.y=e.clientY;cancelAnimationFrame(sidebarDrag.frame);previewPlanDrop();return;
    }
    const next=[...row.parentElement.children].find(other=>other!==row&&e.clientY<other.getBoundingClientRect().top+other.getBoundingClientRect().height/2)||null;
    if(next!==row.nextElementSibling)row.parentElement.insertBefore(row,next);return;
  }
  if(selectionDrag){
    Object.assign(selectionDrag,{clientX:e.clientX,clientY:e.clientY});
    if(!selectionDrag.active){
      if(Math.hypot(e.clientX-selectionDrag.startX,e.clientY-selectionDrag.startY)<5)return;
      const bounds=selectionDrag.inputBounds;if(bounds&&e.clientY>=bounds.top&&e.clientY<=bounds.bottom&&e.clientX>=bounds.left&&e.clientX<=bounds.right)return;
      selectionDrag.active=true;selectionDrag.box.hidden=false;selectionDrag.input?.blur();window.getSelection().removeAllRanges();
      selectionDrag.canvas.setPointerCapture(selectionDrag.pointerId);
      document.body.classList.add('marquee-selecting');scrollSelection();
    }
    e.preventDefault();selectionDrag.dirty=true;return;
  }
  if(!rowDrag)return;
  rowDrag.y=e.clientY;
  if(!rowDrag.active){
    if(Math.hypot(e.clientX-rowDrag.startX,e.clientY-rowDrag.startY)<5)return;
    rowDrag.active=true;rowDrag.rows.forEach(row=>row.classList.add('row-dragging'));document.body.classList.add('dragging-person');scrollDraggedRow();
  }
  e.preventDefault();rowDrag.dirty=true;
});
events.on(document,'pointerup',e=>{if(e.button===0){finishSidebarDrag(true);finishRowDrag(true);finishSelection()}});
events.on(document,'pointercancel',()=>{finishSidebarDrag(false);finishRowDrag(false);finishSelection(true)});
events.on(document,'keydown',e=>{
  if(e.key==='Escape'){closeClassPicker(true);finishSidebarDrag(false);finishRowDrag(false);clearRowSelection();return}
  const sidebarHandle=e.target.closest('[data-sidebar-drag]');
  if(sidebarHandle&&['ArrowUp','ArrowDown'].includes(e.key)){
    e.preventDefault();
    const row=sidebarHandle.closest('[data-sort-id]'),other=e.key==='ArrowUp'?row.previousElementSibling:row.nextElementSibling;
    if(other?.hasAttribute('data-sort-id')){
      const kind=sidebarHandle.dataset.sidebarDrag;
      row.parentElement.insertBefore(row,e.key==='ArrowUp'?other:other.nextElementSibling);
      saveSidebarOrder(kind,row);
      const handle=document.querySelector(`[data-sort-id="${CSS.escape(row.dataset.sortId)}"] [data-sidebar-drag="${kind}"]`);
      handle.focus({preventScroll:true});revealSidebarItem(handle);
    }
    return;
  }
  const handle=e.target.closest('[data-drag-person]');
  if(!handle||!['ArrowUp','ArrowDown'].includes(e.key))return;
  e.preventDefault();
  const row=document.querySelector('[data-person-row="'+handle.dataset.dragPerson+'"]'),rows=rowBlock(row),other=e.key==='ArrowUp'?rows[0].previousElementSibling:rows.at(-1).nextElementSibling;
  if(!other)return;
  const neighbor=rowBlock(other),next=e.key==='ArrowUp'?neighbor[0]:neighbor.at(-1).nextElementSibling;
  rows.forEach(item=>row.parentElement.insertBefore(item,next));
  savePartyOrder();renderPartyRows();document.querySelector('[data-drag-person="'+handle.dataset.dragPerson+'"]').focus({preventScroll:true});
});
function refreshPartySummary(){
  const people=state.people.filter(p=>p.list===state.activeList);
  document.querySelector('.page-header .subtitle').innerHTML=partySubtitle(state.lists.find(l=>l.id===state.activeList),people);
  const select=document.querySelector('#note-form').elements.personId, selected=select.value;
  select.innerHTML='<option value="">Free note</option>'+people.map(p=>`<option value="${p.id}">${esc(p.name||'Unnamed')}</option>`).join('');
  select.value=selected;
  sidebar();renderPartyPlans();
}
events.on(document,'input',e=>{
  const input=e.target.closest('[data-person][data-field]');if(!input)return;
  if(!input.validity.valid)return;
  const p=person(input.dataset.person),field=input.dataset.field,value=input.value;
  if(field==='level'||field==='target')p[field]=value===''?null:Number(value);
  else if(field==='className'){const c=classes.find(c=>label(c)===value||c.name===value||c.en.toLowerCase()===value.trim().toLowerCase());p.classId=c?.id||'';p.customClass=c?'':value;input.parentElement.querySelector('.class-art').innerHTML=classIcon(p.classId)||icon('chevron');input.parentElement.style.setProperty('--class-color',classColor(p.classId,p.customClass))}
  else if(field==='presetId'){assignPreset(p,matchCharacter(value))}
  else{p[field]=value;if(field==='name'){const c=matchCharacter(value);if(c){assignPreset(p,c);input.closest('tr').querySelector('[data-field="presetId"]').value=label(c)}}}
  if(field==='name'||field==='presetId')refreshPresetRow(input.closest('tr'),p);
  save();
});
events.on(document,'change',e=>{if(e.target.matches('[data-person][data-field]'))refreshPartySummary()});
function completeEntry(entry){
  const p=person(entry.personId);entry.done=true;
  if(fixedAlly(p))return;
  if(p&&entry.kind==='level')p.level=entry.level;
  if(p&&entry.kind==='class'){const c=classes.find(c=>label(c)===entry.className||c.name===entry.className||c.en===entry.className);p.classId=c?.id||'';p.customClass=c?'':entry.className}
}
function renderJournal(){retainView(draw_renderJournal)}
function draw_renderJournal(){
  const entries=state.entries.filter(e=>e.list===state.activeList).slice(-40);
  document.querySelector('#journal').innerHTML=entries.map(e=>`<article class="entry ${e.done?'done':''}" data-note-row="${e.id}"><div class="entry-body"><div class="entry-text">${esc(e.text)}</div><div class="entry-meta">${esc(person(e.personId)?.name||'Note')} · ${new Date(e.time).toLocaleTimeString('en',{hour:'2-digit',minute:'2-digit'})}${e.kind==='level'?' · Lv. '+e.level:''}${e.kind==='class'?' · '+esc(e.className):''}</div></div><div class="entry-actions">${!e.done?`<button class="btn soft small" data-complete="${e.id}">Complete</button>`:'<span class="inline-note">Done</span>'}<button class="icon-button" data-delete-entry="${e.id}" aria-label="Delete note">${icon('close')}</button></div></article>`).join('');
  const scroll=document.querySelector('#journal');scroll.scrollTop=scroll.scrollHeight;
}
function modal(title,body){dialog.className='';dialog.onclick=null;dialog.innerHTML=`<div class="dialog-header"><h2>${title}</h2><button class="icon-button" data-close aria-label="Close dialog">${icon('close')}</button></div>${body}`;dialog.showModal();dialog.querySelector('[data-close]').onclick=()=>dialog.close()}
function editList(create=false,id=state.activeList){
  const list=create?{id:uid(),name:'',route:'',color:nextPartyColor('lists')}:state.lists.find(l=>l.id===id);
  modal(create?'New party':'Edit party',`<form id="list-form" class="dialog-body"><label class="field">Party name<input name="name" required value="${esc(list.name)}" placeholder="Party name"></label><label class="field">Route<input name="route" list="route-names" value="${esc(routeLabel(list.route)||'')}" placeholder="Choose a route or type a label"></label>${routeDatalist()}<div class="route-presets">${routeTabs.slice(0,4).map(([route])=>`<button type="button" data-party-route="${route}">${routeBadge(route)}</button>`).join('')}</div><div class="dialog-footer">${!create?'<button type="button" class="btn danger" id="delete-list">Delete party</button>':''}<div class="right"><button class="btn primary">Save party</button></div></div></form>`);
  document.querySelectorAll('[data-party-route]').forEach(button=>button.onclick=()=>document.querySelector('#list-form').elements.route.value=routeLabel(button.dataset.partyRoute));
  document.querySelector('#list-form').onsubmit=e=>{e.preventDefault();const data=new FormData(e.target);list.name=data.get('name').trim();list.route=routeKey(data.get('route').trim());if(create)state.lists.push(list);state.activeList=list.id;state.page='party';query='';filter='all';save();dialog.close();render();if(create)window.scrollTo(0,0)};
  if(!create)document.querySelector('#delete-list').onclick=()=>{dialog.close();removeParties([list.id])};
}
function options(items,value,empty){return(empty!==undefined?`<option value="">${empty}</option>`:'')+items.map(c=>`<option value="${esc(c.id)}" ${c.id===value?'selected':''}>${esc(preset(c.id)?characterLabel(c):label(c))}</option>`).join('')}
const classTiers=[['基础','Base'],['初级','Beginner'],['中级','Intermediate'],['上级','Advanced'],['最上级','Master'],['神将','Legend']];
function mountButton(classId,mountId,target){
  const type=mountTypeInfo(classId);if(!type)return '';
  const mount=mountInfo(compatibleMount(classId,mountId));
  return `<button type="button" class="mount-choice" style="--class-color:${classColor(classId)}" data-mount-picker="${target}" title="${esc(mount?mountTooltip(mount.id,Number(mount.id.split(':')[1]),job(classId).mountMultiplier):'Choose a mount to compare its stats and growth')}" aria-label="Choose mount${target.startsWith('step:')?' for step '+(Number(target.slice(5))+1):''}"><img src="${type[1]}" alt=""><span><small>Mount · ${type[0]}</small><strong>${esc(mount?mountRecord(mount.id).name+' · Bond '+(Number(mount.id.split(':')[1])+1):'Choose mount')}</strong></span>${icon('chevron')}</button>`;
}
function chooseMount(target){
  closeClassPicker();
  const g=growth(),index=target==='config'?null:Number(target.slice(5)),step=index===null?g:g.steps[index];
  const classId=step.classId,type=mountTypeInfo(classId);if(!type)return;
  let search='',rarity='All',bond=Number(mountInfo(step.mountId)?.id.split(':').at(-1)||0),previewId=null;
  const selectedId=compatibleMount(classId,step.mountId),families=mountFamilies(classId);
  const panel=document.createElement('aside');panel.id='class-drawer';panel.className='class-drawer mount-drawer';panel.setAttribute('aria-label','Choose mount');
  panel.innerHTML=`<div class="drawer-heading"><h2>Choose mount</h2><button class="icon-button" data-close-mount aria-label="Close mount picker">${icon('close')}</button></div><div class="class-picker"><div class="mount-context">${classIcon(classId)}<span><strong>${esc(job(classId).en)}</strong><small>${type[0]}${index===null?'':' · Step '+(index+1)}</small></span></div><label class="search picker-search"><input id="mount-search" aria-label="Search mounts" placeholder="Search mount"></label><select id="mount-rarity-filter" aria-label="Mount encounter rarity"><option value="All">All encounters</option>${Object.entries(rarityLabels).filter(([key])=>families.some(family=>family.rarity===key)).map(([key,name])=>`<option value="${key}">${name}</option>`).join('')}</select><div class="mount-bonds"><span>Bond</span><div role="group" aria-label="Bond level"></div></div><div class="mount-preview-summary" role="status"></div><div class="class-results mount-results"></div></div>`;
  showPicker(panel,'mount',target);
  const summary=panel.querySelector('.mount-preview-summary');
  const original=structuredClone(g),baseline=state.page==='plan'?planResult:null;
  let painted=false,preview=null;
  const previewHTML=id=>mountPreview(id,Number(mountInfo(id)?.id.split(':').at(-1)||0),job(classId).mountMultiplier);
  const hint=()=>{summary.innerHTML=previewHTML(selectedId)};
  const restore=()=>{preview?.cancel();if(painted){paintPlanRows(baseline,original);painted=false}hint()};
  if(baseline)preview=createMountPreview(original,index===null?null:[index],({plan,result},id)=>{
    paintPlanRows(result,plan,baseline.rows);painted=true;
    const changed=result.rows.filter((row,i)=>compareGrowthRows(baseline.rows[i],row).changed).length;
    summary.innerHTML=`${previewHTML(id)}<span>${changed} ${changed===1?'row':'rows'} with different gains</span><div class="growth-preview-legend"><b>More</b><b>Less</b><span>Current → Preview</span></div>`;
  },error=>{restore();summary.textContent=error.message});
  disposeClassPreview=restore;
  function draw(){
    panel.querySelector('.mount-bonds>div').innerHTML=Array.from({length:5},(_,level)=>`<button type="button" data-mount-bond="${level}" aria-pressed="${level===bond}" class="${level===bond?'active':''}">${level+1}</button>`).join('');
    const found=families.filter(family=>(rarity==='All'||family.rarity===rarity)&&`${family.name} ${family.description} ${rarityLabels[family.rarity]}`.toLowerCase().includes(search));
    panel.querySelector('.mount-results').innerHTML=`<button class="mount-option ${!selectedId?'selected':''}" data-pick-mount=""><span class="mount-empty">—</span><span><strong>No mount</strong></span>${!selectedId?icon('check'):''}</button>`+found.map(family=>{
      const mount=family.bonds[bond];
      return `<article class="mount-option-card"><button class="mount-option ${selectedId===mount.id?'selected':''}" style="--class-color:${classColor(classId)}" data-pick-mount="${mount.id}" title="${esc(mountTooltip(mount.id,bond,job(classId).mountMultiplier))}"><img src="${family.icon}" alt=""><span><strong>${esc(family.name)}</strong>${mountBadge(family.id)}<small>Bond ${bond+1}</small><span class="ride-bonus-line"><b>Stats</b>${mountChips(mount.id,bond)}</span><span class="ride-bonus-line"><b>Growth${job(classId).mountMultiplier!==1?' ×'+job(classId).mountMultiplier:''}</b>${mountChips(mount.id,bond,'growth',job(classId).mountMultiplier)}</span></span>${selectedId===mount.id?icon('check'):''}</button><details class="mount-more"><summary>Stats & care</summary>${mountDetails(family.id,{bond,multiplier:job(classId).mountMultiplier,controls:false})}</details></article>`;
    }).join('');
  }
  function hover(id){
    if(previewId===id)return;previewId=id;
    panel.querySelectorAll('[data-pick-mount]').forEach(button=>button.classList.toggle('preview-mount',button.dataset.pickMount===id));
    if(preview)preview.show(id);else summary.innerHTML=previewHTML(id);
  }
  panel.onpointerover=event=>{const button=event.target.closest('[data-pick-mount]');if(button)hover(button.dataset.pickMount)};
  panel.addEventListener('focusin',event=>{const button=event.target.closest('[data-pick-mount]');if(button)hover(button.dataset.pickMount)});
  panel.querySelector('.mount-results').onpointerleave=()=>{previewId=null;restore();panel.querySelectorAll('.preview-mount').forEach(button=>button.classList.remove('preview-mount'))};
  panel.onclick=event=>{
    if(event.target.closest('[data-close-mount]')){closeClassPicker(true);return}
    const level=event.target.closest('[data-mount-bond]');
    if(level){
      bond=Number(level.dataset.mountBond);previewId=null;restore();draw();
      panel.querySelector('[data-mount-bond].active')?.focus({preventScroll:true});
      return;
    }
    const button=event.target.closest('[data-pick-mount]');if(!button)return;
    applyPlanMount(g,button.dataset.pickMount,index===null?null:[index]);
    applyPickerChoice(panel,target);
  };
  panel.querySelector('#mount-search').oninput=event=>{search=event.target.value.trim().toLowerCase();previewId=null;restore();draw()};
  panel.querySelector('#mount-rarity-filter').onchange=event=>{rarity=event.target.value;previewId=null;restore();draw()};
  draw();hint();panel.querySelector('#mount-search').focus({preventScroll:true});
}
function classButton(id,target){return `<button type="button" class="class-choice class-tone" style="--class-color:${classColor(id)}" data-class-picker="${target}" aria-label="${target==='config'?'Choose class':target.startsWith('step:')?'Class for step '+(Number(target.slice(5))+1):'Choose character class'}">${classIcon(id)}<span>${esc(label(job(id))||'Class')}</span>${icon('chevron')}</button>`}
let disposeClassPreview=null,disposeClassPickerState=null;
function showPicker(panel,kind,target){
  const selector='[data-'+kind+'-picker="'+CSS.escape(target)+'"]';
  panel.dataset.trigger=selector;
  main.querySelector(selector)?.setAttribute('aria-expanded','true');
  document.body.append(panel);
}
async function applyPickerChoice(panel,target){
  const view=visibleViewKey;
  save();closeClassPicker(true);
  if(target==='modifier'){
    document.querySelector('#stat-class-control').outerHTML=statModifierControl(growth());
    renderPlanOutput();
  }else if(state.page==='plan')await calculatePlan(target==='config');
  else if(state.page==='seed'){cancelSearch();seedResults=null;renderSeed()}
  else renderPartyRows();
  // Recalculation can replace the originating cell. Never steal focus from a later action.
  if(view!==visibleViewKey||document.querySelector('#class-drawer'))return;
  const trigger=main.querySelector(panel.dataset.trigger);
  if(document.activeElement===document.body)trigger?.focus({preventScroll:true});
  pulse(trigger);
}
function closeClassPicker(interactive=false){
  const panel=document.querySelector('#class-drawer');
  if(!panel)return;
  disposeClassPickerState?.();disposeClassPickerState=null;
  disposeClassPreview?.();disposeClassPreview=null;
  const comparison=document.querySelector('#class-comparison');
  const trigger=main.querySelector(panel.dataset.trigger);
  trigger?.removeAttribute('aria-expanded');
  if(interactive){
    dismissPicker(panel,comparison);
    trigger?.focus({preventScroll:true});
  }else{panel.remove();comparison?.remove()}
}
function statModifierControl(g){
  const id=g.showClassBonuses?g.modifierClassId:'',name=g.showClassBonuses?(id?label(job(id)):'Follow each row'):'Base stats';
  return `<div class="stat-class-control" id="stat-class-control"><span>Stat class</span><button type="button" class="class-choice class-tone" style="--class-color:${classColor(id)}" data-class-picker="modifier" aria-label="Choose stat modifier class">${classIcon(id)}<span>${esc(name)}</span>${icon('chevron')}</button></div>`;
}
function classComparisonContext(target,g,selection){
  if(!g){const p=target==='people'?person(selection[0]):person(target.slice(7));return {characterId:p.presetId,attributes:Array(9).fill(null),classId:p.classId||defaultClass(),level:p.level}}
  const index=target.startsWith('step:')?Number(target.slice(5)):target==='steps'?Math.min(...selection.map(Number)):g.selectedStep;
  const row=target!=='config'&&state.page==='plan'?planResult?.rows[index]:null;
  return {characterId:g.characterId,attributes:row?row.beforeStats:g.stats,
    classId:target==='modifier'&&g.showClassBonuses&&g.modifierClassId?g.modifierClassId:(row?.classId||g.classId),level:row?.beforeLevel??g.level};
}
function classComparisonHTML(context,id){
  const comparison=compareClassStats(context.characterId,context.attributes,context.classId,id);
  const signed=value=>value>0?'+'+value:String(value),tone=value=>value>0?'positive':value<0?'negative':'neutral';
  return `<div class="comparison-heading"><span>Class comparison${context.level?' · Lv. '+context.level:''}</span><strong>${comparison.known?'Stats after reclass':'Class modifiers'}</strong></div><div class="comparison-classes"><span>${classIcon(context.classId)}${esc(job(context.classId).en)}</span>${icon('chevron')}<strong style="--class-color:${classColor(id)}">${classIcon(id)}${esc(job(id).en)}</strong></div><div class="comparison-grid">${stats.map((name,index)=>`<div class="comparison-stat stat-${index}"><span>${name}</span><div><small>${comparison.current[index]??'—'}</small><span>→</span><strong>${comparison.next[index]??'—'}</strong></div><b class="comparison-delta ${tone(comparison.delta[index])}">${signed(comparison.delta[index])}</b></div>`).join('')}</div><div class="comparison-total"><span>${comparison.known?'Total · includes HP':'Modifier difference'}</span><strong>${comparison.total??'—'}</strong><b class="comparison-delta ${tone(comparison.totalDelta)}">${signed(comparison.totalDelta)}</b></div>`;
}
function chooseClass(target,selection=[]){
  if(target==='people'){
    selection=selection.filter(id=>!fixedAlly(person(id)));
    if(!selection.length)return toast('These allies have fixed classes.');
  }
  if(target.startsWith('person:')&&fixedAlly(person(target.slice(7))))return;
  const g=state.page==='party'?null:growth();
  const choices=g?availableClasses(g):classes.filter(c=>c.playable);
  closeClassPicker();
  const panel=document.createElement('aside');panel.id='class-drawer';panel.className='class-drawer';panel.setAttribute('aria-label','Choose class');
  panel.innerHTML='<div class="drawer-heading"><h2>Choose class</h2><button class="icon-button" data-close-class aria-label="Close class picker">'+icon('close')+'</button></div>'+`<div class="class-picker"><label class="search picker-search"><input id="class-search" aria-label="Search classes" placeholder="Search class"></label><div class="class-tier-tabs"></div><div class="class-results"></div></div>`;
  showPicker(panel,'class',target);
  const context=classComparisonContext(target,g,selection);
  const growthPreview=state.page==='plan'&&planResult&&(target==='config'||target==='steps'||target.startsWith('step:'));
  const comparison=document.createElement(growthPreview?'div':'aside');
  if(growthPreview){comparison.className='growth-preview-summary';comparison.setAttribute('role','status');panel.querySelector('.picker-search').after(comparison)}
  else{comparison.id='class-comparison';comparison.className='class-comparison';comparison.setAttribute('aria-label','Class stat comparison');document.body.append(comparison)}
  let routePreview=null,restorePreview=null;
  if(growthPreview){
    const original=structuredClone(g),baseline=planResult;
    const indexes=target==='config'?null:target==='steps'?selection.map(Number):[Number(target.slice(5))];
    let painted=false;
    const hint=()=>{comparison.innerHTML='<strong>Level-up preview</strong><span>Hover or use ↑ ↓ to compare gains.</span><div class="growth-preview-legend"><b>More</b><b>Less</b><span>Current → Preview</span></div>'};
    restorePreview=()=>{routePreview.cancel();if(painted){paintPlanRows(baseline,original);painted=false}hint()};
    routePreview=createClassPreview(original,indexes,({plan,result},classId)=>{
      paintPlanRows(result,plan,baseline.rows);painted=true;
      const changed=result.rows.filter((row,index)=>!baseline.rows[index]||compareGrowthRows(baseline.rows[index],row).changed).length;
      comparison.innerHTML='<strong>'+esc(job(classId).en)+' · Preview</strong><span>'+changed+(changed===1?' row':' rows')+' with different gains</span><div class="growth-preview-legend"><b>More</b><b>Less</b><span>Current → Preview</span></div><small>Skipped rows show unspent gains. Click or press Enter to apply.</small>';
    },error=>{restorePreview();comparison.textContent=error.message});
    disposeClassPreview=restorePreview;
    hint();
  }
  let previewId='';
  const preview=id=>{if(id===previewId)return;previewId=id;if(routePreview)routePreview.show(id);else comparison.innerHTML=classComparisonHTML(context,id);panel.querySelectorAll('[data-pick-class]').forEach(button=>button.classList.toggle('preview-class',button.dataset.pickClass===id))};
  panel.onpointerover=e=>{const button=e.target.closest('[data-pick-class]');if(button)preview(button.dataset.pickClass)};
  panel.addEventListener('focusin',e=>{const button=e.target.closest('[data-pick-class]');if(button)preview(button.dataset.pickClass)});
  if(growthPreview)panel.querySelector('.class-results').onpointerleave=()=>{previewId='';restorePreview();panel.querySelectorAll('.preview-class').forEach(button=>button.classList.remove('preview-class'))};
  if(target==='modifier')panel.querySelector('.picker-search').insertAdjacentHTML('afterend','<div class="modifier-modes"><button data-modifier-mode="base">Base stats</button><button data-modifier-mode="row">Follow each row</button></div>');
  panel.querySelector('[data-close-class]').onclick=()=>closeClassPicker(true);
  function draw({tier,search}){
    previewId='';restorePreview?.();
    panel.querySelector('.class-tier-tabs').innerHTML=[['','All'],...classTiers].map(([id,name])=>`<button data-class-tier="${id}" class="${tier===id?'active':''}">${name}</button>`).join('');
    const found=choices.filter(c=>(!tier||c.tier===tier)&&(label(c)+' '+c.name).toLowerCase().includes(search.trim().toLowerCase()));
    panel.querySelector('.class-results').innerHTML=classTiers.filter(([id])=>found.some(c=>c.tier===id)).map(([id,en])=>`<section><h3>${en}</h3><div class="class-option-grid">${found.filter(c=>c.tier===id).map(c=>`<button data-pick-class="${c.id}" class="class-option class-tone ${c.id===previewId?'preview-class':''}" style="--class-color:${classColor(c.id)}">${classIcon(c.id)}<span><strong>${esc(c.en)}</strong></span></button>`).join('')}</div></section>`).join('')||'<div class="empty">No classes found.</div>';
  }
  panel.onclick=e=>{
    const mode=e.target.closest('[data-modifier-mode]');
    if(mode){g.showClassBonuses=mode.dataset.modifierMode==='row';g.modifierClassId='';applyPickerChoice(panel,target);return}
    const tab=e.target.closest('[data-class-tier]');
    if(tab){
      pickerState.setTier(tab.dataset.classTier);
      panel.querySelector('[data-class-tier].active')?.focus({preventScroll:true});
      return;
    }
    const selected=e.target.closest('[data-pick-class]');if(!selected)return;
    const id=selected.dataset.pickClass;
    if(target==='modifier'){g.modifierClassId=id;g.showClassBonuses=true}
    else if(target==='config'){applyPlanClass(g,id);seedResults=null}
    else if(target==='steps'||target.startsWith('step:'))applyPlanClass(g,id,target==='steps'?selection.map(Number):[Number(target.slice(5))]);
    else for(const p of target==='people'?state.people.filter(p=>selection.includes(p.id)):[person(target.slice(7))]){p.classId=id;p.customClass=''}
    applyPickerChoice(panel,target);
  };
  const pickerState=bindClassPickerState(panel,draw,classTiers.map(([id])=>id));
  disposeClassPickerState=()=>pickerState.dispose();
  if(!growthPreview)preview(context.classId);panel.querySelector('#class-search').focus({preventScroll:true});
}
function configHTML(g,forPlan=false){
  const c=preset(g.characterId),rates=ratesFor(g);
  return `<section class="card form-card config-card"><div class="config-top"><div class="character-hero"><button class="portrait-button hero-portrait" data-choose-character="${forPlan?'plan':'seed'}" aria-label="Choose character">${portrait(c.id)}</button><div><span class="eyebrow">${esc(routeLabel(g.route)||'FIRE EMBLEM')}</span><h2>${esc(c.en)}</h2><p class="hero-badges"><span class="class-badge class-tone" style="--class-color:${classColor(g.classId)}">${esc(label(job(g.classId)))}</span><span class="hero-level">Lv. <strong>${g.level}</strong></span></p></div><button class="btn small" data-choose-character="${forPlan?'plan':'seed'}">Change character</button></div><div class="config-row"><div class="field">Class${classButton(g.classId,'config')}</div><label class="field">Starting level<input id="growth-level" type="number" min="1" max="98" value="${g.level}"></label><label class="field">Chapter<select id="growth-phase"><option value="0" ${g.phase===0?'selected':''}>Part 1–2</option><option value="1" ${g.phase===1?'selected':''}>Part 3+</option></select></label></div></div><div class="compact-stats"><div class="stat-row-labels"><span></span><span>Base stats</span><span>Growth %</span></div>${stats.map((s,i)=>`<div class="compact-stat stat-${i}"><strong>${s}</strong><input aria-label="${s} base stat" data-stat="${i}" type="number" min="0" max="999" value="${g.stats[i]??''}" placeholder="—"><input aria-label="${s} growth rate" data-rate="${i}" type="number" min="0" max="300" value="${g.rates?.[i]??''}" placeholder="${rates[i]}"></div>`).join('')}</div><div class="config-bottom">${mountTypeInfo(g.classId)?`<div class="field config-mount">${mountButton(g.classId,g.mountId,'config')}</div>`:''}<label class="field minimum-field">Minimum gains<input id="growth-minimum" type="number" min="0" max="9" value="${g.minimum}"></label><div class="config-tools">${c.id===annaId?`<select id="anna-join" aria-label="Load Anna’s joining stats" class="btn small">
      <option value="">Load joining stats</option>${annaJoins.map(r=>`<option value="${r.section}">Sec. ${r.section} · Lv. ${r.level}</option>`).join('')}
    </select>`:'<button class="btn small" id="load-base-stats">Load base stats</button>'}<button class="btn small" id="reset-rates">Reset growth</button></div></div></section>`;
}

function bindConfig(){
  const g=growth();
  const update=()=>{cancelSearch();planResult=null;seedResults=null;save();if(state.page==='plan')calculatePlan(true);else render()};
  for(const [id,key]of [['growth-level','level'],['growth-minimum','minimum'],['growth-phase','phase']])document.querySelector('#'+id).onchange=e=>{if(!e.target.reportValidity())return;g[key]=['level','minimum','phase'].includes(key)?Number(e.target.value):e.target.value;if(key==='classId'||key==='mountId')g.rates=null;if(key==='classId')g.mountId='';if(key==='phase'){g.minimum=preset(g.characterId).minimum[g.phase];if(!canUseClass(g.characterId,g.classId,g.phase))g.classId=defaultClass();for(const step of g.steps||[])if(!canUseClass(g.characterId,step.classId,g.phase))step.classEdited=false;}if(state.page==='plan')g.targetLevel=Math.max(g.targetLevel,g.level+1);update()};
  document.querySelector('#reset-rates').onclick=()=>{g.rates=null;update()};
  const annaSelect=document.querySelector('#anna-join');
  if(annaSelect)annaSelect.onchange=()=>{
    const join=annaJoins.find(r=>r.section===Number(annaSelect.value));
    if(!join)return;
    Object.assign(g,annaStart(job(preset(annaId).classId),join));
    if(state.page==='plan')g.targetLevel=Math.max(g.targetLevel,g.level+1);
    update();
  };
  else document.querySelector('#load-base-stats').onclick=()=>{const base=freshGrowth(g.characterId,g.route);g.level=base.level;g.stats=base.stats;g.classId=base.classId;update()};
  document.querySelectorAll('[data-rate]').forEach(el=>el.onchange=()=>{cancelSearch();const values=[...document.querySelectorAll('[data-rate]')];g.rates=values.map(e=>e.value===''?null:Number(e.value));if(g.rates.every(v=>v===null))g.rates=null;planResult=null;seedResults=null;save();if(state.page==='plan')calculatePlan()});
  document.querySelectorAll('[data-stat]').forEach(el=>el.onchange=()=>{cancelSearch();g.stats[Number(el.dataset.stat)]=el.value===''?null:Number(el.value);planResult=null;seedResults=null;save();if(state.page==='plan')calculatePlan()});
}
function submittedSeed(event){
  event.preventDefault();
  const value=new FormData(event.target).get('seed');
  if(Number(value)>0x7fffffff){playCue('error');toast('Seed must be between 0 and 0x7fffffff');return}
  playCue('confirm');
  return value;
}
function renderSeed(){retainView(draw_renderSeed)}
function draw_renderSeed(){
  const g=growth();
  const previous=document.querySelector('.observation-table'),scrollX=window.scrollX,scrollY=window.scrollY,advancedOpen=document.querySelector('.advanced')?.open;
  main.innerHTML=shell('Find your seed',`${g.observations.length} consecutive level-ups`, '<button class="btn" data-action="paste-observations">Paste records</button>')+configHTML(g)+
    `<section class="card"><div class="toolbar"><h2>Level-up gains</h2><span class="inline-note">0 → +1 → +2 → ?</span></div><div class="table-scroll"><div class="seed-canvas"><table class="observation-table"><thead><tr><th>Level</th>${stats.map((s,i)=>`<th class="stat-${i}">${s}</th>`).join('')}<th></th></tr></thead><tbody>${g.observations.map((row,i)=>`<tr data-observation-row="${i}"><td><span class="level-range"><span class="level-from">${g.level+i}</span><span class="level-arrow">→</span><strong class="level-to">${g.level+i+1}</strong></span></td>${row.map((v,j)=>`<td class="stat-${j}"><button class="stat-toggle ${v===null?'unknown':v>0?'on':''}" data-observation="${i},${j}" aria-label="Level ${g.level+i+1} ${stats[j]} gain ${v??'unknown'}">${v===null?'?':v>0?'+'+v:'0'}</button></td>`).join('')}<td><button class="icon-button" data-remove-observation="${i}" aria-label="Remove level ${g.level+i+1}">${icon('close')}</button></td></tr>`).join('')}</tbody></table></div></div><div class="table-bottom"><button class="btn small" data-action="add-observation">Add level</button><div class="seed-controls"><button class="btn small" data-action="clear-observations">Clear</button><button class="btn primary" id="find-seed" ${running?'disabled':''}>${running?'Searching…':'Find seed'}</button>${running?'<button class="btn" data-action="stop-search">Stop</button>':''}</div></div><div class="seed-status" id="seed-status" role="status">${running?'<span>Searching the full seed range…</span><progress></progress>':''}</div></section>
    <div class="seed-note"><span>Random growth · 5+ consecutive levels · No exams between records</span><a href="https://fireemblem.top/growth-seed" target="_blank" rel="noreferrer">Game data & rules</a></div>
    <section class="card form-card"><div class="plan-header" style="margin:0"><h2>Already have a seed?</h2><form id="known-seed" class="seed-controls"><input name="seed" aria-label="Known seed" placeholder="0x7fa1660c" value="${esc(g.seed)}" required pattern="(?:0[xX][0-9a-fA-F]{1,8}|[0-9]+)"><button class="btn" type="submit">Open plan</button></form></div></section>`;
  bindConfig();
  document.querySelector('#find-seed').onclick=runSearch;
  document.querySelector('#known-seed').onsubmit=e=>{const v=submittedSeed(e);if(!v)return;addPlan(g,{seed:v});state.page='plan';save();calculatePlan()};
  if(seedResults)showSeeds(seedResults);
  if(previous)window.scrollTo({left:scrollX,top:scrollY,behavior:'instant'});
}
function cancelSearch(){if(controller)controller.abort();controller=null;running=false}
async function runSearch(){
  const g=growth();if(g.observations.length<5){toast('Add at least 5 consecutive levels');return}
  if(g.level+g.observations.length>99){toast('Records must end at level 99 or below');return}
  const config=structuredClone(g);controller=new AbortController();const signal=controller.signal;running=true;seedResults=null;renderSeed();
  try{const result=await findSeeds(config,p=>{const el=document.querySelector('#seed-status');if(el&&state.page==='seed')el.innerHTML=`${(p.processed/p.total*100).toFixed(1)}% scanned · ${p.found?.length??p.found??0} candidates<progress value="${p.processed}" max="${p.total}"></progress>`},signal);if(signal.aborted)return;seedResults=result;running=false;controller=null;if(state.page==='seed'){if(result.matchCount===1)await useSeed(config,result.seeds[0]);else renderSeed()}}
  catch(error){if(signal.aborted)return;running=false;controller=null;renderSeed();document.querySelector('#seed-status').textContent=error.message}
}
async function useSeed(config,seed){
  const settings=seedPlanSettings(config,seed);
  addPlan(config,{...settings,name:label(preset(config.characterId))+' · '+settings.seed.slice(-4)});
  state.page='plan';save();await calculatePlan();window.scrollTo(0,0);
}
function showSeeds(result){
  const el=document.querySelector('#seed-status');if(!el)return;
  el.innerHTML=`${result.matchCount===0?'No matching seed. Check the gains, class and growth settings.':result.matchCount===1?'One matching seed.':`${result.matchCount} candidates. Add another level to narrow it down.`}<div class="candidate-list">${result.seeds.slice(0,30).map(s=>`<button class="candidate" data-use-seed="${s}">0x${s.toString(16).padStart(8,'0')}</button>`).join('')}</div>`;
}
function pasteObservations(){
  modal('Paste level-up gains',`<form id="paste-form" class="dialog-body"><label class="field">HP · Str · Mag · Spd · Dex · Def · Res · Lck · Cha<textarea name="records" rows="7" required placeholder="1 0 0 0 1 0 0 0 0"></textarea></label><p class="form-error" id="paste-error"></p><div class="dialog-footer"><div class="right"><button class="btn primary">Use records</button></div></div></form>`);
  document.querySelector('#paste-form').onsubmit=e=>{e.preventDefault();const rows=new FormData(e.target).get('records').trim().split(/\n/).map(line=>line.trim().split(/[\s,，|]+/).filter(Boolean).map(x=>x==='?'?null:Number(x.replace(/^\+/,''))));if(rows.some(r=>r.length!==9||r.some(v=>v!==null&&(!Number.isInteger(v)||v<0||v>9)))){document.querySelector('#paste-error').textContent='Use 9 gains per line, separated by spaces, tabs or commas.';return}cancelSearch();growth().observations=rows;seedResults=null;save();dialog.close();renderSeed()};
}
let planRevision=0;
async function calculatePlan(refreshConfig=false){
  closeClassPicker();
  const g=activePlan(),revision=++planRevision;
  if(g.seed===''){planResult=null;save();render();return}
  prepareSteps(g);g.selectedStep=Math.min(g.selectedStep,g.steps.length-1);save();
  try{const result=await simulatePlan(structuredClone(g));if(revision!==planRevision||state.activePlan!==g.id)return;planResult=result;if(state.page==='plan'){if(main.dataset.planId===g.id){if(refreshConfig){const scrollY=window.scrollY;main.querySelector('.config-card').outerHTML=configHTML(g,true);bindConfig();main.querySelector('#plan-target').min=g.level+1;main.querySelector('#plan-target').value=g.targetLevel;window.scrollTo({top:scrollY,behavior:'instant'})}renderPlanOutput()}else render()}}
  catch(error){if(revision!==planRevision)return;planResult=null;render();playCue('error');toast(error.message)}
}
function statSummary(row,title,g){
  const selected=title==='Selected',level=selected?row.beforeLevel:row.level;
  const {known,values,total,label:mode}=displayPlanStats(g,row,selected);
  return `<section class="stat-summary ${selected?'current-summary':''}"><div class="summary-heading"><span>${title}</span><strong class="summary-level">Lv. ${level}</strong><small title="${g.showClassBonuses?esc(label(job(g.modifierClassId||row.classId))):''}">${mode}</small></div><div class="summary-stats">${stats.map((s,i)=>`<div class="stat-${i}"><small>${s}</small><strong>${known?'':'+'}${values[i]}</strong></div>`).join('')}<div class="stat-total" title="Includes HP"><small>Total</small><strong>${known?'':'+'}${total}</strong></div></div></section>`;
}
function statCell(row,step,index,g,display,current){
  const preview=row.preview||row,value=preview.gains[index];
  const before=current&&(current.preview||current),changed=before&&value!==before.gains[index];
  const rolls=source=>source.draws.filter(d=>d.stat===index).map(d=>d.value.toFixed(2)).join(' · ')||'—';
  const rng=rolls(preview),oldRng=before&&rolls(before),rngChanged=before&&rng!==oldRng;
  const gain=changed?gainComparisonHTML(before.gains[index],value):'<span class="'+(value?'gain':'zero')+'">'+(value?'+'+value:'—')+'</span>';
  const title=before?'Growth: '+before.rates[index]+'% → '+preview.rates[index]+'%; gain: +'+before.gains[index]+' → +'+value:'Growth: '+preview.rates[index]+'%';
  return '<td class="gain-cell stat-'+index+(changed?(value>before.gains[index]?' growth-gain-up':' growth-gain-down'):'')+'" title="'+title+'">'+gain+((g.showRng||step.expanded)?'<span class="cell-rng '+(rngChanged?'rng-changed':'')+'" title="Random rolls: '+(rngChanged?oldRng+' → ':'')+rng+'">'+rng+'</span>':'')+((g.showStats||step.expanded)?'<span class="cell-attribute" title="'+display.label+'">'+(display.known?'':'+')+display.values[index]+'</span>':'')+'</td>';
}
function renderPlan(){retainView(draw_renderPlan)}
function draw_renderPlan(){
  closeClassPicker();
  disposePlanHeader?.();disposePlanHeader=null;
  const g=activePlan();main.dataset.planId=g.id;
  main.innerHTML=shell(`<input class="plan-title" id="plan-name" aria-label="Plan name" value="${esc(g.name)}">`,'Growth plan',`<button class="btn" data-action="new-plan">New plan</button><button class="btn" data-page="seed">Find seed</button>`)+configHTML(g,true)+
    `<div class="plan-header"><form id="plan-seed" class="seed-controls"><label class="field">Seed<input name="seed" aria-label="Plan seed" placeholder="Enter seed" value="${esc(g.seed)}" required pattern="(?:0[xX][0-9a-fA-F]{1,8}|[0-9]+)"></label><button class="btn primary">Simulate</button></form><div class="plan-view-controls"><label class="view-toggle"><input type="checkbox" id="show-rng" ${g.showRng?'checked':''}>RNG</label><label class="view-toggle"><input type="checkbox" id="show-stats" ${g.showStats?'checked':''}>Stats</label>${statModifierControl(g)}<label class="field target-level">To level<input id="plan-target" type="number" min="${g.level+1}" max="99" value="${g.targetLevel}"></label></div></div><div id="plan-output"></div>`;
  bindConfig();
  document.querySelector('#plan-name').oninput=e=>{g.name=e.target.value;save();sidebar()};
  document.querySelector('#plan-seed').onsubmit=e=>{const value=submittedSeed(e);if(!value)return;g.seed=value;calculatePlan()};
  document.querySelector('#plan-target').onchange=e=>{if(!e.target.reportValidity())return;g.targetLevel=Number(e.target.value);calculatePlan()};
  for(const [id,key]of [['show-rng','showRng'],['show-stats','showStats']])document.querySelector('#'+id).onchange=e=>{g[key]=e.target.checked;save();renderPlanOutput()};
  renderPlanOutput();
}
function renderPlanOutput(){
  closeClassPicker();
  const g=activePlan(),scrollX=window.scrollX,scrollY=window.scrollY,tableScroll=document.querySelector('.plan-card .table-scroll')?.scrollLeft||0;
  let licensePanel=document.querySelector('#plan-license-budget');
  if(!licensePanel){licensePanel=document.createElement('section');licensePanel.id='plan-license-budget';licensePanel.className='card license-budget';document.querySelector('#plan-output').before(licensePanel)}
  renderLicensePanel(licensePanel,g,state,save);
  updatePlanLabel(g);
  const focused=document.activeElement,focusAttribute=['data-plan-complete','data-plan-complete-next','data-plan-skip','data-class-picker','data-mount-picker','data-detail-step','data-select-step'].find(name=>focused?.hasAttribute(name));
  const focusIndex=focusAttribute?focused.getAttribute(focusAttribute):null;
  if(!planResult){document.querySelector('#plan-output').innerHTML='<section class="card empty">Enter a seed to see your next level-ups.</section>';return}
  const rows=planResult.rows,selected=rows[g.selectedStep]||rows[0];
  const output=document.querySelector('#plan-output');
  const newTable=!output.querySelector('.plan-table');
  if(newTable){
    output.innerHTML=`<div class="plan-summaries" id="plan-summaries">${statSummary(selected,'Selected',g)}${statSummary(rows.at(-1),'Final',g)}</div><section class="card plan-card"><div class="plan-progress">${progressHTML(g)}</div><div class="table-scroll"><div class="plan-canvas"><table class="plan-table"><colgroup><col class="col-status"><col class="col-level"><col class="col-class"><col class="col-exams">${stats.map(()=>'<col>').join('')}<col class="col-total"><col class="col-step"></colgroup><thead><tr><th>Status</th><th>Level</th><th>Class</th><th class="exam-heading" title="Minimum whole-number pass rate needed to pass the exam at this step">Min. pass rate</th>${stats.map((s,i)=>`<th class="stat-${i}">${s}</th>`).join('')}<th>Total</th><th>Step</th></tr></thead><tbody></tbody></table></div></div><div class="plan-footer"><button class="btn" data-action="extend-plan" ${g.targetLevel>=99?'disabled':''}>${g.targetLevel>=99?'Level 99':'Show 10 more levels'}</button><span class="inline-note">${rows.filter(r=>r.kind==='exam').length} exam skips</span><button class="btn small" id="save-plan-person">Link to party</button></div></section>`;
    output.onchange=e=>{
      const el=e.target;
      if(el.matches('[data-select-step]')){
        closeClassPicker();
        const current=activePlan();current.selectedStep=Number(el.dataset.selectStep);save();
        output.querySelectorAll('[data-plan-row]').forEach(row=>{const selected=Number(row.dataset.planRow)===current.selectedStep;row.classList.toggle('selected-step',selected);row.querySelector('[data-select-step]').checked=selected});
        output.querySelector('#plan-summaries').innerHTML=statSummary(planResult.rows[current.selectedStep],'Selected',current)+statSummary(planResult.rows.at(-1),'Final',current);
        pulse(el.closest('.level-select'));
        reveal(output.querySelector('#plan-summaries > :first-child'),-6,0);
      }
    };
    output.querySelector('#save-plan-person').onclick=linkPlan;
  }
  paintPlanRows(planResult,g);
  output.querySelector('.plan-progress').innerHTML=progressHTML(g);
  output.querySelector('#plan-summaries').innerHTML=statSummary(selected,'Selected',g)+statSummary(rows.at(-1),'Final',g);
  const extend=output.querySelector('[data-action="extend-plan"]');extend.disabled=g.targetLevel>=99;extend.textContent=(g.targetLevel>=99?'Level 99':'Show 10 more levels');
  output.querySelector('.plan-footer .inline-note').textContent=rows.filter(r=>r.kind==='exam').length+' exam skips';
  paintRowSelection();
  output.querySelector('.table-scroll').scrollLeft=tableScroll;
  if(focusAttribute)output.querySelector('['+focusAttribute+'="'+focusIndex+'"]')?.focus({preventScroll:true});
  window.scrollTo({left:scrollX,top:scrollY,behavior:'instant'});
  if(newTable){disposePlanHeader?.();disposePlanHeader=mountStickyHeader(output.querySelector('.plan-table'),document.querySelector('#workspace-bar'),cssScale)}
}
function paintPlanRows(result,g,baseline=[]){
  const body=document.querySelector('#plan-output .plan-table tbody');
  result.rows.forEach((r,i)=>{
    const row=body.rows[i]||body.insertRow(),current=baseline[i],markup=planRowHTML(r,i,g,current);
    row.dataset.planRow=i;
    row.classList.add('plan-step');
    row.classList.toggle('exam-step',r.kind==='exam');
    row.classList.toggle('completed-step',g.steps[i].completed===true);
    row.classList.toggle('selected-step',i===g.selectedStep);
    row.classList.toggle('class-preview-row',Boolean(current&&(r.classId!==current.classId||r.mountId!==current.mountId||r.before!==current.before)));
    if(row._markup!==markup){row.innerHTML=markup;row._markup=markup}
  });
  while(body.rows.length>result.rows.length)body.deleteRow(-1);
}
function planRowHTML(r,i,g,current){
  const step=g.steps[i],exam=r.kind==='exam',gains=(r.preview||r).gains,display=displayPlanStats(g,r);
  const comparison=current&&compareGrowthRows(current,r),total=gains.reduce((n,v)=>n+v,0);
  const totalChanged=comparison&&comparison.totalBefore!==comparison.totalAfter;
  const seedChanged=current&&current.before!==r.before;
  return `<td class="plan-status-cell">${completionButton(step,i)}</td><td><div class="level-cell"><label class="level-select" title="${esc((step.classSkip?'Change class to ':exam?'Skip level-up · ':'Level up · ')+(job(step.classId)?.en||''))} · Select this level"><input type="radio" name="selected-level" aria-label="Select step ${i+1}, level ${r.beforeLevel}" data-select-step="${i}" ${i===g.selectedStep?'checked':''}>${classIcon(step.classId)}<span class="level-step-label"><span class="level-range"><span class="level-from">${r.beforeLevel}</span><span class="level-arrow">→</span><strong class="level-to">${r.level}</strong></span><small class="${exam?'':'step-caption-empty'}">Exam skip</small></span></label><button class="icon-button detail-toggle ${step.expanded?'expanded':''}" data-detail-step="${i}" aria-label="Details for step ${i+1}">${icon('chevron')}</button></div>${(g.showRng||step.expanded)?`<code class="cell-seed ${seedChanged?'rng-changed':''}" title="${seedChanged?'Seed: '+current.before.toString(16).padStart(8,'0')+' → ':''}${r.before.toString(16).padStart(8,'0')}">${r.before.toString(16).padStart(8,'0')}</code>`:''}</td>
    <td><div class="plan-class-controls">${classButton(step.classId,'step:'+i)}${mountButton(step.classId,step.mountId,'step:'+i)}</div></td>
    <td class="exam-cell">${examCellHTML(r,{showRng:g.showRng,expanded:step.expanded,previous:current})}</td>
    ${stats.map((_,j)=>statCell(r,step,j,g,display,current)).join('')}
    <td class="gain-cell step-total ${!exam&&totalChanged?(total>comparison.totalBefore?'growth-gain-up':'growth-gain-down'):''}">${exam?'—':totalChanged?gainComparisonHTML(comparison.totalBefore,total):total}${(g.showStats||step.expanded)?`<span class="cell-attribute">${display.known?'':'+'}${display.total}</span>`:''}</td>
    <td class="plan-step-action"><button class="step-skip ${exam?'on':''} ${step.classSkip?'class-bound-skip':''}" data-plan-skip="${i}" aria-pressed="${exam}" ${step.classSkip?'disabled':''} title="${step.classSkip?'Class changes require a skip. Change the class to remove this binding.':exam?'Restore level-up':'Use one exam instead of level-up'}">${step.classSkip?'Class skip':exam?'Restore':'Skip'}</button></td>`;
}
function linkPlan(){
  const g=growth();
  modal('Link plan to party',`<form id="link-form" class="dialog-body"><label class="field">Character<select name="personId"><option value="">Add ${esc(preset(g.characterId).name)}</option>${state.people.map(p=>`<option value="${p.id}" ${g.personId===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select></label><div class="dialog-footer"><div class="right"><button class="btn primary">Link character</button></div></div></form>`);
  document.querySelector('#link-form').onsubmit=e=>{e.preventDefault();let p=person(new FormData(e.target).get('personId'));if(!p){p={id:uid(),list:state.activeList,name:label(preset(g.characterId)),level:g.level,target:g.targetLevel,presetId:g.characterId,classId:g.classId,customClass:'',note:'',color:''};state.people.push(p)}p.presetId=g.characterId;g.personId=p.id;linkPlanToParty(state,p.list,g.id);save();dialog.close();sidebar();toast('Plan linked to '+p.name)};
}
async function togglePlanStep(index){
  const plan=activePlan(),step=plan.steps[index];if(!step||step.classSkip)return;
  const restore=step.kind==='exam';
  setPlanStepKind(plan,[index],restore?'level':'exam');
  await calculatePlan();
  if(main.dataset.planId===plan.id)pulse(main.querySelector('[data-plan-skip="'+index+'"]'));
}
function completePlanSteps(indexes,completed){
  markPlanSteps(activePlan(),indexes,completed);save();renderPlanOutput();
  if(indexes.length===1)pulse(main.querySelector('[data-plan-complete="'+indexes[0]+'"]'));
  pulse(main.querySelector('.plan-progress-count strong'));
}
function confirmPlanReset(){
  const plan=activePlan();
  const name=plan.name.trim()||label(preset(plan.characterId));
  modal('Reset this plan?',`<div class="dialog-body">
    <p class="reset-plan-name">${esc(name)}</p>
    <p>This clears all skips, class and mount changes in the table, and completed steps.</p>
    <p class="reset-plan-kept">Your seed, starting settings, target level and party links will stay the same.</p>
    <div class="dialog-footer"><div class="right">
      <button type="button" class="btn" data-cancel-reset autofocus>Cancel</button>
      <button type="button" class="btn" data-confirm-reset>Reset plan</button>
    </div></div>
  </div>`);
  dialog.classList.add('reset-plan-dialog');
  dialog.querySelector('[data-cancel-reset]').onclick=()=>dialog.close();
  dialog.querySelector('[data-confirm-reset]').onclick=()=>{
    if(!dialog.open)return;
    dialog.close();
    if(state.page!=='plan'||state.activePlan!==plan.id||!state.plans.includes(plan))return;
    clearRowSelection();
    resetPlanSteps(plan);
    history.record('journal',journalSnapshot(state),{label:'Reset growth plan'});
    calculatePlan();
    toast('Plan reset',true);
  };
}
events.on(document,'click',async e=>{
  if(e.target.closest('[data-new-plan-group]')){editPlanGroup();return}
  const editGroup=e.target.closest('[data-edit-plan-group]');
  if(editGroup){editPlanGroup(state.planGroups.find(group=>group.id===editGroup.dataset.editPlanGroup));return}
  const groupPlan=e.target.closest('[data-add-group-plan]');
  if(groupPlan){chooseCharacter('new-plan',groupPlan.dataset.addGroupPlan);return}
  if(e.target.closest('[data-reset-plan]')){confirmPlanReset();return}
  if(e.target.closest('[data-link-party-plans]')){choosePartyPlans();return}
  const partyStep=e.target.closest('[data-party-step-complete]');
  if(partyStep){
    const plan=linkedPlans(state,state.activeList).find(plan=>plan.id===partyStep.dataset.partyPlan),index=Number(partyStep.dataset.partyStepComplete);
    if(plan&&planActionGroups(plan).some(group=>group.actions.some(action=>action.steps.some(step=>step.index===index)))){prepareSteps(plan);markPlanSteps(plan,[index],plan.steps[index].completed!==true);save();renderPartyPlans(plan.id)}
    return;
  }
  const completeStep=e.target.closest('[data-plan-complete]');if(completeStep){const index=Number(completeStep.dataset.planComplete);completePlanSteps([index],activePlan().steps[index].completed!==true);return}
  const completeNext=e.target.closest('[data-plan-complete-next]');if(completeNext){const next=planProgress(activePlan()).next;if(next>=0)completePlanSteps([next],true);return}
  const mountPicker=e.target.closest('[data-mount-picker]');if(mountPicker){chooseMount(mountPicker.dataset.mountPicker);return}
  const classPicker=e.target.closest('[data-class-picker]');if(classPicker){chooseClass(classPicker.dataset.classPicker);return}
  const choose=e.target.closest('[data-choose-character]');if(choose){chooseCharacter(choose.dataset.chooseCharacter);return}
  const disclosure=e.target.closest('[data-disclosure]');
  if(disclosure){
    const kind=disclosure.dataset.disclosure,open=disclosure.getAttribute('aria-expanded')==='true';
    if(kind==='links'){
      const id=disclosure.closest('[data-sort-id]').dataset.sortId;
      if(open)expandedParties.delete(id);else expandedParties.add(id);
      selectSidebarItem();
      if(!open)linkedPlans(state,id).forEach(updatePlanLabel);
    }else{
      if(open)collapsedSections.add(kind);else collapsedSections.delete(kind);
      syncDisclosures(disclosure.closest('.sidebar-scroll'));
    }
    return;
  }
  const openPlan=e.target.closest('[data-open-plan]');if(openPlan){
    const plan=state.plans.find(plan=>plan.id===openPlan.dataset.openPlan);if(!plan)return;
    planParty=openPlan.classList.contains('plan-link')?null:openPlan.closest('[data-sort-id]')?.dataset.sortId||state.activeList;
    if(planParty)state.activeList=planParty;
    const step=openPlan.hasAttribute('data-plan-step')?Number(openPlan.dataset.planStep):null;
    if(step===null&&state.page==='plan'&&state.activePlan===plan.id){
      selectSidebarItem(true);save();return;
    }
    if(Number.isInteger(step)&&plan.steps[step])plan.selectedStep=step;
    state.activePlan=plan.id;state.activeGrowth=plan.characterId;state.page='plan';planResult=null;
    await calculatePlan();
    if(step!==null&&state.page==='plan'&&state.activePlan===plan.id){
      const row=document.querySelector('[data-plan-row="'+step+'"]');
      row?.scrollIntoView({block:'center',behavior:'instant'});row?.querySelector('[data-select-step]')?.focus({preventScroll:true});
    }
    return;
  }
  const page=e.target.closest('[data-page]'),list=e.target.closest('[data-list]');
  if(page||list){
    const next=list?'party':page.dataset.page;
    if(next==='map')mapDestination={quest:page.dataset.recruitQuest,licenses:page.dataset.licenseMap,chapter:page.dataset.compareChapter};
    if(state.page===next&&(!list||state.activeList===list.dataset.list)){
      selectSidebarItem(true);return;
    }
    if(state.page==='plan'){++planRevision;state.activeGrowth=activePlan().characterId}
    if(list)state.activeList=list.dataset.list;
    state.page=next;
    if(next==='plan'){
      state.activeGrowth=activePlan().characterId;
      planResult=null;await calculatePlan();
    }else{save();render()}
    return;
  }
  const seedPerson=e.target.closest('[data-person-seed]');if(seedPerson){const p=person(seedPerson.dataset.personSeed);if(fixedAlly(p))return;state.activeGrowth=p.presetId;state.page='seed';const fresh=!state.growth[p.presetId],g=growth();g.personId=p.id;if(fresh){g.level=p.level||g.level;g.classId=p.classId||g.classId}seedResults=null;planResult=null;save();render();return}
  const fil=e.target.closest('[data-filter]');if(fil){filter=fil.dataset.filter;document.querySelectorAll('[data-filter]').forEach(b=>b.classList.toggle('active',b.dataset.filter===filter));renderPartyRows();return}
  const insert=e.target.closest('[data-insert-person]');if(insert){addPerson(insert.dataset.insertPerson);return}
  const ungroup=e.target.closest('[data-ungroup]');if(ungroup){const id=ungroup.dataset.ungroup;state.people.filter(p=>p.groupId===id).forEach(p=>delete p.groupId);state.groups=state.groups.filter(g=>g.id!==id);save();renderPartyRows();return}
  const toggle=e.target.closest('[data-toggle-done]');if(toggle){const p=person(toggle.dataset.toggleDone);p.completed=!p.completed;p.completedAt=p.completed?Date.now():null;save();renderPartyRows();refreshPartySummary();toast(p.completed?(p.name||'Character')+' completed':'Marked as active');return}
  const deletePerson=e.target.closest('[data-delete-person]');if(deletePerson){const p=person(deletePerson.dataset.deletePerson),index=state.people.indexOf(p);state.people.splice(index,1);save();renderPartyRows();refreshPartySummary();toast('Character removed',()=>{state.people.splice(index,0,p);save();renderPartyRows();refreshPartySummary()});return}
  const complete=e.target.closest('[data-complete]');if(complete){completeEntry(state.entries.find(n=>n.id===complete.dataset.complete));save();renderParty();return}
  const del=e.target.closest('[data-delete-entry]');if(del){const i=state.entries.findIndex(n=>n.id===del.dataset.deleteEntry),entry=state.entries.splice(i,1)[0];save();renderJournal();toast('Note removed',()=>{state.entries.splice(i,0,entry);save();render()});return}
  const obs=e.target.closest('[data-observation]');if(obs){cancelSearch();const [r,c]=obs.dataset.observation.split(',').map(Number),row=growth().observations[r];row[c]=row[c]===null?0:row[c]>=2?null:row[c]+1;seedResults=null;save();renderSeed();return}
  const removeObs=e.target.closest('[data-remove-observation]');if(removeObs){cancelSearch();growth().observations.splice(Number(removeObs.dataset.removeObservation),1);seedResults=null;save();renderSeed();return}
  const candidate=e.target.closest('[data-use-seed]');if(candidate){await useSeed(growth(),Number(candidate.dataset.useSeed));return}
  const skipIndex=planSkipClickIndex(e);if(skipIndex!==null){
    if(!e.target.closest('[data-plan-skip]'))playCue('select');
    togglePlanStep(skipIndex);return
  }
  const detail=e.target.closest('[data-detail-step]');if(detail){const step=activePlan().steps[Number(detail.dataset.detailStep)];step.expanded=!step.expanded;save();renderPlanOutput();return}
  const action=e.target.closest('[data-action]')?.dataset.action;
  if(action==='merge-rows')mergeSelectedRows();
  if(action==='new-plan')chooseCharacter('new-plan');
  if(action==='extend-plan'){activePlan().targetLevel=Math.min(99,activePlan().targetLevel+10);calculatePlan()}
  if(action==='add-person')addPerson();
  if(action==='add-list')editList(true);
  if(action==='edit-list')editList();
  if(action==='paste-observations')pasteObservations();
  if(action==='add-observation'){cancelSearch();growth().observations.push(Array(9).fill(0));seedResults=null;save();renderSeed()}
  if(action==='clear-observations'){cancelSearch();growth().observations=Array.from({length:5},()=>Array(9).fill(0));seedResults=null;save();renderSeed()}
  if(action==='stop-search'){cancelSearch();renderSeed();toast('Search stopped')}
  if(action==='export'){window.dispatchEvent(new Event('flush-map'));exportGame(WEAVE,weavePayload())}
  if(action==='import')chooseSave(WEAVE,validateJournal,replaceJournal,toast);
  if(e.target.closest('[data-clear-progress]'))clearProgress(WEAVE,()=>replaceJournal({journal:freshJournal(),map:null},true),toast);
});
function replaceJournal(payload,clear=false){
  const previous=state;
  try{state=payload.journal;migrateState()}finally{state=previous}
  cancelSearch();++planRevision;
  disposeMap?.();disposeMap=null;
  const oldMap=localStorage.getItem('emblem-map-v1');
  state=payload.journal;
  try{
    if(payload.map)localStorage.setItem('emblem-map-v1',JSON.stringify(payload.map));
    else if(Object.hasOwn(payload,'map'))localStorage.removeItem('emblem-map-v1');
    flushSave(clear);
  }catch(error){
    state=previous;
    if(oldMap===null)localStorage.removeItem('emblem-map-v1');
    else localStorage.setItem('emblem-map-v1',oldMap);
    render();throw error;
  }
  location.reload();
}
events.on(dialog,'click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom){playCue('back');dialog.close()}}});
migrateState();
let firstMount=true;
history.register('journal',journalSnapshot(state),snapshot=>{
  cancelSearch();++planRevision;planResult=null;seedResults=null;
  if(dialog.open)dialog.close();
  restoreJournal(state,snapshot);flushSave();render();
  if(state.page==='plan'&&activePlan().seed!=='')calculatePlan();
});
events.on(window,'workspace-resize',()=>{clearRowSelection();requestAnimationFrame(renderGroupFrames)});
export function mount(){
  events.mount();
  unsubscribeHistory=history.subscribe(()=>setHistoryControls(history.status));
  setHistoryControls(history.status);
  render();
  if(firstMount){save();firstMount=false}
  if(state.page==='plan'&&activePlan().seed!=='')calculatePlan();
}
export function unmount(){
  finishSidebarDrag(false);
  rememberPageView();visibleViewKey='';
  cancelSearch();++planRevision;closeClassPicker();clearRowSelection();
  disposeMap?.();disposeMap=null;
  disposePlanHeader?.();disposePlanHeader=null;
  disposeRecruitment?.();disposeRecruitment=null;
  document.querySelector('#main').classList.remove('map-page');
  if(historyPending)captureHistory();
  if(saveTimer)flushSave();
  clearTimeout(toastTimer);
  main.style.removeProperty('--accent');
  unsubscribeHistory();events.unmount();
}
