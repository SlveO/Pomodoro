// renderer/app.js (ES module, 单一入口)
const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));
const el = (id) => document.getElementById(id);

// ---------- state & persistence ----------
const LS_KEY = 'bb_pomodoro_v1';
const defaults = {
  work:25, short:5, long:15, longGap:4,
  rounds:0, lastMode:'work',
  todos: { '默认': [] }, category:'默认',
  remindType: 'window' // 新增：提醒方式
};
let state = Object.assign({}, defaults, JSON.parse(localStorage.getItem(LS_KEY) || '{}'));

// ensure todos init
if (!state.todos || typeof state.todos !== 'object') state.todos = { '默认': [] };
if (!Object.keys(state.todos).length) state.todos['默认'] = [];
if (!state.category || !state.todos[state.category]) state.category = Object.keys(state.todos)[0] || '默认';

// ---------- utility ----------
const secToStr = (s) => `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;
const saveState = () => { localStorage.setItem(LS_KEY, JSON.stringify(state)); };

// ---------- UI: view switch ----------
$$('.nav-btn').forEach(btn=>{
  btn.addEventListener('click', ()=> {
    $$('.nav-btn').forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');
    const view = btn.dataset.view;
    $$('.view').forEach(v=>v.classList.remove('active'));
    $(`#view-${view}`).classList.add('active');
  });
});

/**
 *  ===================窗口控制按钮===================
 */
if (window.appWindow) {
  $('#min-btn').addEventListener('click', ()=> window.appWindow.minimize());
  $('#max-btn').addEventListener('click', ()=> window.appWindow.toggleMaximize());
  $('#close-btn').addEventListener('click', ()=> window.appWindow.close());

  // --- 动态切换最大化按钮 ---
  window.appWindow.onMaximize(() => {
    const btn = $('#max-btn');
    btn.textContent = '❐';   // 还原图标
    btn.title = '还原';
  });
  window.appWindow.onUnmaximize(() => {
    const btn = $('#max-btn');
    btn.textContent = '▢';   // 最大化图标
    btn.title = '最大化';
  });
}

// document.getElementById('min-btn').addEventListener('click', ()=>{
//   document.body.style.visibility = 'hidden';
// })
// document.getElementById('max-btn').addEventListener('click', ()=>{
//   document.body.style.transform = 'scale(1)';
// })
document.getElementById('close-btn').addEventListener('click',()=>{
  window.close();
})

const fullscreenBtn = document.getElementById('fullscreen');

fullscreenBtn.addEventListener('click', () => {
  if (document.fullscreenElement){
    if(document.exitFullscreen){
      document.exitFullscreen();
    }
  }
  else{
    if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen();
    }
    else if (document.documentElement.webkitRequsetFullScreen)
    {
      document.documentElement.webkitRequsetFullScreen();
    };
  }
  
})


// ---------- ring setup ----------
const RADIUS = 48;
const CIRC = 2 * Math.PI * RADIUS;
const ringFg = document.querySelector('.ring-fg');
if (ringFg) {
  ringFg.style.strokeDasharray = String(CIRC);
  ringFg.style.strokeDashoffset = String(CIRC);
}

// ---------- timer state ----------
let mode = state.lastMode || 'work'; // 'work' | 'short' | 'long'
let totalSec = computeTotalSec(mode);
let left = totalSec;
let timerId = null;
let tStart = 0; // timestamp when timer actually started (for drift correction)

function computeTotalSec(m) {
  if (m === 'work') return (state.work || defaults.work) * 60;
  if (m === 'short') return (state.short || defaults.short) * 60;
  return (state.long || defaults.long) * 60;
}

function setMode(m) {
  mode = m;
  state.lastMode = m;
  totalSec = computeTotalSec(m);
  left = totalSec;
  updateDisplays();
  saveState();
}

function updateDisplays() {
  // text
  const td = $('#time-display');
  if (td) td.textContent = secToStr(left);
  // ring
  if (ringFg && totalSec > 0) {
    const pct = 1 - (left / totalSec);
    const offset = Math.max(0, CIRC * (1 - pct));
    ringFg.style.strokeDashoffset = String(offset);
  }
  // meta
  $('#mode-label').textContent = mode === 'work' ? '专注' : mode === 'short' ? '短休' : '长休';
  $('#rounds').textContent = String(state.rounds || 0);
}

