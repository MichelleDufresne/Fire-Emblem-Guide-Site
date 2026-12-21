const templeFloors = { IID_はやての羽: 1, IID_加護の露: 1, IID_安寧の露: 1, IID_天使の衣: 2, IID_魔除け: 2, IID_力のしずく: 3 };

export function dungeonChests(records, route, native, items) {
  const part = route === 'salvation' ? 3 : 1;
  return (records || []).flatMap(chest => {
    const notes = new Set();
    let conditional = false;
    for (const { script, args } of chest.conditions) {
      const gatePart = Number(args[0]), chapter = Number(args[1]);
      if (script === 'チャプター以後' && gatePart >= 1 && gatePart <= 3) {
        if (part < gatePart) return [];
        if (part === gatePart && chapter > 0) notes.add(`From Part ${gatePart}, Chapter ${chapter}`);
      } else if (script === 'チャプター以前' && gatePart >= 1 && gatePart <= 3) {
        if (part > gatePart) return [];
        notes.add(`Through Part ${gatePart}, Chapter ${chapter}`);
      } else if (script === 'チャプター以前' && args[0] === '0' && args[1] === '3' && chest.id === 'chest:29008') {
        return [];
      } else if (script === '日時前' && args[0]) {
        if (chest.id === 'chest:28384' && args[0] === '1450/1/1') { if (part === 3) return []; }
        else conditional = true;
        notes.add(`Before ${args[0]} (in-game date)`);
      } else if (script === '日時以後' && args[0]) {
        if (chest.id === 'chest:28592' && args[0] === '1454/1/1') { if (part !== 3) return []; }
        else conditional = true;
        notes.add(`From ${args[0]} (in-game date)`);
      } else if (script === 'ObjRunCrownKey') {
        if (part !== 3) conditional = true;
      } else if (script === 'オブジェ実行フラグオン' && args[0]?.startsWith('拠点_開封_')) {
        notes.add(`Unlock the room with ${items.get('IID_天冠の鍵').name}`);
      } else if (script === '!フラグチェック' && args[0] === '拠点_カイ篇1部6章_行動制限5') {
        if (route !== 'kai') return [];
      } else conditional = true;
    }
    const itemId = chest.itemIds[chest.itemIds.length > 1 && part === 3 ? 1 : 0];
    if (!itemId) return [];
    if (!items.has(itemId)) throw new Error(`Unmapped chest item: ${itemId}`);
    return [{ id: chest.id, itemId, floor: native === 'バロール神殿' && part === 3 ? templeFloors[itemId] || null : null, notes: [...notes], conditional }];
  });
}
