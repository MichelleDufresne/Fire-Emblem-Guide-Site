import { characters, classes } from '../dist/data.js';
import { portraits } from '../dist/character-meta.js';
import { annaId, annaJoins } from '../dist/features/salvation.js';

// Ver. 1.2.0 and Expansion Pass Wave 2. The original archive only covers Part I Anna.
// https://www.nintendo.com/jp/games/switch2/aacsa/products/dlc.html
// https://annasnotebook.net/en/guides/dlc-wave2/
// https://fireemblem1.nkdesk.com/fireemblem/banshi40.php (status screens)
const capital = '帝都ダグシオン';
const allies = [
  {
    id: annaId, key: 'anna', quest: 'Recruit Anna',
    condition: 'Clear Golden Secret on Cai’s, Dietrich’s or Theodora’s path and finish Part I on that path.',
    objective: 'Buy all six stat boosters at Anna’s Secret Shop outside Dagda’s Temple on Dagsion Summit. Speak to Anna again. The full set costs 120,000 G before discounts.',
    requirements: [], places: [capital], cityPlaces: ['capital-3']
  },
  {
    id: 'PID_アウロラ', key: 'aurora', quest: 'Mother’s Hair Ornament',
    condition: 'Finish Cai’s path through Part II. Complete Rescue Centurio, restore Aurora’s Temple with a Blue Ginji and give Aurora five Angelica.',
    objective: 'Speak to Aurora in upper Dagsion. Search the raised flower bed in the garden at Yu Phas’s Branch Temple and return the accessory to Aurora.',
    requirements: ['SQID_救援サブクエ1', 'SQID_アウロラの依頼'], places: [capital], cityPlaces: ['capital-3'],
    title: 'Goddess of stars and navigation', intro: 'A lance wielder with Warp, Fortify and triple white magic uses.',
    ability: 'Blinking Star', effect: 'Gains 5 defense against undead foes.',
    crest: 'SID_使徒の天冠', ranks: { Lance: 'S', 'White Magic': 'S', Infantry: 'S', Authority: 'S' },
    items: ['IID_アウロラの星槍＋１', 'IID_調合薬', 'IID_ショートスピア', 'IID_ナイトキラー']
  },
  {
    id: 'PID_スミルノス', key: 'smyrnos', quest: 'Science, Magic, Results',
    condition: 'Restore Smyrnos’s Temple with an Almamet. Complete his request by using ice magic to put out the fire in Iapetus Cavern.',
    objective: 'Speak to Smyrnos at his branch temple in Dagsion. Search Muzura Death Cave near his main temple for the Sinister Artifact and bring it back to him.',
    requirements: ['SQID_スミルノスの依頼'], places: ['ムズラの屍洞'], cityPlaces: ['capital-3'],
    title: 'God of magic', intro: 'A long-range caster with Bolting and triple black and white magic uses.',
    ability: 'Arcane Wisdom', effect: 'Magic attacks have a 50% chance to preserve the spell charge.',
    crest: 'SID_賢者の天冠', ranks: { Brawling: 'A', 'Black Magic': 'S', 'White Magic': 'S', Infantry: 'S', Authority: 'S' },
    items: ['IID_サラマンダー', 'IID_調合薬']
  },
  {
    id: 'PID_ジュラ', key: 'jurah', quest: 'Unspeakable Feelings',
    condition: 'Restore Jurah’s Temple with a Jyoppa. Find Dagda’s Godshield on Dagsion Summit and give it to Jurah to finish her request.',
    objective: 'Take the quest at Jurah’s Branch Temple in Dagsion. Meet Jurah at the end of the harbor pier between 18:00 and 05:59.',
    requirements: ['SQID_ジュラの依頼'], places: [capital], cityPlaces: ['capital-8'],
    title: 'Goddess of the harvest', intro: 'A support caster with Fortify, Barrier and triple black and white magic uses.',
    ability: 'Earthly Barrier', effect: 'Adjacent allies gain 5 defense and 20 critical avoid.',
    crest: 'SID_再生の天冠', ranks: { 'Black Magic': 'S', 'White Magic': 'S', Infantry: 'S', Authority: 'S' },
    items: ['IID_サラマンダー', 'IID_調合薬']
  }
];

