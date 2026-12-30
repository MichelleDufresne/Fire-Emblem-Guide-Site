import { characters } from '../../data.js';
import {namedClassColor} from '../class-colors.js';
import { characterSkills, learningGroups, skillRequirement, skillParameters } from './learning.js';

export const stats = ['HP','Str','Mag','Spd','Dex','Def','Res','Lck','Cha'];
export const statusNames = {story:'Story recruitment',tutorial:'Tutorial recruitment',recruitable:'Recruitable',temporary:'Temporary ally',unavailable:'Unavailable',special:'Special recruitment'};
export const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={chevron:'m9 5 7 7-7 7',down:'m5 9 7 7 7-7',close:'m6 6 12 12M6 18 18 6'};
const icon=name=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
const img = (src, cls='', alt='') => src?`<img src="${esc(src)}" class="${cls}" alt="${esc(alt)}" loading="lazy" decoding="async">`:'';
const number = n => Number(n).toLocaleString('en-US');
export function createCatalog(data){
  const index=entries=>new Map(entries.map(entry=>[entry.id,entry]));
  return {data,characters:index(data.characters),classes:index(data.classes),items:index(data.items),skills:index(data.skills),
    laterIds:data.characters.filter(c=>c.laterPortrait).map(c=>c.id)};
}
export function portraitFor(c,state){
  const later=c.laterPortrait && state.laterPortraits?.has(c.id);
  return {
    era:later?'later':'original',
    thumbnail:later?c.laterPortrait:c.portrait,
    art:later?(c.laterArt||c.laterPortrait):c.art,
    alt:later?c.name+' · 5 years later':c.name
  };
}
export function allPortraitsEra(catalog,state){
  const count=state.laterPortraits?.size||0;
  return !count?'original':count===catalog.laterIds.length?'later':'mixed';
}
function eraButtons(era,label){
  return `<div class="rg-era" role="group" aria-label="${esc(label)}">
    <button type="button" data-rg-era="original" aria-pressed="${era==='original'}">Original</button>
    <button type="button" data-rg-era="later" aria-pressed="${era==='later'}">5 years later</button>
  </div>`;
}
function profilePortrait(c,state){
  const {era,art,alt}=portraitFor(c,state);
  return `<div class="rg-portrait">
    <div class="rg-profile-art${c.fixedLevel?' rg-bust':''}">${img(art,'',alt)}</div>
    ${c.laterPortrait?eraButtons(era,c.name+' portrait'):'<small>Only one portrait</small>'}
  </div>`;
}
export function earliest(route,playthrough='first'){
  if(route.status==='unavailable')return 'Unavailable';
  const chapter=route.timing?.[playthrough];
  if(chapter!=null)return `Chapter ${chapter}+`;
  return route.status==='recruitable'?'Timing unconfirmed':route.contact||'See recruitment details';
}
function chapterOrder(text=''){
  const part=/\bPrologue\b/i.test(text)?0:/\bPart III\b/i.test(text)?3:/\bPart II\b/i.test(text)?2:1;
  const chapter=text.match(/\bjoins?\b[^.;]*?\bChapter\s+(\d+)/i)?.[1]
    ??text.match(/\bChapters?\s+(\d+)/i)?.[1]??text.match(/\bphase\s+(\d+)/i)?.[1];
  return chapter!=null?part*100+Number(chapter):/\bopening\b/i.test(text)?part*100:Infinity;
}
const isSpecial = state => state.route === 'special';
const aliases = new Map(characters.map(c => [c.id, c.name + (c.fixedLevel ? ' 神将 神位' : '')]));
function orderedSpecial(c){return [...c.special].sort((a,b)=>chapterOrder(a.chapter)-chapterOrder(b.chapter));}
function firstSpecial(c){return orderedSpecial(c)[0];}
function specialLoadout(c,event){
  if(c.update && event.id==='salvation')return (c.salvationRecords||c.records)[0];
  return event.reference;
}
function loadoutLabel(c,event,ref,special){
  const level='Lv. '+ref.level;
  if(!special)return 'Ch. '+ref.chapter+' · '+level;
  if(ref.section)return 'Sec. '+ref.section+' · '+level;
  if(c.fixedLevel)return 'Fixed · '+level;
  return event.level==null?'Sample · '+level:level;
}
export function recruitmentOrder(c,state){
  if(isSpecial(state))return chapterOrder(firstSpecial(c)?.chapter);
  const route=c.recruitment.find(r=>r.route===state.route);
  if(!route||route.status==='unavailable')return Infinity;
  const chapter=route.timing?.[state.playthrough||'first'];
  if(chapter!=null)return 100+chapter;
  if(route.status==='recruitable')return Infinity;
  return chapterOrder(route.contact);
}
export function recruitmentBrief(c,state){
  const special=isSpecial(state),r=special?firstSpecial(c):c.recruitment.find(r=>r.route===state.route);
  if(!r||r.status==='unavailable')return '';
  const requirements=special?[r.condition].filter(Boolean):r.requirements||[];
  const gift=requirements.includes('Give a gift to unlock recruitment.');
  const negotiation=requirements.find(text=>text.startsWith('Negotiation:'))?.replace(/^Negotiation:\s*| difficulty$/g,'');
  const conditions=requirements.filter(text=>text!=='Give a gift to unlock recruitment.'&&!text.startsWith('Negotiation:')).join(' ');
  const location=(r.joining||'').replace(/^(?:January|February|March|April|May|June|July|August|September|October|November|December) \d+\s*(?:·\s*)?/,'').trim();
  const line=(text,cls)=>text?`<span class="rg-brief-line ${cls}" title="${esc(text)}"><span>${esc(text)}</span></span>`:'';
  return `<span class="rg-brief">${gift||negotiation?`<span class="rg-brief-tags">${gift?`<span>Gift</span>`:''}${negotiation?`<span>${esc(negotiation)} negotiation</span>`:''}</span>`:''}${line(location,'rg-brief-location')}${line(conditions,'rg-brief-condition')}${!location&&!conditions&&!gift&&r.status==='story'?line('Automatic story recruitment','rg-brief-condition'):''}</span>`;
}
export function classChip(id,catalog){const c=catalog.classes.get(id);return c?`<span class="rg-class class-badge class-tone" style="--class-color:${namedClassColor(c.name)}">${img(c.icon)}${esc(c.name)}</span>`:'—';}
function statStrip(values,compact=false){return `<div class="rg-stat-strip ${compact?'rg-mini':''}">${stats.map((s,i)=>`<span class="rg-stat" data-stat="${i}"><small>${s}</small><b>${values?.[i]??'—'}</b></span>`).join('')}</div>`;}
function badge(type,value,catalog,points){return value==null?'':`<span class="rg-badge rg-${type}" title="${type==='renown'?'Renown':'Support'} level ${value}${points!=null?` · ${number(points)} total points`:''}">${img(catalog.data.icons[type])}<span>${type==='renown'?'Renown':'Support'} <b>${value}</b></span></span>`;}
function requirementBadges(r,catalog){return badge('renown',r.fame,catalog,r.famePoints)+badge('support',r.support,catalog,r.supportPoints);}
function sectionTitle(title){return `<h3 class="rg-section-title"><span>${title}</span></h3>`;}
function fact(title,value){return value?`<div class="rg-fact"><div><small>${title}</small><p>${esc(value)}</p></div></div>`:'';}
function date(value){if(!value)return '';return `${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][value.month-1]} ${value.day}${value.time?` · ${String(Math.floor(value.time/100)).padStart(2,'0')}:${String(value.time%100).padStart(2,'0')}`:''}`;}
function gateDate(value){if(!value)return '';const [,m,d,time]=value.match(/^\d{4}-(\d+)-(\d+)T(.+)$/)||[];return m?`${date({month:+m,day:+d})} · ${time.slice(0,5)}`:'';}
function itemChip(id,catalog,count=0){const item=catalog.items.get(id);return item?`<span class="rg-item" title="${esc(item.description)}">${img(item.icon)}<span>${esc(item.name)}${count?` ×${count}`:''}</span></span>`:'<span class="rg-empty-slot">—</span>';}
export function routeCard(c,r,catalog,selected,playthrough){
  const route=catalog.data.routes.find(x=>x.id===r.route);
  const pointText=[r.famePoints!=null?`Renown ${r.fame}: ${number(r.famePoints)} points`:'',r.supportPoints!=null?`Support ${r.support}: ${number(r.supportPoints)} points`:''].filter(Boolean).join(' · ');
  return `<article class="rg-route-card ${selected===r.route?'selected':''} ${r.status==='unavailable'?'unavailable':''}"><header>${img(route.portrait,'rg-route-avatar')}<b>${route.name}</b><span class="rg-status ${r.status}">${statusNames[r.status]}</span></header>
    ${r.status==='unavailable'?`<p class="rg-muted">${esc(r.joining||r.contact)}</p>`:`<div class="rg-badges">${requirementBadges(r,catalog)}</div>
    ${r.timing?`<div class="rg-timing"><div class="${playthrough==='first'?'chosen':''}"><small>First playthrough</small><strong>${earliest(r,'first')}</strong></div><div class="${playthrough==='repeat'?'chosen':''}"><small>Later playthroughs</small><strong>${earliest(r,'repeat')}</strong></div></div><p class="rg-muted rg-timing-note">${r.timing.kind==='preparation-plan'?'Preparation target':'Lower-bound estimate'} · support and prerequisites still required${r.route==='dietrich'?'. Extra renown from Bladesong battles may advance the renown threshold':''}.</p>`:''}
    ${fact(r.status==='story'?'Story joining':'First contact',r.contact)}${fact('Location / event',r.joining)}
    ${r.timing?.notBefore?fact('Recruitment date gate',gateDate(r.timing.notBefore)):''}
    ${pointText?`<p class="rg-points">${esc(pointText)}</p>`:''}
    ${r.requirements.length?`<ul class="rg-requirements">${r.requirements.map(text=>`<li><span>${esc(text)}</span></li>`).join('')}</ul>`:''}
    ${(r.timing?.questGates||[]).map(g=>fact('Paralogue prerequisite',`${g.name} · ${g.date} · Chapter ${g.chapter}`)).join('')}
    ${r.timing?.preparation?.length?`<div class="rg-quests"><h4>Preparation schedule</h4><ol>${r.timing.preparation.map(step=>`<li>${esc(step)}</li>`).join('')}</ol></div>`:''}
    ${r.quests.length?`<div class="rg-quests"><h4>${img(catalog.data.icons.quest)}Complete in order</h4><ol>${r.quests.map(q=>`<li><b>${esc(q.name)}</b><p>${esc(q.objective)}</p><div class="rg-items">${q.delivery.map(id=>itemChip(id,catalog,q.quantity)).join('')}</div>${q.prerequisites.length?`<p>Requires: ${esc(q.prerequisites.join(', '))}</p>`:''}${q.recordedWindow?`<small>Recorded acceptance window: ${esc(q.recordedWindow)}</small>`:''}${q.timing.map(t=>[...t.windows.map(w=>`Available ${date(w.start)}–${date(w.end)}`),t.deadline?`Deadline: ${date(t.deadline)}`:''].filter(Boolean).map(s=>`<small>${esc(s)}</small>`).join('')).join('')}</li>`).join('')}</ol></div>`:''}
    ${r.deadlines.map(d=>`<div class="rg-deadline"><span>${esc(d)}</span></div>`).join('')}
    ${r.reference?`<footer><small>Recorded joining loadout</small><b>Ch. ${r.reference.chapter} · Lv. ${r.reference.level}</b>${classChip(r.reference.classId,catalog)}</footer>`:''}`}</article>`;
}
function profileTraits(c){
  const cards=skills=>`<div class="rg-traits-list">${skills.map(s=>`<article class="rg-skill">${img(s.icon)}<div><div><b>${esc(s.name)}</b>${s.requirement?`<span>${s.requirement}</span>`:''}</div><p>${esc(s.description)}</p></div></article>`).join('')}</div>`;
  return `<aside class="rg-profile-traits" aria-label="Personal abilities">${c.crests.length?`<section>${sectionTitle('Bloodmarks')}${cards(c.crests)}</section>`:''}<section>${sectionTitle('Personal abilities')}${cards(c.skills.map(s=>({...s,requirement:s.level>1?'Lv. '+s.level:'Initial'})))}</section></aside>`;
}

