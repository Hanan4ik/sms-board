export const templates = {
  http: {
    name: 'HTTP API',
    description: 'Метод, URL, запрос, ответ и ошибки',
    example: 'Метод и путь\nPOST /resource\n\nЗапрос\n{}\n\nУспешный ответ\n201 Created\n\nОшибки\n400 — некорректный запрос\n\nТаймаут и повторы\n'
  },
  event: {
    name: 'Событие',
    description: 'Канал, структура сообщения и доставка',
    example: 'Событие и канал\nResourceCreated → resources\n\nСообщение\n{ "id": "…" }\n\nКогда публикуется\n\nПорядок доставки\n\nОбработка дубликатов\n'
  },
  rpc: {
    name: 'RPC',
    description: 'Операция, входные данные и коды ошибок',
    example: 'Сервис и метод\nResourceService.GetResource\n\nЗапрос\n\nОтвет\n\nКоды ошибок\n\nДедлайн и повторы\n'
  },
  database: {
    name: 'Таблица базы данных',
    description: 'Структура таблицы и типы столбцов',
    example: '# Таблица [Название]\n\n- id (TYPE uuid)\n- created_at (TYPE timestampz)\n- updated_at (TYPE timestampz)\n- ... (TYPE ...)\n'
  },
  custom: {
    name: 'Свободная форма',
    description: 'Произвольное описание интеграции',
    example: 'Назначение\n\nУсловия вызова\n\nГарантии и ошибки\n'
  }
};

export const paymentScenarioId = 'payment-timeout';

export function scenariosUsing(board, contractIds) {
  return (board.scenarios ?? []).filter(scenario =>
    scenario.steps.some(step => contractIds.has(step.contractId)));
}

export function contractSuccessors(contract) {
  if (contract?.nextContractIds !== undefined) return contract.nextContractIds;
  return contract?.nextContractId === undefined ? [] : [contract.nextContractId];
}

export function setContractSuccessors(contract, ids) {
  delete contract.nextContractId;
  if (ids.length) contract.nextContractIds = ids;
  else delete contract.nextContractIds;
}

export function starterBoard() {
  return {
    schemaVersion: 1,
    title: 'Оформление заказа',
    modules: [
      { id: 'orders', parentId: null, name: 'Orders', owner: 'Команда заказов', description: 'Создаёт заказы и ведёт их жизненный цикл. Подтверждает заказ после успешной оплаты.', x: 75, y: 112 },
      { id: 'checkout', parentId: 'orders', name: 'Checkout', owner: 'Команда заказов', description: 'Оформляет заказ и передаёт запрос на оплату в Payments. При таймауте заказ остаётся в статусе Pending.', x: 75, y: 307 },
      { id: 'payments', parentId: null, name: 'Payments', owner: 'Команда платежей', description: 'Принимает запросы на оплату и публикует результат.', x: 468, y: 112 }
    ],
    contracts: [
      {
        id: 'charge', sourceId: 'checkout', targetId: 'payments', type: 'http',
        name: 'Создать платёж', version: '1.0', status: 'Действует',
        body: 'Метод и путь\nPOST /payments\n\nЗапрос\n{ "orderId": "ord-42", "amount": 1990, "currency": "RUB" }\n\nУспешный ответ\n201 Created — платёж принят в обработку.\n\nТаймаут и повторы\nПовторный запрос использует тот же ключ идемпотентности.'
      },
      {
        id: 'paid', sourceId: 'payments', targetId: 'orders', type: 'event',
        name: 'PaymentConfirmed', version: '1.0', status: 'Действует',
        body: 'Событие и канал\nPaymentConfirmed → payments.events\n\nСообщение\n{ "paymentId": "pay-17", "orderId": "ord-42" }\n\nКогда публикуется\nПосле подтверждения платежа.\n\nОбработка дубликатов\nOrders подтверждает заказ один раз.'
      }
    ],
    scenarios: [{
      id: paymentScenarioId,
      name: 'Оплата заказа при таймауте',
      steps: [
        { contractId: 'charge', description: 'Checkout создаёт заказ со статусом Pending и отправляет запрос на оплату с ключом идемпотентности.' },
        { contractId: 'charge', description: 'Ответ не приходит вовремя. Заказ остаётся в Pending. Если Checkout повторяет запрос, он использует тот же ключ, чтобы не создать второй платёж.' },
        { contractId: 'paid', description: 'Payments успел завершить платёж. Позднее событие PaymentConfirmed переводит заказ из Pending в Confirmed.' },
        { contractId: 'paid', description: 'PaymentConfirmed доставляется повторно. Orders узнаёт уже обработанный paymentId и оставляет заказ в Confirmed без повторных действий.' }
      ]
    }],
    images: []
  };
}

export const statuses = ['Проект', 'Действует', 'Устаревает'];
export const supportedImages = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
export const supportedVideos = new Set(['video/mp4', 'video/webm', 'video/ogg']);
export const isPart = node => node?.kind === 'part';

