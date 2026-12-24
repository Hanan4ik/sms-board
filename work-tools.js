import { t } from './i18n.js';
import { isPart } from './model.js';
import { departmentPath } from './workspace.js';

export const taskStates = { todo: 'К выполнению', doing: 'В работе', done: 'Готово' };
export const taskTypes = { architecture: 'Спроектировать архитектуру', contract: 'Контракт', implementation: 'Реализация' };

export function createWorkTools(ui) {
  const { workspace, board, save, redraw, dialog, openDialog, escape, field, textarea, combo, readImage, showToast } = ui;
  const deptList = () => workspace.departments ?? [];
  const people = () => workspace.members ?? [];
  const boardTasks = () => board().tasks ?? [];
  const path = id => departmentPath(deptList(), id);
  const button = (label, action, id = '', primary = false) => '<button class="button' + (primary ? ' primary' : '') +
    '" type="button" data-work="' + action + '" data-id="' + escape(id) + '">' + t(label) + '</button>';
  const options = records => Object.entries(records).map(([id, name]) => [id, t(name)]);
  const close = '<button class="button" type="button" data-action="cancel-dialog">';
  const submit = () => close + t('Отмена') + '</button><button class="button primary" type="submit">' + t('Сохранить') + '</button>';
  function show(title, content, footer, onSubmit, options) {
    const form = openDialog(t(title), content, footer, onSubmit, options);
    dialog.classList.add('readme-dialog');
    return form;
  }
  function onClick(form, handler) {
    form.addEventListener('click', event => {
      const control = event.target.closest('[data-work]');
      if (control) handler(control.dataset.work, control.dataset.id);
    });
  }
  function safeContact(line) {
    const parts = line.split('|');
    const label = parts[0].trim();
    const target = parts.length > 1 ? parts.slice(1).join('|').trim() : label;
    let url = target;
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) url = 'mailto:' + target;
    if (/^(https?:\/\/|mailto:|tel:)[^\s]+$/i.test(url)) {
      return '<a href="' + escape(url) + '" target="_blank" rel="noopener noreferrer">' + escape(label) + '</a>';
    }
    return escape(line);
  }
  function memberCard(member, department) {
    const avatar = member.avatar ? '<img class="member-avatar" alt="" src="data:' + escape(member.avatar.mime) +
      ';base64,' + escape(member.avatar.data) + '">' :
      '<span class="member-avatar">' + escape([...member.name][0]?.toUpperCase() ?? '') + '</span>';
    return '<div class="member-card">' + avatar + '<div><strong>' + escape(member.name) + '</strong><small>' +
      t(member.type === 'ai' ? 'ИИ' : 'Человек') + ' · ' + escape(path(member.departmentId) || t('Без отдела')) + '</small><p>' +
      escape(member.role) + (department?.leadId === member.id ? ' · ' + t('Тимлид отдела') : '') + '</p><p>' +
      escape(member.about) + '</p>' + (member.contacts.length ? '<ul>' +
      member.contacts.map(line => '<li>' + safeContact(line) + '</li>').join('') + '</ul>' : '') +
      button('Править', 'member', member.id) + '</div></div>';
  }
  function team() {
    function branches(parentId) {
      return deptList().filter(department => department.parentId === parentId).map(department =>
        '<details class="workspace-department" open><summary>' + escape(department.name) +
        '</summary><p>' + escape(department.description) + '</p><div class="workspace-toolbar">' +
        button('Изменить отдел', 'edit-department', department.id) + button('Добавить человека или ИИ', 'new-member', department.id) +
        button('Добавить подотдел', 'new-department', department.id) +
        button('Удалить отдел', 'delete-department', department.id) + '</div><div class="member-grid">' +
        people().filter(member => member.departmentId === department.id).map(member => memberCard(member, department)).join('') +
        '</div>' + branches(department.id) + '</details>').join('');
    }
    const unassigned = people().filter(member => !member.departmentId);
    const form = show('Команда', (branches(null) || '<p>' + t('Создайте первый отдел.') + '</p>') +
      (unassigned.length ? '<h3>' + t('Без отдела') + '</h3><div class="member-grid">' +
        unassigned.map(member => memberCard(member)).join('') + '</div>' : ''),
      button('Новый отдел', 'new-department', '', true), undefined, { resetHistory: true });
    onClick(form, (action, id) => {
      if (action === 'new-department' || action === 'edit-department') {
        departmentForm(action === 'edit-department' ? deptList().find(item => item.id === id) : null, id || null);
      } else if (action === 'delete-department') {
        confirmDepartmentDeletion(deptList().find(item => item.id === id));
      } else if (action === 'member' || action === 'new-member') {
        memberForm(action === 'member' ? people().find(item => item.id === id) : null, id);
      }
    });
  }
  function confirmDepartmentDeletion(department) {
    if (!department) return;
    const modules = workspace.boards.flatMap(item => item.board.modules).filter(module => module.departmentId === department.id);
    const members = people().filter(member => member.departmentId === department.id);
    const children = deptList().filter(item => item.parentId === department.id);
    show('Удалить отдел?', '<p>' + escape(path(department.id)) + '</p><ul>' +
      '<li>' + t('Модули, которые получат «Без отдела»') + ' · ' + modules.length + '</li>' +
      '<li>' + t('Участники, которые получат «Без отдела»') + ' · ' + members.length + '</li>' +
      '<li>' + t('Подотделы, которые поднимутся на уровень выше') + ' · ' + children.length + '</li></ul>',
      close + t('Отмена') + '</button><button class="button danger" type="submit">' + t('Удалить отдел') + '</button>',
      () => {
        workspace.departments = deptList().filter(item => item !== department);
        for (const child of children) child.parentId = department.parentId;
        for (const member of members) member.departmentId = null;
        for (const module of modules) {
          delete module.departmentId;
          module.owner = '';
        }
        save();
        redraw();
        team();
        return false;
      });
  }
  function departmentForm(department, parentId) {
    show(department ? 'Изменить отдел' : 'Новый отдел',
      field(t('Название'), 'name', department?.name ?? '', 'required maxlength="100"') +
      textarea(t('Описание'), 'description', department?.description ?? '') +
      (department ? '' : field(t('Имя тимлида'), 'lead', t('Тимлид отдела'), 'required maxlength="100"')), submit(),
      (form, values) => {
        const name = values.get('name').trim();
        if (!name || (!department && !values.get('lead').trim())) return false;
        const description = values.get('description').trim();
        if (department) Object.assign(department, { name, description });
        else {
          const id = crypto.randomUUID();
          const leadId = crypto.randomUUID();
          (workspace.departments ??= []).push({ id, parentId, name, description, leadId });
          (workspace.members ??= []).push({ id: leadId, departmentId: id, name: values.get('lead').trim(),
            type: 'human', role: t('Тимлид отдела'), about: '', contacts: [] });
        }
        save();
        redraw();
        team();
        return false;
      });
  }
  function memberForm(member, departmentId) {
    let avatar = member?.avatar;
    const form = show(member ? 'Изменить участника' : 'Добавить человека или ИИ',
      '<p>' + escape(path(member ? member.departmentId : departmentId) || t('Без отдела')) + '</p>' +
      field(t('Имя'), 'name', member?.name ?? '', 'required maxlength="100"') +
      (member && !member.departmentId ? combo(t('Отдел'), 'department', [['', t('Без отдела')],
        ...deptList().map(item => [item.id, path(item.id)])], '') : '') +
      combo(t('Тип члена команды'), 'type', [['human', t('Человек')], ['ai', t('ИИ')]], member?.type ?? 'human') +
      field(t('Должность'), 'role', member?.role ?? '', 'maxlength="100"') +
      textarea(t('О члене команды'), 'about', member?.about ?? '') +
      textarea(t('Контакты · по одному на строку'), 'contacts', (member?.contacts ?? []).join('\n')) +
      '<label class="form-field">' + t('Аватар') + '<input type="file" name="avatarFile" accept="image/png,image/jpeg,image/webp,image/gif"></label>' +
      button('Убрать аватар', 'clear-avatar') + '<p data-avatar-status></p>',
      (member ? button('Удалить участника', 'delete-member', member.id) : '') + submit(), (form, values) => {
        const name = values.get('name').trim();
        if (!name) return false;
        const fields = { name, type: values.get('type'), role: values.get('role').trim(), about: values.get('about').trim(),
          contacts: values.get('contacts').split('\n').map(line => line.trim()).filter(Boolean), avatar };
        if (member) Object.assign(member, fields, { departmentId: values.get('department') || member.departmentId });
        else (workspace.members ??= []).push({ id: crypto.randomUUID(), departmentId, ...fields });
        save();
        team();
        return false;
      });
    onClick(form, action => {
      if (action === 'delete-member') return confirmMemberDeletion(member);
      if (action !== 'clear-avatar') return;
      avatar = undefined;
      form.elements.avatarFile.value = '';
      form.querySelector('[data-avatar-status]').textContent = t('Аватар убран');
    });
    form.elements.avatarFile.addEventListener('change', async () => {
      const file = form.elements.avatarFile.files[0];
      if (!file) return;
      const submit = form.querySelector('[type=submit]');
      const status = form.querySelector('[data-avatar-status]');
      const clearButton = form.querySelector('[data-work=clear-avatar]');
      submit.disabled = true;
      clearButton.disabled = true;
      form.elements.avatarFile.disabled = true;
      try {
        avatar = await readImage(file);
        status.textContent = file.name;
      } catch (error) {
        status.textContent = error.message;
      } finally {
        submit.disabled = false;
        clearButton.disabled = false;
        form.elements.avatarFile.disabled = false;
      }
    });
  }

  function confirmMemberDeletion(member) {
    const department = deptList().find(item => item.leadId === member.id);
    const candidates = department ? people().filter(item => item.departmentId === department.id && item !== member) : [];
    const tasks = workspace.boards.flatMap(item => item.board.tasks ?? []).filter(task => task.assigneeId === member.id);
    const leadField = !department ? '' : candidates.length ?
      combo(t('Новый тимлид'), 'successor', [['', t('Выберите нового тимлида')], ...candidates.map(item => [item.id, item.name])], '', true) :
      field(t('Имя нового тимлида'), 'leadName', t('Тимлид отдела'), 'required maxlength="100"');
    show('Удалить участника?', '<p>' + escape(member.name) + '</p>' +
      (tasks.length ? '<p>' + t('Задачи, которые останутся без исполнителя') + ' · ' + tasks.length + '</p>' : '') + leadField,
    close + t('Отмена') + '</button><button class="button danger" type="submit">' + t('Удалить участника') + '</button>',
    (form, values) => {
      if (department) {
        if (candidates.length) {
          const successor = candidates.find(item => item.id === values.get('successor'));
          if (!successor) return false;
          department.leadId = successor.id;
        } else {
          const name = values.get('leadName').trim();
          if (!name) return false;
          const id = crypto.randomUUID();
          department.leadId = id;
          workspace.members.push({ id, departmentId: department.id, name, type: 'human',
            role: t('Тимлид отдела'), about: '', contacts: [] });
        }
      }
      workspace.members = people().filter(item => item !== member);
      for (const task of tasks) {
        task.assigneeId = '';
        task.assigneeName = '';
      }
      save();
      redraw();
      team();
      return false;
    });
  }
  function taskLinks(task) {
    const current = board();
    return [...task.moduleIds.map(id => current.modules.find(item => item.id === id)?.name),
      ...task.contractIds.map(id => current.contracts.find(item => item.id === id)?.name)].filter(Boolean).join(' · ');
  }
  function kanban() {
    const form = show('Канбан', '<div class="kanban-columns">' + Object.entries(taskStates).map(([id, name]) =>
      '<section class="kanban-column" data-status="' + id + '"><h3>' + t(name) + '</h3>' +
      boardTasks().filter(task => task.status === id).map(task => '<button type="button" class="contract-card" draggable="true" data-work="edit-task" data-id="' +
        escape(task.id) + '"><small>' + t(taskTypes[task.type]) + '</small><strong>' + escape(task.title) + '</strong><small>' +
        escape(people().find(member => member.id === task.assigneeId)?.name ?? task.assigneeName ?? '') + '</small><small>' +
        escape(taskLinks(task)) + '</small></button>').join('') + '</section>').join('') + '</div>',
    button('Новая задача', 'new-task', '', true), undefined, { resetHistory: true });
    onClick(form, (action, id) => taskForm(action === 'edit-task' ? boardTasks().find(item => item.id === id) : null));
    form.addEventListener('dragstart', event => {
      const card = event.target.closest('[data-work="edit-task"]');
      if (!card) return;
      event.dataTransfer.setData('application/x-sms-task', card.dataset.id);
      event.dataTransfer.effectAllowed = 'move';
    });
    form.addEventListener('dragover', event => {
      if (event.target.closest('.kanban-column') && event.dataTransfer.types.includes('application/x-sms-task')) event.preventDefault();
    });
    form.addEventListener('drop', event => {
      const column = event.target.closest('.kanban-column');
      const task = boardTasks().find(item => item.id === event.dataTransfer.getData('application/x-sms-task'));
      if (!column || !task) return;
      event.preventDefault();
      task.status = column.dataset.status;
      save();
      redraw();
      kanban();
    });
  }
  function taskForm(task) {
    const current = board();
    const moduleOptions = [['', t('Выберите модуль')], ...current.modules.filter(item => !isPart(item))
      .map(item => [item.id, ui.modulePath(item.id)])];
    const contractOptions = current.contracts.map(item => [item.id, item.name]);
    const empty = name => [['', t(name)]];
    const multi = (title, name, entries, selected) => '<label class="form-field">' + t(title) + '<select multiple name="' + name + '">' +
      entries.map(([id, label]) => '<option value="' + escape(id) + '"' +
        (selected.includes(id) ? ' selected' : '') + '>' + escape(label) + '</option>').join('') + '</select></label>';
    const form = show(task ? 'Изменить задачу' : 'Новая задача',
      field(t('Название'), 'title', task?.title ?? '', 'required maxlength="120"') +
      combo(t('Тип'), 'type', options(taskTypes), task?.type ?? 'architecture') +
      combo(t('Статус'), 'status', options(taskStates), task?.status ?? 'todo') +
      combo(t('Исполнитель'), 'assigneeId', [...empty('Без исполнителя'), ...people().map(member =>
        [member.id, member.name + ' · ' + (path(member.departmentId) || t('Без отдела'))])], task?.assigneeId ?? '') +
      textarea(t('Описание'), 'description', task?.description ?? '') +
      '<div class="field-row" data-task-links="contract">' +
      combo(t('Модуль 1'), 'a', moduleOptions, task?.moduleIds[0] ?? '') +
      combo(t('Модуль 2'), 'b', moduleOptions, task?.moduleIds[1] ?? '') + '</div>' +
      '<div data-task-links="architecture">' + combo(t('Модуль'), 'module', [...empty('Без модуля'), ...moduleOptions.slice(1)],
        task?.moduleIds[0] ?? '') + '</div><div class="field-row" data-task-links="implementation">' +
      multi('Модули', 'modules', moduleOptions.slice(1), task?.moduleIds ?? []) +
      multi('Контракты', 'contracts', contractOptions, task?.contractIds ?? []) +
      '</div><p data-task-error role="status"></p>',
      (task ? button('Удалить', 'delete-task', task.id) : '') + submit(), (form, values) => {
        const type = values.get('type');
        const moduleIds = type === 'contract' ? [values.get('a'), values.get('b')].filter(Boolean) :
          type === 'architecture' ? [values.get('module')].filter(Boolean) : values.getAll('modules');
        const contractIds = type === 'implementation' ? values.getAll('contracts') : [];
        const title = values.get('title').trim();
        if (!title || (type === 'contract' && new Set(moduleIds).size !== 2) ||
            (type === 'implementation' && !moduleIds.length && !contractIds.length)) {
          form.querySelector('[data-task-error]').textContent = t('Укажите название и допустимые привязки для этого типа задачи.');
          return false;
        }
        const assigneeId = values.get('assigneeId');
        const fields = { type, title, status: values.get('status'), description: values.get('description'),
          assigneeId, assigneeName: people().find(member => member.id === assigneeId)?.name ?? '', moduleIds, contractIds };
        if (task) Object.assign(task, fields);
        else (current.tasks ??= []).push({ id: crypto.randomUUID(), ...fields });
        save();
        redraw();
        kanban();
        return false;
      });
    const update = () => {
      for (const group of form.querySelectorAll('[data-task-links]')) group.hidden = group.dataset.taskLinks !== form.elements.type.value;
    };
    form.elements.type.addEventListener('change', update);
    update();
    onClick(form, (action, id) => {
      if (action !== 'delete-task') return;
      show('Удалить задачу?', '<p>' + escape(task.title) + '</p>', submit(), () => {
        current.tasks = boardTasks().filter(item => item.id !== id);
        save();
        redraw();
        kanban();
        return false;
      });
    });
  }
  return { team, kanban };
}
