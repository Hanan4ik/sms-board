import { contractSuccessors, isPart, parseBoard, paymentScenarioId, scenariosUsing, setContractSuccessors, starterBoard, statuses, supportedImages, supportedVideos, templates } from './model.js';
import { departmentPath, loadPreferences, loadWorkspace, newBoard, savePreferences, saveWorkspace } from './workspace.js';
import { boardJSON, download, exportName, zipDocumentation } from './documentation.js';
import { localTemplate, setLanguage, t } from './i18n.js';
import { smsPrompt } from './prompt.js';
import { documentReference, parseDocumentReference } from './references.js';
import { createPanels } from './panels.js';
import { createWorkTools, taskStates } from './work-tools.js';
import { createAiTools } from './ai-tools.js';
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
  part: '<path d="m12 4 8 4.5v7L12 20l-8-4.5v-7L12 4zm0 8.5 8-4M12 12.5 4 8.5m8 4V20"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="m13.5 6.5 4 4M5 19l4.7-1 9.5-9.5a2.8 2.8 0 0 0-4-4L5.7 14z"/>',
  upload: '<path d="M12 16V4m-4 4 4-4 4 4M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/>',
  download: '<path d="M12 4v12m-4-4 4 4 4-4M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
  link: '<path d="m9 15 6-6m-8 9-1 1a3.5 3.5 0 0 1-5-5l4-4a3.5 3.5 0 0 1 5 0m4 4a3.5 3.5 0 0 0 5 0l4-4a3.5 3.5 0 0 0-5-5l-1 1" transform="translate(2 2) scale(.83)"/>',
  picture: '<rect x="3.5" y="4" width="17" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.25"/><path d="m5 17 4-4 3 2 3.5-4 4 5"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  spark: '<path d="M12 2c1 6 4 9 10 10-6 1-9 4-10 10-1-6-4-9-10-10 6-1 9-4 10-10Z"/>',
  moon: '<path d="M20 15.2A8.8 8.8 0 0 1 8.8 4 8.8 8.8 0 1 0 20 15.2Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4"/>',
  keyboard: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h.01m3.3 0h.01m3.3 0h.01m3.4 0h.01M7 14h.01m3.3 0H17"/>',
  expand: '<path d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5"/>',
  shrink: '<path d="M4 9h5V4m11 5h-5V4M4 15h5v5m11-5h-5v5"/>',
  'panel-left': '<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M9 5v14"/>',
  'panel-right': '<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M15 5v14"/>',
  settings: '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2" fill="var(--surface, white)"/><circle cx="15" cy="17" r="2" fill="var(--surface, white)"/>'
};
const icon = name => '<svg class="glyph" viewBox="0 0 24 24" aria-hidden="true">' + glyphs[name] + '</svg>';
const escape = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);
const defaultNodeSize = { width: 204, height: 76 };
const nodeSizes = new Map();
const nodeSize = id => nodeSizes.get(id) ?? defaultNodeSize;
const svgNS = 'http://www.w3.org/2000/svg';
const syntaxLanguages = new Map([
  ['json', 'json'], ['jsonc', 'json'], ['python', 'python'], ['py', 'python'], ['python3', 'python']
]);
const markdown = window.markdownit({
  html: false,
  highlight(source, language) {
    const name = syntaxLanguages.get(language.toLowerCase());
    const grammar = window.Prism?.languages[name];
    if (!grammar) return '';
    return '<pre class="syntax-block"><code class="language-' + name + '">' +
      window.Prism.highlight(source, grammar, name) + '</code></pre>';
  }
});
markdown.renderer.rules.link_open = (tokens, index, options, environment, renderer) => {
  const token = tokens[index];
  const reference = parseDocumentReference(token.attrGet('href'));
  if (reference) {
    token.attrSet('href', '#');
    token.attrSet('data-action', 'quote-reference');
    token.attrSet('data-reference-kind', reference.kind);
    token.attrSet('data-id', reference.id);
  }
  return renderer.renderToken(tokens, index, options);
};
const attachmentPrefix = 'attachment:';
const markdownImage = markdown.renderer.rules.image;
markdown.renderer.rules.image = (tokens, index, options, environment, renderer) => {
  const token = tokens[index];
  const src = token.attrGet('src');
  if (!src?.startsWith(attachmentPrefix)) {
    if (/^https?:\/\/[^\s]+\.(?:mp4|webm|ogv|ogg)(?:[?#].*)?$/i.test(src ?? '')) {
      return videoMarkup(src, token.content);
    }
    return markdownImage(tokens, index, options, environment, renderer);
  }
  const item = environment.images?.find(image => image.id === src.slice(attachmentPrefix.length));
  if (!item) return '<span class="missing-image">' + escape(token.content || t('Изображение недоступно')) + '</span>';
  if (supportedVideos.has(item.mime)) return videoMarkup(imageUrl(item), token.content || item.name);
  token.attrSet('src', imageUrl(item));
  for (const part of token.children ?? []) {
    if (part.type === 'text_special') part.type = 'text';
  }
  return markdownImage(tokens, index, options, environment, renderer);
};

function videoMarkup(src, title) {
  return '<video controls playsinline preload="metadata" src="' + escape(src) +
    '" aria-label="' + escape(title) + '"></video>';
}

const preferences = loadPreferences();
const panels = createPanels(preferences, () => savePreferences(preferences), icon);
const workspace = loadWorkspace();
let activeBoard = workspace.boards.find(item => item.id === workspace.activeId) ?? workspace.boards[0];
let data = activeBoard.board;
let unsaved = false;
let selectedId = null;
let tab = 'readme';
let contractId = null;
const openContractGroups = new Set();
const knownContractGroups = new Set();
let scenarioId = null;
let mode = 'expandable';
const expandedIds = new Set();
let scale = 1;
let pan = { x: 0, y: 0 };
let fitted = true;
let drag = null;
let suppressClick = false;
let nodeClick = null;
let imagePosition = null;
let toastTimer;

const byId = id => data.modules.find(module => module.id === id);
const contractById = id => data.contracts.find(contract => contract.id === id);
const scenarios = () => data.scenarios ?? [];
const scenarioById = id => scenarios().find(scenario => scenario.id === id);
const childrenOf = id => data.modules.filter(module => module.parentId === id);
const moduleType = module => t(isPart(module) ? 'Часть' : module.parentId === null ? 'Главный модуль' : 'Подмодуль');
const moduleIcon = module => isPart(module) ? 'part' : module.parentId === null ? 'service' : 'sub';
const workspaceDepartments = () => workspace.departments ?? [];
const moduleDepartment = module => departmentPath(workspaceDepartments(), module.departmentId) || module.owner;

function boardForExport() {
  return { ...data, modules: data.modules.map(module => ({ ...module, owner: moduleDepartment(module) })) };
}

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
  const view = activeBoard.view ??= {};
  view.mode = mode;
  view.expandedModuleIds = [...expandedIds];
  if (mode === 'single') view.singleModuleId = selectedId ?? null;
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

function restoreDiagramView() {
  const view = activeBoard.view;
  mode = ['expandable', 'full', 'single'].includes(view?.mode) ? view.mode : 'expandable';
  const ids = new Set(data.modules.map(module => module.id));
  expandedIds.clear();
  for (const id of Array.isArray(view?.expandedModuleIds) ? view.expandedModuleIds : []) {
    if (ids.has(id)) expandedIds.add(id);
  }
  selectedId = mode === 'single' && ids.has(view.singleModuleId) ? view.singleModuleId : null;
}

function switchBoard(item) {
  closePopup();
  clearNodeClick();
  nodeSizes.clear();
  activeBoard = item;
  workspace.activeId = item.id;
  data = item.board;
  restoreDiagramView();
  tab = 'readme';
  contractId = null;
  openContractGroups.clear();
  knownContractGroups.clear();
  scenarioId = null;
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
    save();
    render(true);
  } else {
    for (const node of $('#nodes').children) {
      const selected = node.dataset.id === id;
      node.classList.toggle('selected', selected);
      node.setAttribute('aria-pressed', String(selected));
    }
    renderTree();
    renderInspector();
    renderEdges(visibleModules());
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
  const hidden = new Set(activeBoard.view?.hiddenModuleIds ?? []);
  const allowed = module => pathTo(module.id).every(ancestor => !hidden.has(ancestor.id));
  if (mode === 'full') return data.modules.filter(allowed);
  if (mode === 'single') {
    const root = byId(selectedId);
    if (!root || !allowed(root)) return childrenOf(null).filter(allowed);
    const children = childrenOf(root.id).filter(allowed);
    const rootSize = nodeSize(root.id);
    const rowWidth = children.reduce((width, child) => width + nodeSize(child.id).width, 0) +
      Math.max(0, children.length - 1) * 38;
    const width = Math.max(720, rowWidth + 80, rootSize.width + 80);
    let left = (width - rowWidth) / 2;
    return [
      { ...root, x: (width - rootSize.width) / 2, y: children.length ? 128 : (475 - rootSize.height) / 2 },
      ...children.map(child => {
        const placed = { ...child, x: left, y: 237 + rootSize.height };
        left += nodeSize(child.id).width + 38;
        return placed;
      })
    ];
  }
  const highlightedPaths = new Set();
  for (const id of highlight?.participants ?? []) {
    for (const module of pathTo(id)) highlightedPaths.add(module.id);
  }
  return data.modules.filter(module => allowed(module) && (highlightedPaths.has(module.id) ||
    pathTo(module.id).slice(0, -1).every(ancestor => expandedIds.has(ancestor.id))));
}

function toggleBranch(id, selection = { id: selectedId, tab, contractId }) {
  if (mode !== 'expandable' || !childrenOf(id).length) return;
  const opening = !expandedIds.has(id);
  if (!opening) {
    for (const branchId of expandedIds) {
      if (pathTo(branchId).some(module => module.id === id)) expandedIds.delete(branchId);
    }
  } else {
    expandedIds.add(id);
  }
  const visible = new Set(visibleModules().map(module => module.id));
  selectedId = visible.has(selection.id) ? selection.id : id;
  tab = selectedId === selection.id ? selection.tab : 'readme';
  contractId = selectedId === selection.id ? selection.contractId : null;
  save();
  render(opening, { collapse: !opening });
}

function view() {
  $('#scene').style.transform = 'translate(' + pan.x + 'px, ' + pan.y + 'px) scale(' + scale + ')';
  $('#zoom-fit').textContent = Math.round(scale * 100) + '%';
}

function fit() {
  const items = visibleModules().map(module => ({ ...module, ...nodeSize(module.id) }));
  if (mode !== 'single') {
    for (const item of data.images) items.push({ ...item, width: 160, height: 120 });
  } else {
    for (const label of $('#labels').children) {
      items.push({ x: parseFloat(label.style.left) - label.offsetWidth / 2, y: parseFloat(label.style.top),
        width: label.offsetWidth, height: label.offsetHeight + 20 });
    }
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
  }
  $('#edges').append(edge);
  return edge;
}

function positionDom(selector, items) {
  for (const element of $(selector).children) {
    const item = items.get(element.dataset.id);
    if (!item) continue;
    element.style.left = item.x + 'px';
    element.style.top = item.y + 'px';
  }
}

function renderEdges(modules, entering = new Map(), highlight = scenarioHighlight()) {
  const edges = $('#edges');
  edges.replaceChildren();
  const visible = new Map(modules.map(module => [module.id, module]));
  const selected = byId(selectedId);
  const ownContracts = selected ? contractCards(selected) : [];
  const shown = highlight ? data.contracts.filter(contract => highlight.steps.has(contract.id)) :
    mode === 'expandable' && activeBoard.view?.showAllContracts ? data.contracts : ownContracts;
  const representative = id => {
    for (let module = byId(id); module; module = byId(module.parentId)) {
      if (visible.has(module.id)) return visible.get(module.id);
    }
  };
  const peers = new Set();
  if (selected && !highlight) {
    for (const contract of ownContracts) {
      const sourceInside = pathTo(contract.sourceId).some(module => module.id === selected.id);
      const targetInside = pathTo(contract.targetId).some(module => module.id === selected.id);
      if (sourceInside !== targetInside) {
        const peer = representative(sourceInside ? contract.targetId : contract.sourceId);
        if (peer && peer.id !== selected.id) peers.add(peer.id);
      } else {
        for (const endpoint of [contract.sourceId, contract.targetId]) {
          const peer = representative(endpoint);
          if (peer && peer.id !== selected.id) peers.add(peer.id);
        }
      }
    }
  }
  for (const node of $('#nodes').children) node.classList.toggle('contract-peer', peers.has(node.dataset.id));
  const labels = $('#labels');
  labels.replaceChildren();
  for (const module of modules) {
    const parent = visible.get(module.parentId);
    if (!parent) continue;
    const x1 = parent.x + nodeSize(parent.id).width / 2;
    const y1 = parent.y + nodeSize(parent.id).height;
    const x2 = module.x + nodeSize(module.id).width / 2;
    const y2 = module.y;
    const depth = mode === 'single' ? Math.min((y2 - y1) * .85, 24 + Math.abs(x2 - x1) * .17) : (y2 - y1) / 2;
    const edge = drawEdge('M ' + x1 + ' ' + y1 + ' C ' + x1 + ' ' + (y1 + depth) + ' ' + x2 + ' ' + (y2 - depth) + ' ' + x2 + ' ' + y2, '#a08adf', parent.id, module.id);
    if (isPart(module)) edge.classList.add('part-edge');
    if (highlight) edge.classList.add('scenario-dim');
    if (entering.has(module.id)) revealConnection(edge, entering.get(module.id));
  }
  const pairs = new Map();
  for (const contract of shown) {
    const source = representative(contract.sourceId);
    const target = representative(contract.targetId);
    if (!source || !target || source.id === target.id) continue;
    const key = contractPair(source.id, target.id);
    if (!pairs.has(key)) {
      const endpoints = [source, target].sort((a, b) => a.x - b.x || a.y - b.y || a.id.localeCompare(b.id));
      pairs.set(key, { endpoints, contracts: [] });
    }
    pairs.get(key).contracts.push(contract);
  }
  const split = activeBoard.view?.splitContracts?.[mode];
  for (const { endpoints: [source, target], contracts } of pairs.values()) {
    const groups = split ? contracts.map(contract => [contract]) : [contracts];
    groups.forEach((items, order) => {
      const bend = order === 0 ? 0 : (order % 2 ? 1 : -1) * Math.ceil(order / 2) * 42;
      const sourceSize = nodeSize(source.id);
      const targetSize = nodeSize(target.id);
      const below = mode === 'single' && source.y === target.y;
      const x1 = source.x + sourceSize.width * (below ? .5 : 1);
      const y1 = source.y + sourceSize.height * (below ? 1 : .5);
      const x2 = target.x + (below ? targetSize.width / 2 : 0);
      const y2 = target.y + targetSize.height * (below ? 1 : .5);
      const xMid = (x1 + x2) / 2;
      const depth = below ? Math.min(205, 48 + Math.abs(x2 - x1) * .21) + order * 28 : bend;
      const edge = drawEdge('M ' + x1 + ' ' + y1 + ' C ' + (below ? x1 : xMid) + ' ' + (y1 + depth) +
        ' ' + (below ? x2 : xMid) + ' ' + (y2 + depth) + ' ' + x2 + ' ' + y2, '#438e82', source.id, target.id, true);
      const label = document.createElement('button');
      label.className = 'edge-label';
      label.textContent = items.length === 1 ? items[0].name : contractCount(items.length);
      label.insertAdjacentHTML('beforeend', taskBadges('contract', items.map(item => item.id)));
      label.title = items.map(contract => contract.name).join('\n');
      label.dataset.action = items.length === 1 ? 'open-contract' : 'open-contract-group';
      label.dataset.id = items[0].id;
      label.dataset.contractIds = JSON.stringify(items.map(item => item.id));
      label.dataset.sourceId = source.id;
      label.dataset.targetId = target.id;
      label.style.left = xMid + 'px';
      label.style.top = ((y1 + y2) / 2 + depth * .75) + 'px';
      if (highlight) {
        const stepNumbers = items.flatMap(item => highlight.steps.get(item.id) ?? []).sort((a, b) => a - b);
        edge.classList.add('scenario-link');
        label.classList.add('scenario-link');
        if (stepNumbers.length) {
          const numbers = document.createElement('span');
          numbers.className = 'step-numbers';
          numbers.textContent = stepNumbers.join(', ');
          numbers.title = t('Шаги') + ' ' + numbers.textContent;
          label.setAttribute('aria-label', label.textContent + ' · ' + numbers.title);
          label.prepend(numbers);
        }
      }
      labels.append(label);
      if (entering.has(source.id) || entering.has(target.id)) {
        const delay = Math.max(entering.get(source.id) ?? 0, entering.get(target.id) ?? 0);
        revealConnection(edge, delay);
        revealConnection(label, delay);
      }
    });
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
      node, parentId: parent.id, x: module.x + element.offsetWidth / 2, y: module.y + element.offsetHeight / 2,
      depth: pathTo(module.id).length,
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

function playCollapse(snapshot, keepView) {
  const layer = document.createElement('div');
  layer.className = 'closing';
  const edges = document.createElementNS(svgNS, 'svg');
  edges.classList.add('edges');
  edges.append(...snapshot.edges);
  layer.append(edges, ...snapshot.labels, ...snapshot.nodes.map(item => item.node));
  $('#closing').append(layer);
  const deepest = Math.max(...snapshot.nodes.map(item => item.depth));
  const animations = [
    ...snapshot.nodes.map(item => {
      const parent = byId(item.parentId);
      const size = nodeSize(parent.id);
      return retractModule(item.node, parent.x + size.width / 2 - item.x, parent.y + size.height / 2 - item.y,
        Math.min(3, deepest - item.depth) * 55);
    }),
    ...[...snapshot.edges, ...snapshot.labels].map(hideConnection)
  ];
  Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
    if (!layer.isConnected) return;
    layer.remove();
    if (fitted && !keepView) fit();
  });
}

function renderBoard(animateBranches = false, { collapse = false, placement, keepView = false } = {}) {
  const highlight = scenarioHighlight();
  let modules = visibleModules(highlight);
  let visible = new Map(modules.map(module => [module.id, module]));
  const nodes = $('#nodes');
  const snapshot = collapse && motionEnabled() ? captureCollapse(visible) : null;
  const closing = $('#closing');
  for (const animation of closing.getAnimations({ subtree: true })) animation.cancel();
  closing.replaceChildren();
  const existing = new Set([...nodes.children].map(node => node.dataset.id));
  nodes.innerHTML = modules.map(module => {
    const hiddenChildren = mode === 'expandable' ? childrenOf(module.id).filter(child => !visible.has(child.id)).length : 0;
    const marked = highlight ? (highlight.participants.has(module.id) ? ' scenario-participant' : ' scenario-dim') : '';
    return '<button class="node ' + moduleIcon(module) + ' ' + (module.id === selectedId ? 'selected' : '') +
      marked + '" data-action="node" data-id="' + escape(module.id) + '" aria-pressed="' + (module.id === selectedId) + '"' +
      (mode === 'expandable' && childrenOf(module.id).length ? ' aria-expanded="' + expandedIds.has(module.id) + '"' : '') + '>' +
      '<span class="node-icon">' + icon(moduleIcon(module)) + '</span><span class="node-text"><span class="node-type">' +
      moduleType(module) + '</span><span class="node-name">' + escape(module.name) + '</span></span>' +
      (hiddenChildren ? '<span class="node-count" title="' + t('Скрытые подмодули') + '">+' + hiddenChildren + '</span>' : '') +
      taskBadges('module', [module.id]) + '</button>';
  }).join('');
  for (const node of nodes.children) {
    nodeSizes.set(node.dataset.id, { width: node.offsetWidth, height: node.offsetHeight });
  }
  if (placement) {
    const module = byId(placement.id);
    const size = nodeSize(module.id);
    module.x = clampCoordinate(placement.x - size.width / 2);
    module.y = clampCoordinate(placement.y - size.height / 2);
  }
  if (mode === 'single' || placement) {
    modules = visibleModules(highlight);
    visible = new Map(modules.map(module => [module.id, module]));
  }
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
      const parentSize = nodeSize(parent.id);
      const size = nodeSize(module.id);
      emergeModule(node, parent.x - module.x + (parentSize.width - size.width) / 2,
        parent.y - module.y + (parentSize.height - size.height) / 2, delay);
    }
  }
  renderEdges(modules, entering, highlight);
  if (snapshot?.nodes.length) playCollapse(snapshot, keepView);
  else if (fitted && !keepView) fit();
}

