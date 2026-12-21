// Status screen values include the class modifier. Plans store unmodified stats.
// https://fireemblem1.nkdesk.com/fireemblem/banshi40.php (Section 2)
// https://annasnotebook.net/en/characters/anna/ (Sections 4–6)
export const annaId = 'PID_アンナ';
export const annaJoins = [
  { section: 2, level: 42, stats: [50,21,15,20,29,26,18,26,21] },
  { section: 4, level: 50, stats: [55,25,17,23,34,30,20,31,25] },
  { section: 5, level: 55, stats: [57,27,19,24,37,32,21,33,27] },
  { section: 6, level: 60, stats: [60,29,20,26,40,34,23,36,29] }
];

export function annaStart(job, join = annaJoins[0]) {
  return {
    classId: job.id, phase: 1, level: join.level, mountId: '', minimum: 0, rates: null,
    stats: join.stats.map((value, i) => value - job.modifier[i])
  };
}