function tick() {
  const elapsed = Math.floor((Date.now() - tStart) / 1000);
  left = Math.max(0, totalSec - elapsed);
  updateDisplays();
  if (left <= 0) {
    stopTimer();
    onFinish();
  }
}

function startTimer() {
  if (timerId) return;
  // set start considering already elapsed
  tStart = Date.now() - (totalSec - left) * 1000;
  timerId = setInterval(tick, 250);
  tick();
}
function stopTimer() {
  if (timerId) clearInterval(timerId);
  timerId = null;
}
function resetTimer() {
  stopTimer();
  left = totalSec;
  updateDisplays();
}

// --- 提示系统 ---
function showNotify(msg) {
  // 1. 音效
  const audio = new Audio('./assets/ring.mp3');
  audio.play().catch(()=>{});

  // 2. 页面动画提示
  const box = document.getElementById('notify-popup');
  if (box) {
    box.textContent = msg;
    box.classList.add('show');
    setTimeout(()=> box.classList.remove('show'), 2500);
  }

  // // 3. 桌面通知（如果允许）
  // if (window.Notification && Notification.permission === "granted") {
  //   new Notification("番茄+", { body: msg, icon: "🍅" });
  // } else if (window.Notification && Notification.permission !== "denied") {
  //   Notification.requestPermission();
  // }
}

// 获取弹窗元素
const popup = document.getElementById('popup');
const popupMessage = document.getElementById('popup-message');
const popupCloseButton = document.getElementById('popup-close');

// 显示弹窗并更新消息内容
function showPopup(message) {
  popupMessage.textContent = message;  // 设置弹窗中的消息
  popup.classList.add('show');  // 显示弹窗
  // 音效
  const audio = new Audio('./assets/ring.mp3');
  audio.play().catch(()=>{});
}

// 关闭弹窗
popupCloseButton.addEventListener('click', () => {
  popup.classList.remove('show');  // 隐藏弹窗
});

function showPopupWithAutoClose(message, duration = 5000) {
  showPopup(message);
  setTimeout(() => {
    popup.classList.remove('show');
  }, duration);
}


function showToast(msg, ms=1200)
{
  const box = document.getElementById('notify-popup');
  if(!box) return;
  const prev = box.textContent;
  box.textContent = msg;
  box.classList.add('show');
  setTimeout(()=>{
    box.classList.remove('show');
    box.textContent = prev || '';
  },ms);
}


function onFinish() {
  const finishedMode = mode;

  if (mode === 'work') {
    state.rounds = (state.rounds || 0) + 1;
    const needLong = (state.rounds % (state.longGap || defaults.longGap) === 0);
    setMode(needLong ? 'long' : 'short');
    // showNotify("🎉 专注完成！休息一下吧");
  } else {
    setMode('work');
    // showNotify("⏱ 休息结束，开始专注！");
  }

  const notificationMessage = ((finishedMode === 'work')
    ? "🎉 专注完成！休息一下吧"
    : "⏱ 休息结束，开始专注！");

  // // 根据提醒方式执行
  // if (state.remindType === "window") {
  //   // 方案 B：置顶小窗口（调用 main.js 打开的窗口）
  //   const audio = new Audio('./assets/ring.mp3');
  //   audio.play().catch(()=>{});
  //   window.electronAPI?.notify(notificationMessage);
  // }
  // else{
  //   showNotify(notificationMessage);
  // }

  showPopupWithAutoClose(notificationMessage);

  saveState();
  startTimer();
}


// ---------- wire timer UI ----------
$('#start')?.addEventListener('click', startTimer);
$('#pause')?.addEventListener('click', stopTimer);
$('#reset')?.addEventListener('click', resetTimer);
$('#fullscreen')?.addEventListener('click', ()=> { window.appWindow?.toggleFullscreen(); });
$$('.mode-btn').forEach(b => b.addEventListener('click', () => {
  $$('.mode-btn').forEach(x => x.classList.remove('active'));
  b.classList.add('active');
  setMode(b.dataset.mode);
}));

// ---------- todo system ----------
function ensureCategory(name) {
  if (!state.todos) state.todos = {};
  if (!state.todos[name]) state.todos[name] = [];
}
ensureCategory(state.category);

function renderCategories() {
  const sel = $('#category-select');
  if (!sel) return;
  sel.innerHTML = '';
  Object.keys(state.todos).forEach(k => {
    const opt = document.createElement('option');
    opt.value = k; opt.textContent = k;
    if (k === state.category) opt.selected = true;
    sel.appendChild(opt);
  });
}

