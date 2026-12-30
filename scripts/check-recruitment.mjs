import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { characters } from '../dist/data.js';
import { portraits } from '../dist/character-meta.js';
import { addRecruitmentPortraits } from './recruitment-portraits.mjs';
import { addSpecialLoadouts } from './recruitment-special.mjs';
import { createCatalog, characterDetails, controlsHTML, listHTML, visibleCharacters, earliest, recruitmentOrder, recruitmentBrief, learnableHTML, portraitFor, allPortraitsEra } from '../dist/features/recruitment/view.js';
import { characterSkills, learningGroups, skillRequirement, skillParameters } from '../dist/features/recruitment/learning.js';

const dist=path.resolve(import.meta.dirname,'../dist');
const data=JSON.parse(fs.readFileSync(path.join(dist,'recruitment/data.json')));
const catalog=createCatalog(data);
const state={route:'kai',query:'',status:'all',maxRenown:'',playthrough:'first',expanded:new Set(),allLevels:new Set(),detailTabs:new Map(),learningOptions:new Map()};
function english(text,label){
  assert.equal(typeof text,'string',label);
  assert.ok(!/[\u3040-\u30ff\u3400-\u9fff\ufffd]/u.test(text),`${label}: untranslated text`);
  assert.ok(!/\b(?:undefined|NaN)\b|\[object Object\]/.test(text),`${label}: invalid value`);
}
function asset(file){
  assert.equal(typeof file,'string');const target=path.resolve(dist,file);
  assert.ok(target.startsWith(dist+path.sep),file);
  const bytes=fs.readFileSync(target);assert.ok(bytes.length>0,file);
  if(file.endsWith('.png'))assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a',file);
}
function html(markup,label){
  english(markup.replace(/(?:data-[\w-]+|src|href)="[^"]*"/g,''),label);
  for(const match of markup.matchAll(/src="([^"]+)"/g))asset(match[1].replaceAll('&amp;','&'));
}
function stats(values,label){assert.equal(values.length,9,label);assert.ok(values.every(n=>Number.isInteger(n)&&n>=0),label);}

assert.equal(data.characters.length,67);
assert.equal(new Set(data.characters.map(c=>c.id)).size,67);
assert.deepEqual(data.routes.map(r=>r.id),['kai','dietrich','theodora','leda']);
Object.values(data.icons).forEach(asset);
for(const c of data.characters){
  english(c.name,c.id);english(c.title,c.name);english(c.intro,c.name);english(c.birthday,c.name);
  asset(c.portrait);asset(c.art);stats(c.base,c.name);stats(c.growth,c.name);
  const preset=characters.find(p=>p.id===c.id);
  assert.deepEqual(c.base,preset.base,c.name+' personal base');
  assert.deepEqual(c.growthBase,preset.growth,c.name+' personal growth');
  assert.deepEqual(c.growth,preset.growth.map(n=>n+preset.passive),c.name+' growth with personal ability');
  assert.ok(catalog.classes.has(c.classId),c.name);
  assert.equal(c.recruitment.length,4);
  for(const r of c.recruitment){
    [r.contact,r.joining,...r.requirements,...r.deadlines].forEach(s=>english(s,c.name+' '+r.route));
    assert.ok(['story','tutorial','recruitable','unavailable','temporary'].includes(r.status));
    if(r.fame!=null)assert.equal(r.famePoints,r.fame===1?0:800+(r.fame-2)*1000);
    if(r.support!=null)assert.equal(r.supportPoints,[0,400,1400,2400,3200][r.support-1]);
    if(r.reference){stats(r.reference.stats,c.name);assert.ok(catalog.classes.has(r.reference.classId));const level=c.records.find(l=>l.level===r.reference.level);assert.ok(level,c.name+' reference level');assert.deepEqual(level.stats,r.reference.stats,c.name+' reference stats');assert.equal(level.classId,r.reference.classId,c.name+' reference class');}
    if(r.timing){for(const mode of ['first','repeat'])assert.ok(r.timing[mode]==null||(r.timing[mode]>=1&&r.timing[mode]<=12));r.timing.questGates.forEach(q=>{english(q.name,c.name);english(q.date,c.name);});}
    for(const q of r.quests){english(q.name,c.name);english(q.objective,c.name);english(q.recordedWindow,c.name);q.delivery.forEach(id=>assert.ok(catalog.items.has(id)));}
  }
  for(const s of c.special)for(const key of ['chapter','condition','joining','levelText'])english(s[key],c.name+' '+key);
  for(const s of [...c.skills,...c.crests]){english(s.name,c.name);english(s.description,c.name);if(s.icon||!c.fixedLevel)asset(s.icon);}
  const cards=c.skills.map(s=>JSON.stringify([s.name,s.description,s.level>1?s.level:'Initial']));
  assert.equal(new Set(cards).size,cards.length,c.name+' duplicate personal ability cards');
  for(const a of c.aptitudes){english(a.name,c.name);assert.ok([-1,0,1].includes(a.value));assert.match(a.rank,/^(?:[A-ES]\+?|—)$/);}
  c.gifts.forEach(g=>assert.ok(catalog.items.has(g.itemId)));
  assert.equal(new Set(c.records.map(l=>l.level)).size,c.records.length);
  for(const r of c.records){stats(r.stats,c.name);assert.equal(r.items.length,5);r.items.filter(Boolean).forEach(id=>assert.ok(catalog.items.has(id)));assert.ok(catalog.classes.has(r.classId));}
  for(const all of [false,true]){all?state.allLevels.add(c.id):state.allLevels.delete(c.id);html(characterDetails(c,catalog,state),c.name);}
  const overview=characterDetails(c,catalog,state);
  assert.ok(overview.indexOf('Personal abilities')<overview.indexOf('rg-detail-tabs'));
  if(c.update)assert.match(overview,/Part III joining stats/);
  if(c.fixedLevel){
    assert.match(overview,/Fixed at Lv. 60/);
    assert.doesNotMatch(overview,/Learnable Skills|Personal growth/);
    assert.equal(c.learnable.length,0);
    assert.equal(c.records.length,1);
    continue;
  }
  assert.ok(overview.indexOf('Base stats & growth')<overview.indexOf('Recruitment by route'));
  if(!c.update)assert.ok(overview.indexOf('Recruitment by route')<overview.indexOf('Joining & level loadouts'));
  assert.ok(c.learnable.length>0,c.name+' learnable list');
  for(const entry of c.learnable){
    assert.ok(catalog.skills.has(entry.id),c.name+' '+entry.id);
    assert.ok(Number.isInteger(entry.rank)&&entry.rank>=0&&entry.rank<=12);
    english(skillRequirement(entry),c.name+' skill requirement');
  }
  const personal=learningGroups(c,catalog).flatMap(g=>g.skills);
  for(const skill of c.skills)assert.ok(personal.some(s=>s.id===skill.id),c.name+' personal skill missing from Learnable Skills: '+skill.id);
  assert.equal(personal.length,characterSkills(c).length,c.name+' character learning groups');
  assert.ok(personal.every(s=>!s.common),c.name+' common skills must be excluded');
  state.detailTabs.set(c.id,'learning');
  for(const oldFilter of ['all','character','common']){
    state.learningOptions.set(c.id,{filter:oldFilter});
    const markup=characterDetails(c,catalog,state);html(markup,c.name+' character skills');
    assert.equal((markup.match(/data-rg-skill="/g)||[]).length,personal.length);
    assert.ok(!markup.includes('data-rg-skill-filter'),'Common skill controls must not be available');
    assert.ok(markup.includes(`<span>${personal.length}</span>`),'Tab count must exclude common skills');
    assert.ok(!markup.includes('Recruitment by route'),'Learning tab swaps the body while keeping the profile');
    for(const entry of c.learnable.filter(s=>s.common))assert.ok(!markup.includes(`data-rg-skill="${entry.group}:${entry.id}"`),c.name+' leaked '+entry.id);
  }
  state.detailTabs.delete(c.id);state.learningOptions.delete(c.id);
}
for(const skill of data.skills){english(skill.name,skill.id);english(skill.description,skill.id);assert.ok(skill.description);if(skill.icon)asset(skill.icon);for(const p of skill.parameters){english(p.label,skill.id);assert.ok(Number.isFinite(p.value));}}
assert.equal(data.skills.length,new Set(data.skills.map(s=>s.id)).size);
for(const item of data.items){english(item.name,item.id);english(item.description,item.id);asset(item.icon);}
for(const cls of data.classes){english(cls.name,cls.id);asset(cls.icon);}
for(const route of [...data.routes.map(r=>r.id),'special']){
  state.route=route;
  for(const mode of ['first','repeat']){state.playthrough=mode;html(controlsHTML(catalog,state),route+' controls');html(listHTML(catalog,state),route+' list');}
}
const find=name=>data.characters.find(c=>c.name===name);
const laterCharacters=data.characters.filter(c=>c.laterPortrait);
assert.equal(laterCharacters.length,46);
assert.equal(new Set(laterCharacters.map(c=>c.laterPortrait)).size,laterCharacters.length);
const portraitAssets=new Map();
const rebuilt=data.characters.map(({id})=>({id,portrait:portraits[id]}));
addRecruitmentPortraits(rebuilt,portraitAssets);
const manifest=JSON.parse(fs.readFileSync(path.join(dist,'recruitment/assets.json')));
const frameCSS=fs.readFileSync(path.join(dist,'features/recruitment/recruitment.css'),'utf8');
const frames=new Map([...frameCSS.matchAll(/img\[src\$="\/([^"]+)"\]\s*\{([^}]+)\}/g)].map(([,name,css])=>[name,css]));
for(const [file,url] of portraitAssets){
  assert.equal(manifest[file],url);
  asset('./recruitment/'+file);
  const png=fs.readFileSync(path.join(dist,'recruitment',file));
  const minSize=file.endsWith('-full.png')?750:350;
  assert.ok(png.readUInt32BE(16)>=minSize&&png.readUInt32BE(20)>=minSize,file+' resolution');
  if(file.includes('-later')){
    const css=frames.get(path.basename(file));
    assert.ok(css,file+' has no frame');
    const ratio=key=>parseFloat(css.split('--rg-'+key+':')[1])/100;
    const height=ratio('height'),width=height*png.readUInt32BE(16)/png.readUInt32BE(20);
    const focus=ratio('focus'),top=ratio('top');
    // No exposed cut edges. The square profile is wider than the thumbnail.
    assert.ok(Math.min(focus,1-focus)*width>=0.499 && top+height>=1,file+' frame bounds');
    assert.ok(top<=0.04 && top>=-0.2 && height<=2.1,file+' framing scale');
  }
}
const portraitState={...state,route:'kai',laterPortraits:new Set(),expanded:new Set()};
assert.equal(allPortraitsEra(catalog,portraitState),'original');
for(const c of data.characters){
  const expected=rebuilt.find(row=>row.id===c.id);
  assert.equal(c.portrait,portraits[c.id]);
  assert.equal(c.laterPortrait,expected.laterPortrait,c.name);
  assert.equal(c.laterArt,expected.laterArt,c.name);
  if(c.fixedLevel){
    assert.equal(c.art,expected.art);
    assert.notEqual(c.art,c.portrait);
  }
  assert.equal(portraitFor(c,portraitState).art,c.art);
}
const anatolia=find('Anatolia');
for(const name of ['Bonaventure','Cai','Diego','Goliath','Jurah','Simon']){
  assert.ok(find(name).laterArt?.endsWith('-later-full.png'),name+' needs uncropped artwork');
}
portraitState.laterPortraits.add(anatolia.id);
portraitState.expanded.add(anatolia.id);
assert.equal(allPortraitsEra(catalog,portraitState),'mixed');
assert.equal(portraitFor(find('Cai'),portraitState).art,find('Cai').art);
assert.ok(listHTML(catalog,portraitState).includes(anatolia.laterPortrait));
portraitState.laterPortraits=new Set(catalog.laterIds);
assert.equal(allPortraitsEra(catalog,portraitState),'later');
for(const c of data.characters){
  const detail=characterDetails(c,catalog,portraitState);
  assert.ok(detail.includes('src="'+(c.laterArt||c.laterPortrait||c.art)+'"'),c.name);
  assert.equal(detail.includes('data-rg-era="later" aria-pressed="true"'),!!c.laterPortrait,c.name);
  assert.equal(detail.includes('Only one portrait'),!c.laterPortrait,c.name);
}
for(const route of [...data.routes.map(r=>r.id),'special']){
  const roster=listHTML(catalog,{...portraitState,route});
  assert.equal((roster.match(/class="rg-avatar-frame"/g)||[]).length,visibleCharacters(catalog,{...portraitState,route}).length);
  for(const c of visibleCharacters(catalog,{...portraitState,route})){
    assert.ok(roster.includes('src="'+(c.laterPortrait||c.portrait)+'" class="rg-avatar"'),c.name+' on '+route);
  }
}
console.log('Recruitment portraits: 46 later appearances, 21 single portraits and original DLC art verified.');
assert.deepEqual(find('Anatolia').skills.map(s=>[s.name,s.level]),[
  ['Celestial Flow',0],['Continuum',5],['Continuum+',20],['Meridian Expansion',35]
]);
assert.deepEqual(find('Eshmel').skills.map(s=>s.name),['Purifying Flash','Light of Salvation','Scorching Sun','Scorching Sun+']);
const guzran=find('Guzran');
assert.deepEqual(guzran.skills.map(s=>s.name),['Hot-Headed','Top Form','Top Form+']);
assert.equal(guzran.aptitudes[0].rank,'D+');
assert.equal(find('Majide').aptitudes[2].rank,'D+');
assert.equal(guzran.learnable.length,110);
assert.equal(characterSkills(guzran).length,44);
assert.ok(!learningGroups(guzran,catalog).some(g=>g.id==='secret'));
assert.deepEqual(learningGroups(guzran,catalog,{query:'Swords Lv. 1'}),[]);
state.learningOptions.set(guzran.id,{filter:'common',query:'Swords Lv. 1'});
assert.match(learnableHTML(guzran,catalog,state),/No matching skills/);
assert.match(learnableHTML(guzran,catalog,state),/0 \/ 44 skills/);
state.learningOptions.delete(guzran.id);
assert.equal(find('Majide').learnable.length,110);
const fire=catalog.skills.get('SID_ファイアー');
assert.equal(fire.name,'Fire');
assert.ok(skillParameters(fire).some(p=>p.label==='Range'));
assert.ok(!skillParameters(fire).some(p=>p.label==='Min range'||p.label==='Max range'));
assert.deepEqual(skillParameters({parameters:[{label:'Min range',value:1},{label:'Max range',value:2},{label:'Hit',value:0}]}),[{label:'Hit',value:0},{label:'Range',value:'1–2'}]);
assert.equal(skillRequirement({initial:true,rank:4}),'Initial · D+');
assert.equal(skillRequirement({level:35,rank:0}),'Lv. 35');
const group=learningGroups(guzran,catalog).find(g=>g.skills.some(s=>s.id===guzran.skills[0].id));
state.learningOptions.set(guzran.id,{selected:group.id+':'+guzran.skills[0].id});
const detail=learnableHTML(guzran,catalog,state);html(detail,'Expanded personal skill');
assert.equal((detail.match(/class="rg-skill-detail"/g)||[]).length,1);
assert.match(detail,/aria-expanded="true"/);
assert.ok(detail.includes(guzran.skills[0].description));
state.learningOptions.set(guzran.id,{query:'not-a-skill-987'});
assert.match(learnableHTML(guzran,catalog,state),/No matching skills/);
assert.equal(learningGroups(guzran,catalog,{query:'TOP FORM'}).flatMap(g=>g.skills).length,2);
state.learningOptions.delete(guzran.id);
const onRoute=(name,route)=>find(name).recruitment.find(r=>r.route===route);
assert.deepEqual(onRoute('Ultand','kai').reference.stats,[28,10,14,9,9,8,11,13,14]);
assert.equal(onRoute('Ultand','dietrich').timing.first,7);
assert.match(onRoute('Ultand','dietrich').contact,/Chapter 4/);
assert.equal(onRoute('Ultand','dietrich').reference.level,14);
assert.equal(onRoute('Guzran','kai').status,'tutorial');
assert.equal(onRoute('Guzran','kai').supportPoints,0);
assert.match(onRoute('Fabio','leda').requirements.join(' '),/3,000–5,999/);
assert.equal(earliest(onRoute('Gaitz','dietrich')),'Chapter 12+');
assert.ok(onRoute('Gaitz','dietrich').requirements.some(s=>/Bertrand.*defeated in the tournament/.test(s)));
assert.ok(onRoute('Tialla','dietrich').requirements.some(s=>/Cai.*defeated in the tournament/.test(s)));
assert.deepEqual(find('Anna').special.map(s=>s.kind),['permanent','temporary']);
assert.equal(onRoute('Anna','dietrich').status,'temporary');
assert.match(find('Anna').special[0].condition,/Golden Secret/);
assert.doesNotMatch(characterDetails(find('Anna'),catalog,state),/not a permanent party member/);
Object.assign(state,{route:'special',status:'all',query:''});
assert.deepEqual(visibleCharacters(catalog,state).filter(c=>c.update).map(c=>c.name),['Anna','Aurora','Smyrnos','Jurah']);
assert.ok(visibleCharacters(catalog,state).some(c=>!c.update));
assert.deepEqual([...controlsHTML(catalog,state).matchAll(/data-rg-route="([^"]+)"/g)].map(m=>m[1]),[...data.routes.map(r=>r.id),'special']);
const specialList=listHTML(catalog,state);
html(specialList,'Special recruitment');
const specialClasses={
  Eshmel:'Guardian','Hong Hua':'Ovate',Troy:'War Monk',Centurio:'Dreadnought',Bertrand:'Brigand',
  Creek:'Bardinger',Nathan:'Bardinger',Orchel:'Bishop',Talimun:'Ovate',Anatolia:'Ovate',
  Aswan:'Sniper',Tahonia:'Battlemaster',Klapka:'Guardian',Anna:'Elephant Rider',
  Aurora:'The Trident',Smyrnos:'The Avatar',Jurah:'The Avatar'
};
const specialRows=[...specialList.matchAll(/<summary class="rg-summary-grid">([\s\S]*?)<\/summary>/g)];
assert.equal(specialRows.length,Object.keys(specialClasses).length);
for(const [,row] of specialRows){
  const name=row.match(/<strong>(.*?)<\/strong>/)[1],job=specialClasses[name],c=find(name);
  const cls=data.classes.find(item=>item.name===job);
  assert.ok(cls?.icon && row.includes(cls.icon) && row.includes(job),name+' special class');
  assert.match(row,/Lv\. \d+/,name);
  assert.equal([...row.matchAll(/data-stat="\d"><small>\w+<\/small><b>\d+<\/b>/g)].length,9,name+' special stats');
  const profile=characterDetails(c,catalog,state).split('class="rg-detail-tabs"')[0];
  assert.ok(profile.includes(cls.icon) && profile.includes(job),name+' special profile class');
  assert.ok(visibleCharacters(catalog,{...state,query:job}).includes(c),name+' class search');
}
const events=data.characters.map(c=>({name:c.name,special:c.special.map(({id,level})=>({id,level}))}));
addSpecialLoadouts(events,id=>{assert.ok(catalog.classes.has(id));return id;});
for(const c of events)for(const s of c.special){
  assert.deepEqual(s.reference,find(c.name).special.find(entry=>entry.id===s.id).reference,c.name+' '+s.id);
}
const bertrandDetails=characterDetails(find('Bertrand'),catalog,state);
assert.match(bertrandDetails,/Brigand[\s\S]*Sample · Lv\. 30[\s\S]*Warrior[\s\S]*Sample · Lv\. 40/);
assert.match(specialList,/Sec\. 2 · Lv\. 42/);
assert.equal((specialList.match(/Fixed · Lv\. 60/g)||[]).length,3);
console.log('Special recruitment: all 17 classes, portraits, stats, class search and event-specific loadouts passed.');
assert.equal(visibleCharacters(catalog,{...state,query:'神将'}).length,3);
assert.deepEqual(visibleCharacters(catalog,{...state,query:'安娜'}).map(c=>c.name),['Anna']);
assert.match(find('Nathan').special[0].joining,/Chapter 3 battle ends/);
assert.equal(find('Fianna').birthday,'Unknown');
Object.assign(state,{route:'kai',query:'Ultand',status:'all',maxRenown:''});
assert.deepEqual(visibleCharacters(catalog,state).map(c=>c.name),['Ultand']);
state.query='arena plaza';assert.ok(visibleCharacters(catalog,state).length>0);
state.query='not-a-character-987';assert.equal(visibleCharacters(catalog,state).length,0);html(listHTML(catalog,state),'empty state');
Object.assign(state,{query:'',status:'recruitable',maxRenown:'3'});
assert.ok(visibleCharacters(catalog,state).every(c=>onRoute(c.name,'kai').fame<=3));
Object.assign(state,{route:'special',status:'all',maxRenown:''});assert.ok(visibleCharacters(catalog,state).every(c=>c.special.length));
state.expanded.add(find('Anna').id);html(listHTML(catalog,state),'expanded special list');
const originalOrder=data.characters.map(c=>c.id);
for(const route of [...data.routes.map(r=>r.id),'special']){
  for(const playthrough of ['first','repeat']){
    Object.assign(state,{route,playthrough,status:'all',query:'',maxRenown:''});
    const sorted=visibleCharacters(catalog,state),markup=listHTML(catalog,state);
    for(let i=1;i<sorted.length;i++)assert.ok(recruitmentOrder(sorted[i-1],state)<=recruitmentOrder(sorted[i],state),`${route} ${playthrough}: joining chapters out of order`);
    for(const status of route==='special'?['special']:['story','tutorial','recruitable','temporary','unavailable']){
      const entries=sorted.filter(c=>status==='special'||c.recruitment.find(r=>r.route===route).status===status);
      for(let i=1;i<entries.length;i++)assert.ok(markup.indexOf(`data-rg-character="${entries[i-1].id}"`)<markup.indexOf(`data-rg-character="${entries[i].id}"`),`${route} ${status}: rendered order differs`);
    }
  }
}
assert.deepEqual(data.characters.map(c=>c.id),originalOrder,'Sorting must not mutate the source catalog');
Object.assign(state,{route:'kai',playthrough:'first',status:'recruitable'});
const firstNames=visibleCharacters(catalog,state).map(c=>c.name);
assert.equal(firstNames[0],'Yang Jie');
for(const [earlier,later] of [['Yang Jie','Mikaela'],['Mikaela','Esmeralda'],['Esmeralda','Sirocco'],['Sirocco','Maxim']])assert.ok(firstNames.indexOf(earlier)<firstNames.indexOf(later),`${earlier} must precede ${later}`);
assert.equal(recruitmentOrder(find('Sirocco'),state),109,'Use the earliest recruitment gate, not the Chapter 8 recorded loadout or Chapter 4 contact');
assert.equal(recruitmentOrder(find('Seteth'),state),107);
state.playthrough='repeat';
assert.equal(recruitmentOrder(find('Sirocco'),state),108);
assert.equal(recruitmentOrder(find('Seteth'),state),106);
const repeatNames=visibleCharacters(catalog,state).map(c=>c.name);
assert.ok(firstNames.indexOf('Seteth')>firstNames.indexOf('Esmeralda'));
assert.ok(repeatNames.indexOf('Seteth')<repeatNames.indexOf('Esmeralda'));
Object.assign(state,{route:'leda',playthrough:'first',status:'all'});
assert.equal(recruitmentOrder(find('Olympia'),state),103,'Story joining time precedes its recorded loadout');
state.route='special';
assert.equal(recruitmentOrder(find('Creek'),state),203,'Sort by joining chapter, not the prerequisite battle');
assert.equal(recruitmentOrder(find('Bertrand'),state),111,'Use the earliest special event');
assert.ok(listHTML(catalog,state).includes('Part I Cai route Chapter 11'));
state.route='kai';
const unknown=structuredClone(find('Mikaela'));
unknown.recruitment.find(r=>r.route==='kai').timing.first=null;
assert.equal(recruitmentOrder(unknown,state),Infinity,'Unconfirmed recruitment must not use a contact or reference chapter');
assert.equal(recruitmentOrder(find('Fabio'),state),Infinity);
const mikaelaBrief=recruitmentBrief(find('Mikaela'),state);
assert.match(mikaelaBrief,/Capital, Upper City · Upper Approach/);
assert.match(mikaelaBrief,/Pay 3,000 G/);
assert.match(mikaelaBrief,/Medium negotiation/);
assert.doesNotMatch(mikaelaBrief,/March 15/,'Do not present the first-contact date as the earliest recruitment date');
assert.match(recruitmentBrief(find('Goliath'),state),/Deliver Giants&#39; Meat ×3/);
assert.match(recruitmentBrief(find('Sirocco'),state),/Complete Sirocco’s request/);
assert.equal(recruitmentBrief(find('Fabio'),state),'');
state.route='leda';
assert.match(recruitmentBrief(find('Fabio'),state),/3,000–5,999 G/);
Object.assign(state,{route:'kai',query:'Mikaela',status:'all'});
html(listHTML(catalog,state),'recruitment summary with requirements and location');
assert.match(listHTML(catalog,state),/Pay 3,000 G/);
console.log('Recruitment ordering: all routes and both playthroughs, actual joining gates, unknown timing, special events, stable catalog and inline requirements/location passed.');
console.log(`Recruitment: ${data.characters.length} English character dossiers, ${data.characters.length*data.routes.length} route entries, ${data.characters.reduce((n,c)=>n+c.skills.length,0)} skills, all loadout stats, filters and local assets passed.`);

console.log(`Learnable skills: ${data.skills.length} source-named skills and ${data.characters.reduce((n,c)=>n+c.learnable.length,0)} learning entries passed; character-only filtering, search, counts, ranks, inline details and section order passed.`);
