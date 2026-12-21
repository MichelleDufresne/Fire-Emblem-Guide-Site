import { activeGame, HOUSES, WEAVE, readSave, selectGame } from './games.js';
import {initToolbar} from './shell.js';

async function loadGame(game){
  const journalKey=game===HOUSES?'fire-emblem-three-houses-v1':'emblem-journal-v1';
  const host=window.chrome?.webview;
  if(host && !localStorage.getItem(journalKey)){
    const saved=await new Promise(resolve=>{
      const finish=value=>{clearTimeout(timer);host.removeEventListener('message',listener);resolve(value)};
      const listener=e=>{if(e.data?.type==='restore-save'&&e.data.game===game)finish(e.data.save)};
      const timer=setTimeout(()=>finish(null),5000);
      host.addEventListener('message',listener);host.postMessage({type:'read-save',game});
    });
    if(saved){
      const payload=readSave(saved,game);
      if(game===WEAVE&&payload.map&&!localStorage.getItem('emblem-map-v1'))localStorage.setItem('emblem-map-v1',JSON.stringify(payload.map));
      localStorage.setItem(journalKey,JSON.stringify(payload.journal));
    }
  }
  return game===HOUSES ? import('./three-houses/app.js') : import('./app.js');
}

const modules=new Map(), scrollPositions=new Map();
const content=document.querySelector('#game-content');
const switcher=document.querySelector('.game-switch');
let current, request=0, animations=[];
history.scrollRestoration='manual';
initToolbar();

function fade(from,to,duration){
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  if(motion.matches)return Promise.resolve();
  animations=[content,document.querySelector('#sidebar .nav'),document.querySelector('#sidebar .sidebar-scroll')].filter(Boolean)
    .map(el=>el.animate([{opacity:from},{opacity:to}],{duration,easing:'ease-out',fill:'both'}));
  return Promise.allSettled(animations.map(a=>a.finished));
}
function stopAnimations(){animations.forEach(a=>a.cancel());animations=[]}
function gameURL(game){
  const url=new URL(location.href);
  url.searchParams.set('game',game);
  return url;
}
async function openGame(game,push=false){
  const version=++request;
  stopAnimations();
  if(game===current?.id){
    switcher.removeAttribute('aria-busy');
    if(push&&new URL(location.href).searchParams.get('game')!==game)history.pushState(null,'',gameURL(game));
    return;
  }
  switcher.setAttribute('aria-busy','true');
  try{
    if(!modules.has(game))modules.set(game,loadGame(game).catch(error=>{modules.delete(game);throw error}));
    const next=await modules.get(game);
    if(version!==request)return;
    const switching=Boolean(current);
    if(switching)await fade(1,0,80);
    if(version!==request)return;
    if(current){
      scrollPositions.set(current.id,{x:scrollX,y:scrollY,sidebar:document.querySelector('.sidebar-scroll').scrollTop});
      current.module.unmount();
    }
    const dialog=document.querySelector('#dialog');
    if(dialog.open)dialog.close();
    dialog.className='';dialog.onclick=null;
    document.querySelector('#toast').classList.remove('visible');
    if(push)history.pushState(null,'',gameURL(game));
    selectGame(game);
    current={id:game,module:next};
    next.mount();
    const scroll=scrollPositions.get(game);
    if(scroll)document.querySelector('.sidebar-scroll').scrollTop=scroll.sidebar;
    scrollTo({left:scroll?.x||0,top:scroll?.y||0,behavior:'instant'});
    stopAnimations();
    if(switching)await fade(0,1,145);
  }catch(error){
    if(version!==request)return;
    const toast=document.querySelector('#toast');
    toast.textContent='Could not open this workspace. '+error.message;toast.classList.add('visible');
  }finally{
    if(version===request){stopAnimations();switcher.removeAttribute('aria-busy')}
  }
}
switcher.addEventListener('click',event=>{
  const link=event.target.closest('a');
  if(!link||event.button!==0||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return;
  event.preventDefault();
  openGame(new URL(link.href).searchParams.get('game'),true);
});
window.addEventListener('popstate',()=>openGame(activeGame()));
const initial=activeGame();
history.replaceState(null,'',gameURL(initial));
await openGame(initial);
