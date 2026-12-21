import fs from 'node:fs';
import path from 'node:path';

const source=path.resolve(process.argv[2]||path.join(import.meta.dirname,'../../emblem-reference'));
const guide=JSON.parse(fs.readFileSync(path.join(source,'recruitment-en-props.json')));
const output=path.join(source,'recruitment-learning');
fs.mkdirSync(output,{recursive:true});
const queue=guide.characters.map(c=>guide.characterLinks[c.name].split('/').pop());
let fetched=0;
async function worker(){
  while(queue.length){
    const slug=queue.shift(),file=path.join(output,slug+'.json');
    if(fs.existsSync(file))continue;
    const response=await fetch('https://fireemblem.top/api/character-panel?'+new URLSearchParams({slug,panel:'learning',locale:'en'}));
    if(!response.ok)throw Error(`${slug}: ${response.status}`);
    const data=await response.json();
    if(!data.character?.learning?.length)throw Error(`Missing learning data: ${slug}`);
    fs.writeFileSync(file,JSON.stringify(data));fetched++;
  }
}
await Promise.all([worker(),worker(),worker(),worker()]);
console.log(`Learning panels: ${guide.characters.length} cached, ${fetched} downloaded.`);
