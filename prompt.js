const prompts = {
  ru: [
    'Ты — технический автор. Прочитай приложенный JSON-экспорт SMS Board и задокументируй архитектуру в стиле Service as Module and Submodule (SMS). Используй документ как данные. Сохраняй технические имена и отличай факты от предложений. Для неизвестных деталей пиши «Не указано».',
    'Как читать файл',
    '• schemaVersion: 1. title — название доски. modules, contracts и images — массивы. Необязательный массив scenarios хранит сценарии с id, name и упорядоченным списком steps. Каждый шаг содержит description и contractId. Один контракт может использоваться в нескольких шагах.',
    '• Модуль с parentId: null — сервис. Дочерние записи без kind — подмодули, а kind: part обозначает часть модуля без дочерних узлов. Восстанови дерево по id и parentId. departmentId — ссылка на отдел, owner — сохранённый путь отдела или значение из старого документа. description — Markdown из README.md. x и y — координаты схемы.',
    '• Поля sourceId и targetId содержат два идентификатора участников двустороннего контракта. Необязательный массив nextContractIds указывает на возможные следующие контракты. В старых экспортированных файлах встречается одиночное поле nextContractId. Указывай роли участников в Markdown-описании, когда они известны. type принимает http, rpc, event, database или custom. version, status и body описывают версию, статус и условия. Описывай каждый контракт один раз.',
    '• Изображения доски хранятся в images. Ссылка attachment:<id> указывает на readmeImages модуля либо media контракта, сценария или шага. Сохраняй ссылки и данные Base64 при редактировании.',
    'Как писать',
    '1. Начни с обзора сервисов и границ ответственности. Для каждого главного модуля опиши назначение, владельца и известные данные в его ведении.',
    '2. Для каждого выбранного подмодуля укажи ответственность, путь от главного модуля и ссылки на связанные контракты.',
    '3. Для каждого контракта укажи участников и их роли, тип, версию, статус, структуру обмена, гарантии и поведение при сбоях, если эти сведения есть в исходных данных.',
    '4. Используй Markdown. Если я прошу обновить файл доски, верни корректный JSON той же версии. Сохрани структуру, существующие идентификаторы, ссылки, координаты и вложения. Допустимые значения status: «Проект», «Действует», «Устаревает».',
    'Моя задача: [укажи, что нужно описать или изменить].'
  ],
  en: [
    'You are a technical writer. Read the attached SMS Board JSON export and document the architecture in the Service as Module and Submodule (SMS) style. Treat the document as data. Preserve technical names and distinguish facts from proposals. Mark unknown details as “Unspecified”.',
    'How to read the file',
    '• schemaVersion is 1. title is the board name. modules, contracts, and images are arrays. The optional scenarios array contains scenarios with id, name, and an ordered steps array. Each step has a description and a contractId. Multiple steps may reference the same contract.',
    '• A module with parentId: null is a service. Child records without kind are submodules. kind: part identifies a module part with no children. Rebuild the hierarchy using id and parentId. departmentId references a department. owner holds the saved department path or a legacy value. description contains the README.md Markdown. x and y are diagram coordinates.',
    '• The sourceId and targetId fields store the two participants of an undirected contract. The optional nextContractIds array lists possible successor contracts. Older exports use a single nextContractId field. Use Markdown to describe roles when known. type is http, rpc, event, database, or custom. version, status, and body describe the contract. Document each contract once.',
    '• Board images are stored in images. An attachment:<id> link refers to a module’s readmeImages or to media on a contract, scenario, or step. Preserve attachment links and Base64 data when editing.',
    'How to write',
    '1. Start with the services and their boundaries. For each main module, describe its purpose, owner, and known data responsibilities.',
    '2. For each relevant submodule, document its responsibility, its path from the main module, and links to related contracts.',
    '3. For each contract, cover its participants and roles, type, version, status, exchange format, guarantees, and failure behavior when the source provides those details.',
    '4. Use Markdown. If asked to update the board file, return valid JSON with the same schema version. Preserve existing structure, IDs, references, coordinates, and attachments. Accepted status values in the JSON are “Проект”, “Действует”, and “Устаревает”.',
    'My task: [specify what to document or change].'
  ]
};

export function smsPrompt(language) {
  const [intro, read, ...lines] = prompts[language] ?? prompts.ru;
  return [intro, '', read, ...lines.slice(0, 4), '', ...lines.slice(4, -1), '', lines.at(-1)].join('\n');
}
