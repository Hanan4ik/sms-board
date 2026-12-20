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

function validImage(image) {
  return image && typeof image.id === 'string' && image.id.trim() &&
    typeof image.name === 'string' && image.name.trim() && supportedImages.has(image.mime) &&
    typeof image.data === 'string' && /^[A-Za-z0-9+/]+={0,2}$/.test(image.data) && image.data.length % 4 === 0;
}

export function parseBoard(raw) {
  const data = JSON.parse(raw);
  const error = 'Файл не соответствует формату доски SMS Board (версия 1).';
  const isText = value => typeof value === 'string';
  const required = value => isText(value) && value.trim().length > 0;
  const coordinate = value => Number.isFinite(value) && Math.abs(value) <= 100000;
  const unique = items => new Set(items.map(item => item.id)).size === items.length;
  if (!data || data.schemaVersion !== 1 || !required(data.title) ||
      !Array.isArray(data.modules) || !Array.isArray(data.contracts) || !Array.isArray(data.images)) {
    throw new Error(error);
  }
  if (!data.modules.every(m => m && required(m.id) && required(m.name) &&
      isText(m.owner) && isText(m.description) && coordinate(m.x) && coordinate(m.y)) || !unique(data.modules)) {
    throw new Error(error);
  }
  if (!data.modules.every(m => m.readmeImages === undefined ||
      (Array.isArray(m.readmeImages) && m.readmeImages.every(validImage) && unique(m.readmeImages)))) {
    throw new Error('В файле есть некорректные изображения README.');
  }
  const moduleMap = new Map(data.modules.map(m => [m.id, m]));
  for (const module of data.modules) {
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
      isText(c.version) && isText(c.body) && moduleMap.has(c.sourceId) &&
      moduleMap.has(c.targetId) && c.sourceId !== c.targetId) || !unique(data.contracts)) {
    throw new Error('В файле есть некорректные контракты или ссылки на отсутствующие модули.');
  }
  const contractIds = new Set(data.contracts.map(contract => contract.id));
  if (data.scenarios === undefined) data.scenarios = [];
  if (!Array.isArray(data.scenarios) || !data.scenarios.every(scenario =>
    scenario && required(scenario.id) && required(scenario.name) && Array.isArray(scenario.steps) &&
    scenario.steps.length > 0 && scenario.steps.every(step =>
      step && required(step.description) && contractIds.has(step.contractId))) || !unique(data.scenarios)) {
    throw new Error('В файле есть некорректные сценарии или ссылки на отсутствующие контракты.');
  }
  if (!data.images.every(i => validImage(i) && coordinate(i.x) && coordinate(i.y)) || !unique(data.images)) {
    throw new Error('В файле есть некорректные вложения.');
  }
  return data;
}
