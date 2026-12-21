import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {routes,campaignChapters,validateState,freshState,freshRun,freshMember,remainingSeals,combinedGrowth} from '../dist/three-houses/model.js';
import {passRate} from '../dist/three-houses/planner.js';

const directory=new URL('../dist/three-houses/',import.meta.url);
const db=JSON.parse(readFileSync(new URL('catalog.json',directory)));
const chars=new Map(db.characters.map(c=>[c.id,c]));
const jobs=new Map(db.classes.map(j=>[j.id,j]));
const chapterCounts={crimson_flower:19,azure_moon:23,verdant_wind:23,silver_snow:22,cindered_shadows:7};
for(const route of Object.keys(routes)){
  const chapters=campaignChapters(db,route);
  assert.equal(chapters.length,chapterCounts[route]);
  assert.equal(new Set(chapters.map(c=>c.id)).size,chapters.length);
  if(route!=='cindered_shadows'){
    for(const c of chapters){
      const record=db.chapterLinks[route+':'+c.index];
      assert.ok(record?.url,c.title);
      assert.ok(db.archive.battles.some(b=>b.id===record.battle),c.title);
    }
    assert.ok(chapters.some(c=>c.id==='chapter_12'+routes[route].branch));
  }
}
assert.equal(chars.size,41);assert.equal(jobs.size,54);assert.equal(db.paralogues.length,26);
assert.equal(db.characters.filter(c=>c.sideStory).length,11);
for(const job of jobs.values())assert.ok(existsSync(new URL('classes/'+job.id+'.png',directory)),job.name);
for(const c of db.characters){
  assert.ok(existsSync(new URL(c.portrait,directory)));assert.ok(jobs.has(c.startingClass));
  for(const skill of Object.keys(c.skills||{}))assert.ok(existsSync(new URL('skills/'+skill+'.webp',directory)),skill);
  if(c.sideStory)assert.ok(jobs.has(c.sideStory.job));
}
for(const b of db.archive.battles)if(b.map)assert.ok(existsSync(new URL(b.map,directory)));
const main=freshState(),other=freshRun('cindered_shadows'),unit=freshMember(chars.get('byleth'));
other.party.byleth=freshMember(chars.get('byleth'),other.route);
assert.equal(other.party.byleth.level,20);assert.equal(other.party.byleth.job,'swordmaster');
main.runs[0].party.byleth=unit;main.runs.push(other);
validateState(main,chars,jobs);
assert.equal(unit.level,1);
unit.steps.push({level:10,job:'brigand',done:false},{level:20,job:'warrior',done:false});
assert.deepEqual(remainingSeals(main.runs[0].party,jobs),{'Intermediate Seal':1,'Advanced Seal':1});
unit.steps[0].done=true;
assert.deepEqual(remainingSeals(main.runs[0].party,jobs),{'Advanced Seal':1});
assert.equal(combinedGrowth(chars.get('cyril'),jobs.get('commoner'),'str'),40);
assert.equal(passRate(jobs.get('wyvern_lord'),2,15),68);
assert.equal(passRate(jobs.get('wyvern_rider'),2,13),43);
assert.equal(passRate(jobs.get('monk'),0,27),100);
const invalid=structuredClone(main);invalid.runs[0].party.byleth.job='missing-class';
assert.throws(()=>validateState(invalid,chars,jobs));
console.log('Three Houses: four route branches, seven DLC chapters, battle links, portraits, separate playthroughs, growth and certification math passed.');