function renderTree() {
  const collapsed = new Set(activeBoard.view?.collapsedTreeIds ?? []);
  const hidden = new Set(activeBoard.view?.hiddenModuleIds ?? []);
  function branch(parentId, parentHidden = false) {
    return childrenOf(parentId).map(module => {
      const id = escape(module.id);
      const name = escape(module.name);
      const hasChildren = childrenOf(module.id).length > 0;
      const isCollapsed = collapsed.has(module.id);
      const isHidden = parentHidden || hidden.has(module.id);
      const toggleLabel = t(isCollapsed ? 'Раскрыть в списке' : 'Свернуть в списке') + ' · ' + name;
      const toggle = hasChildren ? '<button class="tree-toggle" type="button" data-action="toggle-tree" data-id="' + id +
        '" aria-expanded="' + !isCollapsed + '" aria-label="' + toggleLabel + '" title="' + toggleLabel + '">' +
        (isCollapsed ? '▸' : '▾') + '</button>' : '<span class="tree-toggle-spacer"></span>';
      return '<div class="tree-row">' + toggle + '<button class="tree-item ' +
        (module.id === selectedId ? 'active ' : '') + (isHidden ? 'tree-hidden' : '') +
        '" draggable="true" data-action="select" data-id="' + id + '" title="' + name +
        (isHidden ? ' · ' + t('Скрыт на схеме') : '') + '">' + icon(moduleIcon(module)) + '<span>' + name +
        '</span></button></div>' + (hasChildren && !isCollapsed
          ? '<div class="tree-branch">' + branch(module.id, isHidden) + '</div>' : '');
    }).join('');
  }
  $('#tree').innerHTML = branch(null);
}

