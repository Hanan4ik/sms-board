import { parseBoard, paymentScenarioId, scenariosUsing, starterBoard, statuses, supportedImages, templates } from './model.js';
import { loadPreferences, loadWorkspace, newBoard, savePreferences, saveWorkspace } from './workspace.js';
import { boardJSON, download, exportName, zipDocumentation } from './documentation.js';
import { localTemplate, setLanguage, t } from './i18n.js';
import { smsPrompt } from './prompt.js';
import { bendModule, emergeModule, hideConnection, motionEnabled, pressModule, retractModule, revealConnection } from './motion.js';

const $ = selector => document.querySelector(selector);
const board = $('#board');
const dialog = $('#dialog');
const popup = $('#popup');
const glyphs = {
  logo: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M17.5 14v7M14 17.5h7"/>',
  grid: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M3.5 9.5h17M9 10v9"/>',
  template: '<rect x="5" y="3.5" width="14" height="17" rx="2"/><path d="M9 8h6m-6 4h6m-6 4h3"/>',
  service: '<rect x="4" y="4.5" width="16" height="6" rx="2"/><rect x="4" y="13.5" width="16" height="6" rx="2"/><path d="M8 7.5h.01M8 16.5h.01m4-9h4m-4 9h4"/>',
  sub: '<circle cx="6" cy="5.5" r="2"/><circle cx="17.5" cy="17.5" r="2"/><path d="M6 7.5V14a3.5 3.5 0 0 0 3.5 3.5h6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="m13.5 6.5 4 4M5 19l4.7-1 9.5-9.5a2.8 2.8 0 0 0-4-4L5.7 14z"/>',
  upload: '<path d="M12 16V4m-4 4 4-4 4 4M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/>',
  download: '<path d="M12 4v12m-4-4 4 4 4-4M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
  link: '<path d="m9 15 6-6m-8 9-1 1a3.5 3.5 0 0 1-5-5l4-4a3.5 3.5 0 0 1 5 0m4 4a3.5 3.5 0 0 0 5 0l4-4a3.5 3.5 0 0 0-5-5l-1 1" transform="translate(2 2) scale(.83)"/>',
  picture: '<rect x="3.5" y="4" width="17" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.25"/><path d="m5 17 4-4 3 2 3.5-4 4 5"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  spark: '<path d="M12 2c1 6 4 9 10 10-6 1-9 4-10 10-1-6-4-9-10-10 6-1 9-4 10-10Z"/>',
  moon: '<path d="M20 15.2A8.8 8.8 0 0 1 8.8 4 8.8 8.8 0 1 0 20 15.2Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4"/>'
};
const icon = name => '<svg class="glyph" viewBox="0 0 24 24" aria-hidden="true">' + glyphs[name] + '</svg>';
const escape = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);
const nodeWidth = 204;
const nodeHeight = 76;
const svgNS = 'http://www.w3.org/2000/svg';
const markdown = window.markdownit({ html: false });
const attachmentPrefix = 'attachment:';
const markdownImage = markdown.renderer.rules.image;
markdown.renderer.rules.image = (tokens, index, options, environment, renderer) => {
  const token = tokens[index];
  const src = token.attrGet('src');
  if (!src?.startsWith(attachmentPrefix)) return markdownImage(tokens, index, options, environment, renderer);
  const item = environment.images?.find(image => image.id === src.slice(attachmentPrefix.length));
  if (!item) return '<span class="missing-image">' + escape(token.content || t('Изображение недоступно')) + '</span>';
  token.attrSet('src', imageUrl(item));
  for (const part of token.children ?? []) {
    if (part.type === 'text_special') part.type = 'text';
  }
  return markdownImage(tokens, index, options, environment, renderer);
};

const preferences = loadPreferences();
const workspace = loadWorkspace();
let activeBoard = workspace.boards.find(item => item.id === workspace.activeId) ?? workspace.boards[0];
let data = activeBoard.board;
let unsaved = false;
let selectedId = data.modules.find(module => module.parentId === null)?.id;
let tab = 'readme';
let contractId = null;
let scenarioId = null;
let mode = 'expandable';
const expandedIds = new Set();
let scale = 1;
let pan = { x: 0, y: 0 };
let fitted = true;
let drag = null;
let suppressClick = false;
let imagePosition = null;
let toastTimer;

const byId = id => data.modules.find(module => module.id === id);
const contractById = id => data.contracts.find(contract => contract.id === id);
const scenarios = () => data.scenarios ?? [];
const scenarioById = id => scenarios().find(scenario => scenario.id === id);
const childrenOf = id => data.modules.filter(module => module.parentId === id);
const moduleType = module => module.parentId === null ? t('Главный модуль') : t('Подмодуль');
const moduleIcon = module => module.parentId === null ? 'service' : 'sub';

function pathTo(id) {
  const path = [];
  for (let module = byId(id); module; module = byId(module.parentId)) path.unshift(module);
  return path;
}

function showToast(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 3500);
}

function save() {
  try {
    saveWorkspace(workspace);
    unsaved = false;
  } catch {
    unsaved = true;
    showToast(t('Браузер не смог сохранить доску. Экспортируйте изменения в JSON.'));
  }
  renderSaveStatus();
}

function renderSaveStatus() {
  $('#save-status').textContent = unsaved ? t('Нужен экспорт JSON') : t('Сохранено локально');
}

function switchBoard(item) {
  closePopup();
  activeBoard = item;
  workspace.activeId = item.id;
  data = item.board;
  selectedId = data.modules.find(module => module.parentId === null)?.id;
  tab = 'readme';
  contractId = null;
  scenarioId = null;
  expandedIds.clear();
  mode = 'expandable';
  drag = null;
  fitted = true;
  save();
  render();
}

function addBoard(board) {
  const item = { id: crypto.randomUUID(), board };
  workspace.boards.push(item);
  switchBoard(item);
}

function select(id, nextTab = 'readme', nextContract = null, reveal = false) {
  const previous = selectedId;
  const before = expandedIds.size;
  if (reveal && mode === 'expandable') {
    for (const ancestor of pathTo(id).slice(0, -1)) expandedIds.add(ancestor.id);
  }
  selectedId = id;
  tab = nextTab;
  contractId = nextContract;
  if ((mode === 'single' && previous !== id) || before !== expandedIds.size) {
    if (mode === 'single') fitted = true;
    render(true);
  } else {
    for (const node of $('#nodes').children) {
      const selected = node.dataset.id === id;
      node.classList.toggle('selected', selected);
      node.setAttribute('aria-pressed', String(selected));
    }
    renderTree();
    renderInspector();
  }
}

function scenarioHighlight() {
  const scenario = scenarioById(scenarioId);
  if (!scenario) return null;
  const steps = new Map();
  scenario.steps.forEach((step, index) => {
    if (!steps.has(step.contractId)) steps.set(step.contractId, []);
    steps.get(step.contractId).push(index + 1);
  });
  const participants = new Set();
  for (const contract of data.contracts) {
    if (!steps.has(contract.id)) continue;
    participants.add(contract.sourceId);
    participants.add(contract.targetId);
  }
  return { steps, participants };
}

function visibleModules(highlight = scenarioHighlight()) {
  if (mode === 'full') return data.modules;
  if (mode === 'single') {
    const root = byId(selectedId);
    if (!root) return [];
    const children = childrenOf(root.id);
    const rowWidth = children.length * nodeWidth + Math.max(0, children.length - 1) * 38;
    const width = Math.max(720, rowWidth + 80);
    return [
      { ...root, x: (width - nodeWidth) / 2, y: children.length ? 128 : 204 },
      ...children.map((child, index) => ({ ...child, x: (width - rowWidth) / 2 + index * (nodeWidth + 38), y: 313 }))
    ];
  }
  const highlightedPaths = new Set();
  for (const id of highlight?.participants ?? []) {
    for (const module of pathTo(id)) highlightedPaths.add(module.id);
  }
  return data.modules.filter(module => highlightedPaths.has(module.id) ||
    pathTo(module.id).slice(0, -1).every(ancestor => expandedIds.has(ancestor.id)));
}

