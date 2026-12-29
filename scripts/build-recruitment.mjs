import fs from 'node:fs';
import path from 'node:path';
import { characters as presets, classes } from '../dist/data.js';
import { portraits } from '../dist/character-meta.js';
import { addRecruitmentPortraits } from './recruitment-portraits.mjs';
import { addSpecialLoadouts } from './recruitment-special.mjs';
import { classIcons } from '../dist/class-icons.js';
import { addSalvationProfiles } from './salvation.mjs';
import { skillDescriptions, phrases, negotiations, titles } from './recruitment-english.mjs';
import { learningDescriptions, parameterNames, iconAliases, secretSkills, includeLearning, learningEntry } from './recruitment-learning.mjs';

const project = path.resolve(import.meta.dirname, '..');
const source = path.resolve(process.argv[2] || path.join(project, '../emblem-reference'));
const read = name => JSON.parse(fs.readFileSync(path.join(source, name), 'utf8'));
const guide = read('recruitment-en-props.json');
const native = read('3358-parsed-2.json'), timing = read('3358-parsed-6.json'), questLinks = read('3358-parsed-4.json');
const entryRules=read('3358-parsed-5.json');
const dossiers = read('3358-parsed-9.json'), gifts = read('3358-parsed-0.json');
const englishSkills = read('database-sidequests-en-props.json').relationTexts.skills;
for(const texts of [read('skills-en-props.json').translations,...guide.characters.map(c=>read('recruitment-learning/'+guide.characterLinks[c.name].split('/').pop()+'.json').skillTexts)]){
  for(const [id,text] of Object.entries(texts))englishSkills[id]={...englishSkills[id],...text};
}
const skillName=id=>englishSkills[id]?.name||englishSkills[id+'＋']?.name?.replace(/\+$/,'');
const skillIcons = read('4678-parsed-0.json').$;
const cnItems = read('database-items-d_0_3_translations.json');
const map = JSON.parse(fs.readFileSync(path.join(project, 'dist/map/data.json')));
const items = new Map(map.items.map(i => [i.id, i]));
const itemByChinese = new Map(Object.entries(cnItems).map(([id,t]) => [t.name, items.get(id)]));
const jobs = new Map(classes.map(c => [c.id, {id:c.id, name:c.en, icon:classIcons[c.id]||(['JID_バイヴ・カハ','JID_バイヴ・カハ下馬'].includes(c.id)?'./recruitment/icons/magic-flier.svg':null)}]));
const routes = [ ['kai','凯伊','Cai','PID_カイ'], ['dietrich','迪托利希','Dietrich','PID_ディートリヒ'], ['theodora','赛奥朵拉','Theodora','PID_セオドラ'], ['leda','蕾达','Leda','PID_レダ'] ];
const reorder = a => [0,1,2,4,3,6,7,5,8].map(i => a[i]);
const clean = t => String(t ?? '').replace(/\s+/g,' ').trim();
const missing = new Set(), assets = new Map();
const output = path.join(project, 'dist/recruitment');fs.mkdirSync(path.join(output,'icons'),{recursive:true});
function asset(url, prefix) {const file=`icons/${prefix}-${url.split('/').pop()}`;assets.set(file,url);return `./recruitment/${file}`;}
const dictionary = new Map(Object.entries({...guide.personNames,'艾丝梅拉达':'Esmeralda','塔利穆恩':'Talimun','马克西姆':'Maxim'}));
for(const [cn,item] of itemByChinese)if(item?.name)dictionary.set(cn,item.name);
const replacements = [
  ['帝都鞑古席翁','Dagsion'],['鞑古席翁下层','Dagsion, Lower City'],['帝都上层','Capital, Upper City'],['帝都中层','Capital, Middle City'],['帝都下层','Capital, Lower City'],
  ['大斗技场前广场','Arena Plaza'],['厩舍前通道','Stable Approach'],['露天市场','Open-air Market'],['上参道','Upper Approach'],['下参道','Lower Approach'],['贫民窟','Slums'],['游乐区','Leisure District'],['游乐园','Leisure District'],['富裕区','Wealthy District'],['市区','Town District'],['港口','Harbor'],
  ['武器店附近触发剧情后','After the event near the weapon shop:'],['前往酒馆完成剧情后自动加入','Joins automatically after the tavern event.'],['完成剧情送礼并挖角后加入','Give the story gift, then recruit.'],['满足挖角条件后加入','Meet the recruitment requirements to join.'],['需满足挖角条件','Meet the recruitment requirements.'],
  ['完成完成','完成'],['支援','Support'],['名声','Renown'],['外传','paralogue'],['委托','request'],['需交涉','Negotiate'],['难度','difficulty'],['超高','Very high'],['难度','difficulty'],['（难度 低）','(Low difficulty)'],
  ['交付','Deliver '],['支付','Pay '],['给食材','Deliver '],['给','Deliver '],['食材','ingredient '],['完成','Complete '],['的','’s '],['剧情11章迪托利希败退后，赠送其满意的武器','After Dietrich’s defeat in Chapter 11, offer an accepted weapon.'],
  ['所有问题均选择“是”','Answer “Yes” to every question.'],['所有提问都选有必要','Answer that it is necessary to every question.'],['抛硬币时选择反面','Choose tails for the coin toss.'],['反复挖角选需要你','Keep choosing “I need you” when recruiting.'],['一直拒绝直至支付10G','Keep refusing until the offer is 10 G, then pay.'],
  ['不可挖角','Unavailable for recruitment'],['沿用','Retain'],['无对应外传','No corresponding paralogue'],['随赛奥朵拉行动','Travels with Theodora']
];
const months=['January','February','March','April','May','June','July','August','September','October','November','December'];
function tr(input){
  let s=clean(input);if(!s||s==='--')return '';if(phrases[s])return phrases[s];
  s=s.replace(/^完成(.+)外传，且(.+)在大剑斗祭中败退$/,(_,n,opponent)=>`Complete ${dictionary.get(n)||n}’s paralogue and wait until ${dictionary.get(opponent)||opponent} is defeated in the tournament.`)
    .replace(/^第1部完成(.+)外传，并保留该完成记录。$/,(_,n)=>`Complete ${dictionary.get(n)||n}’s paralogue in Part I and retain the completion record.`)
    .replace(/^(\d+)月(\d+)日起返回帝都，满足名声、支援及对应交涉条件后招募。$/,(_,m,d)=>`Return to the capital from ${months[+m-1]} ${+d}. Meet the renown, support and negotiation requirements.`)
    .replace(/^返回帝都后，在第(\d+)章自由行动期满足名声、支援及对应交涉条件后招募。$/,(_,n)=>`Return to the capital during Chapter ${n} free time and meet the renown, support and negotiation requirements.`)
    .replace(/^(?:首次创建配置|首次创建) Lv(\d+)$/, 'Lv. $1 on first creation')
    .replace(/第(\d+)部/g,(_,n)=>`Part ${['','I','II','III'][+n]||n}`)
    .replace(/第(\d+)—(\d+)章/g,'Chapters $1–$2').replace(/第\s*(\d+)章起/g,'Chapter $1 onward').replace(/第\s*(\d+)章/g,'Chapter $1')
    .replace(/第(\d+)区分/g,'phase $1').replace(/序幕/g,'Prologue').replace(/ 开始/g,' opening')
    .replace(/(\d+)月(\d+)日/g,(_,m,d)=>`${months[+m-1]} ${+d}`).replace(/(\d+)月/g,(_,m)=>months[+m-1])
    .replace(/（入队带马1力1速1魔防）/g,' (joins with a mount: Str+1, Spd+1, Res+1)');
  for(const [a,b] of replacements)s=s.split(a).join(b);
  for(const [a,b] of [...dictionary].sort((a,b)=>b[0].length-a[0].length))s=s.split(a).join(b);
  s=s.replace(/篇/g,' route ').replace(/（/g,' (').replace(/）/g,')').replace(/、/g,', ').replace(/[；;]/g,'; ').replace(/，/g,', ').replace(/。/g,'.').replace(/：/g,': ').replace(/难度/g,'difficulty').replace(/\bLV/g,' Lv. ').replace(/ difficulty (低|中|高)/g,(_,n)=>` difficulty ${({低:'Low',中:'Medium',高:'High'})[n]}`).replace(/([A-Za-z])paralogue/g,'$1’s paralogue');
  if(/[\u3040-\u30ff\u3400-\u9fff]/u.test(s))missing.add(input);
  return clean(s).replace(/request\s*1[~～]3/g,'requests 1–3').replace(/\b(\d+)\s*G\b/g,(_,n)=>`${Number(n).toLocaleString('en-US')} G`).replace(/(January|February|March|April|May|June|July|August|September|October|November|December) (\d+) Capital, /g,'$1 $2 · Capital, ').replace(/(Upper City|Middle City|Lower City) (?!route)/g,'$1 · ').replace(/ (Meet the recruitment requirements\.)$/,'').replace(/ (Give the story gift, then recruit\.)$/,' · $1');
}
const supportPoints=[null,0,400,1400,2400,3200];
const renownPoints=[null,0,800,1800,2800,3800,4800,5800,6800,7800,8800,9800,10800];
const iconSet={renown:asset('/wiki/sidequests/renown.png','renown'),support:asset('/database/recruitment/support.png','support'),quest:asset('/wiki/sidequests/quest-icons/420.png','quest')};
const profNames=['Sword','Lance','Axe','Bow','Brawling','Black Magic','White Magic','Holy Flame','Infantry','Riding','Heavy Armor','Flying','Authority'];
const skillKind={0:'Magic',1:'Ability',2:'Combat art',3:'Magic',10:'Personal ability'};
const learnedSkills=new Map();
const usedItems=new Set(),usedJobs=new Set();
function itemRef(id){if(!id)return null;if(!items.has(id))throw Error(`Missing item ${id}`);usedItems.add(id);return id;}
function jobRef(id){if(!jobs.has(id))throw Error(`Missing class ${id}`);usedJobs.add(id);return id;}
const result=[];
for(const raw of guide.characters){
  const profile=read('recruitment-profiles/'+guide.characterLinks[raw.name].split('/').pop()+'.json');
  const learning=read('recruitment-learning/'+profile.slug+'.json');
  const c=profile.character, preset=presets.find(p=>p.id===raw.pid), dossier=dossiers.find(c=>c.pid===raw.pid);
  const records=(c.levels||[]).map((l,i)=>({level:l.level,classId:jobRef(profile.levelIds[i].jobId),stats:reorder(l.stats),items:profile.levelIds[i].itemIds.map(itemRef),change:l.change}));
  const recruitment=routes.map(([id,cn,name,pid])=>{
    const r=raw.routes.find(r=>r.route===cn),key=raw.name+'|'+cn,t=timing[key],n=native[key],ref=guide.routeSummaries[key]?.panel;
    if(!r)return {route:id,status:'unavailable',contact:'Unavailable on this route',joining:'',requirements:[],quests:[],deadlines:[],reference:null};
    const isRecruit=r.status==='recruitable',fame=isRecruit?n?.fame??r.fame:r.fame,support=isRecruit?n?.support??r.support:r.support;
    const facts=dossier.routes.find(r=>r.route===cn)?.facts||[];
    const requirements=[];
    if(isRecruit){
      let condition=r.condition.replace(/^.*?：支援LV\d+、名声LV\d+[、，]?/,'');
      const difficulty=condition.match(/难度\s*(超高|高|中|低)/)?.[1];
      condition=condition.replace(/(?:需交涉)?（难度\s*[^）]+）/g,'');
      for(const clause of condition.split(/[|、]/).map(s=>s.trim()).filter(Boolean)){
        if(n?.text&&!/外传|败退|落败/.test(clause))continue;
        if(n?.kind===3&&!/外传|败退|落败/.test(clause))continue;
        requirements.push(tr(clause));
      }
      if(n?.text)requirements.push(tr(n.text));
      if(n?.kind===3){const answer=negotiations[raw.pid];if(answer)requirements.push(answer);else for(const f of facts.filter(f=>f.label==='交涉'))requirements.push(tr(f.value));}
      if(n?.kind!==3&&negotiations[raw.pid])requirements.push(negotiations[raw.pid]);
      if(entryRules[key]?.prerequisite){
        const index=requirements.findIndex(text=>text.includes('paralogue'));
        if(index>=0)requirements[index]=tr(entryRules[key].prerequisite);else requirements.push(tr(entryRules[key].prerequisite));
      }
      if(difficulty)requirements.unshift(`Negotiation: ${{低:'Low',中:'Medium',高:'High',超高:'Very high'}[difficulty]} difficulty`);
      requirements.unshift('Give a gift to unlock recruitment.');
    }
    if(r.status==='tutorial')requirements.push('Complete the gift-giving tutorial, then recruit.');
    const quests=(questLinks[key]||[]).map(q=>{
      const quest=map.quests.find(x=>x.id===q.id);if(!quest)throw Error('Missing quest '+q.id);
      quest.delivery.forEach(itemRef);quest.rewards.forEach(itemRef);
      const recordedWindow=facts.find(f=>f.label==='委托')?.value.match(/（([^）]+)\s可接）/)?.[1]||'';
      return {id:q.id,name:quest.name,objective:quest.objective,delivery:quest.delivery,quantity:quest.quantity,timing:quest.timing[id]||[],recordedWindow,prerequisites:quest.requirements.map(id=>map.quests.find(q=>q.id===id)?.name).filter(Boolean)};
    });
    const panel=ref?{chapter:ref.chapter,level:ref.level,classId:jobRef(guide.panelLevelIds[raw.pid+'|'+ref.level]?.jobId||records.find(l=>l.level===ref.level)?.classId||preset.classId),stats:['HP','力量','魔力','速度','技巧','防守','魔防','幸运','魅力'].map(k=>ref.stats[k])}:null;
    return {route:id,status:r.status,contact:tr(r.chapter),joining:tr(r.joining),fame,support,famePoints:renownPoints[fame]??null,supportPoints:supportPoints[support]??null,requirements:[...new Set(requirements)],quests,deadlines:facts.filter(f=>['限时','时间限制','限制'].includes(f.label)).map(f=>tr(f.value)),reference:panel,
      timing:t?{kind:t.status,first:t.first,repeat:t.repeat,contactChapter:t.contactChapter,gateChapter:t.gateChapter,notBefore:t.notBefore,supportPoints:t.supportPoints,questGates:t.questGates.map(q=>({...q,name:tr(q.name),date:tr(q.date)})),preparation:t.steps.map(tr)}:null};
  });
  // Use the same playable variants as the Learnable Skills tab. Some skill
  // IDs are internal copies with the same name, effect and unlock level.
  const personal=(c.learning||[]).filter(s=>includeLearning(raw.pid,s)).map(s=>{
    const en={...englishSkills[s.id],...profile.skillTexts[s.id]},name=skillName(s.id),description=en.description||skillDescriptions[s.id];
    if(!name||!description)throw Error('Missing English skill: '+s.id);
    if(!skillIcons[s.id])throw Error('Missing skill icon: '+s.id);
    return {id:s.id,name,description:clean(description),level:s.level,rank:s.rank,category:s.category,kind:skillKind[s.kind]||'Skill',icon:asset(skillIcons[s.id],'skill')};
  });
  const liked=(gifts[raw.pid]?.gifts||[]).map(g=>{const item=itemByChinese.get(g.name);if(!item)throw Error('Missing gift '+g.name);return {itemId:itemRef(item.id),price:g.price};});
  const crests=(profile.crests||[]).map(s=>({name:s.name,description:clean(s.effect),icon:asset(skillIcons[s.id]||skillIcons[s.sourceIds[0]],'crest')}));
  const learnable=[...learning.character.learning.filter(s=>includeLearning(raw.pid,s)),...secretSkills].map(s=>{
    const en={...englishSkills[s.id],...learning.skillTexts[s.id]},name=skillName(s.id),description=en.description||skillDescriptions[s.id]||learningDescriptions[s.id];
    if(!name||!description)throw Error('Missing English learnable skill: '+s.id);
    const icon=skillIcons[s.id]||skillIcons[iconAliases[s.id]];
    const parameters=(learning.learningParameters[s.id]||[]).map(p=>{
      if(!parameterNames[p.label])throw Error('Missing parameter label: '+p.label);
      return {label:parameterNames[p.label],value:p.value};
    });
    learnedSkills.set(s.id,{id:s.id,name,description:clean(description),kind:skillKind[s.kind]||'Skill',icon:icon?asset(icon,'skill'):null,parameters});
    return learningEntry(raw.pid,s);
  });
  if(c.title&&!titles[c.title])throw Error('Missing title '+c.title);
  result.push({id:raw.pid,name:preset?.en||guide.personNames[raw.name],portrait:portraits[raw.pid],art:profile.entry.images[0]?.url?asset(profile.entry.images[0].url,'portrait'):portraits[raw.pid],title:titles[c.title]||'',intro:clean(profile.profileTexts.intro),crests,
    source:'https://fireemblem.top/en'+guide.characterLinks[raw.name],classId:jobRef(preset.classId),base:reorder(c.base),growth:reorder(c.growth),growthBase:preset.growth,growthBonus:preset.passive,birth:c.birth,birthday:tr(c.birthday),height:c.height,
    aptitudes:(c.aptitudes||[]).map((a,i)=>({name:profNames[i],value:a.value,rank:['E','E+','D','D+','C','C+','B','B+','A','A+','S','S+'][a.initial]||'—'})),skills:personal,learnable,gifts:liked,records,recruitment,
    special:raw.special.map(s=>({...s,chapter:tr(s.chapter),condition:tr(s.condition),joining:tr(s.joining),levelText:tr(s.levelText)}))});
}
addSalvationProfiles(result, { itemRef, jobRef, englishSkills, skillIcons, asset });
addSpecialLoadouts(result, jobRef);
addRecruitmentPortraits(result, assets);
if(missing.size){console.log('Untranslated text:',JSON.stringify([...missing],null,2));process.exitCode=1;}else{
  const data={routes:routes.map(([id,,name,pid])=>({id,name,portrait:portraits[pid]})),icons:iconSet,characters:result,skills:[...learnedSkills.values()],classes:[...usedJobs].map(id=>jobs.get(id)),items:[...usedItems].map(id=>items.get(id))};
  fs.writeFileSync(path.join(output,'data.json'),JSON.stringify(data));
  fs.writeFileSync(path.join(output,'assets.json'),JSON.stringify(Object.fromEntries(assets),null,2));
  const queue=[...assets];let downloaded=0;
  fs.mkdirSync(path.join(output,'portraits'),{recursive:true});
  async function worker(){while(queue.length){const [file,url]=queue.shift(),target=path.join(output,file);if(fs.existsSync(target))continue;const response=await fetch(new URL(url,'https://fireemblem.top'));if(!response.ok)throw Error(`Asset ${url}: ${response.status}`);fs.writeFileSync(target,Buffer.from(await response.arrayBuffer()));downloaded++;}}
  await Promise.all([worker(),worker(),worker(),worker()]);
  console.log(`Recruitment: ${result.length} characters, ${result.reduce((n,c)=>n+c.skills.length,0)} skills, ${usedItems.size} items, ${assets.size} local assets (${downloaded} downloaded).`);
}