function toggleTree(id) {
  const collapsed = new Set(activeBoard.view?.collapsedTreeIds ?? []);
  if (collapsed.has(id)) collapsed.delete(id);
  else collapsed.add(id);
  (activeBoard.view ??= {}).collapsedTreeIds = [...collapsed];
  save();
  renderTree();
  [...$('#tree').querySelectorAll('.tree-toggle')].find(button => button.dataset.id === id)?.focus({ preventScroll: true });
}

function reorderTree(id, targetId, after) {
  const module = byId(id);
  const target = byId(targetId);
  if (!module || !target || module === target || module.parentId !== target.parentId) return;
  const siblings = childrenOf(module.parentId);
  const reordered = siblings.filter(item => item !== module);
  reordered.splice(reordered.indexOf(target) + Number(after), 0, module);
  if (siblings.every((item, index) => item === reordered[index])) return;
  let index = 0;
  data.modules = data.modules.map(item => item.parentId === module.parentId ? reordered[index++] : item);
  save();
  renderTree();
  if (mode === 'single') renderBoard(false, { keepView: true });
  [...$('#tree').querySelectorAll('.tree-item')].find(button => button.dataset.id === id)?.focus({ preventScroll: true });
}

function setModuleVisibility(id, shown) {
  if (!byId(id)) return;
  const hidden = new Set(activeBoard.view?.hiddenModuleIds ?? []);
  if (shown) {
    for (const module of pathTo(id)) {
      hidden.delete(module.id);
      if (mode === 'expandable' && module.id !== id) expandedIds.add(module.id);
    }
  } else {
    hidden.add(id);
    if (pathTo(selectedId).some(module => module.id === id)) {
      selectedId = null;
      contractId = null;
      if (tab === 'contracts') tab = 'readme';
    }
  }
  (activeBoard.view ??= {}).hiddenModuleIds = [...hidden];
  save();
  render(shown, { collapse: !shown, keepView: true });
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

function taskBadges(kind, ids) {
  const contracts = kind === 'contract' ? ids.map(contractById) : [];
  const tasks = (data.tasks ?? []).filter(task => kind === 'module' ? task.moduleIds.some(id => ids.includes(id)) :
    task.contractIds.some(id => ids.includes(id)) || (task.type === 'contract' && contracts.some(contract =>
      task.moduleIds.includes(contract?.sourceId) && task.moduleIds.includes(contract?.targetId))));
  const groups = new Map();
  for (const task of tasks) {
    if (!groups.has(task.status)) groups.set(task.status, []);
    groups.get(task.status).push(task.title);
  }
  return groups.size ? '<span class="task-statuses">' + [...groups].map(([status, titles]) =>
    '<span class="task-pill" data-status="' + escape(status) + '" title="' + escape(titles.join('\n')) + '">' +
    t(taskStates[status]) + (titles.length > 1 ? ' · ' + titles.length : '') + '</span>').join('') + '</span>' : '';
}

function taskGuard(moduleIds, contractIds) {
  const tasks = (data.tasks ?? []).filter(task => task.moduleIds.some(id => moduleIds.includes(id)) ||
    task.contractIds.some(id => contractIds.includes(id)));
  if (!tasks.length) return false;
  openDialog(t('Объект привязан к задачам'), '<p>' + t('Обновите привязки в канбане перед удалением.') + '</p><ul>' +
    tasks.map(task => '<li>' + escape(task.title) + '</li>').join('') + '</ul>',
    '<button type="button" class="button" data-action="close">' + t('Закрыть') + '</button>');
  return true;
}

function scenarioLinks(items) {
  return items.map(scenario => actionButton(escape(scenario.name), 'open-scenario', scenario.id, 'scenario-reference')).join('');
}

const contractPair = (a, b) => JSON.stringify([a, b].sort());
function contractCount(count) {
  if (document.documentElement.lang === 'en') return count + (count === 1 ? ' contract' : ' contracts');
  const last = count % 10;
  const suffix = count % 100 >= 11 && count % 100 <= 14 ? 'контрактов' :
    last === 1 ? 'контракт' : last >= 2 && last <= 4 ? 'контракта' : 'контрактов';
  return count + ' ' + suffix;
}

function contractTypeName(contract) {
  return contract.templateName || t(templates[contract.type].name);
}

function contractGroupInfo(module, contract) {
  const a = byId(contract.sourceId);
  const b = byId(contract.targetId);
  const contains = endpoint => pathTo(endpoint.id).some(item => item.id === module.id);
  const aInside = contains(a);
  const bInside = contains(b);
  const peer = a.id === module.id ? b : b.id === module.id ? a : aInside !== bInside ? (aInside ? b : a) : null;
  return peer ? { key: 'peer:' + peer.id, name: peer.name } :
    { key: contractPair(a.id, b.id), name: a.name + ' · ' + b.name };
}

function contractGroups(module, contracts) {
  const groups = new Map();
  for (const contract of contracts) {
    const { key, name } = contractGroupInfo(module, contract);
    if (!groups.has(key)) groups.set(key, { name, items: [] });
    groups.get(key).items.push(contract);
  }
  return [...groups].map(([key, { name, items }]) => {
    if (!knownContractGroups.has(key)) {
      knownContractGroups.add(key);
      openContractGroups.add(key);
    }
    return '<details class="contract-group" data-pair="' + escape(key) + '"' +
      (openContractGroups.has(key) ? ' open' : '') + '><summary>' + escape(name) +
      ' <small>' + contractCount(items.length) + '</small></summary>' + items.map(contract =>
      actionButton('<span class="contract-tag">' + escape(contractTypeName(contract)) +
        '</span><strong>' + escape(contract.name) + '</strong>' + taskBadges('contract', [contract.id]),
      'open-contract', contract.id, 'contract-card')).join('') + '</details>';
  }).join('');
}

function openContractGroup(button) {
  const items = JSON.parse(button.dataset.contractIds).map(contractById).filter(Boolean);
  if (!items.length) return;
  const current = byId(selectedId);
  const keep = current && items.every(item => contractCards(current).includes(item));
  const module = keep ? current : byId(button.dataset.sourceId || items[0].sourceId);
  for (const contract of items) {
    const { key } = contractGroupInfo(module, contract);
    knownContractGroups.add(key);
    openContractGroups.add(key);
  }
  select(module.id, 'contracts', null, !keep);
  const groups = [...$('#inspector').querySelectorAll('details[data-pair]')];
  const first = groups.find(group => group.dataset.pair === contractGroupInfo(module, items[0]).key);
  first?.querySelector('summary').focus();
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
    return '<li><div class="readme-content">' + renderReadme(step.description, step.media) + '</div>' + (contract ? actionButton(
      icon('link') + escape(contract.name), 'open-contract', contract.id, 'scenario-reference'
    ) : '') + '</li>';
  }).join('');
  inspector.innerHTML = '<div class="section-heading">' + actionButton(t('← Все сценарии'), 'scenario-list') +
    actionButton(icon('edit') + t('Править'), 'edit-scenario', scenario.id) + '</div><div class="detail">' +
    '<h2 class="detail-heading">' + escape(scenario.name) + '</h2>' +
    (scenario.description ? '<div class="readme-content">' + renderReadme(scenario.description, scenario.media) + '</div>' : '') +
    '<ol class="scenario-steps">' + steps + '</ol></div>';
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
  const part = isPart(module);
  const current = contracts.find(contract => contract.id === contractId);
  const path = pathTo(module.id).map(item => actionButton(escape(item.name), 'select', item.id, '')).join('<span>/</span>');
  let detail = '';
  if (tab === 'readme') {
    const children = childrenOf(module.id);
    const childList = (label, items) => items.length ? '<h3>' + t(label) + '</h3>' +
      items.map(child => actionButton(escape(child.name), 'select', child.id, 'tree-item')).join('') : '';
    detail = '<div class="document-actions">' +
      actionButton(icon('expand') + t('Развернуть README'), 'read-readme', module.id) + '</div><div class="readme-content">' +
      (module.description.trim() ? renderReadme(module.description, module.readmeImages) : '<p>' + t('Описание пока пустое.') + '</p>') + '</div>' +
      (part ? '' : '<h3>' + t('Отдел') + '</h3><p>' + escape(moduleDepartment(module) || t('Без отдела')) + '</p>' +
      childList('Подмодули', children.filter(child => !isPart(child))) + childList('Части', children.filter(isPart)) +
      '<div class="subactions">' + actionButton(icon('plus') + t('Подмодуль'), 'new-sub', module.id) +
      actionButton(icon('plus') + t('Часть'), 'new-part', module.id) + '</div>');
  } else if (current) {
    const usages = scenariosUsing(data, new Set([current.id]));
    const next = contractSuccessors(current).map(contractById).filter(Boolean);
    const previous = data.contracts.filter(item => contractSuccessors(item).includes(current.id));
    const chainLinks = (label, items) => items.length ? '<h3>' + t(label) + '</h3><div class="scenario-references">' +
      items.map(item => actionButton(icon('link') + escape(item.name), 'open-contract', item.id, 'scenario-reference')).join('') + '</div>' : '';
    detail = '<div class="section-heading">' + actionButton(t('← Все контракты'), 'contracts', module.id) +
      '<div class="inline-actions">' + actionButton(icon('edit') + t('Править'), 'edit-contract', current.id) +
      actionButton(t('Удалить'), 'delete-contract', current.id) + '</div></div><div class="contract-tag">' +
      escape(contractTypeName(current)) + ' · ' + escape(t(current.status)) + (current.version ? ' · v' + escape(current.version) : '') +
      '</div><h3>' + escape(current.name) + '</h3><p>' + escape(byId(current.sourceId).name) + ' · ' + escape(byId(current.targetId).name) +
      '</p><div class="document-actions">' + actionButton(icon('expand') + t('Развернуть текст контракта'), 'read-contract', current.id) +
      '</div><div class="readme-content contract-markdown">' + renderReadme(current.body, current.media) +
      '</div>' + chainLinks('Предыдущие в цепочках', previous) + chainLinks('Следующие в цепочках', next) +
      '<h3>' + t('Используется в') + '</h3>' +
      (usages.length ? '<div class="scenario-references">' + scenarioLinks(usages) + '</div>' :
        '<p>' + t('На доске пока нет сценариев с этим контрактом.') + '</p>');
  } else {
    detail = '<div class="section-heading"><h3>' + t(part ? 'Связи части' : 'Связи модуля') + '</h3>' +
      actionButton(icon('plus') + t('Контракт'), 'new-contract', module.id) + '</div>' +
      (contracts.length ? contractGroups(module, contracts) :
      '<p>' + t(part ? 'Здесь появятся контракты части.' : 'Здесь появятся контракты модуля и его дочерних элементов.') + '</p>');
  }
  const editLabel = t(part ? 'Изменить часть' : 'Изменить модуль');
  inspector.innerHTML = '<div class="inspector-path"><span>/</span>' + path + '</div>' +
    '<div class="inspector-header"><div class="inspector-icon ' + moduleIcon(module) + '">' + icon(moduleIcon(module)) +
    '</div><div><p>' + moduleType(module) + '</p><h2>' + escape(module.name) + '</h2></div>' +
    '<button class="icon-button" title="' + editLabel + '" aria-label="' + editLabel + '" data-action="edit-module" data-id="' +
    escape(module.id) + '">' + icon('edit') + '</button></div><div class="tabs">' +
    '<button data-action="readme" aria-pressed="' + (tab === 'readme') + '">README.md</button>' +
    '<button data-action="contracts" aria-pressed="' + (tab === 'contracts') + '">' + t('Контракты') + ' (' + contracts.length +
    ')</button></div><div class="detail">' + detail + '</div>';
}