function toggleBranch(id) {
  if (mode !== 'expandable' || !childrenOf(id).length) return;
  const opening = !expandedIds.has(id);
  if (!opening) {
    for (const branchId of expandedIds) {
      if (pathTo(branchId).some(module => module.id === id)) expandedIds.delete(branchId);
    }
  } else {
    expandedIds.add(id);
  }
  selectedId = id;
  tab = 'readme';
  contractId = null;
  render(opening, { collapse: !opening });
}

function view() {
  $('#scene').style.transform = 'translate(' + pan.x + 'px, ' + pan.y + 'px) scale(' + scale + ')';
  $('#zoom-fit').textContent = Math.round(scale * 100) + '%';
}

function fit() {
  const items = visibleModules().map(module => ({ ...module, width: nodeWidth, height: nodeHeight }));
  if (mode !== 'single') {
    for (const item of data.images) items.push({ ...item, width: 160, height: 120 });
  }
  const left = Math.min(20, ...items.map(item => item.x - 22));
  const top = Math.min(28, ...items.map(item => item.y - 22));
  const right = Math.max(720, ...items.map(item => item.x + item.width + 22));
  const bottom = Math.max(475, ...items.map(item => item.y + item.height + 24));
  scale = Math.max(.02, Math.min(1.3, (board.clientWidth - 20) / (right - left), (board.clientHeight - 55) / (bottom - top)));
  const y = mode === 'single' ? (board.clientHeight - (bottom - top) * scale) / 2 : 12;
  pan = { x: (board.clientWidth - (right - left) * scale) / 2 - left * scale, y: y - top * scale };
  fitted = true;
  view();
}

function zoom(factor, x = board.clientWidth / 2, y = board.clientHeight / 2) {
  const next = Math.min(2.4, Math.max(Math.min(scale, .15), scale * factor));
  pan = { x: x - (x - pan.x) * next / scale, y: y - (y - pan.y) * next / scale };
  scale = next;
  fitted = false;
  view();
}

function drawEdge(path, color, sourceId, targetId, dashed = false) {
  const edge = document.createElementNS(svgNS, 'path');
  edge.setAttribute('d', path);
  edge.setAttribute('fill', 'none');
  edge.setAttribute('stroke', color);
  edge.setAttribute('stroke-width', '1.8');
  edge.dataset.sourceId = sourceId;
  edge.dataset.targetId = targetId;
  if (dashed) {
    edge.setAttribute('stroke-dasharray', '6 5');
    edge.setAttribute('marker-end', 'url(#contract-arrow)');
  }
  $('#edges').append(edge);
  return edge;
}

function positionDom(selector, items) {
  for (const element of $(selector).children) {
    const item = items.get(element.dataset.id);
    element.style.left = item.x + 'px';
    element.style.top = item.y + 'px';
  }
}

function renderEdges(modules, entering = new Map(), highlight = scenarioHighlight()) {
  const edges = $('#edges');
  edges.innerHTML = '<defs><marker id="contract-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path fill="#438e82" d="M0 0L10 5 0 10z"/></marker></defs>';
  const visible = new Map(modules.map(module => [module.id, module]));
  const labels = $('#labels');
  labels.replaceChildren();
  for (const module of modules) {
    const parent = visible.get(module.parentId);
    if (!parent) continue;
    const x1 = parent.x + nodeWidth / 2;
    const y1 = parent.y + nodeHeight;
    const x2 = module.x + nodeWidth / 2;
    const y2 = module.y;
    const middle = (y1 + y2) / 2;
    const edge = drawEdge('M ' + x1 + ' ' + y1 + ' C ' + x1 + ' ' + middle + ' ' + x2 + ' ' + middle + ' ' + x2 + ' ' + y2, '#a08adf', parent.id, module.id);
    if (highlight) edge.classList.add('scenario-dim');
    if (entering.has(module.id)) revealConnection(edge, entering.get(module.id));
  }
  const pairCounts = new Map();
  for (const contract of data.contracts) {
    const source = visible.get(contract.sourceId);
    const target = visible.get(contract.targetId);
    if (!source || !target) continue;
    const pair = JSON.stringify([source.id, target.id].sort());
    const order = pairCounts.get(pair) ?? 0;
    pairCounts.set(pair, order + 1);
    const bend = order === 0 ? 0 : (order % 2 ? 1 : -1) * Math.ceil(order / 2) * 42;
    const rightward = source.x <= target.x;
    const x1 = source.x + (rightward ? nodeWidth : 0);
    const y1 = source.y + nodeHeight / 2;
    const x2 = target.x + (rightward ? 0 : nodeWidth);
    const y2 = target.y + nodeHeight / 2;
    const xMid = (x1 + x2) / 2;
    const edge = drawEdge('M ' + x1 + ' ' + y1 + ' C ' + xMid + ' ' + (y1 + bend) + ' ' + xMid + ' ' + (y2 + bend) + ' ' + x2 + ' ' + y2, '#438e82', source.id, target.id, true);
    const label = document.createElement('button');
    label.className = 'edge-label';
    label.textContent = contract.name;
    label.title = t(templates[contract.type].name) + ' · ' + contract.name;
    label.dataset.action = 'open-contract';
    label.dataset.id = contract.id;
    label.dataset.sourceId = source.id;
    label.dataset.targetId = target.id;
    label.style.left = xMid + 'px';
    label.style.top = ((y1 + y2) / 2 + bend * .75) + 'px';
    if (highlight) {
      const stepNumbers = highlight.steps.get(contract.id);
      const style = stepNumbers ? 'scenario-link' : 'scenario-dim';
      edge.classList.add(style);
      label.classList.add(style);
      if (stepNumbers) {
        const numbers = document.createElement('span');
        numbers.className = 'step-numbers';
        numbers.textContent = stepNumbers.join(', ');
        numbers.title = t('Шаги') + ' ' + numbers.textContent;
        label.setAttribute('aria-label', contract.name + ' · ' + numbers.title);
        label.prepend(numbers);
      }
    }
    labels.append(label);
    if (entering.has(source.id) || entering.has(target.id)) {
      const delay = Math.max(entering.get(source.id) ?? 0, entering.get(target.id) ?? 0);
      revealConnection(edge, delay);
      revealConnection(label, delay);
    }
  }
  positionDom('#nodes', visible);
  positionDom('#pictures', new Map(data.images.map(item => [item.id, item])));
}

function captureCollapse(visible) {
  const nodes = [];
  for (const element of $('#nodes').children) {
    const module = byId(element.dataset.id);
    if (!module || visible.has(module.id)) continue;
    const parent = byId(module.parentId);
    if (!parent) continue;
    const node = element.cloneNode(true);
    const style = getComputedStyle(element);
    node.style.transform = style.transform;
    node.style.opacity = style.opacity;
    node.style.scale = style.scale;
    node.style.rotate = style.rotate;
    nodes.push({
      node, dx: parent.x - module.x, dy: parent.y - module.y, depth: pathTo(module.id).length,
      id: module.id
    });
  }
  const ids = new Set(nodes.map(item => item.id));
  const related = selector => [...document.querySelectorAll(selector)]
    .filter(element => ids.has(element.dataset.sourceId) || ids.has(element.dataset.targetId))
    .map(element => {
      const copy = element.cloneNode(true);
      copy.style.opacity = getComputedStyle(element).opacity;
      return copy;
    });
  return { nodes, edges: related('#edges > path'), labels: related('#labels > button') };
}

