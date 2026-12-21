export const ranks=['—','E','E+','D','D+','C','C+','B','B+','A','A+','S','S+'];
export function skillRequirement(entry){
  if(entry.group==='secret')return 'Secret art';
  if(entry.initial)return 'Initial'+(entry.rank?' · '+ranks[entry.rank]:'');
  if(entry.level)return 'Lv. '+entry.level;
  return entry.rank?ranks[entry.rank]:entry.group==='holy'?'Holy Flame':'—';
}
export const characterSkills = c => c.learnable.filter(skill => !skill.common);

export function learningGroups(c,catalog,{query=''}={}){
  const term=query.trim().toLocaleLowerCase();
  const groups=[{id:'holy',name:'Holy Flame',icon:'sun'},{id:'level',name:'Level',icon:'chart'},
    {id:'unique',name:'Unique magic',icon:'wand'},
    ...c.aptitudes.map((a,i)=>({id:String(i),name:a.name,aptitude:a,icon:['sword','lance','axe','bow','fist','wand','book','sun','boot','horse','helmet','wing','flag'][i]})),
    {id:'secret',name:'Secret arts',icon:'book'}];
  for(const g of groups){
    g.skills=characterSkills(c).filter(s=>s.group===g.id)
      .map(s=>({...catalog.skills.get(s.id),...s})).filter(s=>!term||`${s.name} ${s.description} ${g.name}`.toLocaleLowerCase().includes(term))
      .sort((a,b)=>(a.initial?0:a.level||a.rank)-(b.initial?0:b.level||b.rank));
  }
  return groups.filter(g=>g.skills.length);
}
export function skillParameters(skill){
  const parameters=skill.parameters||[],min=parameters.find(p=>p.label==='Min range'),max=parameters.find(p=>p.label==='Max range');
  const output=parameters.filter(p=>!['Min range','Max range'].includes(p.label));
  if(min||max)output.push({label:'Range',value:min&&max&&min.value!==max.value?`${min.value}–${max.value}`:min?.value??max.value});
  return output;
}