function renderTodos() {
  const ul = $('#todo-list');
  if (!ul) return;
  ul.innerHTML = '';
  const arr = state.todos[state.category] || [];


  // arr.forEach((it, i) => {
  //   const li = document.createElement('li');
  //   li.className = 'todo-item' + (it.done ? ' done' : '');
  //   li.innerHTML = `
  //     <div class="title">${escapeHtml(it.text)}</div>
  //     <div style="display:flex;gap:8px;align-items:center">
  //     <input type="checkbox" data-i="${i}" ${it.done ? 'checked' : ''}/>
  //     <button data-del="${i}">×</button>
  //     </div>
  //   `;

  //   ul.appendChild(li);
  // });
  // const total = arr.length, done = arr.filter(x => x.done).length;
  // $('#todo-stats').textContent = `共 ${total} 项 · 完成 ${done}`;


  const unfinished = arr.map((it, i) => ({it, i })).filter(x => !x.it.done);
  const finished = arr.map((it, i) => ({it, i})).filter(x => x.it.done);

  // 小标题生成器
  const addSectionTitle = (text) => {
    const li = document.createElement('li');
    li.className = 'todo-section-title';
    li.textContent = text;
    ul.appendChild(li);
  };

  // 条目生成器（含分类标签）
  const addItem = ({it, i}) => {
    const li = document.createElement('li');
    li.innerHTML = `
      <div class="title">${escapeHtml(it.text)}</div>
      <div style="display:flex;gap:8px;align-items:center">
        <span class="cat-tag">${escapeHtml(state.category)}</span>
        <input id='item-checkbox-btn' type="checkbox" data-i="${i}" ${it.done ? 'checked' : ''}/>
        <button data-del="${i}" id='item-delete-btn'>✕</button>
      </div>
    `;
    ul.appendChild(li);
  };

  // 未完成
  addSectionTitle('进行中');
  unfinished.forEach(addItem);
  // 已完成
  if (finished.length) {
    addSectionTitle('已完成');
    finished.forEach(addItem);
  }
  const total = arr.length, done = finished.length;
  $('#todo-stats').textContent = `共 ${total} 项 · 完成 ${done}`;
}

function escapeHtml(s) {
  return (s || '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

// add todo
$('#todo-input')?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    const v = e.target.value.trim();
    if (!v) return;
    ensureCategory(state.category);
    state.todos[state.category].push({ text: v, done: false, created: Date.now() });
    e.target.value = '';
    saveState();
    renderTodos();
    renderCategories();
  }
});
$('#category-select')?.addEventListener('change', (e) => {
  state.category = e.target.value;
  saveState();
  renderTodos();
});


// 先创建一个函数来显示输入框，替代 prompt
function showInputDialog(message, callback) {
  // 创建一个模态框
  const dialog = document.createElement('div');
  dialog.style.position = 'fixed';
  dialog.style.top = '50%';
  dialog.style.left = '50%';
  dialog.style.transform = 'translate(-50%, -50%)';
  dialog.style.padding = '20px';
  dialog.style.backgroundColor = 'rgba(0, 0, 0, 0.7)';
  dialog.style.borderRadius = '10px';
  dialog.style.color = '#fff';
  dialog.style.zIndex = 9999;

  // 创建输入框
  const input = document.createElement('input');
  input.type = 'text';
  input.placeholder = message;
  input.style.padding = '10px';
  input.style.marginBottom = '10px';
  input.style.borderRadius = '5px';
  input.style.border = '1px solid #fff';
  input.style.width = '100%';

  // 创建确认按钮
  const confirmBtn = document.createElement('button');
  confirmBtn.textContent = '确认';
  confirmBtn.style.padding = '10px 20px';
  confirmBtn.style.marginTop = '10px';
  confirmBtn.style.borderRadius = '5px';
  confirmBtn.style.background = 'linear-gradient(135deg, #6d5dfc, #00d4ff)';
  confirmBtn.style.color = '#fff';
  confirmBtn.style.cursor = 'pointer';

  // 创建取消按钮
  const cancelBtn = document.createElement('button');
  cancelBtn.textContent = '取消';
  cancelBtn.style.padding = '10px 20px';
  cancelBtn.style.marginTop = '10px';
  cancelBtn.style.marginLeft = '10px';
  cancelBtn.style.borderRadius = '5px';
  cancelBtn.style.background = 'gray';
  cancelBtn.style.color = '#fff';
  cancelBtn.style.cursor = 'pointer';

  // 将元素添加到弹窗
  dialog.appendChild(input);
  dialog.appendChild(confirmBtn);
  dialog.appendChild(cancelBtn);
  document.body.appendChild(dialog);

  // 绑定按钮点击事件
  confirmBtn.addEventListener('click', () => {
    const value = input.value.trim();
    if (value) {
      callback(value); // 返回输入值
    }
    document.body.removeChild(dialog); // 关闭弹窗
  });

  cancelBtn.addEventListener('click', () => {
    document.body.removeChild(dialog); // 关闭弹窗
  });
}