function playCollapse(snapshot) {
  const layer = document.createElement('div');
  layer.className = 'closing';
  const edges = document.createElementNS(svgNS, 'svg');
  edges.classList.add('edges');
  edges.append(...snapshot.edges);
  layer.append(edges, ...snapshot.labels, ...snapshot.nodes.map(item => item.node));
  $('#closing').append(layer);
  const deepest = Math.max(...snapshot.nodes.map(item => item.depth));
  const animations = [
    ...snapshot.nodes.map(item => retractModule(item.node, item.dx, item.dy, Math.min(3, deepest - item.depth) * 55)),
    ...[...snapshot.edges, ...snapshot.labels].map(hideConnection)
  ];
  Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
    if (!layer.isConnected) return;
    layer.remove();
    if (fitted) fit();
  });
}

function renderBoard(animateBranches = false, { collapse = false } = {}) {
  const highlight = scenarioHighlight();
  const modules = visibleModules(highlight);
  const visible = new Map(modules.map(module => [module.id, module]));
  const nodes = $('#nodes');
  const snapshot = collapse && motionEnabled() ? captureCollapse(visible) : null;
  const closing = $('#closing');
  for (const animation of closing.getAnimations({ subtree: true })) animation.cancel();
  closing.replaceChildren();
  const existing = new Set([...nodes.children].map(node => node.dataset.id));
  nodes.innerHTML = modules.map(module => {
    const hiddenChildren = mode === 'expandable' ? childrenOf(module.id).filter(child => !visible.has(child.id)).length : 0;
    const marked = highlight ? (highlight.participants.has(module.id) ? ' scenario-participant' : ' scenario-dim') : '';
    return '<button class="node ' + (module.parentId === null ? '' : 'sub ') + (module.id === selectedId ? 'selected' : '') +
      marked + '" data-action="node" data-id="' + escape(module.id) + '" aria-pressed="' + (module.id === selectedId) + '"' +
      (mode === 'expandable' && childrenOf(module.id).length ? ' aria-expanded="' + expandedIds.has(module.id) + '"' : '') + '>' +
      '<span class="node-icon">' + icon(moduleIcon(module)) + '</span><span class="node-text"><span class="node-type">' +
      moduleType(module) + '</span><span class="node-name">' + escape(module.name) + '</span></span>' +
      (hiddenChildren ? '<span class="node-count" title="' + t('Скрытые подмодули') + '">+' + hiddenChildren + '</span>' : '') + '</button>';
  }).join('');
  $('#pictures').innerHTML = (mode === 'single' ? [] : data.images).map(item => '<button class="picture" data-action="image" data-id="' +
    escape(item.id) + '" title="' + escape(item.name) + '"><img alt="' + escape(item.name) + '" src="' + imageUrl(item) + '"></button>').join('');
  $('#empty-board').hidden = data.modules.length > 0;
  const parent = byId(byId(selectedId)?.parentId);
  const up = $('#module-up');
  up.hidden = mode !== 'single' || !parent;
  up.textContent = parent ? '← ' + parent.name : '';
  up.dataset.id = parent?.id ?? '';
  board.dataset.mode = mode;
  const entering = new Map();
  if (animateBranches && motionEnabled()) {
    for (const node of nodes.children) {
      const module = visible.get(node.dataset.id);
      const parent = visible.get(module.parentId);
      if (!parent || existing.has(module.id)) continue;
      const depth = pathTo(module.id).filter(item => item.id !== module.id && !existing.has(item.id)).length;
      const delay = Math.min(depth, 2) * 55;
      entering.set(module.id, delay);
      emergeModule(node, parent.x - module.x, parent.y - module.y, delay);
    }
  }
  renderEdges(modules, entering, highlight);
  if (snapshot?.nodes.length) playCollapse(snapshot);
  else if (fitted) fit();
}

function renderTree() {
  function branch(parentId) {
    return childrenOf(parentId).map(module => '<button class="tree-item ' +
      (module.id === selectedId ? 'active' : '') + '" data-action="select" data-id="' + escape(module.id) + '">' +
      icon(moduleIcon(module)) + '<span>' + escape(module.name) + '</span></button>' +
      (childrenOf(module.id).length ? '<div class="tree-branch">' + branch(module.id) + '</div>' : '')).join('');
  }
  $('#tree').innerHTML = branch(null);
}

function renderReadme(source, images = []) {
  return markdown.render(source, { images });
}

function contractCards(module) {
  const scope = new Set([module.id]);
  function includeChildren(id) {
    for (const child of childrenOf(id)) {
      scope.add(child.id);
      includeChildren(child.id);
    }
  }
  includeChildren(module.id);
  return data.contracts.filter(c => scope.has(c.sourceId) || scope.has(c.targetId));
}

function actionButton(label, action, id, className = 'button mini-button') {
  return '<button type="button" class="' + className + '" data-action="' + action + '" data-id="' +
    escape(id ?? '') + '">' + label + '</button>';
}

function scenarioLinks(items) {
  return items.map(scenario => actionButton(escape(scenario.name), 'open-scenario', scenario.id, 'scenario-reference')).join('');
}

function renderScenarioPanel(inspector) {
  const scenario = tab === 'scenario' ? scenarioById(scenarioId) : null;
  if (!scenario) {
    const items = scenarios().map(item => actionButton(
      '<strong>' + escape(item.name) + '</strong><small>' + t('Шаги') + ' · ' + item.steps.length + '</small>',
      'open-scenario', item.id, 'contract-card'
    )).join('');
    inspector.innerHTML = '<div class="section-heading"><h2 class="detail-heading">' + t('Сценарии') + '</h2>' +
      actionButton(icon('plus') + t('Новый сценарий'), 'new-scenario') + '</div><div class="detail">' +
      (items || '<p>' + t('На доске пока нет сценариев.') + '</p>') + '<div class="subactions">' +
      actionButton(t('Открыть пример оплаты'), 'payment-example') + '</div></div>';
    return;
  }
  const steps = scenario.steps.map(step => {
    const contract = contractById(step.contractId);
    return '<li><p>' + escape(step.description) + '</p>' + (contract ? actionButton(
      icon('link') + escape(contract.name), 'open-contract', contract.id, 'scenario-reference'
    ) : '') + '</li>';
  }).join('');
  inspector.innerHTML = '<div class="section-heading">' + actionButton(t('← Все сценарии'), 'scenario-list') +
    actionButton(icon('edit') + t('Править'), 'edit-scenario', scenario.id) + '</div><div class="detail">' +
    '<h2 class="detail-heading">' + escape(scenario.name) + '</h2><ol class="scenario-steps">' + steps + '</ol></div>';
}

