import { mountRecord, mountStats, rarityLabels, rarityNotes } from './catalog.js';

const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const attributes = ['HP', 'Str', 'Mag', 'Spd', 'Dex', 'Def', 'Res', 'Lck', 'Cha', 'Mov', 'Vision'];
const names = ['HP', 'Strength', 'Magic', 'Speed', 'Dexterity', 'Defense', 'Resistance', 'Luck', 'Charm', 'Movement', 'Vision'];
const signed = value => value > 0 ? `+${value}` : String(value);

export function mountBadge(id, rarity = mountRecord(id)?.rarity) {
  return rarity ? `<span class="ride-badge ride-${rarity}" title="${escape(rarityNotes[rarity])}"><i aria-hidden="true">${rarity === 'rare' ? '✦' : rarity === 'exclusive' ? '◆' : '◇'}</i>${rarityLabels[rarity]}</span>` : '';
}

export function mountTooltip(id, bond = 0, multiplier = 1) {
  const mount = mountRecord(id), stage = mountStats(id, bond);
  if (!mount) return '';
  const line = (values, suffix) => values.flatMap((value, i) => value ? [`${attributes[i]} ${signed(value)}${suffix}`] : []).join(' · ') || 'None';
  return `${mount.name} · ${mount.type} · ${rarityLabels[mount.rarity]}\n${mount.description}\nBond ${Number(bond) + 1}\nStat bonuses: ${line(stage.stats, '')}\nGrowth bonuses${multiplier !== 1 ? ` ×${multiplier}` : ''}: ${line(stage.growth.map(value => value * multiplier), '%')}`;
}

export function mountChips(id, bond = 0, kind = 'stats', multiplier = 1) {
  const stage = mountStats(id, bond);
  if (!stage) return '';
  return stage[kind].map((value, index) => value ? `<span class="ride-stat ride-stat-${index}">${attributes[index]} <b>${signed(value * (kind === 'growth' ? multiplier : 1))}${kind === 'growth' ? '%' : ''}</b></span>` : '').join('') || '<span class="ride-zero">None</span>';
}

export function mountPreview(id, bond = 0, multiplier = 1) {
  const mount = mountRecord(id);
  if (!mount) return '<strong>No mount selected</strong>';
  return `<div class="ride-preview"><img src="${mount.icon}" alt="${mount.type} type icon"><div><strong>${escape(mount.name)}</strong><span>${mount.type} · Bond ${Number(bond) + 1}</span>${mountBadge(id)}</div></div><p class="ride-description">${escape(mount.description)}</p><div class="ride-bonus-line"><b>Stats</b>${mountChips(id, bond)}</div><div class="ride-bonus-line"><b>Growth${multiplier !== 1 ? ` ×${multiplier}` : ''}</b>${mountChips(id, bond, 'growth', multiplier)}</div>`;
}

export function mountDetails(id, { bond = 0, multiplier = 1, controls = true } = {}) {
  const mount = mountRecord(id), stage = mountStats(id, bond);
  if (!mount) return '';
  return `<div class="ride-details"><div class="ride-identity"><span>${mount.type}</span>${mountBadge(id)}</div><p class="ride-description">${escape(mount.description)}</p><div class="ride-bond-selector"><strong>Bond ${Number(bond) + 1}</strong>${controls ? `<div role="group" aria-label="Mount bond level">${mount.stages.map((_, i) => `<button type="button" data-map-mount-bond="${i}" aria-pressed="${i === bond}" class="${i === bond ? 'active' : ''}">${i + 1}</button>`).join('')}</div>` : ''}</div><div class="ride-table-wrap"><table class="ride-table"><thead><tr><th>Attribute</th><th>Stat bonus</th><th>Growth bonus${multiplier !== 1 ? ` ×${multiplier}` : ''}</th></tr></thead><tbody>${attributes.map((name, i) => `<tr class="ride-stat-${i}"><th title="${names[i]}">${name}</th><td class="${stage.stats[i] < 0 ? 'ride-negative' : ''}">${stage.stats[i] ? signed(stage.stats[i]) : '—'}</td><td class="${stage.growth[i] < 0 ? 'ride-negative' : ''}">${stage.growth[i] ? `${signed(stage.growth[i] * multiplier)}%` : '—'}</td></tr>`).join('')}</tbody></table></div><div class="ride-care"><span>Preferred taste <b>${mount.care.taste}</b></span><span>Food type <b>${mount.care.foodType}</b></span></div></div>`;
}
