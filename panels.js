import { t } from './i18n.js';

export function createPanels(preferences, save, icon) {
  const workspace = document.querySelector('.workspace');
  const canvas = document.querySelector('.centre');
  const header = document.querySelector('.top');
  const state = preferences.panels ??= {};
  const sides = ['left', 'right'];
  const panes = Object.fromEntries(sides.map(side => [side, document.querySelector('#' + side + '-panel')]));
  const controls = (action, side) => workspace.querySelector('[data-panel-' + action + '="' + side + '"]');
  let full = null;
  let lastFocus;
  let drag;

  function label(element, text, glyph) {
    element.title = t(text);
    element.setAttribute('aria-label', t(text));
    if (glyph) element.innerHTML = icon(glyph);
  }

  function limits(side) {
    return side === 'left' ? [132, Math.round(innerWidth * .36)] : [185, Math.round(innerWidth * .40)];
  }

  function widthAttributes(side) {
    const handle = controls('resize', side);
    const [min, max] = limits(side);
    handle.setAttribute('aria-valuemin', min);
    handle.setAttribute('aria-valuemax', max);
    handle.setAttribute('aria-valuenow', Math.round(panes[side].offsetWidth));
  }

  function setWidth(side, value) {
    const [min, max] = limits(side);
    const width = Math.round(Math.max(min, Math.min(max, value)));
    (state[side] ??= {}).width = width;
    workspace.style.setProperty('--' + side + '-width', width + 'px');
    widthAttributes(side);
  }

  function update() {
    if (full) workspace.dataset.fullPanel = full;
    else delete workspace.dataset.fullPanel;
    for (const side of sides) {
      const { collapsed, width } = state[side] ?? {};
      workspace.toggleAttribute('data-' + side + '-hidden', Boolean(collapsed));
      panes[side].hidden = Boolean(collapsed);
      panes[side].inert = Boolean(full && full !== side);
      if (Number.isFinite(width)) workspace.style.setProperty('--' + side + '-width', width + 'px');
      const show = controls('show', side);
      const collapse = controls('collapse', side);
      const expand = controls('full', side);
      const handle = controls('resize', side);
      show.hidden = !collapsed;
      handle.hidden = Boolean(collapsed);
      label(show, side === 'left' ? 'Показать левую панель' : 'Показать правую панель', 'panel-' + side);
      label(collapse, side === 'left' ? 'Свернуть левую панель' : 'Свернуть правую панель', 'panel-' + side);
      label(expand, full === side ? 'Выйти из полноэкранного режима' : 'Развернуть панель на весь экран', full === side ? 'shrink' : 'expand');
      expand.setAttribute('aria-pressed', String(full === side));
      label(handle, side === 'left' ? 'Ширина левой панели' : 'Ширина правой панели');
      if (!collapsed && !full) widthAttributes(side);
    }
    canvas.inert = Boolean(full);
    header.inert = Boolean(full);
  }

  function setFull(side, focus = document.activeElement) {
    if (!full && side) lastFocus = focus;
    full = side;
    if (side && state[side]?.collapsed) {
      state[side].collapsed = false;
      save();
    }
    update();
    if (side) controls('full', side).focus({ preventScroll: true });
    else if (lastFocus?.isConnected && !lastFocus.closest('[hidden]')) lastFocus.focus({ preventScroll: true });
    else document.querySelector('#board').focus({ preventScroll: true });
    if (!side) lastFocus = null;
  }

  for (const side of sides) {
    const show = controls('show', side);
    const collapse = controls('collapse', side);
    const expand = controls('full', side);
    const handle = controls('resize', side);
    const direction = side === 'left' ? 1 : -1;
    show.addEventListener('click', () => {
      state[side].collapsed = false;
      save();
      update();
      collapse.focus({ preventScroll: true });
    });
    collapse.addEventListener('click', () => {
      (state[side] ??= {}).collapsed = true;
      if (full === side) setFull(null);
      else update();
      save();
      show.focus({ preventScroll: true });
    });
    expand.addEventListener('click', () => setFull(full === side ? null : side, expand));
    handle.addEventListener('pointerdown', event => {
      if (event.button !== 0 || drag) return;
      handle.setPointerCapture(event.pointerId);
      drag = { start: event.clientX, width: panes[side].offsetWidth, pointer: event.pointerId };
      handle.classList.add('resizing');
    });
    handle.addEventListener('pointermove', event => {
      if (drag?.pointer !== event.pointerId || !handle.hasPointerCapture(event.pointerId)) return;
      setWidth(side, drag.width + direction * (event.clientX - drag.start));
    });
    handle.addEventListener('lostpointercapture', event => {
      if (drag?.pointer !== event.pointerId) return;
      drag = null;
      handle.classList.remove('resizing');
      save();
    });
    handle.addEventListener('keydown', event => {
      const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
      if (!step) return;
      event.preventDefault();
      setWidth(side, panes[side].offsetWidth + direction * step * 16);
      save();
    });
  }
  window.addEventListener('resize', () => {
    if (!full) for (const side of sides) if (!panes[side].hidden) widthAttributes(side);
  });
  return { update, setFull, get full() { return full; } };
}
