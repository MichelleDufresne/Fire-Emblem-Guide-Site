import { mountCatalog } from './data.js';

export { mountCatalog };
const records = new Map(mountCatalog.map(mount => [mount.id, mount]));
export const mountRecord = id => records.get(id?.split(':')[0]);
export const mountStats = (id, bond = 0) => mountRecord(id)?.stages[Math.max(0, Math.min(4, Math.trunc(Number(bond)) || 0))];
export const mountTypes = ['Horse', 'Ornius', 'Pegasus', 'Bau', 'War Elephant'];
export const rarityLabels = { default: 'Class default', standard: 'Standard encounter', rare: 'Rare encounter', mixed: 'Varies by location', exclusive: 'Personal mount', special: 'Special mount' };
export const rarityNotes = { default: 'Provided by the mounted class.', standard: 'Found in standard encounter slots.', rare: 'Found in rare encounter slots.', mixed: 'Uses standard or rare encounter slots depending on the location.', exclusive: 'A named personal mount.', special: 'No wild capture location is recorded.' };
export const mountSearchText = id => { const mount = mountRecord(id); return mount ? `${mount.name} ${mount.description} ${mount.type} ${rarityLabels[mount.rarity]}` : ''; };