export function learnableHTML(c,catalog,state){
  const options=state.learningOptions?.get(c.id)||{},groups=learningGroups(c,catalog,options),total=characterSkills(c).length;
  const count=groups.reduce((n,g)=>n+g.skills.length,0),key=encodeURIComponent(c.id);
  return `<section class="rg-learning" aria-label="Learnable skills">
    <div class="rg-learning-toolbar">${sectionTitle('Character skills')}<label class="rg-search rg-skill-search"><input type="search" data-rg-skill-search value="${esc(options.query||'')}" aria-label="Search character skills" placeholder="Search skills or effects"></label><span class="rg-skill-count" role="status">${options.query?`${count} / ${total}`:total} skills</span></div>
    ${count?`<div class="rg-learning-table"><div class="rg-learning-heading"><span>Proficiency</span><span>Initial</span><span>Learnable skills</span></div>${groups.map(g=>{
      const aptitude=g.aptitude,tone=aptitude?.value>0?'strength':aptitude?.value<0?'weakness':'',selected=g.skills.find(s=>`${g.id}:${s.id}`===options.selected),detailId=`rg-skill-detail-${key}-${g.id}`;
      return `<div class="rg-learning-group"><div class="rg-proficiency"><b>${g.name}</b></div><div class="rg-initial ${tone}"><b>${aptitude?.rank||'—'}</b>${tone?`<small>${tone==='strength'?'Strength':'Weakness'}</small>`:''}</div><div class="rg-learned-skills"><div class="rg-learning-chips">${g.skills.map(s=>{
        const active=selected===s,tier=s.initial?0:s.level?Math.min(5,Math.ceil(s.level/10)):Math.min(5,Math.floor(s.rank/2));
        return `<button type="button" class="rg-learn-chip" data-rg-skill="${esc(g.id+':'+s.id)}" aria-expanded="${active}"${active?` aria-controls="${detailId}"`:''}><span class="rg-skill-rank" data-tier="${tier}">${skillRequirement(s)}</span>${img(s.icon)}<span>${esc(s.name)}</span>${icon('down')}</button>`;
      }).join('')}</div>${selected?`<div class="rg-skill-detail" id="${detailId}" role="region" aria-label="${esc(selected.name)}"><div class="rg-skill-detail-title">${img(selected.icon)}<b>${esc(selected.name)}</b><span>${selected.kind} · ${skillRequirement(selected)}</span><button type="button" data-rg-skill-close aria-label="Close skill details">${icon('close')}</button></div><p>${esc(selected.description)}</p>${skillParameters(selected).length?`<dl class="rg-skill-parameters">${skillParameters(selected).map(p=>`<div><dt>${p.label}</dt><dd>${esc(p.value)}</dd></div>`).join('')}</dl>`:''}</div>`:''}</div></div>`;
    }).join('')}</div>`:`<div class="rg-learning-empty"><p>No matching skills.</p><button type="button" data-rg-skill-reset>Clear search</button></div>`}
  </section>`;
}
function specialCards(c,catalog) {
  return c.special.length ? `<div class="rg-special-grid">${orderedSpecial(c).map(s => `<article class="rg-special-card">
    <header><b>${esc(s.chapter)}</b><span class="rg-status ${s.kind}">${s.kind==='temporary'?'Temporary ally':s.kind==='rejoin'?'Rejoins':'Permanent recruitment'}</span></header>
    ${fact('Requirements',s.condition)}${fact('Joining event',s.joining)}${fact('Joining level',s.levelText)}
    ${s.reference?`<div class="rg-event-loadout">
      <div>${classChip(s.reference.classId,catalog)}<b>${loadoutLabel(c,s,s.reference,true)}</b>
        <a href="${esc(s.reference.source)}" target="_blank" rel="noreferrer">Stat source</a></div>
      ${statStrip(s.reference.stats,true)}
    </div>`:''}
    ${s.mapQuest?`<button class="btn small" data-page="map" data-recruit-quest="${esc(s.mapQuest)}">View on map</button>`:''}
  </article>`).join('')}</div>` : '';
}

