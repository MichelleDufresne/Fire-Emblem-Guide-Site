const appearanceKey='emblem-appearance-v1';
const appearance={scale:85,compact:true,...JSON.parse(localStorage.getItem(appearanceKey)||'{}')};

export const cssScale=()=>window.chrome?.webview?1:appearance.scale/100;
export function applyAppearance(){
  document.documentElement.classList.toggle('compact-ui',appearance.compact);
  if(window.chrome?.webview)window.chrome.webview.postMessage({type:'ui-scale',value:appearance.scale});
  else document.documentElement.style.zoom=cssScale();
  document.querySelector('#ui-scale').value=appearance.scale;
  document.querySelector('#ui-density').value=appearance.compact?'compact':'standard';
}
function setAppearance(changes){
  Object.assign(appearance,changes);
  appearance.scale=Math.max(70,Math.min(125,appearance.scale));
  localStorage.setItem(appearanceKey,JSON.stringify(appearance));
  applyAppearance();
  window.dispatchEvent(new Event('workspace-resize'));
}
export function initToolbar(){
  const sidebar=document.querySelector('#sidebar');
  function toggleMenu(open){
    sidebar.classList.toggle('menu-open',open);
    sidebar.querySelector('[data-workspace-menu]')?.setAttribute('aria-expanded',String(open));
    if(open)revealSidebarItem();
  }
  document.addEventListener('click',event=>{
    if(event.target.closest('[data-workspace-menu]'))toggleMenu(!sidebar.classList.contains('menu-open'));
    else if(event.target.closest('[data-disclosure],[data-sidebar-drag]'))return;
    else if(!sidebar.contains(event.target)||event.target.closest('button,a'))toggleMenu(false);
  });
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&sidebar.classList.contains('menu-open')){
      toggleMenu(false);
      sidebar.querySelector('[data-workspace-menu]')?.focus();
    }
  });
  const controls=document.querySelector('.display-controls');
  const options=Array.from({length:12},(_,i)=>70+i*5).map(n=>'<option value="'+n+'">'+n+'%</option>').join('');
  controls.innerHTML='<select id="ui-density" aria-label="Layout density"><option value="standard">Standard</option><option value="compact">Compact</option></select><div class="zoom-controls"><button data-zoom="-5" aria-label="Zoom out">−</button><select id="ui-scale" aria-label="Interface scale">'+options+'</select><button data-zoom="5" aria-label="Zoom in">+</button></div>';
  controls.addEventListener('change',e=>{
    if(e.target.id==='ui-scale')setAppearance({scale:Number(e.target.value)});
    if(e.target.id==='ui-density')setAppearance({compact:e.target.value==='compact',scale:e.target.value==='compact'?85:100});
  });
  controls.addEventListener('click',e=>{
    const button=e.target.closest('[data-zoom]');
    if(button)setAppearance({scale:appearance.scale+Number(button.dataset.zoom)});
  });
  document.addEventListener('keydown',e=>{
    if(!(e.ctrlKey||e.metaKey)||!['+','=','-','0'].includes(e.key))return;
    e.preventDefault();
    setAppearance({scale:e.key==='0'?100:appearance.scale+(e.key==='-'?-5:5)});
  });
  applyAppearance();
}
export function setHistoryControls(status){
  document.querySelectorAll('#workspace-bar [data-history]').forEach(button=>{
    const action=button.dataset.history;
    button.disabled=!status[action];
    button.title=typeof status[action]==='string'?button.textContent+' · '+status[action]:button.textContent;
  });
}
export function pageHeader(page,title,subtitle,buttons=''){
  document.querySelector('#workspace-page').textContent=page;
  return '<header class="page-header"><div><h1>'+title+'</h1><div class="subtitle">'+subtitle+'</div></div><div class="header-buttons">'+buttons+'</div></header>';
}
// Keep the navigation and scroll container mounted. A change event from a
// blurring editor can run between pointerdown and click on a sidebar item.
let sidebarPages, sidebarItems;
export function renderSidebar(pages,active,items,footer){
  const side=document.querySelector('#sidebar');
  if(sidebarPages!==pages){
    sidebarPages=pages;
    sidebarItems=null;
    side.classList.remove('menu-open');
    const nav=pages.map(([id,label])=>'<button data-page="'+id+'"><span>'+label+'</span></button>').join('');
    side.innerHTML=`<div class="brand"><img class="brand-anna" src="./portraits/anna.webp" width="40" height="40" alt="Anna"><div><strong>Fire Emblem</strong></div></div>
      <nav class="nav" aria-label="Main navigation">${nav}</nav>
      <button class="workspace-menu" data-workspace-menu aria-expanded="false">Menu</button>
      <div class="sidebar-scroll"></div>
      <div class="sidebar-bottom"><div class="save-state">Saved on this device</div><div class="sidebar-tools">${footer}</div></div>`;
  }
  for(const button of side.querySelectorAll('.nav [data-page]')){
    const current=button.dataset.page===active;
    button.classList.toggle('active',current);
    if(current)button.setAttribute('aria-current','page');
    else button.removeAttribute('aria-current');
  }
  const scroll=side.querySelector('.sidebar-scroll');
  if(sidebarItems!==items){
    sidebarItems=items;
    const top=scroll.scrollTop;
    scroll.innerHTML=items;
    scroll.scrollTop=top;
  }
  return scroll;
}
export function markSidebarItem(item){
  const previous=document.querySelector('.sidebar-scroll [aria-current="true"]');
  if(previous===item)return;
  previous?.classList.remove('active');
  previous?.removeAttribute('aria-current');
  item?.classList.add('active');
  item?.setAttribute('aria-current','true');
}
export function revealSidebarItem(item=document.querySelector('.sidebar-scroll [aria-current="true"]')){
  if(!item?.getClientRects().length)return;
  const scroll=item.closest('.sidebar-scroll');
  const box=scroll.getBoundingClientRect(),row=item.getBoundingClientRect();
  const delta=row.top<box.top ? row.top-box.top : Math.max(0,row.bottom-box.bottom);
  if(delta)scroll.scrollTop+=delta/cssScale();
}

// Both games keep their own in-memory history. Only the visible game's handlers are attached.
export function workspaceEvents(){
  const bindings=[];
  let scope;
  return {
    on(target,type,listener,capture=false){bindings.push({target,type,listener,capture})},
    mount(){
      scope=new AbortController();
      for(const {target,type,listener,capture} of bindings)target.addEventListener(type,listener,{capture,signal:scope.signal});
    },
    unmount(){scope?.abort()}
  };
}

