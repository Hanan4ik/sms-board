import { scenariosUsing, templates } from './model.js';
import { t } from './i18n.js';

const ext = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };
const slug = name => name.normalize('NFKC').replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'item';
const readable = text => String(text).replace(/[\r\n]+/g, ' ').replace(/[\\[\]#\x60*_<>&]/g, '\\$&');
const numbered = (index, name) => String(index + 1).padStart(2, '0') + '-' + slug(name);
const href = path => path.split('/').map(encodeURIComponent).join('/');
const link = (name, path) => '[' + readable(name) + '](' + href(path) + ')';

export function boardJSON(board) {
  return JSON.stringify(board, null, 2) + '\n';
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
  const pathTo = id => {
    const names = [];
    for (let module = modules.get(id); module; module = modules.get(module.parentId)) names.unshift(module.name);
    return names.join(' / ');
  };
  const listModules = (id, prefix = '') => childrenOf(id).map((child, index) =>
    '- ' + link(child.name, prefix + numbered(index, child.name) + '/README.md'));
  const listContracts = (entries, prefix) => entries.map(contract =>
    '- ' + link(contract.name, prefix + contracts.get(contract.id)) + ' · ' +
    readable(pathTo(contract.sourceId)) + ' → ' + readable(pathTo(contract.targetId)));
  const section = (title, items) => items.length ? ['', '## ' + title, '', ...items, ''] : [];

  function writeModules(parent, directory, depth) {
    childrenOf(parent).forEach((module, index) => {
      const path = directory + numbered(index, module.name) + '/';
      let description = module.description;
      (module.readmeImages ?? []).forEach((item, index) => {
        const relative = 'assets/' + numbered(index, item.name.replace(/\.[^.]+$/, '')) + '.' + ext[item.mime];
        image(path + relative, item);
        description = description.replaceAll('](attachment:' + item.id + ')', '](' + href(relative) + ')');
      });
      const ownContracts = board.contracts.filter(contract => contract.sourceId === module.id || contract.targetId === module.id);
      text(path + 'README.md', [
        '# ' + readable(module.name), '',
        module.owner ? '**' + t('Владелец') + '** · ' + readable(module.owner) : '',
        '', description,
        ...section(t('Подмодули'), listModules(module.id)),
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
    text('contracts/' + contracts.get(contract.id), [
      '# ' + readable(contract.name), '',
      '**' + t('Тип') + '** · ' + t(templates[contract.type].name),
      '**' + t('Версия') + '** · ' + readable(contract.version),
      '**' + t('Статус') + '** · ' + t(contract.status),
      '**' + t('Источник') + '** · ' + readable(pathTo(contract.sourceId)),
      '**' + t('Получатель') + '** · ' + readable(pathTo(contract.targetId)),
      '', contract.body,
      ...section(t('Используется в'), scenariosUsing(board, new Set([contract.id])).map(scenario =>
        '- ' + link(scenario.name, '../scenarios/' + scenarios.get(scenario)))),
      ''
    ].join('\n'));
  }
  for (const [scenario, file] of scenarios) {
    text('scenarios/' + file, [
      '# ' + readable(scenario.name), '',
      ...scenario.steps.map((step, index) =>
        (index + 1) + '. ' + readable(step.description) + ' · ' +
        link(contractById.get(step.contractId).name, '../contracts/' + contracts.get(step.contractId))),
      ''
    ].join('\n'));
  }
  // Info-ZIP can interpret UTF-8 filenames from DOS entries as OEM text.
  return zipSync(files, { level: 1, os: 3 });
}