function renderInspector() {
  const module = byId(selectedId);
  const inspector = $('#inspector');
  const scenarioPanel = tab === 'scenarios' || tab === 'scenario';
  $('#nav-scenarios').classList.toggle('active', scenarioPanel);
  $('#nav-board').classList.toggle('active', !scenarioPanel);
  if (scenarioPanel) {
    renderScenarioPanel(inspector);
    return;
  }
  if (!module) {
    inspector.innerHTML = '<h2 class="detail-heading">' + t('Модуль') + '</h2><p>' + t('Выберите модуль на доске.') + '</p>';
    return;
  }
  const contracts = contractCards(module);
  const current = contracts.find(contract => contract.id === contractId);
  const path = pathTo(module.id).map(item => actionButton(escape(item.name), 'select', item.id, '')).join('<span>/</span>');
  let detail = '';
  if (tab === 'readme') {
    const children = childrenOf(module.id);
    detail = '<div class="readme-content">' +
      (module.description.trim() ? renderReadme(module.description, module.readmeImages) : '<p>' + t('Описание пока пустое.') + '</p>') + '</div>' +
      '<h3>' + t('Владелец') + '</h3><p>' + escape(module.owner || t('Владелец не указан.')) + '</p>' +
      (children.length ? '<h3>' + t('Подмодули') + '</h3>' + children.map(child => actionButton(escape(child.name), 'select', child.id, 'tree-item')).join('') : '') +
      '<div class="subactions">' + actionButton(icon('plus') + t('Подмодуль'), 'new-sub', module.id) + '</div>';
  } else if (current) {
    const usages = scenariosUsing(data, new Set([current.id]));
    detail = '<div class="section-heading">' + actionButton(t('← Все контракты'), 'contracts', module.id) +
      actionButton(icon('edit') + t('Править'), 'edit-contract', current.id) + '</div><div class="contract-tag">' +
      t(templates[current.type].name) + ' · ' + escape(t(current.status)) + (current.version ? ' · v' + escape(current.version) : '') +
      '</div><h3>' + escape(current.name) + '</h3><p>' + escape(byId(current.sourceId).name) + ' → ' + escape(byId(current.targetId).name) +
      '</p><pre class="contract-body">' + escape(current.body) + '</pre><h3>' + t('Используется в') + '</h3>' +
      (usages.length ? '<div class="scenario-references">' + scenarioLinks(usages) + '</div>' :
        '<p>' + t('На доске пока нет сценариев с этим контрактом.') + '</p>');
  } else {
    detail = '<div class="section-heading"><h3>' + t('Связи модуля') + '</h3>' +
      actionButton(icon('plus') + t('Контракт'), 'new-contract', module.id) + '</div>' +
      (contracts.length ? contracts.map(c => actionButton('<span class="contract-tag">' + t(templates[c.type].name) +
      '</span><strong>' + escape(c.name) + '</strong><small>' + escape(byId(c.sourceId).name) + ' → ' +
      escape(byId(c.targetId).name) + '</small>', 'open-contract', c.id, 'contract-card')).join('') :
      '<p>' + t('Здесь появятся контракты модуля и его подмодулей.') + '</p>');
  }
  inspector.innerHTML = '<div class="inspector-path"><span>/</span>' + path + '</div>' +
    '<div class="inspector-header"><div class="inspector-icon ' + moduleIcon(module) + '">' + icon(moduleIcon(module)) +
    '</div><div><p>' + moduleType(module) + '</p><h2>' + escape(module.name) + '</h2></div>' +
    '<button class="icon-button" title="' + t('Изменить модуль') + '" aria-label="' + t('Изменить модуль') + '" data-action="edit-module" data-id="' +
    escape(module.id) + '">' + icon('edit') + '</button></div><div class="tabs">' +
    '<button data-action="readme" aria-pressed="' + (tab === 'readme') + '">README.md</button>' +
    '<button data-action="contracts" aria-pressed="' + (tab === 'contracts') + '">' + t('Контракты') + ' (' + contracts.length +
    ')</button></div><div class="detail">' + detail + '</div>';
}

function render(animateBranches = false, options) {
  const roots = childrenOf(null).length;
  $('#board-picker').innerHTML = optionsHtml(workspace.boards.map(item => [item.id, item.board.title]), activeBoard.id);
  $('#board-title').textContent = data.title;
  $('#board-summary').textContent = t('Сервисы') + ': ' + roots + ' · ' + t('Подмодули') + ': ' + (data.modules.length - roots) + ' · ' + t('Контракты') + ': ' + data.contracts.length;
  const scenario = scenarioById(scenarioId);
  const banner = $('#scenario-banner');
  banner.hidden = !scenario;
  banner.innerHTML = scenario ? '<span>' + t('Подсветка сценария') + '</span>' +
    actionButton(escape(scenario.name), 'open-scenario', scenario.id, 'scenario-reference') +
    actionButton(t('Убрать подсветку'), 'clear-scenario') : '';
  for (const button of document.querySelectorAll('.view-switch [data-mode]')) {
    button.setAttribute('aria-pressed', String(mode === button.dataset.mode));
  }
  $('#canvas-hint').textContent = {
    expandable: t('Двойной клик раскрывает или сворачивает подмодули'),
    full: t('Перетащите узел, чтобы переместить его'),
    single: t('Выберите подмодуль, чтобы перейти на его схему')
  }[mode];
  renderTree();
  renderBoard(animateBranches, options);
  renderInspector();
}

function field(label, name, value = '', options = '') {
  return '<label class="form-field">' + label + '<input name="' + name + '" value="' + escape(value) + '" ' + options + '></label>';
}

function textarea(label, name, value, id = '') {
  return '<label class="form-field">' + label + '<textarea name="' + name + '" id="' + id + '">' +
    escape(value) + '</textarea></label>';
}

function optionsHtml(options, selected) {
  return options.map(([key, label]) => '<option value="' + escape(key) + '"' +
    (key === selected ? ' selected' : '') + '>' + escape(label) + '</option>').join('');
}

function combo(label, name, options, selected, required = false) {
  return '<label class="form-field">' + label + '<select name="' + name + '"' + (required ? ' required' : '') + '>' +
    optionsHtml(options, selected) + '</select></label>';
}

function openDialog(title, body, footer = '', onSubmit) {
  closePopup();
  dialog.classList.remove('readme-dialog');
  $('#dialog-content').innerHTML = '<form><div class="dialog-head"><h2 id="dialog-title">' + title +
    '</h2><button class="icon-button" type="button" data-action="close" aria-label="' + t('Закрыть') + '">' +
    icon('close') + '</button></div><div class="dialog-main">' + body + '</div>' +
    (footer ? '<div class="dialog-foot">' + footer + '</div>' : '') + '</form>';
  dialog.setAttribute('aria-labelledby', 'dialog-title');
  const form = dialog.querySelector('form');
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (onSubmit?.(form, new FormData(form)) !== false) dialog.close();
  });
  if (!dialog.open) dialog.showModal();
  return form;
}

function submitButtons() {
  return '<button type="button" class="button" data-action="close">' + t('Отмена') + '</button>' +
    '<button class="button primary" type="submit">' + t('Сохранить') + '</button>';
}

function readmeEditor(source) {
  return '<div class="readme-editor"><div class="readme-tools" aria-label="' + t('Форматирование README') + '">' +
    '<button class="button mini-button" type="button" data-format="heading">' + t('Заголовок') + '</button>' +
    '<button class="button mini-button" type="button" data-format="bold"><strong>' + t('Жирный') + '</strong></button>' +
    '<button class="button mini-button" type="button" data-format="list">' + t('Список') + '</button>' +
    '<button class="button mini-button" type="button" data-format="code">' + t('Код') + '</button>' +
    '<button class="button mini-button" type="button" data-format="image">' + icon('picture') + t('Изображение') + '</button>' +
    '<input type="file" id="readme-image-file" accept="image/png,image/jpeg,image/webp,image/gif" hidden></div>' +
    '<div class="readme-columns">' + textarea('README.md', 'description', source, 'module-description') +
    '<div class="readme-preview"><span id="preview-label">' + t('Предпросмотр') + '</span>' +
    '<div class="readme-content" id="readme-preview" aria-labelledby="preview-label"></div></div></div>' +
    '<p class="readme-hint">' + t('Изображение можно вставить из буфера или перетащить в поле README.md.') + '</p></div>';
}