function render(animateBranches = false, options) {
  const roots = childrenOf(null).length;
  const parts = data.modules.filter(isPart).length;
  $('#board-picker').innerHTML = optionsHtml(workspace.boards.map(item => [item.id, item.board.title]), activeBoard.id);
  $('#board-title').textContent = data.title;
  $('#board-summary').textContent = t('Сервисы') + ': ' + roots + ' · ' + t('Подмодули') + ': ' + (data.modules.length - roots - parts) +
    (parts ? ' · ' + t('Части') + ': ' + parts : '') + ' · ' + t('Контракты') + ': ' + data.contracts.length;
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
    expandable: t('Ctrl + клик раскрывает или сворачивает подмодули'),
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

const dialogHistory = [];

function openDialog(title, body, footer = '', onSubmit, { resetHistory = false } = {}) {
  closePopup();
  const content = $('#dialog-content');
  if (resetHistory || !dialog.open) dialogHistory.length = 0;
  else if (content.firstElementChild) dialogHistory.push({
    form: content.firstElementChild, classes: dialog.className, focus: document.activeElement, scroll: dialog.scrollTop
  });
  dialog.classList.remove('readme-dialog', 'fullscreen-dialog', 'reader-dialog');
  content.innerHTML = '<form><div class="dialog-head"><h2 id="dialog-title">' + title +
    '</h2><button class="icon-button" type="button" data-action="close" aria-label="' + t('Закрыть') + '">' +
    icon('close') + '</button></div><div class="dialog-main">' + body + '</div>' +
    (footer ? '<div class="dialog-foot">' + footer + '</div>' : '') + '</form>';
  dialog.setAttribute('aria-labelledby', 'dialog-title');
  const form = dialog.querySelector('form');
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (onSubmit?.(form, new FormData(form)) !== false && form.isConnected) closeDialog();
  });
  if (!dialog.open) dialog.showModal();
  else {
    dialog.scrollTop = 0;
    (form.querySelector('[autofocus]') ?? form.querySelector('.dialog-main input:not([hidden]), .dialog-main select, .dialog-main textarea') ??
      form.querySelector('.dialog-head button'))?.focus({ preventScroll: true });
  }
  return form;
}

function closeDialog() {
  dialogHistory.length = 0;
  dialog.close();
}

function returnToDialog() {
  const previous = dialogHistory.pop();
  if (!previous) return closeDialog();
  $('#dialog-content').replaceChildren(previous.form);
  dialog.className = previous.classes;
  dialog.scrollTop = previous.scroll;
  (previous.form.contains(previous.focus) ? previous.focus : previous.form.querySelector('.dialog-head button'))?.focus({ preventScroll: true });
}

dialog.addEventListener('close', () => {
  if (dialog.open) return;
  dialogHistory.length = 0;
  $('#dialog-content').replaceChildren();
});

function outsideDialog(event) {
  const rect = dialog.getBoundingClientRect();
  return event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right ||
    event.clientY < rect.top || event.clientY > rect.bottom);
}

let pointerStartedOutside = false;
dialog.addEventListener('pointerdown', event => { pointerStartedOutside = event.button === 0 && outsideDialog(event); });
dialog.addEventListener('click', event => {
  if (pointerStartedOutside && outsideDialog(event)) closeDialog();
  pointerStartedOutside = false;
});

function submitButtons() {
  return '<button type="button" class="button" data-action="cancel-dialog">' + t('Отмена') + '</button>' +
    '<button class="button primary" type="submit">' + t('Сохранить') + '</button>';
}

function readFullscreen(title, source, media) {
  const content = source?.trim() ? renderReadme(source, media) : '<p>' + t('Описание пока пустое.') + '</p>';
  openDialog(escape(title), '<article class="readme-content document-reader">' + content + '</article>',
    dialog.open ? actionButton(t('Назад'), 'cancel-dialog') : '');
  dialog.classList.add('fullscreen-dialog', 'reader-dialog');
}

function readmeEditor(source, { label = 'README.md', name = 'description', id = 'module-description', required = false } = {}) {
  const control = (view, caption) => '<button class="button mini-button" type="button" data-editor-view="' +
    view + '">' + t(caption) + '</button>';
  return '<div class="readme-editor"><div class="editor-focus-bar" hidden>' + control('source', 'Редактор') +
    control('preview', 'Предпросмотр') + control('exit', 'Выйти из полноэкранного режима') + '</div>' +
    '<div class="readme-tools" aria-label="' + t('Форматирование README') + '">' +
    '<button class="button mini-button" type="button" data-format="heading">' + t('Заголовок') + '</button>' +
    '<button class="button mini-button" type="button" data-format="bold"><strong>' + t('Жирный') + '</strong></button>' +
    '<button class="button mini-button" type="button" data-format="list">' + t('Список') + '</button>' +
    '<button class="button mini-button" type="button" data-format="code">' + t('Код') + '</button>' +
    '<button class="button mini-button" type="button" data-format="quote">' + t('Цитировать') + '</button>' +
    '<button class="button mini-button" type="button" data-format="image">' + icon('picture') + t('Изображение или видео') + '</button>' +
    '<input type="file" ' + (id === 'module-description' ? 'id="readme-image-file" ' : '') +
    'accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/ogg" multiple hidden></div>' +
    '<div class="readme-columns"><div class="readme-source form-field"><div class="editor-pane-head"><span>' + label +
    '</span>' + control('source', 'Развернуть редактор') + '</div><div class="editor-source-input">' +
    '<div class="editor-line-numbers" aria-hidden="true"><div></div></div><textarea aria-label="' + escape(label) +
    '" name="' + name + '" ' + (id ? 'id="' + id + '" ' : '') + (required ? 'required' : '') + '>' + escape(source) + '</textarea></div></div>' +
    '<div class="readme-preview"><div class="editor-pane-head"><span>' + t('Предпросмотр') + '</span>' +
    control('preview', 'Развернуть предпросмотр') + '</div>' +
    '<div class="readme-content" aria-label="' + t('Предпросмотр') + '"></div></div></div>' +
    '<p class="readme-hint">' + t('Добавьте файл, перетащите его или вставьте прямую ссылку на видео как изображение Markdown.') + '</p></div>';
}

function quoteSource(kind, id) {
  if (kind === 'readme') {
    const module = byId(id);
    if (module) return { title: module.name + ' · README.md', text: module.description, media: module.readmeImages };
  } else {
    const contract = contractById(id);
    if (contract) return { title: contract.name, text: contract.body, media: contract.media };
  }
}

function chooseQuote(insert, media) {
  const entries = [
    ...data.contracts.map(item => ({ kind: 'contract', id: item.id, label: t('Контракт') + ' · ' + item.name })),
    ...data.modules.map(item => ({ kind: 'readme', id: item.id, label: 'README.md · ' + pathTo(item.id).map(node => node.name).join(' / ') }))
  ];
  if (!entries.length) return showToast(t('Добавьте модуль или контракт, чтобы вставить цитату.'));
  const options = entries.map((item, index) => [String(index), item.label]);
  function selected(form) {
    const entry = entries[Number(form.elements.quoteSource.value)];
    return [entry, quoteSource(entry.kind, entry.id)];
  }
  const form = openDialog(t('Вставить цитату'),
    combo(t('Источник цитаты'), 'quoteSource', options, '0') +
    textarea(t('Фрагмент цитаты'), 'quoteText', '') +
    '<p>' + t('Оставьте нужный фрагмент. Ссылка на оригинал добавится автоматически.') + '</p>',
    actionButton(t('Отмена'), 'cancel-dialog') + '<button type="submit" class="button primary">' + t('Вставить') + '</button>',
    (form, values) => {
      const [entry, source] = selected(form);
      if (!source) return false;
      let fragment = values.get('quoteText').trim();
      for (const item of source.media ?? []) {
        const reference = '](attachment:' + item.id + ')';
        if (!fragment.includes(reference)) continue;
        const existing = media.find(other => other.id === item.id);
        if (existing?.data === item.data && existing.mime === item.mime) continue;
        const copy = existing ? { ...item, id: crypto.randomUUID() } : item;
        media.push(copy);
        fragment = fragment.replaceAll(reference, '](attachment:' + copy.id + ')');
      }
      const title = source.title.replace(/[\\[\]*_~!\x60<>]/g, '\\$&').replace(/[\r\n]+/g, ' ');
      const link = '[' + title + '](' + documentReference(entry.kind, entry.id) + ')';
      const lines = fragment ? fragment.split('\n').map(line => '> ' + line).join('\n') + '\n>\n' : '';
      returnToDialog();
      insert('\n\n' + lines + '> — ' + link + '\n\n');
      return false;
    });
  const update = () => { form.elements.quoteText.value = selected(form)[1]?.text ?? ''; };
  form.elements.quoteSource.addEventListener('change', update);
  update();
}

const editorExit = new WeakMap();

dialog.addEventListener('cancel', event => {
  const editor = dialog.querySelector('.readme-editor[data-fullscreen]');
  if (editor) {
    event.preventDefault();
    editorExit.get(editor)?.();
  } else if (dialog.classList.contains('reader-dialog') && dialogHistory.length) {
    event.preventDefault();
    returnToDialog();
  }
});

