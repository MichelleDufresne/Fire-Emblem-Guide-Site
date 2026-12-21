import {categories,stats} from './model.js';
import {namedClassColor} from '../features/class-colors.js';
export const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const title=value=>String(value||'').replace(/([a-z])([A-Z])/g,'$1 $2').replace(/[_-]/g,' ').replace(/^\w/,c=>c.toUpperCase());
const plain=s=>String(s).replace(/\{\{"([^"]+)"\[[^\]]*\]\}\}/g,'$1').replace(/<[^>]*>/g,'');
export const portrait=c=>c.portrait?'<img class="th-portrait" alt="" src="./three-houses/'+esc(c.portrait)+'">':'';
export const opt=(value,text,selected)=>'<option value="'+esc(value)+'"'+(value===selected?' selected':'')+'>'+esc(text)+'</option>';
export const external=(url,label)=>'<a class="th-link" href="'+esc(url)+'" target="_blank" rel="noreferrer">'+esc(label)+'</a>';
const skillNames={sword:'Sword',lance:'Lance',axe:'Axe',bow:'Bow',brawl:'Brawl',reason:'Reason',faith:'Faith',authority:'Authority',heavyArmor:'Heavy Armor',riding:'Riding',flying:'Flying'};
const skillKeys=new Map(Object.keys(skillNames).map(key=>[key.toLowerCase(),key]));
function skillKey(value){return skillKeys.get(String(value).replace(/[\s_]/g,'').toLowerCase())}
function skillLabel(key){
  return '<span class="th-skill-name"><img src="./three-houses/skills/'+key+'.webp" alt="" width="16" height="16">'+skillNames[key]+'</span>';
}
export function skillsHTML(skills){
  return '<div class="th-skill-list">'+Object.entries(skills).map(([key,skill])=>{
    const rank=esc(skill.level??'—');
    const tendency=skill.growth>0?'Strength':skill.growth<0?'Weakness':'';
    return '<span class="th-skill-chip '+tendency.toLowerCase()+'">'+(skillNames[key]?skillLabel(key):esc(title(key)))+' <b>'+rank+'</b>'+
      (tendency?' <small>'+tendency+'</small>':'')+(skill.buddingTalent?' <small>Budding talent</small>':'')+'</span>';
  }).join('')+'</div>';
}
export function classSprite(job){
  return '<img class="class-icon" src="./three-houses/classes/'+encodeURIComponent(job.id)+'.png" alt="" width="24" height="26">';
}
export function classBadge(job){
  return '<span class="class-badge class-tone" style="--class-color:'+namedClassColor(job.name)+'">'+classSprite(job)+esc(job.name)+'</span>';
}
export function classSelect(list,selected){
  const current=list.find(job=>job.id===selected)||list[0];
  if(!current)return '<select name="job" disabled></select>';
  const options=list.map(job=>'<option value="'+esc(job.id)+'"'+(job===current?' selected':'')+' style="--class-color:'+namedClassColor(job.name)+'">'+classSprite(job)+'<span>'+esc(job.name)+' · '+esc(title(job.group))+'</span></option>');
  return '<span class="th-class-select class-control class-tone" style="--class-color:'+namedClassColor(current.name)+'">'+classSprite(current)+'<select name="job">'+options.join('')+'</select></span>';
}
function factValue(key,value,jobs){
  if(key==='startingClass'&&typeof value==='string'){
    const job=jobs?.get(value.toLowerCase().replaceAll(' ','_'));
    if(job)return classBadge(job);
  }
  if(stats.includes(key)&&typeof value!=='object')return '<span class="th-stat-value" data-attribute="'+key+'">'+esc(value)+'</span>';
  if(key==='stat'&&typeof value==='string'){
    const stat=value.split(' ')[0].toLowerCase();
    if(stats.includes(stat))return '<span class="th-stat-value" data-attribute="'+stat+'">'+esc(value)+'</span>';
  }
  if((key==='skill'||key==='type')&&typeof value==='string'&&skillKey(value))return skillLabel(skillKey(value));
  return valueHTML(value,jobs);
}
export function valueHTML(value,jobs) {
  if(Array.isArray(value)){
    if(!value.length)return '—';
    if(value.every(x=>typeof x!=='object'))return value.map(x=>esc(plain(x))).join(' · ');
    return '<ul class="th-values">'+value.map(x=>'<li>'+valueHTML(x,jobs)+'</li>').join('')+'</ul>';
  }
  if(value && typeof value==='object'){
    if(Object.hasOwn(value,'lower')&&Object.hasOwn(value,'upper'))return esc(value.lower===value.upper?value.lower:value.lower+'–'+value.upper);
    return Object.entries(value).filter(([k,v])=>!['link','flavorText','icon'].includes(k)&&v!=null).map(([k,v])=>{
      const label=skillKey(k)?skillLabel(skillKey(k)):esc(title(k));
      return '<span class="th-kv"'+(stats.includes(k)?' data-attribute="'+k+'"':'')+'><small>'+label+'</small> '+factValue(k,v,jobs)+'</span>';
    }).join(' ');
  }
  return esc(plain(value??'—'));
}
export function factsHTML(obj,jobs) {
  return '<dl class="th-facts">'+Object.entries(obj).filter(([,v])=>v!=null&&v!=='').map(([k,v])=>'<div><dt>'+esc(title(k))+'</dt><dd>'+factValue(k,v,jobs)+'</dd></div>').join('')+'</dl>';
}
export function statTable(rows){
  return '<div class="th-table-wrap"><table class="th-stats"><thead><tr><th scope="col">Stat</th>'+stats.map(s=>'<th scope="col" data-attribute="'+s+'">'+s.toUpperCase()+'</th>').join('')+'</tr></thead><tbody>'+rows.map(([label,values])=>'<tr><th scope="row">'+esc(label)+'</th>'+stats.map(s=>'<td data-attribute="'+s+'"><b>'+esc(values[s]??'—')+'</b></td>').join('')+'</tr>').join('')+'</tbody></table></div>';
}
export function assembleCatalog(db){
  const result={...db.reference,...db.archive,classes:db.classes};
  result.paralogues=db.paralogues.map(p=>({id:p.id,name:p.title,url:p.url,group:p.part,facts:{units:p.relevantUnits,availability:p.availability,victory:p.winCondition,defeat:p.defeatCondition,rewards:p.rewards}}));
  return Object.fromEntries(Object.entries(categories).map(([key])=>[key,result[key]||[]]));
}

