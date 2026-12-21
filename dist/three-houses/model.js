export const routes = {
  crimson_flower: {name:'Crimson Flower', house:'Black Eagles', leader:'edelgard', color:'#913f51', branch:'a'},
  azure_moon: {name:'Azure Moon', house:'Blue Lions', leader:'dimitri', color:'#3a658d', branch:'c'},
  verdant_wind: {name:'Verdant Wind', house:'Golden Deer', leader:'claude', color:'#916d24', branch:'d'},
  silver_snow: {name:'Silver Snow', house:'Church of Seiros', leader:'seteth', color:'#526f67', branch:'b'},
  cindered_shadows: {name:'Cindered Shadows', house:'Ashen Wolves', leader:'yuri', color:'#705786'}
};
export const stats = ['hp','str','mag','spd','dex','def','res','lck','cha'];
export const categories = {
  classes:'Classes', paralogues:'Paralogues', items:'Items & seals', weapons:'Weapons', equipment:'Equipment',
  abilities:'Abilities', combat_arts:'Combat arts', spells:'Spells', crests:'Crests', battalions:'Battalions', gambits:'Gambits',
  quests:'Quests', monastery:'Explore', activities:'Monastery activities', dishes:'Dining', presents:'Gifts', materials:'Materials',
  supports:'Supports', scenarios:'Events', library:'Library'
};
export function campaignChapters(db,route) {
  const chapters=db.chapters[route];
  if(route==='cindered_shadows')return chapters;
  return db.chapters.part1.filter(r=>r.index!==12||r.id.endsWith(routes[route].branch)).concat(chapters);
}
export function freshRun(route,name=routes[route].name) {
  return {id:crypto.randomUUID(),route,name,completed:[],marks:[],party:{},notes:''};
}
export function freshState() {
  const run=freshRun('crimson_flower');
  return {active:run.id,runs:[run],page:'Campaign'};
}
export function freshMember(character,route) {
  const side=route==='cindered_shadows'?character.sideStory:null;
  const level=side?.level||character.baseStats.level||1;
  return {level,job:side?.job||character.startingClass,target:Math.min(99,Math.max(30,level+5)),steps:[]};
}
export function sealFor(job) {
  if(['dark_mage','dark_bishop'].includes(job.id))return 'Dark Seal';
  if(job.id==='lord')return 'Intermediate Seal';
  return {beginner:'Beginner Seal',intermediate:'Intermediate Seal',advanced:'Advanced Seal',master:'Master Seal',dlc:'Abyssian Exam Pass'}[job.group]||'';
}
export function combinedGrowth(character,job,stat) {
  const aptitude=character.id==='cyril'?20:0;
  return Math.max(0,(character.growthRates[stat]||0)+(job.facts.growths?.[stat]||0)+aptitude);
}
export function remainingSeals(members,jobs) {
  const result={};
  for(const member of Object.values(members)){
    for(const step of member.steps){
      const seal=sealFor(jobs.get(step.job));
      if(!step.done&&seal)result[seal]=(result[seal]||0)+1;
    }
  }
  return result;
}
export function validateState(data,characters,jobs) {
  const bad=()=>{throw Error('Invalid Three Houses playthrough data.')};
  const obj=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
  const strings=value=>Array.isArray(value)&&value.every(v=>typeof v==='string');
  const lvl=value=>Number.isInteger(value)&&value>=1&&value<=99;
  if(!obj(data)||!Array.isArray(data.runs)||!data.runs.length)bad();
  const ids=new Set();
  for(const run of data.runs){
    if(!obj(run)||typeof run.id!=='string'||ids.has(run.id)||!Object.hasOwn(routes,run.route)||typeof run.name!=='string'||typeof run.notes!=='string'||!strings(run.completed)||!strings(run.marks)||!obj(run.party))bad();
    ids.add(run.id);
    for(const [id,m] of Object.entries(run.party)){
      if(!characters.has(id)||!obj(m)||!jobs.has(m.job)||!lvl(m.level)||!lvl(m.target)||m.target<m.level||!Array.isArray(m.steps))bad();
      if(m.steps.some(s=>!obj(s)||!lvl(s.level)||!jobs.has(s.job)||typeof s.done!=='boolean'))bad();
    }
  }
  if(!ids.has(data.active))bad();
  return data;
}