function bindReadmeEditor(form, images) {
  const input = form.elements.description;
  const preview = form.querySelector('#readme-preview');
  const picker = form.querySelector('#readme-image-file');
  const submit = form.querySelector('button[type="submit"]');
  let pending = 0;
  const refresh = () => {
    preview.innerHTML = input.value.trim() ? renderReadme(input.value, images) : '<p>' + t('Здесь появится README.') + '</p>';
  };
  const selection = () => [input.selectionStart, input.selectionEnd];
  const replace = (value, range = selection()) => {
    input.setRangeText(value, range[0], range[1], 'end');
    input.focus();
    refresh();
  };
  async function insertImages(files) {
    const range = selection();
    const source = input.value;
    pending++;
    submit.disabled = true;
    try {
      const loaded = await Promise.allSettled(files.map(readImage));
      if (!form.isConnected || !dialog.open) return;
      const references = [];
      for (const result of loaded) {
        if (result.status === 'rejected') {
          showToast(result.reason.message);
          continue;
        }
        const item = result.value;
        images.push(item);
        const alt = item.name.replace(/[\\[\]*_~!\x60&<>]/g, '\\$&').replace(/[\r\n]+/g, ' ');
        references.push('![' + alt + '](' + attachmentPrefix + item.id + ')');
      }
      if (references.length) {
        const insertion = input.value === source ? range : [input.value.length, input.value.length];
        replace('\n' + references.join('\n\n') + '\n', insertion);
      }
    } finally {
      pending--;
      submit.disabled = pending > 0;
    }
  }
  input.addEventListener('input', refresh);
  form.querySelector('.readme-tools').addEventListener('mousedown', event => {
    if (event.target.closest('button')) event.preventDefault();
  });
  form.querySelector('.readme-tools').addEventListener('click', event => {
    const format = event.target.closest('[data-format]')?.dataset.format;
    if (!format) return;
    if (format === 'image') return picker.click();
    const [start, end] = selection();
    const text = input.value.slice(start, end);
    const snippets = {
      heading: '\n## ' + (text || t('Заголовок')) + '\n',
      bold: '**' + (text || t('текст')) + '**',
      list: '\n- ' + (text || t('Пункт')).replace(/\n/g, '\n- ') + '\n',
      code: '\n\x60\x60\x60\n' + (text || t('код')) + '\n\x60\x60\x60\n'
    };
    replace(snippets[format]);
  });
  picker.addEventListener('change', () => {
    if (picker.files.length) insertImages([...picker.files]);
    picker.value = '';
  });
  input.addEventListener('paste', event => {
    const files = [...event.clipboardData.files].filter(file => file.type.startsWith('image/'));
    if (!files.length) return;
    event.preventDefault();
    insertImages(files);
  });
  input.addEventListener('dragover', event => {
    if (event.dataTransfer.types.includes('Files')) event.preventDefault();
  });
  input.addEventListener('drop', event => {
    const files = [...event.dataTransfer.files];
    if (!files.length) return;
    event.preventDefault();
    insertImages(files);
  });
  refresh();
}

function newModulePosition(parent, position) {
  if (position) return position;
  const siblings = childrenOf(parent?.id ?? null);
  const x = parent ? parent.x + siblings.length * 230 : 75 + (siblings.length % 2) * 393;
  const y = parent ? parent.y + 195 : 112 + Math.floor(siblings.length / 2) * 195;
  return { x, y };
}

function editModule(module, parentId, position) {
  const parent = byId(parentId);
  const title = module ? t('Изменить модуль') : parent ? t('Новый подмодуль') : t('Новый главный модуль');
  const images = [...(module?.readmeImages ?? [])];
  const form = openDialog(title, (parent ? '<p>' + t('Родитель') + ': ' + escape(parent.name) + '</p>' : '') +
    '<div class="field-row">' + field(t('Название'), 'name', module?.name, 'required maxlength="90" autofocus') +
    field(t('Владелец'), 'owner', module?.owner, 'maxlength="120"') + '</div>' +
    readmeEditor(module?.description ?? ''),
    (module ? actionButton(t('Удалить'), 'delete-module', module.id, 'button danger') : '') + submitButtons(),
    (form, values) => {
      const name = values.get('name').trim();
      if (!name) return invalid(form.elements.name, t('Введите название модуля.'));
      const description = values.get('description').trimEnd();
      const readmeImages = images.filter(item => description.includes(attachmentPrefix + item.id));
      const fields = { name, owner: values.get('owner').trim(), description, readmeImages };
      if (module) {
        Object.assign(module, fields);
        render();
      } else {
        const id = crypto.randomUUID();
        data.modules.push({ id, parentId: parent?.id ?? null, ...newModulePosition(parent, position), ...fields });
        select(id, 'readme', null, true);
        render();
      }
      save();
      return true;
    });
  dialog.classList.add('readme-dialog');
  bindReadmeEditor(form, images);
}

function invalid(input, message) {
  input.setCustomValidity(message);
  input.reportValidity();
  input.addEventListener('input', () => input.setCustomValidity(''), { once: true });
  return false;
}

function editContract(contract, sourceId, defaultType = 'http') {
  if (data.modules.length < 2) return showToast(t('Для контракта нужны два модуля.'));
  const type = contract?.type ?? defaultType;
  const moduleOptions = [['', t('Выберите модуль')], ...data.modules.map(m => [
    m.id, pathTo(m.id).map(item => item.name).join(' / ')
  ])];
  const form = openDialog(contract ? t('Изменить контракт') : t('Новый контракт'),
    field(t('Название контракта'), 'name', contract?.name, 'required maxlength="100" autofocus') +
    combo(t('Шаблон'), 'type', Object.entries(templates).map(([key, value]) => [key, t(value.name)]), type) +
    '<div class="field-row">' +
    combo(t('Источник'), 'sourceId', moduleOptions, contract?.sourceId ?? sourceId ?? '', true) +
    combo(t('Получатель'), 'targetId', moduleOptions, contract?.targetId ?? '', true) + '</div>' +
    '<div class="field-row">' + field(t('Версия'), 'version', contract?.version ?? '1.0', 'maxlength="40"') +
    combo(t('Статус'), 'status', statuses.map(status => [status, t(status)]), contract?.status ?? statuses[0]) + '</div>' +
    textarea(t('Содержание контракта'), 'body', contract?.body ?? localTemplate(type), 'contract-body-edit'),
    (contract ? actionButton(t('Удалить'), 'delete-contract', contract.id, 'button danger') : '') + submitButtons(),
    (form, values) => {
      const name = values.get('name').trim();
      if (!name) return invalid(form.elements.name, t('Введите название контракта.'));
      if (values.get('sourceId') === values.get('targetId')) {
        showToast(t('Источник и получатель должны быть разными модулями.'));
        return false;
      }
      const fields = Object.fromEntries(values);
      fields.name = name;
      const id = contract?.id ?? crypto.randomUUID();
      if (contract) Object.assign(contract, fields);
      else data.contracts.push({ id, ...fields });
      save();
      openContract(id);
      renderBoard();
      return true;
    });
  form.elements.type.addEventListener('change', () => {
    const body = form.elements.body;
    const content = body.value;
    const pristine = !content.trim() || Object.keys(templates).some(key => localTemplate(key) === content);
    if (pristine) body.value = localTemplate(form.elements.type.value);
  });
}

function openContract(id) {
  const contract = contractById(id);
  if (!contract) return;
  const keepSelection = byId(selectedId) && contractCards(byId(selectedId)).includes(contract);
  select(keepSelection ? selectedId : contract.sourceId, 'contracts', contract.id);
}

function showScenarios() {
  scenarioId = null;
  tab = 'scenarios';
  contractId = null;
  fitted = true;
  render();
}

function openScenario(id) {
  if (!scenarioById(id)) return;
  if (dialog.open) dialog.close();
  if (mode === 'single') mode = 'expandable';
  if (scenarioId !== id) fitted = true;
  scenarioId = id;
  tab = 'scenario';
  contractId = null;
  render(true);
}

function openPaymentExample() {
  const existing = workspace.boards.find(item =>
    item.board.scenarios?.some(scenario => scenario.id === paymentScenarioId));
  if (existing) {
    if (existing !== activeBoard) switchBoard(existing);
  } else {
    const example = starterBoard();
    example.title = t('Пример · оплата заказа');
    addBoard(example);
  }
  openScenario(paymentScenarioId);
}