function bindReadmeEditor(editor, images) {
  const form = editor.closest('form');
  const input = editor.querySelector('textarea');
  const preview = editor.querySelector('.readme-content');
  const picker = editor.querySelector('input[type="file"]');
  const submit = form.querySelector('button[type="submit"]');
  const focusBar = editor.querySelector('.editor-focus-bar');
  const lineNumbers = editor.querySelector('.editor-line-numbers > div');
  const scrollNumbers = () => { lineNumbers.style.transform = 'translateY(' + -input.scrollTop + 'px)'; };
  const updateNumbers = () => {
    if (editor.dataset.fullscreen !== 'source') return;
    const count = input.value.split('\n').length;
    if (lineNumbers.dataset.count !== String(count)) {
      lineNumbers.textContent = Array.from({ length: count }, (_, index) => index + 1).join('\n');
      lineNumbers.dataset.count = count;
    }
    scrollNumbers();
  };
  input.addEventListener('scroll', scrollNumbers);
  let fullscreenOrigin;
  let fullscreenScroll;
  editorExit.set(editor, () => {
    delete editor.dataset.fullscreen;
    preview.removeAttribute('tabindex');
    focusBar.hidden = true;
    form.classList.remove('focused-editor-form');
    dialog.classList.remove('fullscreen-dialog');
    dialog.scrollTop = fullscreenScroll;
    fullscreenOrigin?.focus({ preventScroll: true });
  });
  form.addEventListener('invalid', () => {
    if (editor.dataset.fullscreen) editorExit.get(editor)();
  }, true);
  editor.addEventListener('click', event => {
    const control = event.target.closest('[data-editor-view]');
    if (!control) return;
    const view = control.dataset.editorView;
    if (view === 'exit') return editorExit.get(editor)();
    if (!editor.dataset.fullscreen) {
      fullscreenOrigin = control;
      fullscreenScroll = dialog.scrollTop;
    }
    editor.dataset.fullscreen = view;
    focusBar.hidden = false;
    for (const button of focusBar.querySelectorAll('[data-editor-view]:not([data-editor-view="exit"])')) {
      button.setAttribute('aria-pressed', String(button.dataset.editorView === view));
    }
    form.classList.add('focused-editor-form');
    dialog.classList.add('fullscreen-dialog');
    dialog.scrollTop = 0;
    if (view === 'source') {
      updateNumbers();
      input.focus({ preventScroll: true });
    }
    else {
      preview.tabIndex = 0;
      preview.focus({ preventScroll: true });
    }
  });
  const refresh = () => {
    updateNumbers();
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
    form.dataset.pendingMedia = Number(form.dataset.pendingMedia || 0) + 1;
    submit.disabled = true;
    try {
      const loaded = await Promise.allSettled(files.map(file => readImage(file, true)));
      if (!editor.isConnected || !dialog.open) return;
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
      form.dataset.pendingMedia = Number(form.dataset.pendingMedia) - 1;
      submit.disabled = Number(form.dataset.pendingMedia) > 0;
    }
  }
  input.addEventListener('input', refresh);
  editor.querySelector('.readme-tools').addEventListener('mousedown', event => {
    if (event.target.closest('button')) event.preventDefault();
  });
  editor.querySelector('.readme-tools').addEventListener('click', event => {
    const format = event.target.closest('[data-format]')?.dataset.format;
    if (!format) return;
    if (format === 'image') return picker.click();
    const [start, end] = selection();
    if (format === 'quote') return chooseQuote(value => replace(value, [start, end]), images);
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
    const files = [...event.clipboardData.files].filter(file => supportedImages.has(file.type) || supportedVideos.has(file.type));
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
  return refresh;
}

function newModulePosition(parent, position) {
  if (position) return position;
  const siblings = childrenOf(parent?.id ?? null);
  const x = parent ? parent.x + siblings.length * 230 : 75 + (siblings.length % 2) * 393;
  const y = parent ? parent.y + 195 : 112 + Math.floor(siblings.length / 2) * 195;
  return { x, y };
}

function editModule(module, parentId, position, kind) {
  const part = isPart(module) || kind === 'part';
  const parent = byId(parentId ?? (part ? module?.parentId : undefined));
  if ((part && !parent) || isPart(parent)) return;
  const initialType = part ? 'part' : (module ? module.parentId : parent?.id) ? 'sub' : 'root';
  const types = [['root', t('Главный модуль')], ['sub', t('Подмодуль')], ['part', t('Часть')]];
  const validParent = candidate => candidate && !isPart(candidate) &&
    !pathTo(candidate.id).some(ancestor => ancestor.id === module.id);
  const parentOptions = module ? [['', t('Выберите модуль')], ...data.modules
    .filter(validParent)
    .map(candidate => [candidate.id, pathTo(candidate.id).map(ancestor => ancestor.name).join(' / ')])] : null;
  const title = part ? t(module ? 'Изменить часть' : 'Новая часть') :
    module ? t('Изменить модуль') : parent ? t('Новый подмодуль') : t('Новый главный модуль');
  const images = [...(module?.readmeImages ?? [])];
  const departments = workspaceDepartments();
  const savedAssignment = '@saved';
  const assignment = module ?? parent;
  const departmentOptions = [['', t('Без отдела')], ...departments.map(department =>
    [department.id, departmentPath(departments, department.id)]
  ).sort((a, b) => a[1].localeCompare(b[1], document.documentElement.lang))];
  let selectedDepartment = assignment?.departmentId ?? '';
  if ((selectedDepartment || assignment?.owner) && !departments.some(department => department.id === selectedDepartment)) {
    selectedDepartment = savedAssignment;
    departmentOptions.push([savedAssignment, assignment.owner || t('Недоступный отдел')]);
  }
  const form = openDialog(title, (parent ? '<p>' + t('Родитель') + ': ' + escape(parent.name) + '</p>' : '') +
    '<div class="field-row">' + field(t('Название'), 'name', module?.name, 'required maxlength="90" autofocus') +
    (module ? combo(t('Тип блока'), 'blockType', types, initialType) : '') + '</div>' +
    (parentOptions ? '<div data-block-parent hidden>' +
      combo(t('Родитель'), 'blockParent', parentOptions, module.parentId ?? '') + '</div>' : '') +
    ((!part || module) ? '<div data-block-department' + (part ? ' hidden' : '') + '>' +
      combo(t('Отдел'), 'department', departmentOptions, selectedDepartment) + '</div>' : '') +
    readmeEditor(module?.description ?? ''),
    (module ? actionButton(t('Удалить'), 'delete-module', module.id, 'button danger') : '') + submitButtons(),
    (form, values) => {
      const name = values.get('name').trim();
      if (!name) return invalid(form.elements.name, t('Введите название модуля.'));
      const description = values.get('description').trimEnd();
      const readmeImages = images.filter(item => description.includes(attachmentPrefix + item.id));
      const type = module ? values.get('blockType') : initialType;
      const updatedParent = type === 'root' ? null : module ?
        values.get('blockParent') ?? module.parentId : parent?.id;
      if (module && type !== 'root' && !validParent(byId(updatedParent))) {
        return invalid(form.elements.blockParent, t('Выберите родительский модуль.'));
      }
      if (module && type === 'part' && !part &&
          (childrenOf(module.id).length || (data.tasks ?? []).some(task => task.moduleIds.includes(module.id)))) {
        return invalid(form.elements.blockType, t('Перед преобразованием в часть уберите дочерние элементы и привязки задач.'));
      }
      const selected = values.get('department');
      const departmentId = type === 'part' ? module?.departmentId :
        selected === savedAssignment ? assignment.departmentId : selected || undefined;
      const owner = type === 'part' ? module?.owner ?? '' :
        selected === savedAssignment ? assignment.owner : departmentPath(departments, departmentId);
      const fields = { name, departmentId, owner, description, readmeImages };
      if (module) {
        Object.assign(module, fields, { parentId: updatedParent, kind: type === 'part' ? 'part' : undefined });
        const selectedPath = pathTo(selectedId);
        if (mode === 'expandable' && selectedPath.some(node => node.id === module.id)) {
          for (const ancestor of selectedPath.slice(0, -1)) expandedIds.add(ancestor.id);
        }
        render();
      } else {
        const id = crypto.randomUUID();
        data.modules.push({ id, parentId: parent?.id ?? null, ...(part ? { kind: 'part' } : {}),
          ...newModulePosition(parent, position), ...fields });
        if (position) {
          if (mode === 'single') mode = 'expandable';
          fitted = false;
        }
        select(id, 'readme', null, true);
        render(false, position ? { placement: { id, ...position } } : undefined);
      }
      save();
      return true;
    });
  dialog.classList.add('readme-dialog');
  if (module) {
    const typeInput = form.elements.blockType;
    const parentGroup = form.querySelector('[data-block-parent]');
    const departmentGroup = form.querySelector('[data-block-department]');
    const updateFields = () => {
      if (parentGroup) {
        parentGroup.hidden = typeInput.value === 'root';
        form.elements.blockParent.required = !parentGroup.hidden;
        form.elements.blockParent.disabled = parentGroup.hidden;
      }
      departmentGroup.hidden = typeInput.value === 'part';
      form.elements.department.disabled = departmentGroup.hidden;
    };
    typeInput.addEventListener('change', updateFields);
    updateFields();
  }
  bindReadmeEditor(form.querySelector('.readme-editor'), images);
  return form;
}

function invalid(input, message) {
  input.setCustomValidity(message);
  input.reportValidity();
  input.addEventListener('input', () => input.setCustomValidity(''), { once: true });
  return false;
}

function contractTemplates() {
  return [
    ...Object.keys(templates).map(id => ({
      id, name: t(templates[id].name), description: t(templates[id].description), body: localTemplate(id)
    })),
    ...(workspace.contractTemplates ?? [])
  ];
}

const referencedMedia = (source, items) => items.filter(item => source.includes(attachmentPrefix + item.id));

function editContract(contract, sourceId, defaultType = 'http') {
  if (data.modules.length < 2) return showToast(t('Для контракта нужны два участника.'));
  const choices = contractTemplates();
  const type = contract?.templateId ?? contract?.type ?? defaultType;
  if (contract?.templateName && !choices.some(item => item.id === type)) {
    choices.push({ id: type, name: contract.templateName, body: contract.body });
  }
  const media = [...(contract?.media ?? [])];
  const participantOptions = [['', t('Выберите участника')], ...data.modules.map(node => [
    node.id, pathTo(node.id).map(item => item.name).join(' / ') + (isPart(node) ? ' · ' + t('Часть') : '')
  ])];
  const chainOptions = data.contracts.filter(item => item.id !== contract?.id);
  const next = new Set(contractSuccessors(contract));
  const previous = new Set(contract ? chainOptions.filter(item => contractSuccessors(item).includes(contract.id))
    .map(item => item.id) : []);
  function chainChoices(label, name, checked) {
    return '<fieldset class="chain-options"><legend>' + t(label) + '</legend><div class="chain-options-list">' +
      (chainOptions.map(item => '<label><input type="checkbox" name="' + name + '" value="' +
        escape(item.id) + '"' + (checked.has(item.id) ? ' checked' : '') + '><span>' + escape(item.name) +
        '<small>' + escape(byId(item.sourceId).name) + ' · ' + escape(byId(item.targetId).name) +
        '</small></span></label>').join('') || '<p>' + t('Других контрактов пока нет.') + '</p>') + '</div></fieldset>';
  }
  const form = openDialog(contract ? t('Изменить контракт') : t('Новый контракт'),
    field(t('Название контракта'), 'name', contract?.name, 'required maxlength="100" autofocus') +
    combo(t('Шаблон'), 'template', choices.map(item => [item.id, item.name]), type) +
    '<div class="field-row">' +
    combo(t('Участник 1'), 'sourceId', participantOptions, contract?.sourceId ?? sourceId ?? '', true) +
    combo(t('Участник 2'), 'targetId', participantOptions, contract?.targetId ?? '', true) + '</div>' +
    '<div class="field-row">' + field(t('Версия'), 'version', contract?.version ?? '1.0', 'maxlength="40"') +
    combo(t('Статус'), 'status', statuses.map(status => [status, t(status)]), contract?.status ?? statuses[0]) + '</div>' +
    '<div class="field-row">' + chainChoices('Предыдущие в цепочках', 'previousContractIds', previous) +
    chainChoices('Следующие в цепочках', 'nextContractIds', next) + '</div>' +
    readmeEditor(contract?.body ?? choices.find(item => item.id === type)?.body ?? '',
      { label: t('Содержание контракта'), name: 'body', id: 'contract-body-edit' }),
    (contract ? actionButton(t('Удалить'), 'delete-contract', contract.id, 'button danger') : '') + submitButtons(),
    (form, values) => {
      const name = values.get('name').trim();
      if (!name) return invalid(form.elements.name, t('Введите название контракта.'));
      if (values.get('sourceId') === values.get('targetId')) {
        showToast(t('Выберите двух разных участников.'));
        return false;
      }
      const fields = Object.fromEntries(values);
      const selectedNext = new Set(values.getAll('nextContractIds'));
      const selectedPrevious = new Set(values.getAll('previousContractIds'));
      delete fields.nextContractIds;
      delete fields.previousContractIds;
      const selectedTemplate = choices.find(item => item.id === fields.template);
      fields.type = Object.hasOwn(templates, fields.template) ? fields.template : 'custom';
      fields.templateId = fields.type === fields.template ? undefined : fields.template;
      fields.templateName = fields.templateId ? selectedTemplate?.name : undefined;
      delete fields.template;
      fields.media = referencedMedia(fields.body, media);
      fields.name = name;
      const id = contract?.id ?? crypto.randomUUID();
      const updated = contract ? Object.assign(contract, fields) : { id, ...fields };
      setContractSuccessors(updated, chainOptions.filter(item => selectedNext.has(item.id)).map(item => item.id));
      for (const item of chainOptions) {
        const successors = contractSuccessors(item);
        const linked = selectedPrevious.has(item.id);
        if (linked !== successors.includes(id)) {
          setContractSuccessors(item, linked ? [...successors, id] : successors.filter(nextId => nextId !== id));
        }
      }
      if (!contract) data.contracts.push(updated);
      save();
      openContract(id);
      renderBoard();
      return true;
    });
  dialog.classList.add('readme-dialog');
  const refresh = bindReadmeEditor(form.querySelector('.readme-editor'), media);
  form.elements.template.addEventListener('change', () => {
    const body = form.elements.body;
    const content = body.value;
    const pristine = !content.trim() || choices.some(item => item.body === content && !contract);
    if (pristine) {
      body.value = choices.find(item => item.id === form.elements.template.value)?.body ?? '';
      refresh();
    }
  });
}

function openContract(id) {
  const contract = contractById(id);
  if (!contract) return;
  const keepSelection = byId(selectedId) && contractCards(byId(selectedId)).includes(contract);
  select(keepSelection ? selectedId : contract.sourceId, 'contracts', contract.id, !keepSelection);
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
  if (dialog.open) closeDialog();
  if (mode === 'single') {
    mode = 'expandable';
    save();
  }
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
    contract.id, contract.name + ' · ' + byId(contract.sourceId).name + ' · ' + byId(contract.targetId).name
  ])];
  const introMedia = [...(scenario?.media ?? [])];
  const stepMedia = new WeakMap();
  const stepActions = [
    ['up', '↑', 'Переместить шаг вверх'],
    ['down', '↓', 'Переместить шаг вниз'],
    ['remove', '×', 'Удалить шаг']
  ];
  const form = openDialog(scenario ? t('Изменить сценарий') : t('Новый сценарий'),
    field(t('Название сценария'), 'name', scenario?.name, 'required maxlength="120" autofocus') +
    readmeEditor(scenario?.description ?? '', { label: t('Описание сценария'), name: 'summary', id: '' }) +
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
        steps.push({ contractId: row.querySelector('select').value, description: description.value.trim(),
          media: referencedMedia(description.value, stepMedia.get(row)) });
      }
      const id = scenario?.id ?? crypto.randomUUID();
      const description = String(values.get('summary')).trimEnd();
      const fields = { name, steps, description, media: referencedMedia(description, introMedia) };
      if (scenario) Object.assign(scenario, fields);
      else (data.scenarios ??= []).push({ id, ...fields });
      save();
      openScenario(id);
      return true;
    });
  dialog.classList.add('readme-dialog');
  bindReadmeEditor(form.querySelector('.readme-editor'), introMedia);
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
      readmeEditor(step.description ?? '', { label: t('Что происходит'), id: '', required: true });
    list.append(row);
    const media = [...(step.media ?? [])];
    stepMedia.set(row, media);
    bindReadmeEditor(row.querySelector('.readme-editor'), media);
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
    '<button type="button" class="button" data-action="cancel-dialog">' + t('Отмена') + '</button>' +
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
  const cards = contractTemplates().map(template => '<div class="template-row">' + actionButton(
    '<span class="template-icon">' + icon(template.id === 'event' ? 'link' : 'template') + '</span><span><strong>' +
    escape(template.name) + '</strong><small>' + escape(template.description) + '</small></span>', 'use-template', template.id, 'template-card'
  ) + (Object.hasOwn(templates, template.id) ? '' : actionButton(t('Править'), 'edit-template', template.id)) + '</div>').join('');
  openDialog(t('Шаблоны контрактов'), '<p>' + t('Выберите заготовку для нового контракта.') + '</p><div class="template-grid">' + cards + '</div>',
    actionButton(icon('plus') + t('Новый шаблон'), 'new-template'), undefined, { resetHistory: true });
}

