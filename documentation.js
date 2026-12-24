import { contractSuccessors, isPart, scenariosUsing, setContractSuccessors, templates } from './model.js';
import { t } from './i18n.js';
import { parseDocumentReference } from './references.js';

const ext = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif',
  'video/mp4': 'mp4', 'video/webm': 'webm', 'video/ogg': 'ogv' };
const slug = name => name.normalize('NFKC').replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'item';
const readable = text => String(text).replace(/[\r\n]+/g, ' ').replace(/[\\[\]#\x60*_<>&]/g, '\\$&');
const numbered = (index, name) => String(index + 1).padStart(2, '0') + '-' + slug(name);
const href = path => path.split('/').map(encodeURIComponent).join('/');
const link = (name, path) => '[' + readable(name) + '](' + href(path) + ')';

export function boardJSON(board) {
  const contracts = board.contracts.map(contract => {
    if (!Object.hasOwn(contract, 'nextContractId')) return contract;
    const updated = { ...contract };
    setContractSuccessors(updated, contractSuccessors(contract));
    return updated;
  });
  return JSON.stringify({ ...board, contracts }, null, 2) + '\n';
}

export function download(data, filename, mime) {
  const file = new Blob([data], { type: mime });
  const url = URL.createObjectURL(file);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportName(title) {
  return title.replace(/[\\/:*?"<>|\p{Cc}]+/gu, '_').trim().slice(0, 100) || 'sms-board';
}

export function zipDocumentation(board) {
  const { strToU8, zipSync } = window.fflate;
  const files = Object.create(null);
  const text = (path, content) => { files[path] = strToU8(content); };
  const image = (path, item) => { files[path] = Uint8Array.from(atob(item.data), char => char.charCodeAt(0)); };
  const children = new Map();
  const modules = new Map(board.modules.map(module => [module.id, module]));
  const contracts = new Map(board.contracts.map((contract, index) => [contract.id, numbered(index, contract.name) + '.md']));
  const contractById = new Map(board.contracts.map(contract => [contract.id, contract]));
  const scenarios = new Map((board.scenarios ?? []).map((scenario, index) => [scenario, numbered(index, scenario.name) + '.md']));

  for (const module of board.modules) {
    if (!children.has(module.parentId)) children.set(module.parentId, []);
    children.get(module.parentId).push(module);
  }
  const childrenOf = id => children.get(id) ?? [];
  const moduleDocuments = new Map();
  function indexModuleDocuments(parent, directory) {
    childrenOf(parent).forEach((module, index) => {
      const path = directory + numbered(index, module.name) + '/';
      moduleDocuments.set(module.id, path + 'README.md');
      indexModuleDocuments(module.id, path);
    });
  }
  indexModuleDocuments(null, 'modules/');
  function relativeDocument(from, to) {
    const current = from.split('/').filter(Boolean);
    const target = to.split('/');
    let shared = 0;
    while (shared < current.length && current[shared] === target[shared]) shared++;
    return href('../'.repeat(current.length - shared) + target.slice(shared).join('/'));
  }
  const pathTo = id => {
    const names = [];
    for (let module = modules.get(id); module; module = modules.get(module.parentId)) names.unshift(module.name);
    return names.join(' / ');
  };
  const listModules = (id, prefix = '', parts = false) => childrenOf(id).flatMap((child, index) =>
    isPart(child) === parts ? ['- ' + link(child.name, prefix + numbered(index, child.name) + '/README.md')] : []);
  const listContracts = (entries, prefix) => entries.map(contract =>
    '- ' + link(contract.name, prefix + contracts.get(contract.id)) + ' · ' +
    readable(pathTo(contract.sourceId)) + ' · ' + readable(pathTo(contract.targetId)));
  const section = (title, items) => items.length ? ['', '## ' + title, '', ...items, ''] : [];
  function writeMedia(content, media, directory, relativeDirectory) {
    let updated = content;
    (media ?? []).forEach((item, index) => {
      const path = relativeDirectory + numbered(index, item.name.replace(/\.[^.]+$/, '')) + '.' + ext[item.mime];
      image(directory + path, item);
      if (item.mime.startsWith('video/')) {
        const id = '](attachment:' + item.id + ')';
        updated = updated.split('\n').map(line => {
          if (!line.includes(id)) return line;
          return line.replace(/!\[((?:\\.|[^\]\\])*)\]\(attachment:([^)\s]+)\)/g,
            (match, label, reference) => reference === item.id ? '[' + label + '](' + href(path) + ')' : match);
        }).join('\n');
      }
      updated = updated.replaceAll('](attachment:' + item.id + ')', '](' + href(path) + ')');
    });
    return updated.replace(/\]\((sms:(?:readme|contract):[^)\s]+)\)/g, (original, url) => {
      const reference = parseDocumentReference(url);
      if (!reference) return original;
      const contract = contracts.get(reference.id);
      const path = reference.kind === 'readme' ? moduleDocuments.get(reference.id) : contract && 'contracts/' + contract;
      return path ? '](' + relativeDocument(directory, path) + ')' : original;
    });
  }

  function writeModules(parent, directory, depth) {
    childrenOf(parent).forEach((module, index) => {
      const path = directory + numbered(index, module.name) + '/';
      const description = writeMedia(module.description, module.readmeImages, path, 'assets/');
      const ownContracts = board.contracts.filter(contract => contract.sourceId === module.id || contract.targetId === module.id);
      text(path + 'README.md', [
        '# ' + readable(module.name), '',
        isPart(module) ? '*' + t('Часть модуля') + '*' : '',
        module.owner ? '**' + t('Отдел') + '** · ' + readable(module.owner) : '',
        '', description,
        ...section(t('Подмодули'), listModules(module.id)),
        ...section(t('Части'), listModules(module.id, '', true)),
        ...section(t('Контракты'), listContracts(ownContracts, '../'.repeat(depth + 1) + 'contracts/')),
        ''
      ].join('\n'));
      writeModules(module.id, path, depth + 1);
    });
  }

  text('board.json', boardJSON(board));
  text('README.md', [
    '# ' + readable(board.title), '', link(t('Доска в формате JSON'), 'board.json'),
    ...section(t('Модули'), listModules(null, 'modules/')),
    ...section(t('Контракты'), listContracts(board.contracts, 'contracts/')),
    ...section(t('Сценарии'), [...scenarios].map(([scenario, file]) => '- ' + link(scenario.name, 'scenarios/' + file))),
    ...section(t('Изображения доски'), board.images.map((item, index) => {
      const path = 'assets/' + numbered(index, item.name.replace(/\.[^.]+$/, '')) + '.' + ext[item.mime];
      image(path, item);
      return '- ' + link(item.name, path);
    })),
    ''
  ].join('\n'));
  writeModules(null, 'modules/', 1);
  for (const contract of board.contracts) {
    const file = contracts.get(contract.id);
    const next = contractSuccessors(contract).map(id => contractById.get(id)).filter(Boolean);
    const previous = board.contracts.filter(item => contractSuccessors(item).includes(contract.id));
    const chainLink = item => '- ' + link(item.name, contracts.get(item.id));
    text('contracts/' + file, [
      '# ' + readable(contract.name), '',
      '**' + t('Тип') + '** · ' + readable(contract.templateName || t(templates[contract.type].name)),
      '**' + t('Версия') + '** · ' + readable(contract.version),
      '**' + t('Статус') + '** · ' + t(contract.status),
      '**' + t('Участник 1') + '** · ' + readable(pathTo(contract.sourceId)),
      '**' + t('Участник 2') + '** · ' + readable(pathTo(contract.targetId)),
      '', writeMedia(contract.body, contract.media, 'contracts/', 'assets/' + file.slice(0, -3) + '/'),
      ...section(t('Предыдущие в цепочках'), previous.map(chainLink)),
      ...section(t('Следующие в цепочках'), next.map(chainLink)),
      ...section(t('Используется в'), scenariosUsing(board, new Set([contract.id])).map(scenario =>
        '- ' + link(scenario.name, '../scenarios/' + scenarios.get(scenario)))),
      ''
    ].join('\n'));
  }
  for (const [scenario, file] of scenarios) {
    const assets = 'assets/' + file.slice(0, -3) + '/';
    text('scenarios/' + file, [
      '# ' + readable(scenario.name), '',
      writeMedia(scenario.description ?? '', scenario.media, 'scenarios/', assets + 'overview/'),
      ...scenario.steps.flatMap((step, index) => [
        '', '## ' + t('Шаг') + ' ' + (index + 1), '',
        writeMedia(step.description, step.media, 'scenarios/', assets + 'step-' + (index + 1) + '/'), '',
        link(contractById.get(step.contractId).name, '../contracts/' + contracts.get(step.contractId))
      ]),
      ''
    ].join('\n'));
  }
  // Info-ZIP can interpret UTF-8 filenames from DOS entries as OEM text.
  return zipSync(files, { level: 1, os: 3 });
}
