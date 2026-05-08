/* ===========================
   TASKY — app.js
   Full To-Do App Logic
   =========================== */

'use strict';

// ─── State ───────────────────────────────────────
const STORAGE_KEY = 'tasky_tasks';

let tasks = loadTasks();
let activeFilter = 'all';
let searchQuery = '';
let sortMode = 'newest';
let editingId = null;

// ─── DOM Refs ────────────────────────────────────
const taskInput = document.getElementById('task-input');
const addBtn = document.getElementById('add-btn');
const prioritySelect = document.getElementById('priority-select');
const categorySelect = document.getElementById('category-select');
const dueDateInput = document.getElementById('due-date');
const taskList = document.getElementById('task-list');
const emptyState = document.getElementById('empty-state');
const searchInput = document.getElementById('search-input');
const sortSelect = document.getElementById('sort-select');
const filterTabs = document.querySelectorAll('.filter-tab');
const clearCompletedBtn = document.getElementById('clear-completed-btn');
const footerInfo = document.getElementById('footer-info');
const headerDate = document.getElementById('header-date');
const progressRingFill = document.getElementById('progress-ring-fill');
const progressText = document.getElementById('progress-text');
const toast = document.getElementById('toast');

// Stats
const statTotalNum = document.getElementById('stat-total-num');
const statActiveNum = document.getElementById('stat-active-num');
const statDoneNum = document.getElementById('stat-done-num');
const statHighNum = document.getElementById('stat-high-num');

// Modal
const modalOverlay = document.getElementById('modal-overlay');
const modalClose = document.getElementById('modal-close');
const modalCancel = document.getElementById('modal-cancel');
const modalSave = document.getElementById('modal-save');
const editInput = document.getElementById('edit-input');
const editPriority = document.getElementById('edit-priority');
const editCategory = document.getElementById('edit-category');
const editDue = document.getElementById('edit-due');
const editNotes = document.getElementById('edit-notes');

// ─── Init ────────────────────────────────────────
function init() {
  setHeaderDate();
  render();
  attachListeners();
}

function setHeaderDate() {
  const now = new Date();
  const opts = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
  headerDate.textContent = now.toLocaleDateString(undefined, opts);
}

// ─── Storage ─────────────────────────────────────
function loadTasks() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveTasks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

// ─── Task CRUD ───────────────────────────────────
function createTask(text, priority, category, dueDate) {
  return {
    id: crypto.randomUUID(),
    text: text.trim(),
    completed: false,
    priority,
    category,
    dueDate: dueDate || null,
    notes: '',
    createdAt: Date.now(),
  };
}

function addTask() {
  const text = taskInput.value.trim();
  if (!text) {
    shakeInput();
    return;
  }
  const task = createTask(
    text,
    prioritySelect.value,
    categorySelect.value,
    dueDateInput.value
  );
  tasks.unshift(task);
  saveTasks();
  taskInput.value = '';
  dueDateInput.value = '';
  prioritySelect.value = 'medium';
  categorySelect.value = 'general';
  render();
  showToast('✦ Task added!');
  taskInput.focus();
}

function toggleTask(id) {
  const task = tasks.find(t => t.id === id);
  if (task) {
    task.completed = !task.completed;
    saveTasks();
    render();
    showToast(task.completed ? '✓ Task completed!' : '↩ Task reopened');
  }
}

function deleteTask(id) {
  const item = document.querySelector(`[data-id="${id}"]`);
  if (item) {
    item.classList.add('removing');
    item.addEventListener('animationend', () => {
      tasks = tasks.filter(t => t.id !== id);
      saveTasks();
      render();
    }, { once: true });
  }
  showToast('🗑 Task removed');
}

function openEditModal(id) {
  const task = tasks.find(t => t.id === id);
  if (!task) return;
  editingId = id;
  editInput.value = task.text;
  editPriority.value = task.priority;
  editCategory.value = task.category;
  editDue.value = task.dueDate || '';
  editNotes.value = task.notes || '';
  modalOverlay.hidden = false;
  editInput.focus();
}

function saveEdit() {
  const text = editInput.value.trim();
  if (!text) return;
  const task = tasks.find(t => t.id === editingId);
  if (task) {
    task.text = text;
    task.priority = editPriority.value;
    task.category = editCategory.value;
    task.dueDate = editDue.value || null;
    task.notes = editNotes.value.trim();
    saveTasks();
    render();
    showToast('✏️ Task updated!');
  }
  closeModal();
}