function editWorkspaceTemplate(template) {
  openDialog(t(template ? 'Изменить шаблон' : 'Новый шаблон'),
    field(t('Название'), 'name', template?.name, 'required maxlength="100"') +
    field(t('Описание'), 'description', template?.description, 'maxlength="180"') +
    textarea(t('Содержание контракта'), 'body', template?.body ?? ''),
    (template ? actionButton(t('Удалить'), 'delete-template', template.id) : '') + submitButtons(), (form, values) => {
      const name = values.get('name').trim();
      if (!name) return invalid(form.elements.name, t('Введите название шаблона.'));
      const fields = { name, description: values.get('description').trim(), body: values.get('body') };
      if (template) Object.assign(template, fields);
      else (workspace.contractTemplates ??= []).push({ id: crypto.randomUUID(), ...fields });
      save();
      templateLibrary();
      return false;
    });
}

function chainLinksAffected(ids) {
  const count = data.contracts.filter(contract => !ids.has(contract.id))
    .flatMap(contractSuccessors).filter(id => ids.has(id)).length;
  return count ? '<p>' + t('Будут очищены ссылки на следующий контракт') + ' · ' + count + '</p>' : '';
}

function removeContracts(ids) {
  data.contracts = data.contracts.filter(contract => !ids.has(contract.id));
  for (const contract of data.contracts) {
    const successors = contractSuccessors(contract);
    const remaining = successors.filter(id => !ids.has(id));
    if (remaining.length !== successors.length) setContractSuccessors(contract, remaining);
  }
}

function confirmContractDeletion(id) {
  const contract = contractById(id);
  const ids = new Set([id]);
  if (!contract || guardScenarioReferences(ids) || taskGuard([], [id])) return;
  openDialog(t('Удалить контракт?'), '<p>' + escape(contract.name) + '</p>' + chainLinksAffected(ids),
    '<button type="button" class="button" data-action="cancel-dialog">' + t('Отмена') + '</button>' +
    '<button type="submit" class="button danger">' + t('Удалить') + '</button>', () => {
      removeContracts(ids);
      save();
      select(selectedId, 'contracts');
    });
}

function contractContext(event, trigger) {
  const id = trigger.dataset.id;
  closePopup();
  popup.innerHTML = actionButton(t('Открыть контракт'), 'open-contract', id, 'nav') +
    actionButton(t('Изменить контракт'), 'edit-contract', id, 'nav') +
    actionButton(t('Удалить контракт'), 'delete-contract', id, 'nav menu-danger');
  positionPopup(event.clientX, event.clientY, trigger);
}

