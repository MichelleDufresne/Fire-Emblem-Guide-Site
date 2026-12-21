import { classes, mounts } from '../../data.js';
import { mountRecord } from '../mounts/catalog.js';

const jobs = new Map(classes.map(job => [job.id, job]));
const rides = new Map(mounts.map(mount => [mount.id, mount]));
const types = {
  '马': ['Horse', './mounts/icons/004.png'],
  '欧鲁尼乌斯': ['Ornius', './mounts/icons/003.png'],
  '飞马': ['Pegasus', './mounts/icons/000.png'],
  '巴乌': ['Bau', './mounts/icons/002.png'],
  '战象': ['War Elephant', './mounts/icons/001.png']
};
export const mountInfo = id => rides.get(id);
export const mountTypeInfo = classId => types[jobs.get(classId)?.mountType];
export const mountChoices = classId => mounts.filter(mount => mount.type === jobs.get(classId)?.mountType);
export const compatibleMount = (classId, mountId) => mountId && rides.get(mountId)?.type === jobs.get(classId)?.mountType ? mountId : '';
export const mountBonuses = (classId, mountId) => compatibleMount(classId, mountId)
  ? rides.get(mountId).growth.map(value => value * jobs.get(classId).mountMultiplier) : Array(9).fill(0);

export function mountFamilies(classId) {
  const groups = new Map();
  for (const mount of mountChoices(classId)) {
    const id = mount.id.split(':')[0];
    if (!groups.has(id)) groups.set(id, { ...mountRecord(id), bonds: [] });
    groups.get(id).bonds.push(mount);
  }
  return [...groups.values()];
}