function editScenario(scenario) {
  if (!data.contracts.length) return showToast(t('Создайте контракт, чтобы добавить сценарий.'));
  const contractOptions = [['', t('Выберите контракт')], ...data.contracts.map(contract => [
    contract.id, contract.name + ' · ' + byId(contract.sourceId).name + ' → ' + byId(contract.targetId).name
  ])];
  const stepActions = [
    ['up', '↑', 'Переместить шаг вверх'],
    ['down', '↓', 'Переместить шаг вниз'],
    ['remove', '×', 'Удалить шаг']
  ];
  const form = openDialog(scenario ? t('Изменить сценарий') : t('Новый сценарий'),
    field(t('Название сценария'), 'name', scenario?.name, 'required maxlength="120" autofocus') +
    '<div class="scenario-fields"></div><button class="button mini-button" type="button" data-step="add">' +
    icon('plus') + t('Добавить шаг') + '</button>',
    (scenario ? actionButton(t('Удалить'), 'delete-scenario', scenario.id, 'button danger') : '') + submitButtons(),
    (form, values) => {
      const name = values.get('name').trim();
      if (!name) return invalid(form.elements.name, t('Введите название сценария.'));
      const steps = [];
      for (const row of form.querySelectorAll('.scenario-field')) {
        const description = row.querySelector('textarea');
        if (!description.value.trim()) return invalid(description, t('Опишите этот шаг.'));
        steps.push({ contractId: row.querySelector('select').value, description: description.value.trim() });
      }
      const id = scenario?.id ?? crypto.randomUUID();
      if (scenario) Object.assign(scenario, { name, steps });
      else (data.scenarios ??= []).push({ id, name, steps });
      save();
      openScenario(id);
      return true;
    });
  const list = form.querySelector('.scenario-fields');
  function numberSteps() {
    const rows = [...list.children];
    rows.forEach((row, index) => {
      row.querySelector('legend').textContent = t('Шаг') + ' ' + (index + 1);
      row.querySelector('[data-step="up"]').disabled = index === 0;
      row.querySelector('[data-step="down"]').disabled = index === rows.length - 1;
      row.querySelector('[data-step="remove"]').disabled = rows.length === 1;
    });
  }
  function addStep(step = {}) {
    const row = document.createElement('fieldset');
    row.className = 'scenario-field';
    row.innerHTML = '<legend></legend><div class="scenario-step-tools">' +
      stepActions.map(([action, symbol, label]) => '<button class="button mini-button" type="button" data-step="' +
      action + '" aria-label="' + t(label) + '" title="' + t(label) + '">' + symbol + '</button>').join('') + '</div>' +
      combo(t('Контракт'), 'contractId', contractOptions, step.contractId ?? '', true) +
      '<label class="form-field">' + t('Что происходит') + '<textarea name="description" required>' +
      escape(step.description ?? '') + '</textarea></label>';
    list.append(row);
    return row;
  }
  for (const step of scenario?.steps ?? [{}]) addStep(step);
  numberSteps();
  form.addEventListener('click', event => {
    const control = event.target.closest('[data-step]');
    if (!control) return;
    const row = control.closest('.scenario-field');
    switch (control.dataset.step) {
      case 'add': addStep().querySelector('select').focus(); break;
      case 'up': row.previousElementSibling.before(row); break;
      case 'down': row.nextElementSibling.after(row); break;
      case 'remove': row.remove(); break;
    }
    numberSteps();
  });
}

function deleteScenario(id) {
  const scenario = scenarioById(id);
  if (!scenario) return;
  openDialog(t('Удалить сценарий?'), '<p>' + escape(scenario.name) + '</p>',
    '<button type="button" class="button" data-action="close">' + t('Отмена') + '</button>' +
    '<button type="submit" class="button danger">' + t('Удалить') + '</button>', () => {
      data.scenarios = scenarios().filter(item => item !== scenario);
      save();
      showScenarios();
    });
}

function guardScenarioReferences(ids) {
  const usages = scenariosUsing(data, ids);
  if (!usages.length) return false;
  openDialog(t('Контракты используются в сценариях'),
    '<p>' + t('Сначала обновите шаги в этих сценариях.') + '</p>' + scenarioLinks(usages),
    '<button class="button" type="button" data-action="close">' + t('Закрыть') + '</button>');
  return true;
}

function templateLibrary() {
  const cards = Object.entries(templates).map(([key, template]) => actionButton(
    '<span class="template-icon">' + icon(key === 'event' ? 'link' : 'template') + '</span><span><strong>' +
    t(template.name) + '</strong><small>' + t(template.description) + '</small></span>', 'use-template', key, 'template-card'
  )).join('');
  openDialog(t('Шаблоны контрактов'), '<p>' + t('Выберите заготовку для нового контракта.') + '</p><div class="template-grid">' + cards + '</div>');
}

function confirmDeletion(module) {
  const ids = new Set([module.id]);
  for (const item of data.modules) {
    if (pathTo(item.id).some(ancestor => ancestor.id === module.id)) ids.add(item.id);
  }
  const contracts = data.contracts.filter(c => ids.has(c.sourceId) || ids.has(c.targetId));
  if (guardScenarioReferences(new Set(contracts.map(contract => contract.id)))) return;
  openDialog(t('Удалить модуль?'), '<p>' + escape(module.name) + '</p><p>' + t('Будут удалены подмодули') + ': ' +
    (ids.size - 1) + '. ' + t('Связанные контракты') + ': ' + contracts.length + '.</p>',
    '<button type="button" class="button" data-action="close">' + t('Отмена') + '</button>' +
    '<button type="submit" class="button danger">' + t('Удалить') + '</button>', () => {
      data.modules = data.modules.filter(item => !ids.has(item.id));
      data.contracts = data.contracts.filter(item => !contracts.includes(item));
      for (const id of ids) expandedIds.delete(id);
      save();
      select(module.parentId ?? data.modules[0]?.id, 'readme', null, true);
      render();
    });
}

function imageUrl(item) {
  return 'data:' + item.mime + ';base64,' + item.data;
}

function showImage(item) {
  openDialog(escape(item.name), '<img class="image-preview" src="' + imageUrl(item) + '" alt="' + escape(item.name) + '">',
    actionButton(t('Удалить изображение'), 'delete-image', item.id, 'button danger') +
    '<button type="button" class="button" data-action="close">' + t('Закрыть') + '</button>');
}

async function readImage(file) {
  if (!supportedImages.has(file.type)) throw new Error(t('Загрузите PNG, JPEG, WebP или GIF.'));
  if (file.size > 2 * 1024 * 1024) throw new Error(t('Лимит одного изображения — 2 МБ.'));
  try {
    const url = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    const picture = new Image();
    picture.src = url;
    await picture.decode();
    return { id: crypto.randomUUID(), name: file.name || t('Изображение'), mime: file.type, data: url.split(',')[1] };
  } catch {
    throw new Error(t('Не удалось прочитать изображение.'));
  }
}

async function addImage(file, position) {
  const targetBoard = data;
  try {
    const item = await readImage(file);
    const point = position ?? { x: 468, y: 307 + targetBoard.images.length * 135 };
    targetBoard.images.push({ ...item, ...point });
    save();
    if (targetBoard === data) renderBoard();
  } catch (error) {
    showToast(error.message);
  }
}

function boardPosition(clientX, clientY) {
  const rect = board.getBoundingClientRect();
  return { x: Math.round((clientX - rect.left - pan.x) / scale), y: Math.round((clientY - rect.top - pan.y) / scale) };
}

function closePopup() {
  popup.hidden = true;
  $('#add-menu-button').setAttribute('aria-expanded', 'false');
  $('#export').setAttribute('aria-expanded', 'false');
}

let menuPosition = null;
let menuTrigger = null;
function positionPopup(x, y, trigger) {
  menuTrigger = trigger;
  popup.hidden = false;
  popup.style.left = Math.max(8, Math.min(x, innerWidth - popup.offsetWidth - 8)) + 'px';
  popup.style.top = Math.max(8, Math.min(y, innerHeight - popup.offsetHeight - 8)) + 'px';
  if (trigger?.matches('#export, #add-menu-button')) trigger.setAttribute('aria-expanded', 'true');
  popup.querySelector('button').focus();
}

