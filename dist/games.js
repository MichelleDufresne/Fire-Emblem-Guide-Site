export const WEAVE = 'fortunes-weave';
export const HOUSES = 'three-houses';
const format = 'fire-emblem-journal';

export function activeGame() {
  return new URLSearchParams(location.search).get('game') === HOUSES ? HOUSES : WEAVE;
}
export function selectGame(game) {
  document.documentElement.classList.toggle('three-houses',game===HOUSES);
  const nav=document.querySelector('.game-switch');
  nav.dataset.game=game;
  for(const link of nav.querySelectorAll('a')){
    if(new URL(link.href).searchParams.get('game')===game)link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
}

function envelope(game, payload) {
  return {format,version:1,game,savedAt:new Date().toISOString(),payload};
}

export function backup(game,payload,clear=false) {
  window.chrome?.webview?.postMessage({type:clear?'reset-save':'autosave',save:envelope(game,payload)});
}

export function exportGame(game,payload) {
  const data=envelope(game,payload);
  const stamp=data.savedAt.slice(0,19).replaceAll(':','-')+'Z';
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  const a=document.createElement('a');
  a.href=url; a.download='Fire-Emblem_'+game+'_'+stamp+'.json'; a.click();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
}

export function readSave(raw,game) {
  if (!raw || typeof raw!=='object') throw Error('Choose a journal save.');
  if (raw.format===undefined && game===WEAVE && Array.isArray(raw.lists)) return {journal:raw};
  if (raw.format!==format || raw.version!==1) throw Error('Unsupported journal format or version.');
  if (raw.game!==game) throw Error('This save belongs to another game. Switch games to import it.');
  if (!raw.payload?.journal || typeof raw.payload.journal!=='object' || Array.isArray(raw.payload.journal)) throw Error('Missing save data.');
  return raw.payload;
}

function confirmChange(game, file, keepMap=false) {
  const name=game===HOUSES?'Three Houses':'Fortune’s Weave';
  const scope=game===HOUSES?'all playthroughs, notes and plans':
    'all parties, notes and growth plans'+(keepMap?'':' as well as map progress');
  const dialog=document.createElement('dialog');
  dialog.className='journal-confirm';
  dialog.setAttribute('aria-labelledby','journal-heading');
  dialog.setAttribute('aria-describedby','journal-scope journal-warning');
  dialog.innerHTML=`<form method="dialog">
    <h2 id="journal-heading">${file?'Import a journal':'Clear progress'} for ${name}?</h2>
    <p id="journal-scope">This will ${file?'replace':'clear'} ${scope} for this game on this device.${keepMap?' Map progress will stay unchanged.':''}</p>
    <p id="journal-warning">You can’t undo this. Export a copy first to keep your progress.</p>
    <div class="journal-actions">
      <button type="submit" class="btn" value="cancel" autofocus>Cancel</button>
      <button type="submit" class="btn primary" value="confirm">${file?'Import and replace':'Clear progress'}</button>
    </div></form>`;
  if(file){
    const source=document.createElement('strong');
    source.textContent=file.name;
    dialog.querySelector('h2').after(source);
  }
  document.body.append(dialog);
  return new Promise(resolve=>{
    dialog.addEventListener('close',()=>{
      dialog.remove();
      resolve(dialog.returnValue==='confirm' && activeGame()===game);
    },{once:true});
    dialog.showModal();
  });
}

export function chooseSave(game,validate,apply,report) {
  const input=document.createElement('input');
  input.type='file'; input.accept='.json,application/json';
  input.onchange=async()=>{
    if (!input.files.length) return;
    try {
      const file=input.files[0];
      const payload=readSave(JSON.parse(await file.text()),game);
      validate(payload);
      if(activeGame()===game && await confirmChange(game,file,game===WEAVE && !Object.hasOwn(payload,'map')))apply(payload);
    } catch(error) { report(error instanceof SyntaxError?'Choose a valid journal JSON file.':error.message); }
  };
  input.click();
}

export async function clearProgress(game,apply,report) {
  try {
    if(await confirmChange(game,null))apply();
  } catch(error) { report(error.message); }
}

export function folderControl(game) {
  return window.chrome?.webview ? '<button type="button" data-save-folder="'+game+'">Save folder</button>' : '';
}
document.addEventListener('click',event=>{
  const button=event.target.closest('[data-save-folder]');
  if(button) window.chrome?.webview?.postMessage({type:'save-folder',game:button.dataset.saveFolder});
});
window.chrome?.webview?.addEventListener('message',event=>{
  if(event.data?.type==='save-error'){
    const el=document.querySelector('#toast');
    el.textContent=event.data.message; el.classList.add('visible');
    setTimeout(()=>el.classList.remove('visible'),7000);
  }
});