function salvationRecords(c,catalog){
  return `<section class="rg-loadouts">${sectionTitle('Part III joining stats · class bonuses included')}
    <div class="rg-table-scroll"><table class="rg-loadout-table">
      <thead><tr><th>Section</th><th>Level</th><th>Class</th>${stats.map(s=>`<th>${s}</th>`).join('')}<th>Equipment & items</th></tr></thead>
      <tbody>${(c.salvationRecords||c.records).map(r=>`<tr><th>${r.section??'2–6'}</th><td>Lv. ${r.level}</td><td>${classChip(r.classId,catalog)}</td>
        ${r.stats.map((n,i)=>`<td data-stat="${i}">${n}</td>`).join('')}<td><div class="rg-items">${r.items.some(Boolean)?r.items.filter(Boolean).map(id=>itemChip(id,catalog)).join(''):'—'}</div></td></tr>`).join('')}</tbody>
    </table></div>${c.salvationRecords?'<p class="rg-muted">Section 3 stats are unverified. Enter your current base stats in Growth plan.</p>':''}</section>`;
}

function overviewHTML(c,catalog,state){
  const salvation = c.update ? `<section>${sectionTitle('Salvation · '+c.update)}${specialCards(c,catalog)}</section>${salvationRecords(c,catalog)}` : '';
  if(c.fixedLevel)return salvation;
  const levels=new Set(c.recruitment.flatMap(r=>r.reference?[r.reference.level]:[]));
  const rows=state.allLevels.has(c.id)?c.records:c.records.filter(r=>r.change||levels.has(r.level)||r.level===c.records.at(-1)?.level);
  return `${salvation}<div class="rg-detail-columns"><section>${sectionTitle('Base stats & growth')}<div class="rg-table-scroll"><table class="rg-stats-table"><thead><tr><th>Attribute</th>${stats.map((s,i)=>`<th data-stat="${i}">${s}</th>`).join('')}<th>Total</th></tr></thead><tbody><tr><th>Personal base</th>${c.base.map((v,i)=>`<td data-stat="${i}">${v}</td>`).join('')}<td>${c.base.reduce((a,b)=>a+b,0)}</td></tr><tr><th>Personal growth</th>${c.growthBase.map((v,i)=>`<td data-stat="${i}">${v}%</td>`).join('')}<td>${c.growthBase.reduce((a,b)=>a+b,0)}%</td></tr>${c.growthBonus?`<tr><th>With personal ability</th>${c.growth.map((v,i)=>`<td data-stat="${i}">${v}%</td>`).join('')}<td>${c.growth.reduce((a,b)=>a+b,0)}%</td></tr>`:''}</tbody></table></div></section>
    <section>${sectionTitle('Favorite gifts')}<div class="rg-gifts">${c.gifts.length?c.gifts.map(g=>`<div>${itemChip(g.itemId,catalog)}<small>${number(g.price)} G</small></div>`).join(''):'<p class="rg-muted">No favorite gifts recorded.</p>'}</div></section></div>
    <section>${sectionTitle('Recruitment by route')}<div class="rg-route-grid">${c.recruitment.map(r=>routeCard(c,r,catalog,state.route,state.playthrough)).join('')}</div>${c.update?'':specialCards(c,catalog)}</section>
    <section class="rg-loadouts"><div class="rg-section-toolbar">${sectionTitle(c.update?'Part I reference levels':'Joining & level loadouts')}<label><input type="checkbox" data-rg-levels="${esc(c.id)}" ${state.allLevels.has(c.id)?'checked':''}> All ${c.records.length} levels</label></div><div class="rg-table-scroll"><table class="rg-loadout-table"><thead><tr><th>Level</th><th>Joining record</th><th>Class</th>${stats.map(s=>`<th>${s}</th>`).join('')}<th>Total</th><th>Equipment & items</th></tr></thead><tbody>${rows.map(r=>`<tr class="${levels.has(r.level)?'rg-join-level':''}"><th>Lv. ${r.level}</th><td><div class="rg-record-routes">${c.recruitment.filter(x=>x.reference?.level===r.level).map(x=>{const route=catalog.data.routes.find(t=>t.id===x.route);return `<span title="${route.name} · Chapter ${x.reference.chapter}">${img(route.portrait)}${route.name} · Ch. ${x.reference.chapter}</span>`;}).join('')||'—'}</div></td><td>${classChip(r.classId,catalog)}</td>${r.stats.map((v,i)=>`<td data-stat="${i}">${v}</td>`).join('')}<td><b>${r.stats.reduce((a,b)=>a+b,0)}</b></td><td><div class="rg-items">${r.items.map(id=>itemChip(id,catalog)).join('')}</div></td></tr>`).join('')}</tbody></table></div></section>`;
}
export function characterDetails(c,catalog,state){
  const tab=c.fixedLevel?'overview':state.detailTabs?.get(c.id)||'overview',key=encodeURIComponent(c.id);
  const profileClass=isSpecial(state)&&c.special.length?specialLoadout(c,firstSpecial(c))?.classId??c.classId:c.classId;
  return `<div class="rg-detail"><div class="rg-profile">${profilePortrait(c,state)}<div class="rg-profile-main"><div class="rg-eyebrow">${c.update ? esc(c.update)+' · ' : ''}${esc(c.title)||'Character dossier'}</div><h2>${esc(c.name)}</h2>${classChip(profileClass,catalog)}${c.intro?`<p class="rg-intro">${esc(c.intro)}</p>`:''}<dl class="rg-bio">${[['Birth year',c.birth],['Birthday',c.birthday],['Height',c.height?`${c.height} cm`:'']].filter(([,v])=>v).map(([k,v])=>`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    <div class="rg-aptitudes">${c.aptitudes.map(a=>`<span class="rg-aptitude ${a.value>0?'strength':a.value<0?'weakness':''}" title="${esc(a.name)} · ${a.value>0?'Strength':a.value<0?'Weakness':'Neutral'}"><span>${esc(a.name)}</span><b>${a.rank}</b>${a.value>0?'<em>↑</em>':a.value<0?'<em>↓</em>':''}</span>`).join('')}</div></div>${profileTraits(c)}</div>
    <div class="rg-detail-tabs" role="tablist" aria-label="${esc(c.name)} abilities">
      ${(c.fixedLevel ? [['overview','Recruitment & stats']] : [['overview','Overview'],['learning','Learnable Skills']]).map(([id,label])=>`<button type="button" role="tab" id="rg-tab-${key}-${id}" aria-controls="rg-panel-${key}" aria-selected="${tab===id}" tabindex="${tab===id?0:-1}" data-rg-detail-tab="${id}">${label}${id==='learning'?`<span>${characterSkills(c).length}</span>`:''}</button>`).join('')}
    </div>
    <div class="rg-detail-panel" id="rg-panel-${key}" role="tabpanel" aria-labelledby="rg-tab-${key}-${tab}" tabindex="0">${tab==='learning'?learnableHTML(c,catalog,state):overviewHTML(c,catalog,state)}</div>
    <footer class="rg-source"><a href="${esc(c.source)}" target="_blank" rel="noreferrer">Character source</a></footer></div>`;
}
export function visibleCharacters(catalog,state){
  const term=state.query.trim().toLocaleLowerCase();
  return catalog.data.characters.filter(c=>{
    const r=c.recruitment.find(r=>r.route===state.route),special=isSpecial(state);
    if(special?!c.special.length:!r)return false;
    if(state.status!=='all'&&(special?state.status!=='special':r.status!==state.status))return false;
    if(state.maxRenown!==''&&!special&&r.fame!=null&&r.fame>Number(state.maxRenown))return false;
    if(!term)return true;
    const current=special?c.special:[r];
    const classNames=special?current.map(event=>catalog.classes.get(specialLoadout(c,event)?.classId)?.name):[catalog.classes.get(c.classId)?.name];
    return [c.name,aliases.get(c.id),c.update,...classNames,...current.flatMap(r=>[r.contact,r.joining,r.condition,r.chapter,...r.requirements||[]]),...c.skills.map(s=>s.name)].filter(Boolean).join(' ').toLocaleLowerCase().includes(term);
  }).sort((a,b)=>recruitmentOrder(a,state)-recruitmentOrder(b,state));
}
export function listHTML(catalog,state){
  const visible=visibleCharacters(catalog,state),groups=isSpecial(state)?['special']:['story','tutorial','recruitable','temporary','unavailable'];
  return `<div class="rg-results-bar">
    <span><b>${visible.length}</b> ${visible.length===1?'character':'characters'}</span>
    <div class="rg-all-portraits"><span>All portraits</span>${eraButtons(allPortraitsEra(catalog,state),'All portraits')}</div>
    <button data-rg-collapse>Collapse all</button>
  </div>${!visible.length?`<div class="rg-no-results"><h2>No matching characters</h2><button data-rg-reset>Clear filters</button></div>`:groups.map(status=>{
    const entries=visible.filter(c=>status==='special'||c.recruitment.find(r=>r.route===state.route).status===status);if(!entries.length)return '';
    return `<section class="rg-group"><div class="rg-group-heading"><h2>${statusNames[status]}<span>${entries.length}</span></h2></div><div class="rg-list-heading rg-summary-grid"><span>Character</span><span>Requirements</span><span>Joining time & recruitment</span><span>${isSpecial(state)?'Class & level':'Recorded loadout'}</span><span>${isSpecial(state)?'Reference stats':'Recorded stats'}</span><span></span></div>${entries.map(c=>{
      const special=status==='special',open=state.expanded.has(c.id);
      const r=special?firstSpecial(c):c.recruitment.find(r=>r.route===state.route);
      const ref=special?specialLoadout(c,r):r.reference;
      const {thumbnail,alt}=portraitFor(c,state);
      return `<details class="rg-character" data-rg-character="${esc(c.id)}" ${open?'open':''}><summary class="rg-summary-grid"><span class="rg-character-name"><span class="rg-avatar-frame">${img(thumbnail,'rg-avatar',alt)}</span><span><strong>${esc(c.name)}</strong><small>${special&&c.update?'Permanent in Part III':special?c.special.map(s=>s.kind==='temporary'?'Temporary':s.kind==='rejoin'?'Rejoins':'Permanent').filter((v,i,a)=>a.indexOf(v)===i).join(' · '):statusNames[r.status]}</small></span></span><span class="rg-badges" data-label="Requirements">${special?esc(c.update||'Special'):requirementBadges(r,catalog)||'<span class="rg-muted">—</span>'}</span><span class="rg-joining" data-label="Joining time"><b>${esc(special?r.chapter:earliest(r,state.playthrough))}</b>${r?.timing?'<small>Earliest estimate</small>':''}${recruitmentBrief(c,state)}</span><span class="rg-recorded" data-label="Recorded loadout">${ref?`<b>${loadoutLabel(c,r,ref,special)}</b>${classChip(ref.classId,catalog)}`:'<span class="rg-muted">—</span>'}</span><span class="rg-row-stats">${statStrip(ref?.stats,true)}</span><span class="rg-expand">${icon('chevron')}</span></summary><div class="rg-detail-host">${open?characterDetails(c,catalog,state):''}</div></details>`;
    }).join('')}</section>`;
  }).join('')}${isSpecial(state)&&!state.query?updateNotes():''}`;
}
function updateNotes() {
  return `<details class="rg-update-notes"><summary>Gifts and outfits</summary>
    <p><b>Free update</b> · Collect 3,000 karma shards in Notable Deeds. In Dagsion, look for Bull Horns, Wolf Ears and Hare Ears. Eshmel can also get Lop Ears starting in Part III, Section 2.</p>
    <p><b>Expansion Pass Wave 2</b> · Enter Dagsion during free time to collect Arena-King Garb (Str +1), Agarthan Uniform (Mag +1), Sunbearer Finery (Dex +1) and Har Hali Regalia (Spd +1).</p>
    <p>Use Inventory → Change Look to equip them. Leave outfit bonuses out of the base stats you enter for growth plans.</p>
  </details>`;
}
export function controlsHTML(catalog,state){return `<div class="rg-controls"><div class="rg-route-tabs" role="tablist" aria-label="Recruitment route">${[...catalog.data.routes,{id:'special',name:'Special',portrait:''}].map(r=>`<button role="tab" aria-selected="${state.route===r.id}" data-rg-route="${r.id}" class="${state.route===r.id?'active':''}">${img(r.portrait)}${r.name}</button>`).join('')}</div><div class="rg-filters"><label class="rg-search"><input type="search" data-rg-search placeholder="Search characters, locations or skills" aria-label="Search recruitment guide" value="${esc(state.query)}"></label><select ${isSpecial(state)?'hidden':''} data-rg-status aria-label="Recruitment type"><option value="all">All recruitment types</option>${Object.entries(statusNames).map(([k,v])=>`<option value="${k}" ${state.status===k?'selected':''}>${v}</option>`).join('')}</select><label ${isSpecial(state)?'hidden':''} class="rg-renown-filter">${img(catalog.data.icons.renown)}<input type="number" min="1" max="12" step="1" data-rg-renown placeholder="Renown cap" aria-label="Maximum renown level" value="${esc(state.maxRenown)}"></label><select ${isSpecial(state)?'hidden':''} data-rg-playthrough aria-label="Playthrough"><option value="first" ${state.playthrough==='first'?'selected':''}>First playthrough</option><option value="repeat" ${state.playthrough==='repeat'?'selected':''}>Later playthroughs</option></select><button data-rg-reset>Reset</button></div></div>`;}