function showPopup(x, y, parentId, position = null, trigger = null, moduleActions = false) {
  closePopup();
  menuPosition = position;
  const toggle = mode === 'expandable' && childrenOf(parentId).length
    ? actionButton(expandedIds.has(parentId) ? t('Свернуть ветку') : t('Раскрыть подмодули'), 'toggle-branch', parentId, 'nav')
    : '';
  const moduleCommands = moduleActions && byId(parentId)
    ? actionButton(icon('edit') + t('Изменить модуль'), 'edit-module', parentId, 'nav') +
      actionButton(t('Удалить модуль'), 'delete-module', parentId, 'nav menu-danger')
    : '';
  popup.innerHTML = toggle + actionButton(icon('service') + t('Главный модуль'), 'new-root-here', '', 'nav') +
    '<button class="nav" data-action="new-sub-here" data-id="' + escape(parentId ?? '') + '"' +
    (byId(parentId) ? '' : ' disabled') + '>' + icon('sub') + t('Подмодуль') + '</button>' +
    actionButton(icon('link') + t('Контракт'), 'new-contract', parentId, 'nav') +
    (mode === 'single' || moduleActions ? '' : actionButton(icon('picture') + t('Изображение'), 'add-image', '', 'nav')) +
    moduleCommands;
  positionPopup(x, y, trigger);
}

function handleAction(button) {
  const { action, id } = button.dataset;
  const position = menuPosition;
  closePopup();
  switch (action) {
    case 'node':
      select(id);
      pressModule([...$('#nodes').children].find(node => node.dataset.id === id));
      break;
    case 'select': select(id, 'readme', null, true); break;
    case 'toggle-branch': toggleBranch(id); break;
    case 'readme': select(selectedId); break;
    case 'contracts': select(id || selectedId, 'contracts'); break;
    case 'new-root-here': editModule(null, null, position); break;
    case 'new-sub': editModule(null, id); break;
    case 'new-sub-here': editModule(null, id, position); break;
    case 'edit-module': editModule(byId(id)); break;
    case 'delete-module': confirmDeletion(byId(id)); break;
    case 'new-contract': editContract(null, id || selectedId); break;
    case 'use-template': editContract(null, selectedId, id); break;
    case 'open-contract': openContract(id); break;
    case 'edit-contract': editContract(data.contracts.find(item => item.id === id)); break;
    case 'delete-contract':
      if (guardScenarioReferences(new Set([id]))) break;
      data.contracts = data.contracts.filter(item => item.id !== id);
      dialog.close();
      save();
      select(selectedId, 'contracts');
      renderBoard();
      break;
    case 'scenario-list': showScenarios(); break;
    case 'open-scenario': openScenario(id); break;
    case 'new-scenario': editScenario(); break;
    case 'edit-scenario': editScenario(scenarioById(id)); break;
    case 'delete-scenario': deleteScenario(id); break;
    case 'payment-example': openPaymentExample(); break;
    case 'clear-scenario':
      scenarioId = null;
      if (tab === 'scenario') tab = 'scenarios';
      fitted = true;
      render();
      break;
    case 'close': dialog.close(); break;
    case 'add-image': imagePosition = position; $('#image-file').click(); break;
    case 'image': showImage(data.images.find(item => item.id === id)); break;
    case 'delete-image':
      data.images = data.images.filter(item => item.id !== id);
      dialog.close();
      save();
      renderBoard();
      break;
    case 'export-json':
      download(boardJSON(data), exportName(data.title) + '.json', 'application/json');
      break;
    case 'export-zip':
      try {
        download(zipDocumentation(data), exportName(data.title) + '.zip', 'application/zip');
      } catch {
        showToast(t('Не удалось создать ZIP-архив.'));
      }
      break;
  }
}

function clampCoordinate(value) {
  return Math.max(-100000, Math.min(100000, Math.round(value)));
}

board.addEventListener('pointerdown', event => {
  if (event.button !== 0 || drag) return;
  const node = event.target.closest('.node');
  const picture = event.target.closest('.picture');
  if (node && mode === 'single') return;
  if (!node && !picture && event.target.closest('button')) return;
  const item = node ? byId(node.dataset.id) : data.images.find(image => image.id === picture?.dataset.id);
  drag = {
    pointer: event.pointerId, item, node, startX: event.clientX, startY: event.clientY,
    lastX: event.clientX, lastY: event.clientY,
    x: item?.x ?? pan.x, y: item?.y ?? pan.y, moved: false
  };
});

window.addEventListener('pointermove', event => {
  if (drag?.pointer !== event.pointerId) return;
  const dx = event.clientX - drag.startX;
  const dy = event.clientY - drag.startY;
  if (!drag.moved && Math.hypot(dx, dy) < 5) return;
  drag.moved = true;
  fitted = false;
  if (drag.item) {
    if (drag.node) {
      drag.node.classList.add('dragging');
      bendModule(drag.node, event.clientX - drag.lastX, event.clientY - drag.lastY);
      drag.lastX = event.clientX;
      drag.lastY = event.clientY;
    }
    drag.item.x = clampCoordinate(drag.x + dx / scale);
    drag.item.y = clampCoordinate(drag.y + dy / scale);
    renderEdges(visibleModules());
  } else {
    pan = { x: drag.x + dx, y: drag.y + dy };
    view();
  }
});

function endDrag(event) {
  if (drag?.pointer !== event.pointerId) return;
  if (drag.moved) {
    drag.node?.classList.remove('dragging');
    suppressClick = true;
    setTimeout(() => { suppressClick = false; }, 0);
    if (drag.item) save();
  }
  drag = null;
}
window.addEventListener('pointerup', endDrag);
window.addEventListener('pointercancel', endDrag);
board.addEventListener('wheel', event => {
  if (!event.deltaY) return;
  event.preventDefault();
  const rect = board.getBoundingClientRect();
  zoom(event.deltaY > 0 ? .9 : 1.1, event.clientX - rect.left, event.clientY - rect.top);
}, { passive: false });

board.addEventListener('contextmenu', event => {
  event.preventDefault();
  const node = event.target.closest('.node');
  showPopup(event.clientX, event.clientY, node?.dataset.id ?? selectedId,
    node ? null : boardPosition(event.clientX, event.clientY), node, Boolean(node));
});

$('.sidebar').addEventListener('contextmenu', event => {
  const item = event.target.closest('#tree .tree-item');
  if (!item && !event.target.closest('.modules-head, #tree')) return;
  event.preventDefault();
  const rect = item?.getBoundingClientRect();
  showPopup(event.clientX || rect?.right || 10, event.clientY || rect?.bottom || 10,
    item?.dataset.id, null, item, true);
});

board.addEventListener('dblclick', event => {
  const node = event.target.closest('.node');
  if (node) toggleBranch(node.dataset.id);
});

board.addEventListener('dragover', event => {
  if (!event.dataTransfer.types.includes('Files')) return;
  event.preventDefault();
  if (mode === 'single') {
    event.dataTransfer.dropEffect = 'none';
    return;
  }
  board.classList.add('drop');
});
board.addEventListener('dragleave', event => {
  if (!board.contains(event.relatedTarget)) board.classList.remove('drop');
});
board.addEventListener('drop', async event => {
  event.preventDefault();
  board.classList.remove('drop');
  if (mode === 'single') return;
  const position = boardPosition(event.clientX, event.clientY);
  for (const file of event.dataTransfer.files) {
    await addImage(file, { ...position });
    position.x += 175;
  }
});

function decorate(selector, iconName) {
  const element = $(selector);
  element.insertAdjacentHTML('afterbegin', icon(iconName));
}

for (const [selector, name] of [
  ['#logo', 'logo'], ['#nav-board', 'grid'], ['#nav-templates', 'template'], ['#import', 'upload'],
  ['#nav-scenarios', 'link'],
  ['#export', 'download'], ['#add-root', 'plus'], ['#add-menu-button', 'plus'], ['#rename-board', 'edit'],
  ['#new-board', 'plus'], ['#ai-prompt', 'spark']
]) decorate(selector, name);