export function addSalvationQuests(quests) {
  for (const ally of allies) {
    const { en } = characters.find(c => c.id === ally.id);
    const free = ally.id === annaId;
    quests.push({
      id: 'guide-120-' + ally.key, name: ally.quest, client: en, recruit: en,
      category: free ? 'Recruitment · Ver. 1.2.0' : 'Recruitment · DLC Wave 2',
      objective: ally.objective, requirements: ally.requirements, flags: [ally.condition],
      routes: ['salvation'], timing: { salvation: [] }, part: 3, endPart: 3, start: 2, end: 6,
      places: ally.places, cityPlaces: ally.cityPlaces, routeOrder: 0, conflicts: [],
      delivery: [], quantity: 1, deliveryType: '', rewards: [], gold: 0, renown: 0, recommendedLevel: 0
    });
  }
}

export function addAnnaShop(routes) {
  const pin = routes.find(r => r.id === 'salvation').pins.find(p => p.native === capital);
  for (const id of ['IID_天使の衣','IID_力のしずく','IID_精霊の粉','IID_秘伝の書','IID_はやての羽','IID_女神の像']) {
    pin.offers.push({ id, shop: 'Anna’s Secret Shop', price: 20000, stock: 1, renown: null, costs: [] });
    if (!pin.items.includes(id)) pin.items.push(id);
  }
}

export function addSalvationProfiles(result, { itemRef, jobRef, englishSkills, skillIcons, asset }) {
  const anna = result.find(c => c.id === annaId);
  for (const ally of allies) {
    const preset = characters.find(c => c.id === ally.id);
    const { id, en: name, classId, level, growth, base } = preset;
    const free = id === annaId;
    const update = free ? 'Free update' : 'DLC Wave 2';
    const special = {
      id: 'salvation', kind: 'permanent', chapter: 'Part III · Sections 2–6', mapQuest: 'guide-120-' + ally.key,
      condition: ally.condition, joining: free ? ally.objective : ally.quest + ' · ' + ally.objective,
      level: free ? annaJoins[0].level : level,
      levelText: free ? 'Lv. 42 in Section 2. Later sections can give a higher starting level.' : 'Fixed at Lv. 60. Cannot gain levels, change class or use base facilities.'
    };
    if (free) {
      anna.update = update;
      anna.intro = 'Joins permanently in Salvation. Can level up, take exams, train in the arena, tend the stables and learn combat arts.';
      anna.special[0].joining = 'Joins for the Part I battle only. Clear it to unlock permanent recruitment in Part III.';
      anna.special.unshift(special);
      for (const r of anna.recruitment) {
        if (r.status === 'temporary') r.joining = 'Speak to Anna outside Dagda’s Temple in Dagsion to start Golden Secret.';
        r.deadlines = [r.route === 'leda' ? 'The shop on Leda’s path alone does not unlock recruitment.' : 'Temporary in Part I. Finish this path after clearing Golden Secret.'];
      }
      for (const a of anna.aptitudes) a.rank = ({ Lance: 'B', Bow: 'C', Riding: 'C', Authority: 'D' })[a.name] || 'E';
      anna.salvationRecords = annaJoins.map(join => ({ ...join, classId, items: Array(5).fill(null) }));
      continue;
    }
    const job = classes.find(c => c.id === classId);
    const stats = base.map((n, i) => n + job.modifier[i]);
    const items = Array.from({ length: 5 }, (_, i) => itemRef(ally.items[i]));
    const crest = englishSkills[ally.crest];
    result.push({
      id, name, portrait: portraits[id], art: portraits[id], title: ally.title, intro: ally.intro,
      source: 'https://annasnotebook.net/en/characters/' + ally.key + '/', update, fixedLevel: true,
      classId: jobRef(classId), base, growth, growthBase: growth, growthBonus: 0, birthday: '',
      aptitudes: anna.aptitudes.filter(a => a.name !== 'Holy Flame').map(({ name }) => ({ name, rank: ally.ranks[name] || 'E', value: 0 })),
      skills: [{ name: ally.ability, description: ally.effect + ' Halves the cost of ' + name + '’s blessings.', level: 1 }],
      crests: [{ name: crest.name, description: crest.description.replace(/\s+/g, ' '), icon: asset(skillIcons[ally.crest], 'crest') }],
      records: [{ level, classId, stats, items, change: true }], gifts: [], learnable: [],
      recruitment: anna.recruitment.map(({ route }) => ({
        route, status: 'unavailable', contact: 'Available in Part III with DLC Wave 2.', joining: '', requirements: [], quests: [], deadlines: [], reference: null
      })),
      special: [special]
    });
  }
}
