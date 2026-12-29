import { characters, classes } from './data.js';

export function freshJournal() {
  return {
    lists:[{id:'party', name:'My party'}], activeList:'party', page:'party',
    people:[], entries:[], groups:[], plans:[], planGroups:[], growth:{}, activeGrowth:characters[0].id
  };
}

const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = value => typeof value === 'string';
const level = value => Number.isInteger(value) && value >= 1 && value <= 99;
const characterIds = new Set(characters.map(c => c.id));
const classIds = new Set(classes.map(c => c.id));
const stats = row => Array.isArray(row) && row.length === 9 && row.every(v => v === null || Number.isFinite(v));
const hasIds = rows => Array.isArray(rows) && rows.every(r => record(r) && text(r.id) && /^[a-z0-9_-]+$/i.test(r.id)
  && (r.color == null || r.color === '' || /^#[0-9a-f]{6}$/i.test(r.color))) && new Set(rows.map(r => r.id)).size === rows.length;

export function validateJournal({journal:j,map}) {
  const invalid = () => { throw Error('Invalid Fortune’s Weave journal.'); };
  if(!record(j) || !hasIds(j.lists) || !j.lists.length || !j.lists.every(l => text(l.name))
    || !j.lists.some(l => l.id === j.activeList) || !hasIds(j.people) || !hasIds(j.entries)
    || !hasIds(j.groups ?? []) || !hasIds(j.plans ?? []) || !record(j.growth)
    || !j.people.every(p => text(p.name) && [p.level,p.target].every(v => v==null || v==='' || level(v))) || !j.entries.every(e => text(e.text))
    || (j.quickCharacters != null && !Array.isArray(j.quickCharacters))
    || (j.licenseSupply != null && !record(j.licenseSupply))) invalid();
  const planGroups = j.planGroups ?? [];
  if(!hasIds(planGroups) || !planGroups.every(group => text(group.name) && group.name.trim())) invalid();
  const groupIds = new Set(planGroups.map(group => group.id));
  for(const p of j.plans ?? []) {
    if(p.planGroupId != null && !groupIds.has(p.planGroupId)) invalid();
    if(!text(p.name) || !characterIds.has(p.characterId) || !classIds.has(p.classId) || !stats(p.stats)
      || !level(p.level) || !level(p.targetLevel) || !Array.isArray(p.steps) || !p.steps.every(record)) invalid();
  }
  for(const [id,g] of Object.entries(j.growth)) {
    if(!characterIds.has(id) || !record(g) || !stats(g.stats) || !Array.isArray(g.observations)
      || !g.observations.every(stats)) invalid();
  }
  if(!characterIds.has(j.activeGrowth)) j.activeGrowth=characters[0].id;
  if(!['party','map','supplies','seed','plan','recruitment'].includes(j.page)) j.page='party';
  if(map!=null && (!record(map) || !Array.isArray(map.visited) || !map.visited.every(text)
    || !Array.isArray(map.completed) || !map.completed.every(text) || !record(map.notes)
    || !Object.values(map.notes).every(text) || (map.camera != null && !record(map.camera))
    || (map.route != null && !['kai','dietrich','theodora','leda','salvation'].includes(map.route)))) {
    throw Error('Invalid map progress.');
  }
}