function validImage(image, allowVideo = false) {
  return image && typeof image.id === 'string' && image.id.trim() &&
    typeof image.name === 'string' && image.name.trim() &&
    (supportedImages.has(image.mime) || (allowVideo && supportedVideos.has(image.mime))) &&
    typeof image.data === 'string' && /^[A-Za-z0-9+/]+={0,2}$/.test(image.data) && image.data.length % 4 === 0;
}

export function parseBoard(raw) {
  const data = JSON.parse(raw);
  const error = 'Файл не соответствует формату доски SMS Board (версия 1).';
  const isText = value => typeof value === 'string';
  const required = value => isText(value) && value.trim().length > 0;
  const coordinate = value => Number.isFinite(value) && Math.abs(value) <= 100000;
  const unique = items => new Set(items.map(item => item.id)).size === items.length;
  const validMedia = items => items === undefined ||
    (Array.isArray(items) && items.every(item => validImage(item, true)) && unique(items));
  if (!data || data.schemaVersion !== 1 || !required(data.title) ||
      !Array.isArray(data.modules) || !Array.isArray(data.contracts) || !Array.isArray(data.images)) {
    throw new Error(error);
  }
  if (!data.modules.every(m => m && required(m.id) && required(m.name) &&
      (m.kind === undefined || isPart(m)) &&
      isText(m.owner) && (m.departmentId === undefined || required(m.departmentId)) &&
      isText(m.description) && coordinate(m.x) && coordinate(m.y)) || !unique(data.modules)) {
    throw new Error(error);
  }
  if (!data.modules.every(m => validMedia(m.readmeImages))) {
    throw new Error('В файле есть некорректные изображения README.');
  }
  const moduleMap = new Map(data.modules.map(m => [m.id, m]));
  const moduleIds = new Set(data.modules.filter(module => !isPart(module)).map(module => module.id));
  for (const module of data.modules) {
    if ((isPart(module) && module.parentId === null) || isPart(moduleMap.get(module.parentId))) {
      throw new Error('Часть должна находиться внутри модуля и не может содержать дочерние элементы.');
    }
    const visited = new Set([module.id]);
    let parentId = module.parentId;
    while (parentId !== null) {
      if (!moduleMap.has(parentId) || visited.has(parentId)) {
        throw new Error('В дереве модулей есть цикл или ссылка на отсутствующего родителя.');
      }
      visited.add(parentId);
      parentId = moduleMap.get(parentId).parentId;
    }
  }
  if (!data.contracts.every(c => c && required(c.id) && required(c.name) &&
      Object.hasOwn(templates, c.type) && statuses.includes(c.status) &&
      isText(c.version) && isText(c.body) && validMedia(c.media) &&
      (c.templateId === undefined || required(c.templateId)) &&
      (c.templateName === undefined || required(c.templateName)) && moduleMap.has(c.sourceId) &&
      moduleMap.has(c.targetId) && c.sourceId !== c.targetId) || !unique(data.contracts)) {
    throw new Error('В файле есть некорректные контракты или ссылки на отсутствующих участников.');
  }
  const contractIds = new Set(data.contracts.map(contract => contract.id));
  for (const contract of data.contracts) {
    const next = contractSuccessors(contract);
    if (!Array.isArray(next) || new Set(next).size !== next.length ||
        next.some(id => id === contract.id || !contractIds.has(id))) {
      throw new Error('В файле есть некорректная ссылка на следующий контракт.');
    }
    setContractSuccessors(contract, next);
  }
  if (data.tasks !== undefined && (!Array.isArray(data.tasks) || !data.tasks.every(task => {
    if (!task || !required(task.id) || !required(task.title) || !isText(task.description) ||
        !['todo', 'doing', 'done'].includes(task.status) || !['architecture', 'contract', 'implementation'].includes(task.type) ||
        !isText(task.assigneeId) || !isText(task.assigneeName) || !Array.isArray(task.moduleIds) || !Array.isArray(task.contractIds) ||
        !task.moduleIds.every(id => moduleIds.has(id)) || !task.contractIds.every(id => contractIds.has(id))) return false;
    if (task.type === 'contract') return task.moduleIds.length === 2 && new Set(task.moduleIds).size === 2 && !task.contractIds.length;
    if (task.type === 'architecture') return task.moduleIds.length <= 1 && !task.contractIds.length;
    return task.moduleIds.length + task.contractIds.length > 0;
  }) || !unique(data.tasks))) {
    throw new Error('В файле есть некорректные задачи канбана.');
  }
  if (data.scenarios === undefined) data.scenarios = [];
  if (!Array.isArray(data.scenarios) || !data.scenarios.every(scenario =>
    scenario && required(scenario.id) && required(scenario.name) && validMedia(scenario.media) &&
    (scenario.description === undefined || isText(scenario.description)) && Array.isArray(scenario.steps) &&
    scenario.steps.length > 0 && scenario.steps.every(step =>
      step && required(step.description) && validMedia(step.media) && contractIds.has(step.contractId))) || !unique(data.scenarios)) {
    throw new Error('В файле есть некорректные сценарии или ссылки на отсутствующие контракты.');
  }
  if (!data.images.every(i => validImage(i) && coordinate(i.x) && coordinate(i.y)) || !unique(data.images)) {
    throw new Error('В файле есть некорректные вложения.');
  }
  return data;
}