$('#add-menu-button').addEventListener('click', event => {
  if (!popup.hidden && menuTrigger === event.currentTarget) return closePopup();
  const rect = event.currentTarget.getBoundingClientRect();
  showPopup(rect.right - 224, rect.bottom + 5, selectedId, null, event.currentTarget);
});
$('#board-picker').addEventListener('change', event => {
  const item = workspace.boards.find(board => board.id === event.target.value);
  if (item) switchBoard(item);
});
$('#new-board').addEventListener('click', () => {
  openDialog(t('Новая доска'), field(t('Название'), 'title', '', 'required maxlength="120" autofocus'),
    submitButtons(), (form, values) => {
      const title = values.get('title').trim();
      if (!title) return invalid(form.elements.title, t('Введите название доски.'));
      addBoard(newBoard(title));
      return true;
    });
});
$('#add-root').addEventListener('click', () => editModule());
$('#empty-add').addEventListener('click', () => editModule());
$('#nav-board').addEventListener('click', () => {
  if (!scenarioId && tab !== 'scenarios') return fit();
  scenarioId = null;
  tab = 'readme';
  contractId = null;
  fitted = true;
  render();
});
$('#nav-scenarios').addEventListener('click', showScenarios);
$('#nav-templates').addEventListener('click', templateLibrary);
for (const button of document.querySelectorAll('.view-switch [data-mode]')) {
  button.addEventListener('click', () => {
    if (mode === button.dataset.mode) return;
    mode = button.dataset.mode;
    if (mode === 'single' && scenarioId) {
      scenarioId = null;
      if (tab === 'scenario') tab = 'scenarios';
    }
    if (!selectedId) selectedId = data.modules.find(module => module.parentId === null)?.id;
    if (mode === 'expandable') {
      for (const ancestor of pathTo(selectedId).slice(0, -1)) expandedIds.add(ancestor.id);
    }
    fitted = true;
    render(true);
  });
}
$('#module-up').addEventListener('click', event => select(event.currentTarget.dataset.id));
$('#zoom-in').addEventListener('click', () => zoom(1.16));
$('#zoom-out').addEventListener('click', () => zoom(1 / 1.16));
$('#zoom-fit').addEventListener('click', fit);
$('#rename-board').addEventListener('click', () => {
  openDialog(t('Название доски'), field(t('Название'), 'title', data.title, 'required maxlength="120" autofocus'),
    submitButtons(), (form, values) => {
      const title = values.get('title').trim();
      if (!title) return invalid(form.elements.title, t('Введите название доски.'));
      data.title = title;
      save();
      render();
      return true;
    });
});
$('#image-file').addEventListener('change', event => {
  const file = event.target.files[0];
  if (file) addImage(file, imagePosition);
  event.target.value = '';
});
$('#import').addEventListener('click', () => $('#import-file').click());
$('#import-file').addEventListener('change', async event => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  try {
    const imported = parseBoard(await file.text());
    openDialog(t('Импортировать доску?'), '<p>' + escape(imported.title) +
      '</p><p>' + t('Файл будет открыт как отдельная доска.') + '</p>',
      '<button class="button" type="button" data-action="close">' + t('Отмена') + '</button>' +
      '<button class="button primary" type="submit">' + t('Открыть доску') + '</button>', () => {
        addBoard(imported);
        showToast(t('Доска импортирована'));
      });
  } catch (error) {
    showToast(error instanceof SyntaxError ? t('Файл не является корректным JSON.') : t(error.message));
  }
});
$('#export').addEventListener('click', event => {
  if (!popup.hidden && menuTrigger === event.currentTarget) return closePopup();
  closePopup();
  const rect = event.currentTarget.getBoundingClientRect();
  popup.innerHTML = actionButton(t('Документация ZIP'), 'export-zip', '', 'nav') +
    actionButton(t('Доска JSON'), 'export-json', '', 'nav');
  positionPopup(rect.right - 224, rect.bottom + 5, event.currentTarget);
});

$('#ai-prompt').addEventListener('click', () => {
  const value = smsPrompt(preferences.language);
  const form = openDialog(t('Промпт для ИИ'),
    '<p>' + t('Скопируйте шаблон, приложите JSON доски и замените последнюю строку своей задачей.') + '</p>' +
    '<label class="form-field">' + t('Шаблон промпта') + '<textarea class="prompt-text" readonly>' + escape(value) + '</textarea></label>' +
    '<p class="prompt-feedback" role="status" hidden></p>',
    '<button class="button" type="button" data-action="close">' + t('Закрыть') + '</button>' +
    '<button class="button primary" type="button" id="copy-prompt">' + t('Скопировать') + '</button>');
  form.querySelector('#copy-prompt').addEventListener('click', async () => {
    const feedback = form.querySelector('.prompt-feedback');
    try {
      await navigator.clipboard.writeText(value);
      feedback.textContent = t('Промпт скопирован');
    } catch {
      const input = form.querySelector('textarea');
      input.focus();
      input.select();
      feedback.textContent = t('Промпт выделен. Скопируйте его с клавиатуры.');
    }
    feedback.hidden = false;
  });
});

const staticNodes = document.querySelectorAll([
  '.brand-caption', '#ai-prompt', '#import', '#export', '.sidebar .side-head span', '#board-picker',
  '#new-board', '.navigation', '.navigation button', '.side-footer span:last-child', '#add-root',
  '#rename-board', '#add-menu-button', '.view-switch', '.view-switch button', '#legend span',
  '#empty-board strong', '#empty-board p', '#empty-add', '.sidebar', '.centre', '#board', '.inspector',
  '.zoom-controls', '.zoom-controls button'
].join(','));
const staticLabels = [...staticNodes].flatMap(element => {
  const attrs = ['title', 'aria-label'].filter(name => element.hasAttribute(name)).map(name => ({
    value: element.getAttribute(name),
    apply: value => element.setAttribute(name, value)
  }));
  const text = [...element.childNodes].filter(node =>
    node.nodeType === Node.TEXT_NODE && /[А-Яа-яЁё]/u.test(node.textContent)).map(node => ({
    value: node.textContent.trim(),
    apply: value => { node.textContent = value; }
  }));
  return [...attrs, ...text];
});

function applyPreferences() {
  setLanguage(preferences.language);
  const english = preferences.language === 'en';
  document.documentElement.lang = english ? 'en' : 'ru';
  document.documentElement.dataset.theme = preferences.dark ? 'dark' : 'light';
  document.title = 'SMS Board — ' + t('Архитектура сервисов');
  for (const label of staticLabels) label.apply(t(label.value));
  const theme = $('#theme');
  const themeLabel = preferences.dark ? t('Светлая тема') : t('Тёмная тема');
  theme.title = themeLabel;
  theme.setAttribute('aria-label', themeLabel);
  theme.setAttribute('aria-pressed', String(Boolean(preferences.dark)));
  theme.innerHTML = icon(preferences.dark ? 'sun' : 'moon');
  const language = $('#language');
  language.textContent = english ? 'RU' : 'EN';
  language.title = english ? 'Switch to Russian' : 'Switch to English';
  language.setAttribute('aria-label', language.title);
  renderSaveStatus();
}

$('#language').addEventListener('click', () => {
  preferences.language = preferences.language === 'en' ? 'ru' : 'en';
  savePreferences(preferences);
  applyPreferences();
  render();
});
$('#theme').addEventListener('click', () => {
  preferences.dark = !preferences.dark;
  savePreferences(preferences);
  applyPreferences();
});

document.addEventListener('click', event => {
  const action = event.target.closest('[data-action]');
  if (action && !suppressClick) handleAction(action);
  else if (!popup.contains(event.target) && !event.target.closest('#add-menu-button, #export')) closePopup();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !popup.hidden) {
    closePopup();
    menuTrigger?.focus();
  }
});
new ResizeObserver(() => { if (fitted) fit(); }).observe(board);
applyPreferences();
render();