function confirmDeletion(module) {
  if (!module) return;
  const ids = new Set([module.id]);
  for (const item of data.modules) {
    if (pathTo(item.id).some(ancestor => ancestor.id === module.id)) ids.add(item.id);
  }
  const contracts = data.contracts.filter(c => ids.has(c.sourceId) || ids.has(c.targetId));
  const contractIds = contracts.map(contract => contract.id);
  const contractSet = new Set(contractIds);
  if (guardScenarioReferences(contractSet) || taskGuard([...ids], contractIds)) return;
  openDialog(t(isPart(module) ? 'Удалить часть?' : 'Удалить модуль?'), '<p>' + escape(module.name) + '</p>' +
    (isPart(module) ? '' : '<p>' + t('Дочерние элементы') + ' · ' + (ids.size - 1) + '</p>') +
    (contracts.length ? '<p>' + t('Связанные контракты') + ' · ' + contracts.length + '</p>' : '') + chainLinksAffected(contractSet),
    '<button type="button" class="button" data-action="cancel-dialog">' + t('Отмена') + '</button>' +
    '<button type="submit" class="button danger">' + t('Удалить') + '</button>', () => {
      data.modules = data.modules.filter(item => !ids.has(item.id));
      removeContracts(contractSet);
      for (const id of ids) {
        expandedIds.delete(id);
        nodeSizes.delete(id);
      }
      if (activeBoard.view) {
        for (const key of ['hiddenModuleIds', 'collapsedTreeIds']) {
          if (Array.isArray(activeBoard.view[key])) activeBoard.view[key] = activeBoard.view[key].filter(id => !ids.has(id));
        }
        if (ids.has(activeBoard.view.singleModuleId)) delete activeBoard.view.singleModuleId;
      }
      if (ids.has(selectedId)) {
        selectedId = module.parentId;
        tab = 'readme';
        contractId = null;
      } else if (contractSet.has(contractId)) {
        contractId = null;
      }
      save();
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

async function readImage(file, allowVideo = false) {
  const video = allowVideo && supportedVideos.has(file.type);
  if (!supportedImages.has(file.type) && !video) throw new Error(t(allowVideo ?
    'Поддерживаются PNG, JPEG, WebP, GIF, MP4, WebM и Ogg.' : 'Загрузите PNG, JPEG, WebP или GIF.'));
  if (file.size > 2 * 1024 * 1024) throw new Error(t('Лимит одного файла — 2 МБ.'));
  try {
    const url = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    if (!video) {
      const picture = new Image();
      picture.src = url;
      await picture.decode();
    }
    return { id: crypto.randomUUID(), name: file.name || t(video ? 'Видео' : 'Изображение'), mime: file.type, data: url.split(',')[1] };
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
  return { x: (clientX - rect.left - board.clientLeft - pan.x) / scale,
    y: (clientY - rect.top - board.clientTop - pan.y) / scale };
}

function closePopup() {
  popup.hidden = true;
  $('#add-menu-button').setAttribute('aria-expanded', 'false');
  $('#board-settings').setAttribute('aria-expanded', 'false');
  $('#export').setAttribute('aria-expanded', 'false');
}

let menuPosition = null;
let menuTrigger = null;
function positionPopup(x, y, trigger) {
  menuTrigger = trigger;
  popup.hidden = false;
  popup.style.left = Math.max(8, Math.min(x, innerWidth - popup.offsetWidth - 8)) + 'px';
  popup.style.top = Math.max(8, Math.min(y, innerHeight - popup.offsetHeight - 8)) + 'px';
  if (trigger?.matches('#export, #add-menu-button, #board-settings')) trigger.setAttribute('aria-expanded', 'true');
  popup.querySelector('button, input').focus();
}

function toggleViewSettings() {
  const trigger = $('#board-settings');
  if (trigger.hidden) return;
  const alreadyOpen = !popup.hidden && menuTrigger === trigger;
  closePopup();
  if (alreadyOpen) return trigger.focus();
  popup.innerHTML = (mode === 'expandable' ? '<label class="view-option"><input type="checkbox" name="all"' +
    (activeBoard.view?.showAllContracts ? ' checked' : '') + '>' + t('Показывать все контракты') + '</label>' : '') +
    '<label class="view-option"><input type="checkbox" name="split"' +
    (activeBoard.view?.splitContracts?.[mode] ? ' checked' : '') + '>' + t('Отдельная линия для каждого контракта') + '</label>';
  popup.onchange = event => {
    if (!event.target.matches('.view-option input')) return;
    const settings = activeBoard.view ??= {};
    if (event.target.name === 'all') settings.showAllContracts = event.target.checked;
    else (settings.splitContracts ??= {})[mode] = event.target.checked;
    save();
    renderBoard(false, { keepView: mode !== 'single' });
  };
  const rect = trigger.getBoundingClientRect();
  positionPopup(rect.right - 224, rect.bottom + 5, trigger);
}

function openKeyboardHelp() {
  const shortcuts = [
    ['WASD / ↑ ↓ ← →', 'Переместить камеру', 'Камера перемещается по схеме в выбранном направлении. Удерживайте клавишу для непрерывного движения.'],
    ['Ctrl + + / −', 'Изменить масштаб', 'Плюс увеличивает масштаб, минус уменьшает. Центр видимой области остаётся на месте.'],
    ['Shift + WASD / ↑ ↓ ← →', 'Выбрать соседний модуль', 'Вниз и вправо выбирают следующий модуль в списке, вверх и влево — предыдущий. Переход идёт среди модулей с одним родителем и зацикливается.'],
    ['Ctrl + W / A / ↑ / ←', 'Перейти к родителю', 'Выбирает родительский модуль. Если родителя нет, выбор остаётся на месте.'],
    ['Ctrl + S / D / ↓ / →', 'Перейти к первому подмодулю', 'Выбирает первый дочерний модуль по порядку в списке.'],
    ['C', 'Открыть контракты', 'Первое нажатие переводит фокус на вкладку контрактов. Повторное нажатие в правой панели открывает форму нового контракта.'],
    ['R', 'Открыть README', 'Первое нажатие переводит фокус на вкладку README. Повторное нажатие в правой панели открывает редактор.'],
    ['Tab / Shift + Tab', 'Переместить фокус', 'Перемещает фокус вперёд или назад по элементам интерфейса. В правой панели можно перейти к списку контрактов или кнопкам редактирования.'],
    ['Delete', 'Удалить выбранный блок', 'Открывает подтверждение удаления выбранного модуля или части.'],
    [t('Обратная кавычка'), 'Открыть настройки вида', 'В раскрываемой схеме открывает и закрывает настройки вида.'],
    ['Esc', 'Сбросить выбор', 'На доске сбрасывает выбор модуля и контракта, выключает подсветку сценария и возвращает фокус на схему. В диалоге закрывает диалог.']
  ];
  const rows = shortcuts.map(([keys, action, description]) =>
    '<details class="shortcut"><summary><kbd>' + escape(keys) + '</kbd><span>' + t(action) +
    '</span></summary><p>' + t(description) + '</p></details>').join('');
  openDialog(t('Горячие клавиши'), '<div class="shortcut-list">' + rows + '</div>',
    '<button class="button" type="button" data-action="close">' + t('Закрыть') + '</button>');
}

function moduleSubmenu(label, action, modules) {
  const rows = modules.map(module => {
    const path = pathTo(module.id).map(item => item.name).join(' / ');
    return actionButton('<strong>' + escape(module.name) + '</strong><small>' + escape(path) + '</small>',
      action, module.id, 'module-submenu-item');
  }).join('');
  return '<div class="module-submenu"><button class="nav" type="button" aria-expanded="false">' +
    t(label) + '<span class="submenu-chevron" aria-hidden="true">›</span></button>' +
    '<div class="popup module-submenu-list" hidden>' + (rows || '<p>' + t('Нет подходящих модулей') + '</p>') + '</div></div>';
}

function showModuleSubmenu(group) {
  for (const other of popup.querySelectorAll('.module-submenu')) {
    const open = other === group;
    other.firstElementChild.setAttribute('aria-expanded', String(open));
    other.lastElementChild.hidden = !open;
  }
  if (!group) return;
  const trigger = group.firstElementChild.getBoundingClientRect();
  const panel = group.lastElementChild;
  const right = trigger.right + panel.offsetWidth <= innerWidth - 8;
  panel.style.left = Math.max(8, right ? trigger.right - 2 : trigger.left - panel.offsetWidth + 2) + 'px';
  panel.style.top = Math.max(8, Math.min(trigger.top - 4, innerHeight - panel.offsetHeight - 8)) + 'px';
}

popup.addEventListener('pointerover', event => {
  if (event.pointerType === 'touch' || event.target.closest('.module-submenu-list')) return;
  const group = event.target.closest('.module-submenu');
  if (group || event.target.closest('.nav')) showModuleSubmenu(group);
});

popup.addEventListener('click', event => {
  const trigger = event.target.closest('.module-submenu > button');
  if (!trigger) return;
  const group = trigger.parentElement;
  showModuleSubmenu(group);
  group.querySelector('.module-submenu-list button')?.focus();
});

popup.addEventListener('keydown', event => {
  const trigger = event.target.closest('.module-submenu > button');
  const list = event.target.closest('.module-submenu-list');
  if (event.key === 'ArrowRight' && trigger) {
    event.preventDefault();
    const group = trigger.parentElement;
    showModuleSubmenu(group);
    group.querySelector('.module-submenu-list button')?.focus();
  } else if (event.key === 'ArrowLeft' && list) {
    event.preventDefault();
    list.previousElementSibling.focus();
    showModuleSubmenu(null);
  }
});

function showPopup(x, y, parentId, position = null, trigger = null, moduleActions = false) {
  closePopup();
  menuPosition = position;
  const parent = byId(parentId);
  const part = isPart(parent);
  const toggle = mode === 'expandable' && childrenOf(parentId).length
    ? actionButton(expandedIds.has(parentId) ? t('Свернуть ветку') : t('Раскрыть подмодули'), 'toggle-branch', parentId, 'nav')
    : '';
  const moduleCommands = moduleActions && parent
    ? actionButton(icon('edit') + t(part ? 'Изменить часть' : 'Изменить модуль'), 'edit-module', parentId, 'nav') +
      actionButton(t(part ? 'Удалить часть' : 'Удалить модуль'), 'delete-module', parentId, 'nav menu-danger')
    : '';
  const treeModule = trigger?.matches('.tree-item') ? byId(parentId) : null;
  const siblings = treeModule ? childrenOf(treeModule.parentId) : [];
  const index = siblings.indexOf(treeModule);
  const moveCommands = index < 0 ? '' :
    (index > 0 ? actionButton(t('Переместить выше'), 'tree-up', parentId, 'nav') : '') +
    (index < siblings.length - 1 ? actionButton(t('Переместить ниже'), 'tree-down', parentId, 'nav') : '');
  const branch = id => !moduleActions || !parentId || pathTo(id).some(module => module.id === parentId);
  const hidden = new Set(activeBoard.view?.hiddenModuleIds ?? []);
  const hideable = visibleModules().filter(module => branch(module.id));
  const showable = data.modules.filter(module => hidden.has(module.id) && branch(module.id));
  popup.innerHTML = toggle + actionButton(icon('service') + t('Главный модуль'), 'new-root-here', '', 'nav') +
    (parent && !part ? actionButton(icon('sub') + t('Подмодуль'), 'new-sub-here', parentId, 'nav') +
      actionButton(icon('part') + t('Часть'), 'new-part-here', parentId, 'nav') : '') +
    actionButton(icon('link') + t('Контракт'), 'new-contract', parentId, 'nav') +
    (mode === 'single' || moduleActions ? '' : actionButton(icon('picture') + t('Изображение'), 'add-image', '', 'nav')) +
    (trigger?.id === 'add-menu-button' ? '' : moduleSubmenu('Свернуть модуль', 'hide-module', hideable) +
      moduleSubmenu('Развернуть модули', 'show-module', showable)) + moveCommands + moduleCommands;
  positionPopup(x, y, trigger);
}

function clearNodeClick() {
  clearTimeout(nodeClick?.timer);
  nodeClick = null;
}

function toggleNodeBranch(id) {
  if (!childrenOf(id).length) return;
  if (mode === 'full') {
    for (const module of data.modules) if (childrenOf(module.id).length) expandedIds.add(module.id);
  }
  if (mode !== 'expandable') mode = 'expandable';
  for (const parent of pathTo(id).slice(0, -1)) expandedIds.add(parent.id);
  toggleBranch(id);
}

function chooseNode(button, event) {
  const id = button.dataset.id;
  if (event.detail > 1) return;
  clearNodeClick();
  if (event.ctrlKey || event.metaKey) return toggleNodeBranch(id);
  if (mode === 'single' && event.detail === 1 && selectedId !== id) {
    pressModule(button);
    nodeClick = { timer: setTimeout(() => select(id), 350) };
  } else {
    select(id);
    pressModule([...$('#nodes').children].find(node => node.dataset.id === id));
  }
}

function handleAction(button, event) {
  const { action, id } = button.dataset;
  const position = menuPosition;
  closePopup();
  switch (action) {
    case 'node': chooseNode(button, event); break;
    case 'select': select(id, 'readme', null, true); break;
    case 'toggle-branch': toggleBranch(id); break;
    case 'toggle-tree': toggleTree(id); break;
    case 'hide-module': setModuleVisibility(id, false); break;
    case 'show-module': setModuleVisibility(id, true); break;
    case 'tree-up':
    case 'tree-down': {
      const down = action === 'tree-down';
      const module = byId(id);
      if (!module) break;
      const siblings = childrenOf(module.parentId);
      reorderTree(id, siblings[siblings.indexOf(module) + (down ? 1 : -1)]?.id, down);
      break;
    }
    case 'readme': select(selectedId); break;
    case 'quote-reference': {
      event.preventDefault();
      const kind = button.dataset.referenceKind;
      const source = quoteSource(kind, id);
      if (!source) showToast(t('Источник цитаты не найден.'));
      else if (dialog.open) readFullscreen(source.title, source.text, source.media);
      else if (kind === 'contract') openContract(id);
      else select(id, 'readme', null, true);
      break;
    }
    case 'read-readme': {
      const module = byId(id);
      if (module) readFullscreen(module.name + ' · README.md', module.description, module.readmeImages);
      break;
    }
    case 'read-contract': {
      const contract = contractById(id);
      if (contract) readFullscreen(contract.name, contract.body, contract.media);
      break;
    }
    case 'contracts': select(id || selectedId, 'contracts'); break;
    case 'new-root-here': editModule(null, null, position); break;
    case 'new-sub': editModule(null, id); break;
    case 'new-sub-here': editModule(null, id, position); break;
    case 'new-part': editModule(null, id, null, 'part'); break;
    case 'new-part-here': editModule(null, id, position, 'part'); break;
    case 'edit-module': editModule(byId(id)); break;
    case 'delete-module': confirmDeletion(byId(id)); break;
    case 'new-contract': editContract(null, id || selectedId); break;
    case 'use-template': editContract(null, selectedId, id); break;
    case 'new-template': editWorkspaceTemplate(); break;
    case 'edit-template': editWorkspaceTemplate(workspace.contractTemplates?.find(item => item.id === id)); break;
    case 'delete-template':
      workspace.contractTemplates = (workspace.contractTemplates ?? []).filter(item => item.id !== id);
      save();
      templateLibrary();
      break;
    case 'open-contract': openContract(id); break;
    case 'open-contract-group': openContractGroup(button); break;
    case 'edit-contract': editContract(data.contracts.find(item => item.id === id)); break;
    case 'delete-contract': confirmContractDeletion(id); break;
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
    case 'close': closeDialog(); break;
    case 'cancel-dialog': returnToDialog(); break;
    case 'add-image': imagePosition = position; $('#image-file').click(); break;
    case 'image': showImage(data.images.find(item => item.id === id)); break;
    case 'delete-image':
      data.images = data.images.filter(item => item.id !== id);
      closeDialog();
      save();
      renderBoard();
      break;
    case 'export-json':
      download(boardJSON(boardForExport()), exportName(data.title) + '.json', 'application/json');
      break;
    case 'export-zip':
      try {
        download(zipDocumentation(boardForExport()), exportName(data.title) + '.zip', 'application/zip');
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
  clearNodeClick();
  const label = event.target.closest('.edge-label[data-action="open-contract"]');
  if (label) return contractContext(event, label);
  const node = event.target.closest('.node');
  showPopup(event.clientX, event.clientY, node?.dataset.id ?? selectedId,
    node ? null : boardPosition(event.clientX, event.clientY), node, Boolean(node));
});

$('#inspector').addEventListener('contextmenu', event => {
  const card = event.target.closest('.contract-card[data-action="open-contract"]');
  if (!card) return;
  event.preventDefault();
  contractContext(event, card);
});
$('#inspector').addEventListener('toggle', event => {
  const group = event.target;
  if (!group.matches('details[data-pair]') || !group.isConnected) return;
  if (group.open) openContractGroups.add(group.dataset.pair);
  else openContractGroups.delete(group.dataset.pair);
}, true);

$('.sidebar').addEventListener('contextmenu', event => {
  const item = event.target.closest('#tree .tree-item');
  if (!item && !event.target.closest('.modules-head, #tree')) return;
  event.preventDefault();
  clearNodeClick();
  const rect = item?.getBoundingClientRect();
  showPopup(event.clientX || rect?.right || 10, event.clientY || rect?.bottom || 10,
    item?.dataset.id, null, item, true);
});

const tree = $('#tree');
let treeClickTimer;
tree.addEventListener('dblclick', event => {
  const item = event.target.closest('.tree-item');
  if (!item || !childrenOf(item.dataset.id).length) return;
  clearTimeout(treeClickTimer);
  toggleNodeBranch(item.dataset.id);
});
let treeDragId = null;
let treeDropMarker = null;

function clearTreeDrop() {
  treeDropMarker?.classList.remove('tree-drop-before', 'tree-drop-after');
  treeDropMarker = null;
}

function treeDropTarget(event) {
  const row = event.target.closest('.tree-item');
  const dragged = byId(treeDragId);
  const target = byId(row?.dataset.id);
  if (!dragged || !target || dragged === target || dragged.parentId !== target.parentId) return null;
  const rect = row.getBoundingClientRect();
  return { row, target, after: event.clientY > rect.top + rect.height / 2 };
}

tree.addEventListener('dragstart', event => {
  const row = event.target.closest('.tree-item');
  if (!row) return;
  treeDragId = row.dataset.id;
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData('text/plain', row.textContent.trim());
});
tree.addEventListener('dragover', event => {
  clearTreeDrop();
  const drop = treeDropTarget(event);
  if (!drop) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = 'move';
  treeDropMarker = drop.row;
  drop.row.classList.add(drop.after ? 'tree-drop-after' : 'tree-drop-before');
});
tree.addEventListener('dragleave', event => {
  if (!tree.contains(event.relatedTarget)) clearTreeDrop();
});
tree.addEventListener('drop', event => {
  const drop = treeDropTarget(event);
  clearTreeDrop();
  if (!drop) return;
  event.preventDefault();
  reorderTree(treeDragId, drop.target.id, drop.after);
  treeDragId = null;
});
document.addEventListener('dragend', () => {
  clearTreeDrop();
  treeDragId = null;
});

board.addEventListener('dblclick', event => {
  const node = event.target.closest('.node');
  if (!node || event.ctrlKey || event.metaKey) return;
  clearNodeClick();
  if (selectedId !== node.dataset.id) select(node.dataset.id);
  $('#inspector').scrollTop = 0;
  panels.setFull('right', board);
});

board.addEventListener('click', event => {
  if (suppressClick || event.target.closest('button')) return;
  clearNodeClick();
  if (selectedId) select(null);
  board.focus({ preventScroll: true });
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
  ['#new-board', 'plus'], ['#ai-prompt', 'spark'], ['#board-settings', 'settings'], ['#keyboard-help', 'keyboard'],
  ['#nav-team', 'service'], ['#nav-ai', 'spark'], ['#nav-kanban', 'grid']
]) decorate(selector, name);

const featureUi = { workspace, board: () => data, dialog, openDialog, escape, field, textarea, combo,
  readImage, showToast, save, redraw: () => render(false, { keepView: true }), contractTemplates,
  modulePath: id => pathTo(id).map(module => module.name).join(' / ') };
const workTools = createWorkTools(featureUi);
const aiTools = createAiTools(featureUi);
$('#nav-team').addEventListener('click', workTools.team);
$('#nav-kanban').addEventListener('click', workTools.kanban);
$('#nav-ai').addEventListener('click', aiTools.show);

$('#keyboard-help').addEventListener('click', openKeyboardHelp);
$('#board-settings').addEventListener('click', toggleViewSettings);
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
    if (mode === 'expandable') {
      for (const ancestor of pathTo(selectedId).slice(0, -1)) expandedIds.add(ancestor.id);
    }
    fitted = true;
    save();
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
      '<button class="button" type="button" data-action="cancel-dialog">' + t('Отмена') + '</button>' +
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
  '.brand-caption', '#ai-prompt', '#import', '#export', '#keyboard-help', '.sidebar .side-head span', '#board-picker',
  '#new-board', '.navigation', '.navigation button', '.side-footer span:last-child', '#add-root',
  '#rename-board', '#add-menu-button', '#board-settings', '.view-switch', '.view-switch button', '#legend span',
  '#empty-board strong', '#empty-board p', '#empty-add', '.sidebar', '.centre', '#board', '.inspector',
  '#right-panel', '.zoom-controls', '.zoom-controls button'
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
  panels.update();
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
  clearTimeout(treeClickTimer);
  if (action?.matches('#tree .tree-item') && childrenOf(action.dataset.id).length && event.detail) {
    if (event.detail === 1) treeClickTimer = setTimeout(() => handleAction(action, event), 240);
    return;
  }
  if (action?.dataset.action !== 'node') clearNodeClick();
  if (action && !suppressClick) handleAction(action, event);
  else if (!popup.contains(event.target) && !event.target.closest('#add-menu-button, #export, #board-settings')) closePopup();
});

const directions = {
  KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0]
};

function focusModuleOnBoard(id) {
  const module = visibleModules().find(item => item.id === id);
  if (!module) return;
  const node = [...$('#nodes').children].find(element => element.dataset.id === id);
  node?.focus({ preventScroll: true });
  const size = nodeSize(id);
  const x = pan.x + (module.x + size.width / 2) * scale;
  const y = pan.y + (module.y + size.height / 2) * scale;
  if (x < 32 || x > board.clientWidth - 32 || y < 32 || y > board.clientHeight - 38) {
    pan.x += board.clientWidth / 2 - x;
    pan.y += board.clientHeight / 2 - y;
    fitted = false;
    view();
  }
}

function moveSelection(direction, levels) {
  const [dx, dy] = direction;
  const forward = dx > 0 || dy > 0;
  const module = byId(selectedId);
  let next;
  if (!module) {
    next = childrenOf(null)[0];
  } else if (levels) {
    next = forward ? childrenOf(module.id)[0] : byId(module.parentId);
  } else {
    const siblings = childrenOf(module.parentId);
    const index = siblings.indexOf(module);
    if (siblings.length > 1) next = siblings[(index + (forward ? 1 : -1) + siblings.length) % siblings.length];
  }
  if (!next) return;
  select(next.id, tab === 'contracts' ? 'contracts' : 'readme', null, true);
  focusModuleOnBoard(next.id);
}

function keyboardPanel(nextTab) {
  const module = byId(selectedId);
  if (!module) return showToast(t('Выберите модуль на доске.'));
  const inspector = $('#inspector');
  if (tab === nextTab && inspector.contains(document.activeElement)) {
    if (nextTab === 'contracts') editContract(null, module.id);
    else editModule(module)?.elements.description.focus();
    return;
  }
  select(module.id, nextTab);
  inspector.querySelector('.tabs [aria-pressed="true"]')?.focus();
}

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !dialog.open) {
    event.preventDefault();
    clearNodeClick();
    closePopup();
    if (panels.full) return panels.setFull(null);
    if (scenarioId) {
      scenarioId = null;
      selectedId = null;
      contractId = null;
      tab = 'readme';
      render(false, { keepView: mode !== 'single' });
    } else {
      select(null);
    }
    board.focus({ preventScroll: true });
    return;
  }
  if (event.defaultPrevented || event.isComposing || dialog.open || panels.full || event.altKey) return;
  const editable = event.target.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"])');
  const modifier = event.ctrlKey || event.metaKey;
  if ((event.code === 'Backquote' || event.key === '`') && !modifier &&
      (!editable || popup.contains(editable)) && !$('#board-settings').hidden) {
    event.preventDefault();
    if (!event.repeat) toggleViewSettings();
    return;
  }
  if (editable || !popup.hidden) return;

  if (event.key === 'Delete' && !modifier && !event.shiftKey && selectedId) {
    event.preventDefault();
    clearNodeClick();
    clearTimeout(treeClickTimer);
    if (!event.repeat) confirmDeletion(byId(selectedId));
    return;
  }

  const direction = directions[event.code] ?? directions[event.key];
  if (direction) {
    event.preventDefault();
    clearNodeClick();
    if (modifier || event.shiftKey) {
      moveSelection(direction, modifier);
    } else {
      pan.x -= direction[0] * 64;
      pan.y -= direction[1] * 64;
      fitted = false;
      view();
    }
    return;
  }
  if (modifier && (['+', '=', 'Add', '-', 'Subtract'].includes(event.key) ||
      ['Equal', 'Minus', 'NumpadAdd', 'NumpadSubtract'].includes(event.code))) {
    event.preventDefault();
    const shrinking = ['-', 'Subtract'].includes(event.key) || ['Minus', 'NumpadSubtract'].includes(event.code);
    zoom(shrinking ? 1 / 1.16 : 1.16);
    return;
  }
  const key = event.key.toLowerCase();
  const panel = event.code === 'KeyC' || key === 'c' ? 'contracts' :
    event.code === 'KeyR' || key === 'r' ? 'readme' : null;
  if (panel && !modifier && !event.shiftKey) {
    event.preventDefault();
    clearNodeClick();
    if (!event.repeat) keyboardPanel(panel);
  }
});
new ResizeObserver(() => { if (fitted) fit(); }).observe(board);
applyPreferences();
restoreDiagramView();
render();
