import { classes } from '../dist/data.js';

// Battle and joining snapshots, including class bonuses, in the recruitment
// table's HP/Str/Mag/Spd/Dex/Def/Res/Lck/Cha order. The generic level tables
// use different classes and end at Lv. 45, before several Part III recruits.
const wiki = 'https://fireemblemwiki.org/wiki/';
const notebook = 'https://annasnotebook.net/en/characters/';
const references = [
  // Eshmel's sample uses Type A.
  ['Eshmel',   'prologue',         'Guardian',     40, [53,34,24,27,28,26,23,23,28], wiki+'Eshmel'],
  ['Hong Hua', 'prologue',         'Ovate',        40, [46,15,38,29,34,21,34,18,22], wiki+'Hong_Hua'],
  ['Troy',     'prologue',         'War Monk',     45, [57,33,32,38,30,25,32,24,21], wiki+'Troy'],
  ['Centurio', 'kai-guest',        'Dreadnought',  17, [40,20, 7, 7,15,28, 7,10,12], wiki+'Centurio'],
  ['Bertrand', 'kai-guest',        'Brigand',      30, [52,31, 7,20,24,21, 7,12,24], wiki+'Bertrand/Stats'],
  ['Creek',    'war',              'Bardinger',    40, [49,30, 7,34,26,23,15,18,25], wiki+'Creek'],
  ['Nathan',   'war',              'Bardinger',    40, [53,35, 8,16,34,29,10,16,21], wiki+'Nathan'],
  ['Bertrand', 'salvation-assist', 'Warrior',      40, [51,35, 7,22,25,21, 8,12,25], notebook+'bertrand/'],
  ['Orchel',   'salvation-assist', 'Bishop',       40, [33,31,29, 8,10,28,39,16,32], wiki+'Orchel/Stats'],
  ['Talimun',  'salvation-assist', 'Ovate',        40, [43,19,33,25,28,14,26,31,23], wiki+'Talimun/Stats'],
  ['Anatolia', 'salvation-assist', 'Ovate',        40, [39,15,34,29,28,14,25,19,22], wiki+'Anatolia/Stats'],
  ['Centurio', 'salvation',        'Dreadnought',  45, [56,36,12,17,31,49,14,19,22], notebook+'centurio/'],
  ['Aswan',    'salvation',        'Sniper',       55, [51,29, 7,38,49,23,12,22,18], notebook+'aswan/'],
  ['Tahonia',  'salvation',        'Battlemaster', 55, [82,49, 1,20,28,37,20,14,27], notebook+'tahonia/'],
  ['Klapka',   'salvation',        'Guardian',     58, [57,36, 5,18,33,47,19,18,23], notebook+'klapka/']
];

export function addSpecialLoadouts(characters, jobRef) {
  for (const [name, eventId, job, level, stats, source] of references) {
    const event = characters.find(c => c.name === name)?.special.find(s => s.id === eventId);
    const cls = classes.find(c => c.en === job);
    if (!event || !cls || (event.level != null && event.level !== level)) {
      throw Error(`Check special recruitment reference for ${name} (${eventId}, ${job})`);
    }
    event.reference = { classId: jobRef(cls.id), level, stats, source };
  }
}
