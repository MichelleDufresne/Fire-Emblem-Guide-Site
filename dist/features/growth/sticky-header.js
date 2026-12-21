export function mountStickyHeader(table, topbar, scale) {
  const viewport = table.closest('.table-scroll');
  const overlay = document.createElement('div');
  overlay.className = 'sticky-plan-header';
  overlay.setAttribute('aria-hidden', 'true');
  overlay.hidden = true;
  const mirror = document.createElement('table');
  mirror.className = 'plan-table';
  const columns = document.createElement('colgroup');
  const cells = [...table.tHead.rows[0].cells];
  columns.append(...cells.map(() => document.createElement('col')));
  mirror.append(columns, table.tHead.cloneNode(true));
  overlay.append(mirror);
  document.body.append(overlay);
  let frame = 0;

  function update() {
    frame = 0;
    const zoom = scale();
    const head = table.tHead.getBoundingClientRect();
    const bounds = table.getBoundingClientRect();
    const clip = viewport.getBoundingClientRect();
    const top = Math.max(0, topbar.getBoundingClientRect().bottom);
    if (head.top >= top || bounds.bottom <= top + head.height) { overlay.hidden = true; return; }
    const widths = cells.map(cell => cell.getBoundingClientRect().width / zoom);
    const width = viewport.clientWidth;
    overlay.hidden = false;
    Object.assign(overlay.style, { left: clip.left / zoom + 'px', top: top / zoom + 'px',
      width: width + 'px', height: head.height / zoom + 'px' });
    mirror.style.width = bounds.width / zoom + 'px';
    mirror.style.transform = `translateX(${(bounds.left - clip.left) / zoom}px)`;
    widths.forEach((width, index) => { columns.children[index].style.width = width + 'px'; });
  }

  function schedule() { if (!frame) frame = requestAnimationFrame(update); }
  const observer = new ResizeObserver(schedule);
  [table, viewport, topbar].forEach(element => observer.observe(element));
  window.addEventListener('scroll', schedule, { capture: true, passive: true });
  window.addEventListener('resize', schedule);
  schedule();
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    window.removeEventListener('scroll', schedule, true);
    window.removeEventListener('resize', schedule);
    overlay.remove();
  };
}
