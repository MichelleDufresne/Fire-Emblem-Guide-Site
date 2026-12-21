import fs from 'node:fs';
import path from 'node:path';
import { mounts } from '../dist/data.js';

const source = path.resolve(process.argv[2] || path.join(import.meta.dirname, '../../emblem-reference'));
const read = file => JSON.parse(fs.readFileSync(path.join(source, file), 'utf8'));
const records = read('mounts-page-2.json');
const texts = read('mounts-en-props.json');
const care = read('mounts-page-1.json');
const atlas = JSON.parse(fs.readFileSync(new URL('../dist/map/data.json', import.meta.url)));
const attributes = ['HP', '力量', '魔力', '速度', '技巧', '守备', '魔防', '幸运', '魅力', '移动', '视界'];
const types = { 马: ['Horse', '004'], 欧鲁尼乌斯: ['Ornius', '003'], 飞马: ['Pegasus', '000'], 巴乌: ['Bau', '002'], 战象: ['War Elephant', '001'] };
const personal = new Set(['RID_ロシナン', 'RID_ブーケパラス']);
const result = records.map(record => {
  const text = texts.mountTexts[record.id];
  if (!text?.name || !text.description) throw Error(`Missing English mount: ${record.id}`);
  const encounters = atlas.routes.flatMap(route => route.pins.flatMap(pin => pin.captures.flatMap(c => c.entries.filter(e => e.id === record.id))));
  const rare = encounters.some(e => e.rare), standard = encounters.some(e => !e.rare);
  const rarity = record.default ? 'default' : rare && standard ? 'mixed' : rare ? 'rare' : standard ? 'standard' : personal.has(record.id) ? 'exclusive' : 'special';
  const stages = record.abilityStages.map((stats, bond) => {
    const growth = attributes.map(key => record.growthStages[bond][key] || 0);
    const engine = mounts.find(mount => mount.id === `${record.id}:${bond}`);
    if (JSON.stringify(engine?.growth) !== JSON.stringify(growth.slice(0, 9))) throw Error(`Growth mismatch: ${record.id}:${bond}`);
    return { stats: attributes.map(key => stats[key] || 0), growth };
  });
  return { id: record.id, name: text.name, description: text.description.replace(/\s+/g, ' ').trim(),
    type: types[record.group][0], icon: `./mounts/icons/${types[record.group][1]}.png`, rarity, stages,
    care: { taste: ['Sweet', 'Spicy', 'Bitter', 'Delicacy'][care[record.id].taste], foodType: ['Meat', 'Fish', 'Vegetables'][care[record.id].category] } };
});
const output = new URL('../dist/features/mounts/', import.meta.url);
fs.mkdirSync(output, { recursive: true });
fs.writeFileSync(new URL('data.js', output), `export const mountCatalog = ${JSON.stringify(result)};\n`);
console.log(`Mount catalog: ${result.length} species, ${result.reduce((sum, mount) => sum + mount.stages.length, 0)} bond stages.`);
