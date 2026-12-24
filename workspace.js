import { parseBoard, starterBoard } from './model.js';

const workspaceKey = 'sms-workspace-v1';
const legacyKey = 'sms-board-v1';
const preferencesKey = 'sms-preferences-v1';

export function departmentPath(departments, id) {
  const names = [];
  for (let department = departments.find(item => item.id === id); department;
    department = departments.find(item => item.id === department.parentId)) {
    names.unshift(department.name);
  }
  return names.join(' / ');
}

export function newBoard(title) {
  return { schemaVersion: 1, title, modules: [], contracts: [], scenarios: [], images: [] };
}

export function loadWorkspace() {
  try {
    const saved = JSON.parse(localStorage.getItem(workspaceKey));
    if (saved && Array.isArray(saved.boards) && saved.boards.length) {
      return saved;
    }
    const legacy = localStorage.getItem(legacyKey);
    if (legacy) {
      return { activeId: 'original', boards: [{ id: 'original', board: parseBoard(legacy) }] };
    }
  } catch {
    // The sample remains available if browser storage cannot be read.
  }
  return { activeId: 'sample', boards: [{ id: 'sample', board: starterBoard() }] };
}

export function saveWorkspace(workspace) {
  localStorage.setItem(workspaceKey, JSON.stringify(workspace));
  localStorage.removeItem(legacyKey);
}

export function loadPreferences() {
  try {
    return JSON.parse(localStorage.getItem(preferencesKey)) ?? {};
  } catch {
    return {};
  }
}

export function savePreferences(preferences) {
  try {
    localStorage.setItem(preferencesKey, JSON.stringify(preferences));
  } catch {
    // Preferences still apply to this page when browser storage is disabled.
  }
}
