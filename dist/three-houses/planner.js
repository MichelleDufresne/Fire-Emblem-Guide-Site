import {stats,combinedGrowth,sealFor,remainingSeals} from './model.js';
import {opt,esc,portrait,statTable,title,classBadge,classSelect} from './view.js';
const exclusive={
  armored_lord:['edelgard'],emperor:['edelgard'],high_lord:['dimitri'],great_lord:['dimitri'],
  wyvern_master:['claude'],barbarossa:['claude'],lord:['edelgard','dimitri','claude'],
  enlightened_one:['byleth'],death_knight:['jeritza'],archbishop:['rhea']
};
const male=new Set('brawler grappler war_master hero dark_mage dark_bishop war_monk'.split(' '));
const female=new Set('pegasus_knight falcon_knight gremory dark_flier valkyrie war_cleric'.split(' '));
export function isEligible(c,job){
  if(exclusive[job.id]&&!exclusive[job.id].includes(c.id))return false;
  return !(c.gender==='M'&&female.has(job.id)||c.gender==='F'&&male.has(job.id));
}
export function minimumLevel(job){
  if(job.id==='lord')return 10;
  return {beginner:5,intermediate:10,advanced:20,master:30,dlc:20}[job.group]||1;
}
export function passRate(job,short,luck){
  const requirements=job.facts.certification||'';
  const multiple=(requirements.match(/\b[A-E]\+?\b/g)||[]).length>1;
  const penalty=job.group==='master'?20:job.group==='dlc'||(job.group==='advanced'&&multiple)?32:40;
  return Math.min(100,Math.max(0,100-penalty*short+Math.ceil(luck/2)));
}
export function growthView(r,c,jobs){
  if(!c)return '<div class="th-panel th-empty"><p>Add a character to start a growth plan.</p><button class="btn small primary" data-page="Recruitment">Choose character</button></div>';
  const m=r.party[c.id],job=jobs.get(m.job);
  const fixed=r.route==='cindered_shadows';
  const options=[...jobs.values()].filter(j=>fixed?[c.sideStory?.job,...(c.sideStory?.alternatives||[])].includes(j.id):isEligible(c,j));
  const current=Object.fromEntries(stats.map(s=>[s,combinedGrowth(c,job,s)]));
  const gains=Object.fromEntries(stats.map(s=>[s,((m.target-m.level)*current[s]/100).toFixed(1)]));
  const seals=remainingSeals({[c.id]:m},jobs);
  return `<div class="th-panel th-growth"><header>${portrait(c)}<div><small>Growth plan</small><h2>${esc(c.name)}</h2></div><select id="th-member" aria-label="Party member">${Object.keys(r.party).map(id=>opt(id,title(id),c.id)).join('')}</select></header>
    <form class="th-fields" id="th-profile"><label>Level<input type="number" required min="1" max="99" name="level" value="${m.level}"></label><label>Equipped class${classSelect(options,m.job)}</label><label>Target level<input type="number" required min="1" max="99" name="target" value="${m.target}"></label><button class="btn small">Save changes</button></form>
    ${statTable([['Growth %',current],['Average gains to Lv. '+m.target,gains]])}
    <p class="th-caption">Projection at the equipped class’s growth rates. Random level-ups, stat minimums and caps can change the result.</p></div>
    ${fixed?'<section class="th-panel"><h2>Side story classes</h2><p>Cindered Shadows uses preset certifications.</p></section>':`<section class="th-panel th-growth"><div class="th-panel-title"><h2>Certification plan</h2></div>
    ${m.steps.map((s,i)=>{const j=jobs.get(s.job);return `<div class="th-step"><b class="level-from">Lv. ${s.level}</b><div>${classBadge(j)}<small>${esc(sealFor(j))} · ${esc(j.facts.certification)}</small></div><button class="btn small ${s.done?'marked':''}" data-step="${i}" aria-pressed="${s.done}">${s.done?'Completed':'Complete'}</button><button class="btn small" data-remove-step="${i}" aria-label="Remove ${esc(j.name)}">×</button></div>`}).join('')}
    ${Object.keys(seals).length?`<p class="th-seals"><strong>Remaining</strong> ${Object.entries(seals).map(([s,n])=>s+' × '+n).join(' · ')}</p>`:''}
    <form class="th-fields" id="th-step"><label>Class${classSelect(options.filter(j=>sealFor(j)),m.steps.at(-1)?.job)}</label><label>At level<input name="level" type="number" min="1" max="99" required value="${Math.max(5,m.level,m.steps.at(-1)?.level||1)}"></label><button class="btn small primary">Add certification</button></form>
    <details><summary>Exam pass rate</summary><div class="th-fields"><label>Skill ranks short<input id="th-short" type="number" min="0" max="40" step="1" placeholder="0"></label><label>Current luck<input id="th-luck" type="number" min="0" max="99" step="1" placeholder="0"></label><output id="th-pass"></output></div><p class="th-caption">Uses the class selected above. Count each missing half-rank across its required skills.</p></details></section>`}`;
}