function closeModal() {
  modalOverlay.hidden = true;
  editingId = null;
}

function clearCompleted() {
  const count = tasks.filter(t => t.completed).length;
  if (!count) return;
  tasks = tasks.filter(t => !t.completed);
  saveTasks();
  render();
  showToast(`🧹 Cleared ${count} completed task${count > 1 ? 's' : ''}`);
}

// ─── Filtering & Sorting ─────────────────────────
function getFilteredTasks() {
  let list = [...tasks];

  // Filter
  switch (activeFilter) {
    case 'active':    list = list.filter(t => !t.completed); break;
    case 'completed': list = list.filter(t => t.completed); break;
    case 'high':      list = list.filter(t => t.priority === 'high'); break;
  }

  // Search
  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    list = list.filter(t =>
      t.text.toLowerCase().includes(q) ||
      (t.notes && t.notes.toLowerCase().includes(q)) ||
      t.category.toLowerCase().includes(q)
    );
  }

  // Sort
  const PRIORITY_ORDER = { high: 0, medium: 1, low: 2, none: 3 };
  switch (sortMode) {
    case 'oldest':   list.sort((a, b) => a.createdAt - b.createdAt); break;
    case 'priority': list.sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]); break;
    case 'due':
      list.sort((a, b) => {
        if (!a.dueDate && !b.dueDate) return 0;
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return new Date(a.dueDate) - new Date(b.dueDate);
      });
      break;
    case 'az':       list.sort((a, b) => a.text.localeCompare(b.text)); break;
    default:         list.sort((a, b) => b.createdAt - a.createdAt); // newest
  }

  return list;
}

// ─── Render ──────────────────────────────────────
function render() {
  const filtered = getFilteredTasks();

  updateStats();
  updateProgressRing();
  updateFooter();

  taskList.innerHTML = '';

  if (filtered.length === 0) {
    emptyState.classList.add('visible');
  } else {
    emptyState.classList.remove('visible');
    filtered.forEach(task => {
      taskList.appendChild(buildTaskItem(task));
    });
  }
}

function buildTaskItem(task) {
  const li = document.createElement('li');
  li.className = `task-item${task.completed ? ' completed' : ''}`;
  li.dataset.id = task.id;
  li.dataset.priority = task.priority;

  // Due date display
  const today = new Date().toISOString().split('T')[0];
  const isOverdue = task.dueDate && !task.completed && task.dueDate < today;
  const duePart = task.dueDate
    ? `<span class="task-due${isOverdue ? ' overdue' : ''}">
         ${isOverdue ? '⚠️' : '📅'} ${formatDueDate(task.dueDate)}
       </span>`
    : '';

  // Notes preview
  const notesPart = task.notes
    ? `<p class="task-notes-preview">${escapeHtml(task.notes)}</p>`
    : '';

  const catLabel = getCategoryLabel(task.category);

  li.innerHTML = `
    <div class="task-checkbox-wrap">
      <input
        type="checkbox"
        class="task-checkbox"
        id="check-${task.id}"
        ${task.completed ? 'checked' : ''}
        aria-label="Mark task as ${task.completed ? 'incomplete' : 'complete'}"
      />
    </div>
    <div class="task-content">
      <label class="task-text" for="check-${task.id}">${highlightSearch(escapeHtml(task.text))}</label>
      <div class="task-meta">
        <span class="task-badge badge-category">${catLabel}</span>
        ${task.priority !== 'none' ? `<span class="task-badge badge-priority-${task.priority}">${task.priority}</span>` : ''}
        ${duePart}
      </div>
      ${notesPart}
    </div>
    <div class="task-actions">
      <button class="task-action-btn edit" data-id="${task.id}" title="Edit task" aria-label="Edit task">✏️</button>
      <button class="task-action-btn delete" data-id="${task.id}" title="Delete task" aria-label="Delete task">🗑</button>
    </div>
  `;

  // Checkbox listener
  li.querySelector('.task-checkbox').addEventListener('change', () => toggleTask(task.id));
  li.querySelector('.task-action-btn.edit').addEventListener('click', () => openEditModal(task.id));
  li.querySelector('.task-action-btn.delete').addEventListener('click', () => deleteTask(task.id));

  return li;
}