// 修改新增分类按钮事件
$('#add-cat-btn')?.addEventListener('click', () => {
  showInputDialog('请输入新分类名称：', (newCategoryName) => {
    if (!newCategoryName.trim()) return;
    if (!state.todos) state.todos = {};
    if (state.todos[newCategoryName]) {
      showToast('⚠️ 分类已存在');
      // 直接切换到已存在分类
      state.category = newCategoryName;
      saveState();
      renderCategories();
      renderTodos();
      return;
    }
    state.todos[newCategoryName.trim()] = state.todos[newCategoryName.trim()] || [];
    state.category = newCategoryName.trim();
    saveState();
    renderCategories();
    renderTodos();
  });
});


$('#todo-list')?.addEventListener('change', (e) => {
  const idx = e.target.dataset.i | 0;
  if (!isNaN(idx)) {
    state.todos[state.category][idx].done = e.target.checked;
    saveState();
    renderTodos();
  }
});
$('#todo-list')?.addEventListener('click', (e) => {
  const del = e.target.dataset.del;
  if (del !== undefined) {
    const idx = del | 0;
    state.todos[state.category].splice(idx, 1);
    saveState();
    renderTodos();
  }
});
$('#clear-done')?.addEventListener('click', () => {
  state.todos[state.category] = (state.todos[state.category] || []).filter(x => !x.done);
  saveState();
  renderTodos();
});
$('#export')?.addEventListener('click', () => {
  const txt = JSON.stringify(state, null, 2);
  if (navigator.clipboard) navigator.clipboard.writeText(txt).then(()=> alert('已复制到剪贴板'));
});

// ---------- settings ----------
$('#set-work').value = state.work || defaults.work;
$('#set-short').value = state.short || defaults.short;
$('#set-long').value = state.long || defaults.long;
$('#set-long-gap').value = state.longGap || defaults.longGap;
// $('#set-remind-type').value = state.remindType || defaults.remindType;

$('#save-settings')?.addEventListener('click', () => {
  state.work = Math.max(1, Number($('#set-work').value || 25));
  state.short = Math.max(1, Number($('#set-short').value || 5));
  state.long = Math.max(1, Number($('#set-long').value || 15));
  state.longGap = Math.max(1, Number($('#set-long-gap').value || 4));
  // state.remindType = $('#set-remind-type').value; // 保存提醒方式
  saveState();
  // setMode('work'); (不强制重置计时器状态，使输入框可以保持交互)
  // alert('已保存设置');
  // 如果当前未在计时，按当前模式刷新显示但不重置/启动计时器
  if(!timerId) {
    totalSec = computeTotalSec(mode);
    left = Math.min(left, totalSec);
    updateDisplays();
  }
  showToast("✅ 已保存设置")
  // 立即可再次输入
  setTimeout(()=>$('#set-work')?.focus(), 0);
});

$('#reset-settings')?.addEventListener('click', () => {
  state = Object.assign({}, defaults);
  saveState();
  location.reload();
});

// ---------- boot ----------
function boot() {
  // if (Notification && Notification.permission !== "granted"){
  //   Notification.requestPermission();
  // }

  // 确保notify容器存在（避免被放到<head>导致获取不到
  if (!document.getElementById('notify-popup')){
    const n = document.createElement('div');
    n.id = 'notify-popup';
    n.className = 'notify';
    document.body.appendChild(n);
  }

  renderCategories();
  renderTodos();
  $('#mode-label').textContent = mode === 'work' ? '专注' : mode === 'short' ? '短休' : '长休';
  $('#rounds').textContent = state.rounds || 0;
  totalSec = computeTotalSec(mode);
  left = totalSec;
  updateDisplays();
}
boot();
