import fs from 'node:fs/promises';
const root = new URL('../dist/map/', import.meta.url);
const manifest = JSON.parse(await fs.readFile(new URL('asset-manifest.json', root), 'utf8'));
await fs.mkdir(new URL('icons/', root), { recursive: true });
const entries = Object.entries(manifest);
let index = 0;
await Promise.all(Array.from({ length: 6 }, async () => {
  while (index < entries.length) {
    const [file, source] = entries[index++];
    const response = await fetch(`https://fireemblem.top${source}`);
    if (!response.ok) throw new Error(`${response.status}: ${source}`);
    await fs.writeFile(new URL(file, root), Buffer.from(await response.arrayBuffer()));
  }
}));
console.log(`Saved ${entries.length} local game icons.`);