// ─── Stats & Progress ────────────────────────────
function updateStats() {
  const total = tasks.length;
  const done = tasks.filter(t => t.completed).length;
  const active = total - done;
  const high = tasks.filter(t => t.priority === 'high' && !t.completed).length;

  statTotalNum.textContent = total;
  statActiveNum.textContent = active;
  statDoneNum.textContent = done;
  statHighNum.textContent = high;
}

function updateProgressRing() {
  const total = tasks.length;
  const done = tasks.filter(t => t.completed).length;
  const pct = total === 0 ? 0 : Math.round((done / total) * 100);
  const circumference = 2 * Math.PI * 22; // r=22
  const offset = circumference - (pct / 100) * circumference;

  progressRingFill.style.strokeDashoffset = offset;
  progressText.textContent = `${pct}%`;
}

function updateFooter() {
  const active = tasks.filter(t => !t.completed).length;
  footerInfo.textContent = `${active} task${active !== 1 ? 's' : ''} remaining`;
}

// ─── Utilities ───────────────────────────────────
function shakeInput() {
  taskInput.style.animation = 'none';
  taskInput.offsetHeight; // reflow
  taskInput.style.animation = 'shake 0.4s ease';
  taskInput.addEventListener('animationend', () => { taskInput.style.animation = ''; }, { once: true });
}

let toastTimer = null;
function showToast(msg) {
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2400);
}

function escapeHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function highlightSearch(text) {
  if (!searchQuery) return text;
  const escaped = escapeHtml(searchQuery).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return text.replace(new RegExp(`(${escaped})`, 'gi'), '<mark style="background:rgba(124,92,252,0.3);border-radius:3px;padding:0 2px;">$1</mark>');
}

function formatDueDate(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const today = new Date();
  today.setHours(0,0,0,0);
  const diff = Math.round((date - today) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  if (diff < 0) return `${Math.abs(diff)}d overdue`;
  if (diff < 7) return `In ${diff}d`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function getCategoryLabel(cat) {
  const map = {
    general: '📌 General',
    work: '💼 Work',
    personal: '🧘 Personal',
    shopping: '🛒 Shopping',
    health: '❤️ Health',
  };
  return map[cat] || cat;
}

// ─── Event Listeners ─────────────────────────────
function attachListeners() {
  // Add task
  addBtn.addEventListener('click', addTask);
  taskInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') addTask();
  });

  // Filters
  filterTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      filterTabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      activeFilter = tab.dataset.filter;
      render();
    });
  });

  // Sort
  sortSelect.addEventListener('change', () => {
    sortMode = sortSelect.value;
    render();
  });

  // Search
  let searchDebounce;
  searchInput.addEventListener('input', () => {
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(() => {
      searchQuery = searchInput.value.trim();
      render();
    }, 200);
  });

  // Clear completed
  clearCompletedBtn.addEventListener('click', clearCompleted);

  // Modal
  modalClose.addEventListener('click', closeModal);
  modalCancel.addEventListener('click', closeModal);
  modalSave.addEventListener('click', saveEdit);
  modalOverlay.addEventListener('click', e => {
    if (e.target === modalOverlay) closeModal();
  });
  editInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') saveEdit();
    if (e.key === 'Escape') closeModal();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !modalOverlay.hidden) closeModal();
  });
}

// ─── Inject SVG gradient for ring ───────────────
(function injectSvgDefs() {
  const svg = document.querySelector('.progress-ring');
  const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
  defs.innerHTML = `
    <linearGradient id="ring-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#7c5cfc"/>
      <stop offset="100%" stop-color="#c47aff"/>
    </linearGradient>`;
  svg.prepend(defs);
})();

// ─── Add shake keyframe dynamically ─────────────
(function injectShakeKeyframe() {
  const style = document.createElement('style');
  style.textContent = `
    @keyframes shake {
      0%,100%{transform:translateX(0)}
      20%{transform:translateX(-6px)}
      40%{transform:translateX(6px)}
      60%{transform:translateX(-4px)}
      80%{transform:translateX(4px)}
    }`;
  document.head.appendChild(style);
})();

// ─── Bootstrap ───────────────────────────────────
init();
