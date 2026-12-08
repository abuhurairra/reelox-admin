'use strict';
/* Reelox Admin app. Talks to the Apps Script server (actions starting with "admin."). */
const API = 'https://script.google.com/macros/s/AKfycbyiY_4JR7Sls5neh_aR6px7hG9W-yG9YKbwjm31AhoeMcuIiqPxOzWF9WRaGavWC6Vn/exec';
const VERSION = '1.4.0';
const LOCK_AFTER_MS = 2 * 60 * 1000;

/* ---------- tiny helpers ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d = null) { try { const v = localStorage.getItem('rx.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('rx.' + k, JSON.stringify(v)); } catch (e) { /* storage full or blocked */ } },
  del(k) { try { localStorage.removeItem('rx.' + k); } catch (e) { /* ignore */ } }
};
const pkr = (n) => 'Rs ' + Math.round(n || 0).toLocaleString('en-IN');
const usd = (n) => '$' + Number(n || 0).toLocaleString('en-US');
const short = (n) => { n = Math.round(n || 0); const a = Math.abs(n); if (a >= 10000000) return (n / 10000000).toFixed(1).replace(/\.0$/, '') + ' crore'; if (a >= 100000) return (n / 100000).toFixed(1).replace(/\.0$/, '') + ' lakh'; return n.toLocaleString('en-IN'); };
const fmtMins = (m) => { const h = Math.floor(m / 60), mm = m % 60; return ((h + 11) % 12 + 1) + ':' + String(mm).padStart(2, '0') + ' ' + (h >= 12 ? 'PM' : 'AM'); };
const todayYmd = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const thisMonth = () => todayYmd().slice(0, 7);
const shiftMonth = (ym, k) => { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + k, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
const monthLabel = (ym) => { const [y, m] = ym.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }); };
const dayLabel = (ymd) => { if (!ymd) return ''; const [y, m, d] = ymd.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); };
const initials = (n) => String(n || '').split(/\s+/).slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join('');
const ago = (t) => { const s = Math.round((Date.now() - t) / 1000); if (s < 60) return 'just now'; if (s < 3600) return Math.round(s / 60) + ' min ago'; if (s < 86400) return Math.round(s / 3600) + ' h ago'; return Math.round(s / 86400) + ' days ago'; };

const ICONS = {
  home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  money: '<rect x="3" y="6" width="18" height="12" rx="3"/><circle cx="12" cy="12" r="2.5"/>',
  team: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7"/><path d="M18 14c2 .7 3 2.6 3 6"/>',
  more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  mega: '<path d="M3 11l14-6v14L3 13z"/><path d="M7 13v5a2 2 0 0 0 4 0v-3"/>',
  doc: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>',
  share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.3M8.2 13.2l7.6 4.3"/>',
  cam: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  alert: '<path d="M12 3l9 16H3z"/><path d="M12 10v4M12 17v.5"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l8-8M16 7l3 3"/>',
  back: '<path d="M15 5l-7 7 7 7"/>', next: '<path d="M9 5l7 7-7 7"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  finger: '<path d="M12 11v3a6 6 0 0 1-1 3.3"/><path d="M8.5 7.5A5 5 0 0 1 17 11v2a10 10 0 0 1-.6 3.4"/><path d="M5.6 9.5A8 8 0 0 1 20 11v1"/><path d="M8 11a4 4 0 0 1 1-2.6M8 14v-1M7.5 18.5A9 9 0 0 0 8 16"/>',
  send: '<path d="M21 3L10 14"/><path d="M21 3l-7 18-4-7-7-4z"/>',
  repeat: '<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
  download: '<path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M4 21h16"/>',
  wifioff: '<path d="M2 8.8a15 15 0 0 1 4.2-2.6M10.7 5.1A15 15 0 0 1 22 8.8"/><path d="M5 12.5a10 10 0 0 1 5-2.4M14.5 10.4a10 10 0 0 1 4.5 2.1"/><path d="M8.5 16a5 5 0 0 1 7 0"/><path d="M12 20h.01"/><path d="M3 3l18 18"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  tasks: '<rect x="3" y="4" width="7" height="16" rx="2"/><rect x="14" y="4" width="7" height="10" rx="2"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  install: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M12 7v7M9 11l3 3 3-3"/>'
};
const ic = (n) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[n] || '') + '</svg>';

/* ---------- server ---------- */
class OfflineError extends Error {}
async function api(action, data) {
  const body = Object.assign({ action: 'admin.' + action, token: store.get('token') }, data || {});
  let res;
  try {
    res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
  } catch (e) { throw new OfflineError('You are offline.'); }
  let j;
  try { j = await res.json(); } catch (e) { throw new Error('The server did not answer properly. Try again.'); }
  if (!j.ok) {
    if (j.auth) { store.del('token'); setTimeout(showLogin, 0); }
    throw new Error(j.error || 'Something went wrong.');
  }
  if (/Add|Save|Delete|Undo|Pay|Decide|Create|Revision|announce|resetPin|setPin/.test(action)) { try { Object.keys(localStorage).filter((k) => k.indexOf('rx.vc.') === 0).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* ignore */ } }
  return j;
}

/* ---------- theme ---------- */
function applyTheme() {
  const t = store.get('theme', 'auto');
  if (t === 'auto') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', t);
  const dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  const meta = $('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#0A0A0F' : '#EFE9FF');
}

/* ---------- toast ---------- */
let toastTimer = null;
function toast(msg, actionLabel, onAction, ms) {
  let el = $('#toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.innerHTML = '<span>' + esc(msg) + '</span>' + (actionLabel ? '<button type="button">' + esc(actionLabel) + '</button>' : '');
  el.classList.remove('hidden');
  if (actionLabel) el.querySelector('button').onclick = () => { el.classList.add('hidden'); onAction(); };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), ms || (actionLabel ? 8000 : 3000));
}

/* ---------- sheets (bottom sheets / dialogs) ---------- */
let sheetReturnFocus = null;
function openSheet(title, inner, onMount) {
  closeSheet(true);
  try { if (!(history.state && history.state.sheet)) history.pushState({ sheet: 1 }, ''); } catch (e) { /* ignore */ }
  sheetReturnFocus = document.activeElement;
  const s = document.createElement('div');
  s.className = 'scrim';
  s.id = 'sheet';
  s.innerHTML = '<div class="sheet" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><div class="handle"></div>' +
    '<div class="row between"><h2 class="title">' + esc(title) + '</h2><button type="button" class="iconbtn" data-close aria-label="Close">' + ic('plus').replace('<path d="M12 5v14M5 12h14"/>', '<path d="M6 6l12 12M18 6L6 18"/>') + '</button></div>' + inner + '</div>';
  document.body.appendChild(s);
  s.addEventListener('click', (e) => { if (e.target === s || e.target.closest('[data-close]')) closeSheet(); });
  s.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });
  if (onMount) onMount(s.querySelector('.sheet'));
  const first = s.querySelector('input:not([data-nofocus]), textarea:not([data-nofocus]), select, button:not([data-close])');
  if (first) setTimeout(() => first.focus(), 30);
  return s.querySelector('.sheet');
}
function closeSheet(keepHistory) {
  const s = $('#sheet');
  if (s) {
    s.remove();
    if (!keepHistory && history.state && history.state.sheet) { try { history.back(); } catch (e) { /* ignore */ } }
    if (sheetReturnFocus && sheetReturnFocus.focus) sheetReturnFocus.focus();
  }
}
window.addEventListener('popstate', () => { if ($('#sheet')) closeSheet(true); });
function busy(btn, on, label) {
  if (!btn) return;
  if (on) { btn.dataset.label = btn.innerHTML; btn.disabled = true; btn.textContent = label || 'Saving...'; }
  else { btn.disabled = false; if (btn.dataset.label) btn.innerHTML = btn.dataset.label; }
}
function confirmSheet(title, text, yesLabel, danger) {
  return new Promise((resolve) => {
    const sh = openSheet(title, '<p style="margin:0">' + esc(text) + '</p><div class="row"><button type="button" class="btn sec grow" data-no>Cancel</button><button type="button" class="btn ' + (danger ? 'danger' : 'pri') + ' grow" data-yes>' + esc(yesLabel) + '</button></div>');
    sh.querySelector('[data-no]').onclick = () => { closeSheet(); resolve(false); };
    sh.querySelector('[data-yes]').onclick = () => { closeSheet(); resolve(true); };
  });
}

/* ---------- views with offline cache ---------- */
let renderId = 0;
const main = () => $('#view');
function skeleton() {
  const row = '<div class="list-row"><span class="ibox" style="background:var(--grey-bg)"></span><div class="grow"><div class="sk" style="width:60%"></div><div class="sk" style="width:40%;margin-top:8px"></div></div></div>';
  return '<div class="card tight" aria-busy="true" aria-label="Loading">' + row + row + row + '</div>';
}
function paint(html) { const m = main(); if (m) m.innerHTML = html; }
async function load(key, action, params, draw, header) {
  const id = ++renderId;
  const ck = 'cache.' + key;
  const cached = store.get(ck);
  const head = header || '';
  if (cached) paint(head + draw(cached.d)); else paint(head + skeleton());
  try {
    const d = await api(action, params);
    if (id !== renderId) return null;
    store.set(ck, { d: d, t: Date.now() });
    paint(head + draw(d));
    return d;
  } catch (e) {
    if (id !== renderId) return null;
    if (e instanceof OfflineError) {
      const b = '<div class="banner" role="status">' + ic('wifioff') + '<span class="grow">' + (cached ? 'Offline · showing data from ' + esc(ago(cached.t)) : 'You are offline. Connect to the internet to load this.') + '</span><button type="button" class="btn sec" style="height:32px" data-act="retry">Retry</button></div>';
      paint(head + b + (cached ? draw(cached.d) : ''));
    } else {
      paint(head + '<div class="card empty"><div class="ibox">' + ic('alert') + '</div><p class="strong" style="margin:0 0 4px">Couldn’t load this</p><p class="sub" style="margin:0 0 16px">' + esc(e.message) + '</p><button type="button" class="btn pri" data-act="retry">Try again</button></div>');
    }
    return cached ? cached.d : null;
  }
}
function topBar(title, sub, right, back) {
  return '<header class="top"><div class="row" style="gap:8px;min-width:0">' + (back ? '<a class="iconbtn back" href="' + back + '" aria-label="Back">' + ic('back') + '</a>' : '') +
    '<div style="min-width:0">' + (sub ? '<div class="sub">' + esc(sub) + '</div>' : '') + '<h1 class="title ellipsis">' + esc(title) + '</h1></div></div>' + (right || '') + '</header>';
}
function monthNav(ym, act) {
  return '<div class="row" style="gap:4px"><button type="button" class="iconbtn" data-act="' + act + '" data-k="-1" aria-label="Previous month">' + ic('back') + '</button>' +
    '<span class="pill vio" style="height:32px;padding:0 12px">' + esc(monthLabel(ym)) + '</span>' +
    '<button type="button" class="iconbtn" data-act="' + act + '" data-k="1" aria-label="Next month"' + (ym >= thisMonth() ? ' disabled' : '') + '>' + ic('next') + '</button></div>';
}
function emptyBox(icon, title, text, btn) {
  return '<div class="card empty"><div class="ibox">' + ic(icon) + '</div><p class="h" style="margin:0 0 4px">' + esc(title) + '</p><p class="sub" style="margin:0">' + esc(text) + '</p>' + (btn || '') + '</div>';
}
function spark(vals) {
  const w = 120, h = 36, max = Math.max(...vals.map(Math.abs), 1), min = Math.min(...vals, 0);
  const pts = vals.map((v, i) => (2 + i * (w - 4) / Math.max(1, vals.length - 1)).toFixed(1) + ' ' + (h - 4 - ((v - min) / (max - min || 1)) * (h - 8)).toFixed(1));
  return '<svg width="120" height="36" viewBox="0 0 120 36" aria-hidden="true"><path d="M' + pts.join(' L') + '" fill="none" stroke="var(--violet)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
}
function barChart(months) {
  const max = Math.max(1, ...months.map((m) => Math.max(m.in, m.out)));
  return '<div class="chart" role="img" aria-label="Money in and out by month">' + months.map((m) => '<div class="col"><div class="pair"><i class="in" style="height:' + (m.in / max * 100) + '%"></i><i class="out" style="height:' + (m.out / max * 100) + '%"></i></div><span class="sub">' + esc(m.label) + '</span></div>').join('') +
    '</div><div class="legend"><span><i style="background:var(--violet)"></i>In</span><span><i style="background:var(--bar-out)"></i>Out</span></div>';
}

/* ---------- routing ---------- */
const TABS = [['home', 'Home', '#/home'], ['cal', 'Attendance', '#/attendance'], ['money', 'Money', '#/money'], ['team', 'Team', '#/team'], ['more', 'More', '#/more']];
const SIDE = [['home', 'Home', '#/home'], ['cal', 'Attendance', '#/attendance'], ['money', 'Money', '#/money'], ['team', 'Team and payroll', '#/team'], ['tasks', 'Tasks', '#/tasks'], ['chart', 'Reports', '#/reports'], ['more', 'More', '#/more']];
function route() {
  const hash = location.hash || '#/home';
  const parts = hash.slice(2).split('/').map(decodeURIComponent);
  const base = (parts[0] || 'home').split('?')[0];
  const tabKey = { home: 'home', attendance: 'cal', money: 'money', team: 'team', payroll: 'team' }[base] || 'more';
  const sideKey = { home: 'home', attendance: 'cal', money: 'money', team: 'team', payroll: 'team', tasks: 'tasks', reports: 'chart' }[base] || 'more';
  $$('.tabbar a').forEach((a) => { if (a.dataset.k === tabKey) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  $$('.side a').forEach((a) => { if (a.dataset.k === sideKey) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  closeSheet(true);
  const views = { home: vHome, attendance: vAttendance, money: vMoney, team: parts[1] ? () => vEditor(parts[1]) : vTeam, payroll: vPayroll, more: vMore, tasks: vTasks, plan: vPlan, reports: vReports, alerts: vAlerts, settings: vSettings };
  (views[base] || vHome)();
  window.scrollTo(0, 0);
  const m = main(); if (m) m.focus({ preventScroll: true });
}

/* ---------- HOME ---------- */
function vHome() {
  load('home', 'home', {}, (d) => {
    const t = d.today;
    const onTime = t.rows.filter((r) => r.kind === 'ok' || (r.kind === 'done' && !r.wasLate)).length;
    const pct = t.total ? t.present / t.total : 0;
    const C = 2 * Math.PI * 40;
    const greet = d.mins < 720 ? 'Good morning' : d.mins < 1020 ? 'Good afternoon' : 'Good evening';
    let h = topBar(greet + ', ' + (store.get('ownerName') || 'Abu'), new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }),
      '<a class="iconbtn" href="#/alerts" aria-label="Alerts">' + ic('bell') + '</a>');
    h += '<section class="hero row" style="gap:16px" aria-label="Live attendance"><div class="ring"><svg viewBox="0 0 96 96"><circle cx="48" cy="48" r="40" fill="none" stroke="var(--ring-track)" stroke-width="10"/><circle cx="48" cy="48" r="40" fill="none" stroke="var(--ring)" stroke-width="10" stroke-linecap="round" stroke-dasharray="' + (C * pct).toFixed(1) + ' ' + C.toFixed(1) + '"/></svg><div class="c"><div class="v">' + t.present + '/' + t.total + '</div><div style="font-size:12px;opacity:.85">in office</div></div></div>' +
      '<div class="stack" style="gap:4px"><div class="h">Live attendance</div><div style="font-size:14px;opacity:.9">' + onTime + ' on time · ' + t.late + ' late · ' + t.notIn + ' not in yet</div><div style="font-size:12px;opacity:.75">' + (t.workday ? 'Office opens ' + fmtMins(d.start) : 'Today is a day off') + '</div></div></section>';
    d.late.forEach((l) => {
      h += '<div class="alert" role="note"><span class="ibox">' + ic('alert') + '</span><div class="grow"><div class="strong">' + esc(l.name) + ' checked in ' + l.lateMin + ' min late</div><div class="sub">' + esc(l.at) + (l.reason ? ' · ' + esc(l.reason) : '') + ' · ' + l.lates + ' of ' + l.per + ' lates this month</div></div></div>';
    });
    h += '<div class="quick">' +
      '<button type="button" data-act="addMoney" data-type="Out"><span class="q">' + ic('minus') + '</span>Expense</button>' +
      '<button type="button" data-act="addMoney" data-type="In"><span class="q">' + ic('plus') + '</span>Income</button>' +
      '<button type="button" data-act="go" data-href="#/attendance?leaves"><span class="q">' + ic('cal') + (d.pendingLeaves ? '<span class="badge">' + d.pendingLeaves + '</span>' : '') + '</span>Leaves</button>' +
      '<button type="button" data-act="announce"><span class="q">' + ic('mega') + '</span>Announce</button></div>';
    h += '<div class="grid2"><div class="stack">';
    h += '<section class="card"><div class="row between" style="margin-bottom:4px"><h2 class="h">Due today</h2><a class="seeall" href="#/tasks">See all</a></div>' +
      (d.due.length ? d.due.map((x) => '<div class="list-row"><div class="grow"><div class="strong ellipsis">' + esc(x.title) + '</div><div class="sub ellipsis">' + esc([x.client, x.who].filter(Boolean).join(' · ')) + '</div></div><span class="pill ' + (x.overdue ? 'bad' : 'late') + '">' + (x.overdue ? x.daysLate + (x.daysLate === 1 ? ' day' : ' days') + ' late' : 'Due today') + '</span></div>').join('') : '<p class="sub" style="margin:8px 0 0">Nothing due today.</p>') + '</section>';
    h += '<a class="card row between" href="#/money" style="color:inherit"><div><div class="k">Profit this month</div><div class="v ' + (d.money.profit < 0 ? 't-bad' : '') + '">' + pkr(d.money.profit) + '</div><div class="sub">In ' + short(d.money.in) + ' · Out ' + short(d.money.out) + '</div></div>' + spark(d.money.spark) + '</a>';
    h += '</div><section class="card tight" aria-label="Team today"><div class="h" style="padding:12px 0 4px">Team today</div>' + t.rows.map((r) => '<div class="list-row"><span class="av">' + esc(r.initials) + '</span><div class="grow"><div class="strong ellipsis">' + esc(r.name) + '</div><div class="sub ellipsis">' + esc(r.task || (r.kind === 'wait' ? 'No check-in yet' : r.kind === 'absent' ? 'Did not check in' : '')) + '</div></div><span class="pill ' + r.kind + '">' + esc(r.status) + '</span></div>').join('') + '</section></div>';
    return h;
  });
}

/* ---------- ATTENDANCE ---------- */
const att = { month: thisMonth(), name: null, tab: 'cal', day: null };
function vAttendance() {
  if (location.hash.indexOf('leaves') > -1) att.tab = 'leaves';
  const seg = '<div class="seg" role="group" aria-label="View"><button type="button" aria-pressed="' + (att.tab === 'cal') + '" data-act="attTab" data-v="cal">Calendar</button><button type="button" aria-pressed="' + (att.tab === 'leaves') + '" data-act="attTab" data-v="leaves">Leaves</button></div>';
  if (att.tab === 'leaves') {
    load('leaves', 'leaves', {}, (d) => {
      let h = '';
      if (!d.pending.length) h += emptyBox('cal', 'No leave requests waiting', 'When an editor asks for leave from their PC, it shows up here.');
      d.pending.forEach((r) => {
        h += '<section class="card"><div class="row"><span class="av">' + esc(initials(r.name)) + '</span><div class="grow"><div class="strong">' + esc(r.name) + '</div><div class="sub">' + esc(dayLabel(r.from) + (r.to && r.to !== r.from ? ' – ' + dayLabel(r.to) : '')) + ' · ' + esc(r.reason || 'No reason') + '</div></div></div>' +
          '<div class="row" style="margin-top:12px"><button type="button" class="btn sec grow" data-act="leaveDecide" data-row="' + r.row + '" data-yes="0">Decline</button><button type="button" class="btn pri grow" data-act="leaveDecide" data-row="' + r.row + '" data-yes="1">Approve</button></div></section>';
      });
      if (d.recent.length) h += '<section class="card tight"><div class="h" style="padding:12px 0 4px">Decided</div>' + d.recent.map((r) => '<div class="list-row"><div class="grow"><div class="strong">' + esc(r.name) + '</div><div class="sub">' + esc(dayLabel(r.from) + (r.to && r.to !== r.from ? ' – ' + dayLabel(r.to) : '') + ' · ' + r.reason) + '</div></div><span class="pill ' + (r.status === 'Approved' ? 'ok' : 'grey') + '">' + esc(r.status) + '</span></div>').join('') + '</section>';
      return h;
    }, topBar('Attendance') + seg);
    return;
  }
  load('att.' + att.month + '.' + (att.name || ''), 'attendance', { month: att.month, name: att.name }, (d) => {
    att.name = d.name;
    const names = '<div class="scrollx" role="group" aria-label="Person">' + d.names.map((n) => '<button type="button" class="chip" aria-pressed="' + (n === d.name) + '" data-act="attName" data-v="' + esc(n) + '">' + esc(n) + '</button>').join('') + '</div>';
    const today = todayYmd();
    let cal = '';
    for (let i = 0; i < d.firstDow; i++) cal += '<span></span>';
    d.days.forEach((x) => {
      const dis = x.st === 'future' || x.st === 'none';
      cal += '<button type="button" class="s-' + x.st + (x.date === today ? ' today' : '') + '" data-act="attDay" data-v="' + x.d + '"' + (dis ? ' disabled' : '') + ' aria-label="' + x.d + ' ' + esc(x.st) + '">' + x.d + '<i></i></button>';
    });
    const sel = att.day ? d.days.find((x) => x.d === att.day) : null;
    const word = { ok: 'On time', late: 'Late', absent: 'Absent', leave: 'On leave', off: 'Day off', wait: 'Not in yet', none: 'Not counted', future: '' };
    let h = names + '<section class="card"><div class="row" style="justify-content:center;margin-bottom:12px">' + monthNav(d.month, 'attMonth') + '</div>' +
      '<div class="cal-head" aria-hidden="true"><div>M</div><div>T</div><div>W</div><div>T</div><div>F</div><div>S</div><div>S</div></div><div class="cal">' + cal + '</div>' +
      '<div class="legend wrap"><span><i style="background:#17A05D"></i>On time</span><span><i style="background:#E8892B"></i>Late</span><span><i style="background:#E5484D"></i>Absent</span><span><i style="background:#5B8DEF"></i>Leave</span></div></section>';
    if (sel) h += '<section class="card"><div class="row between"><div class="h">' + esc(dayLabel(sel.date)) + '</div><span class="pill ' + sel.st + '">' + esc(word[sel.st] || '') + '</span></div>' +
      (sel.in ? '<div class="sub" style="margin-top:4px">In ' + esc(sel.in) + (sel.outT ? ' · Out ' + esc(sel.outT) : '') + ' · ' + sel.hours + ' h' + (sel.lateMin ? ' · ' + sel.lateMin + ' min late' : '') + '</div>' : '') +
      (sel.task ? '<div style="margin-top:4px">' + esc(sel.task) + '</div>' : '') + (sel.reason ? '<div class="sub">Reason: ' + esc(sel.reason) + '</div>' : '') + '</section>';
    h += '<div class="tiles"><div class="card"><div class="k">Present</div><div class="v">' + (d.totals.ok + d.totals.late) + '</div></div><div class="card"><div class="k">Late</div><div class="v t-late">' + d.totals.late + '</div></div><div class="card"><div class="k">Absent</div><div class="v t-bad">' + d.totals.absent + '</div></div></div>' +
      '<div class="tiles"><div class="card"><div class="k">Leave</div><div class="v">' + d.totals.leave + '</div></div><div class="card"><div class="k">Hours</div><div class="v">' + d.totals.hours + '</div></div><div class="card"><div class="k">Shift</div><div class="strong" style="margin-top:4px">' + (d.shift ? fmtMins(d.shift.start) : '–') + '</div></div></div>';
    return h;
  }, topBar('Attendance') + seg);
}

/* ---------- MONEY ---------- */
const mon = { tab: 'overview', month: thisMonth(), filter: 'all' };
function moneySeg() {
  return '<div class="seg" role="group" aria-label="Money view">' + [['overview', 'Overview'], ['invoices', 'Invoices'], ['clients', 'Clients']].map(([k, l]) => '<button type="button" aria-pressed="' + (mon.tab === k) + '" data-act="monTab" data-v="' + k + '">' + l + '</button>').join('') + '</div>';
}
function vMoney() {
  const head = topBar('Money', null, mon.tab === 'overview' ? monthNav(mon.month, 'monMonth') : '') + moneySeg();
  if (mon.tab === 'invoices') return load('invoices', 'invoices', {}, drawInvoices, head);
  if (mon.tab === 'clients') return load('clients', 'clients', {}, drawClients, head);
  load('money.' + mon.month, 'money', { month: mon.month }, (d) => {
    store.set('lists', d.lists);
    let h = '<div class="tiles"><div class="card" style="background:var(--violet);border-color:var(--violet);color:#fff"><div class="k" style="color:#EDE6FF">In</div><div class="v">' + short(d.in) + '</div></div><div class="card"><div class="k">Out</div><div class="v">' + short(d.out) + '</div></div><div class="card"><div class="k">Profit</div><div class="v ' + (d.profit < 0 ? 't-bad' : 't-ok') + '">' + short(d.profit) + '</div></div></div>' +
      '<div class="row"><button type="button" class="btn sec grow" data-act="addMoney" data-type="Out">' + ic('minus') + 'Add expense</button><button type="button" class="btn pri grow" data-act="addMoney" data-type="In">' + ic('plus') + 'Add income</button></div>';
    h += '<div class="grid2"><div class="stack"><section class="card"><h2 class="h">Last 6 months</h2>' + barChart(d.months) + '</section>';
    h += '<section class="card"><h2 class="h">Spending by category</h2><div class="sub" style="margin:4px 0 8px">Office ' + pkr(d.office) + ' · Personal ' + pkr(d.personal) + '</div>' +
      (d.categories.length ? d.categories.map((c) => '<div style="padding:8px 0"><div class="row between"><span>' + esc(c.name) + '</span><span class="strong num">' + pkr(c.amount) + '</span></div><div class="barbox" style="margin-top:8px"><div class="bar" style="width:' + (c.amount / d.categories[0].amount * 100) + '%"></div></div></div>').join('') : '<p class="sub" style="margin:0">No spending this month.</p>') + '</section></div>';
    const list = d.list.filter((x) => mon.filter === 'all' || (mon.filter === 'in' ? x.type === 'In' : x.type === 'Out'));
    h += '<div class="stack"><div class="seg" role="group" aria-label="Filter">' + [['all', 'All'], ['in', 'In'], ['out', 'Out']].map(([k, l]) => '<button type="button" aria-pressed="' + (mon.filter === k) + '" data-act="monFilter" data-v="' + k + '">' + l + '</button>').join('') + '</div>';
    h += list.length ? '<section class="card tight">' + list.map((x) => '<button type="button" class="list-row" data-act="moneyItem" data-row="' + x.row + '"><span class="ibox" style="' + (x.type === 'In' ? 'background:var(--ok-bg);color:var(--ok)' : 'background:var(--grey-bg);color:var(--grey)') + '">' + ic('money') + '</span><div class="grow"><div class="strong ellipsis">' + esc(x.note || x.cat || x.client || (x.type === 'In' ? 'Money in' : 'Expense')) + '</div><div class="sub ellipsis">' + esc([x.cat, x.type === 'In' ? x.client : x.scope, dayLabel(x.date)].filter(Boolean).join(' · ')) + '</div></div><div style="text-align:right"><div class="strong num ' + (x.type === 'In' ? 't-ok' : '') + '">' + (x.type === 'In' ? '+' : '−') + pkr(x.amount).replace('Rs ', '') + '</div>' + (x.receipt ? '<div class="sub" style="color:var(--violet-ink)">Receipt</div>' : x.original ? '<div class="sub">' + esc(x.original.split(' @')[0]) + '</div>' : '') + '</div></button>').join('') + '</section>'
      : emptyBox('money', mon.filter === 'all' ? 'No money added this month' : 'Nothing here', 'Add an expense or income.', '<button type="button" class="btn pri" style="margin-top:16px" data-act="addMoney" data-type="Out">Add expense</button>');
    h += '</div></div>';
    MONEY_ITEMS = d.list;
    return h;
  }, head);
}
let MONEY_ITEMS = [];
function drawInvoices(d) {
  INVOICES = d.list;
  let h = '<section class="hero"><div style="font-size:12px;opacity:.85">Clients owe you</div><div class="big">' + (d.owedUsd ? usd(d.owedUsd) : pkr(d.owedPkr)) + '</div><div style="font-size:12px;opacity:.85">' + (d.owedUsd ? '≈ ' + pkr(d.owedPkr) + ' at ' + d.rate + ' · ' : '') + d.overdue + ' overdue</div></section>';
  h += '<button type="button" class="btn pri block" data-act="newInvoice">' + ic('plus') + 'New invoice</button>';
  if (!d.list.length) return h + emptyBox('doc', 'No invoices yet', 'Add one when you bill a client. You’ll see who owes you and get a reminder when it’s overdue.');
  d.list.forEach((i) => {
    const st = i.paid ? ['ok', 'Paid ' + dayLabel(i.paidOn)] : i.days === null ? ['grey', 'No due date'] : i.days < 0 ? ['bad', 'Overdue ' + (-i.days) + (i.days === -1 ? ' day' : ' days')] : i.days === 0 ? ['late', 'Due today'] : ['late', 'Due in ' + i.days + (i.days === 1 ? ' day' : ' days')];
    h += '<section class="card"><div class="row between" style="align-items:flex-start"><div style="min-width:0"><div class="strong">' + esc(i.client) + '</div><div class="sub">' + esc(i.no + (i.desc ? ' · ' + i.desc : '')) + '</div></div><span class="pill ' + st[0] + '">' + esc(st[1]) + '</span></div>' +
      '<div class="row between" style="margin-top:8px"><div><div class="v">' + (i.currency === 'USD' ? usd(i.amount) : pkr(i.amount)) + '</div>' + (i.currency === 'USD' ? '<div class="sub">' + pkr(i.pkr) + '</div>' : '') + '</div>' +
      (i.paid ? '' : '<div class="row" style="gap:8px"><button type="button" class="btn sec" data-act="remind" data-row="' + i.row + '">' + ic('send') + 'Remind</button><button type="button" class="btn pri" data-act="invoicePaid" data-row="' + i.row + '">Paid</button></div>') + '</div></section>';
  });
  return h;
}
let INVOICES = [];
function drawClients(d) {
  let h = '<p class="sub" style="margin:0">Last 30 days. Editor cost = hours on that client’s tasks × hourly salary.</p>';
  if (!d.clients.length) return h + emptyBox('chart', 'No client data yet', 'Add money in with a client, and check in with tasks from Notion.');
  d.clients.forEach((c) => {
    const cls = c.margin >= 50 ? 'ok' : c.margin >= 25 ? 'late' : 'bad';
    h += '<section class="card"><div class="row between"><div class="strong">' + esc(c.name) + '</div><span class="pill ' + cls + '">' + c.margin + '% margin</span></div>' +
      '<div class="tiles" style="margin-top:8px"><div><div class="k">Income</div><div class="strong num">' + pkr(c.income) + '</div></div><div><div class="k">Editor cost</div><div class="strong num">' + pkr(c.cost) + '</div><div class="sub">' + c.hours + ' h</div></div><div><div class="k">Profit</div><div class="strong num ' + (c.profit < 0 ? 't-bad' : 't-ok') + '">' + pkr(c.profit) + '</div></div></div>' +
      '<div class="barbox" style="margin-top:8px"><div class="bar" style="width:' + Math.max(0, Math.min(100, c.margin)) + '%"></div></div></section>';
  });
  return h;
}

/* add money sheet */
async function compressImage(file) {
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
  const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(img.src);
  const url = c.toDataURL('image/jpeg', 0.8);
  return { data: url.split(',')[1], mime: 'image/jpeg', preview: url };
}
function addMoneySheet(type, preset) {
  const lists = store.get('lists', { out: ['Rent', 'Salaries', 'Internet and phone', 'Food and tea', 'Equipment', 'Transport', 'Other'], in: ['Client payment', 'Other income'], clients: [] });
  const st = Object.assign({ type: type || 'Out', currency: 'PKR', rate: null, category: '', scope: 'Office', client: '', receipt: null, invoiceRow: null }, preset || {});
  const draw = () => {
    const isIn = st.type === 'In';
    const cats = isIn ? lists.in : lists.out;
    const cl = st.client && lists.clients.indexOf(st.client) === -1 ? lists.clients.concat([st.client]) : lists.clients;
    return '<div class="seg" role="group" aria-label="Type"><button type="button" aria-pressed="' + !isIn + '" data-t="Out">Money out</button><button type="button" aria-pressed="' + isIn + '" data-t="In">Money in</button></div>' +
      '<div><div class="row between"><span class="sub strong">Amount</span><div class="seg" role="group" aria-label="Currency" style="padding:2px"><button type="button" style="height:36px;padding:0 14px" aria-pressed="' + (st.currency === 'PKR') + '" data-c="PKR">PKR</button><button type="button" style="height:36px;padding:0 14px" aria-pressed="' + (st.currency === 'USD') + '" data-c="USD">USD</button></div></div>' +
      '<label class="amount" style="margin-top:8px"><span>' + (st.currency === 'USD' ? '$' : 'Rs') + '</span><input id="mAmount" inputmode="decimal" autocomplete="off" aria-label="Amount" placeholder="0" value="' + esc(st.amount || '') + '"></label></div>' +
      (st.currency === 'USD' ? '<div class="row between card" style="padding:12px;border-radius:12px;box-shadow:none;background:var(--surface-2)"><div><div class="sub">Rate</div><div class="strong">1 USD = Rs <input id="mRate" inputmode="decimal" aria-label="Rate" style="width:88px;height:36px;border:0;border-bottom:1px solid var(--line-2);background:transparent;font-weight:500;font-size:16px;color:var(--ink)" value="' + esc(st.rate || '') + '"></div></div><div style="text-align:right"><div class="sub">You get</div><div class="strong t-ok" id="mGet">–</div></div></div>' : '') +
      '<div><div class="sub strong" style="margin-bottom:8px">' + (isIn ? 'Category' : 'Category') + '</div><div class="chips" role="group" aria-label="Category">' + cats.map((c) => '<button type="button" class="chip" data-cat="' + esc(c) + '" aria-pressed="' + (st.category === c) + '">' + esc(c) + '</button>').join('') + '</div></div>' +
      (isIn ? (cl.length ? '<div><div class="sub strong" style="margin-bottom:8px">Client</div><div class="chips" role="group" aria-label="Client">' + cl.map((c) => '<button type="button" class="chip" data-cl="' + esc(c) + '" aria-pressed="' + (st.client === c) + '">' + esc(c) + '</button>').join('') + '</div></div>' : '')
        : '<div class="seg" role="group" aria-label="Office or personal"><button type="button" aria-pressed="' + (st.scope === 'Office') + '" data-s="Office">Office</button><button type="button" aria-pressed="' + (st.scope === 'Personal') + '" data-s="Personal">Personal</button></div>') +
      '<label class="field">Note<input class="input" id="mNote" value="' + esc(st.note || '') + '" placeholder="' + (isIn ? 'e.g. October retainer' : 'e.g. October internet bill') + '"></label>' +
      '<label class="field">Date<input class="input" type="date" id="mDate" value="' + esc(st.date || todayYmd()) + '" max="' + todayYmd() + '"></label>' +
      '<p class="err" id="mErr" role="alert"></p><button type="button" class="btn pri block" id="mSave">' + (isIn ? 'Save income' : 'Save expense') + '</button>';
  };
  const sheet = openSheet(st.type === 'In' ? 'Add income' : 'Add expense', '<div id="mBody" class="stack" style="gap:16px">' + draw() + '</div>');
  const body = $('#mBody', sheet);
  const keep = () => { const a = $('#mAmount', body); if (a) st.amount = a.value; const r = $('#mRate', body); if (r) st.rate = r.value; const n = $('#mNote', body); if (n) st.note = n.value; const dt = $('#mDate', body); if (dt) st.date = dt.value; };
  const calc = () => { const g = $('#mGet', body); if (!g) return; const a = parseFloat(String($('#mAmount', body).value).replace(/,/g, '')); const r = parseFloat($('#mRate', body).value); g.textContent = a > 0 && r > 0 ? pkr(a * r) : '–'; };
  const redraw = () => { keep(); body.innerHTML = draw(); sheet.querySelector('.title').textContent = st.type === 'In' ? 'Add income' : 'Add expense'; calc(); };
  body.addEventListener('input', calc);
  body.addEventListener('change', async (e) => {
    if (e.target.id === 'mFile' && e.target.files[0]) {
      try { st.receipt = await compressImage(e.target.files[0]); redraw(); } catch (err) { $('#mErr', body).textContent = 'Couldn’t read that photo. Try another one.'; }
    }
  });
  body.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.t) { st.type = b.dataset.t; st.category = ''; redraw(); }
    else if (b.dataset.c) {
      st.currency = b.dataset.c;
      if (st.currency === 'USD' && !st.rate) { try { const r = store.get('rate'); if (r && Date.now() - r.t < 6 * 3600 * 1000) st.rate = r.rate; else { const j = await api('rate'); st.rate = j.rate; store.set('rate', { rate: j.rate, t: Date.now() }); } } catch (err) { st.rate = 280; } }
      redraw();
    }
    else if (b.dataset.cat !== undefined) { st.category = b.dataset.cat; redraw(); }
    else if (b.dataset.cl !== undefined) { st.client = st.client === b.dataset.cl ? '' : b.dataset.cl; redraw(); }
    else if (b.dataset.s) { st.scope = b.dataset.s; redraw(); }
    else if (b.id === 'mSave') {
      keep();
      const amount = parseFloat(String(st.amount || '').replace(/,/g, ''));
      const err = $('#mErr', body);
      if (!(amount > 0)) { err.textContent = 'Enter an amount.'; $('#mAmount', body).focus(); return; }
      if (!st.category) { err.textContent = 'Pick a category.'; return; }
      busy(b, true);
      try {
        await api('moneyAdd', { type: st.type, amount: amount, currency: st.currency, rate: st.rate, category: st.category, scope: st.scope, client: st.client, note: st.note, date: st.date, receipt: st.receipt ? { data: st.receipt.data, mime: st.receipt.mime } : null, invoiceRow: st.invoiceRow });
        closeSheet();
        toast(st.type === 'In' ? 'Income saved' : 'Expense saved');
        Object.keys(localStorage).filter((k) => k.indexOf('rx.cache.money') === 0 || k === 'rx.cache.home' || k === 'rx.cache.invoices').forEach((k) => localStorage.removeItem(k));
        route();
      } catch (ex) { busy(b, false); err.textContent = ex instanceof OfflineError ? 'You’re offline. Connect and try again.' : ex.message; }
    }
  });
  if (st.currency === 'USD' && !st.rate) {
    (async () => { try { const r = store.get('rate'); if (r && Date.now() - r.t < 6 * 3600 * 1000) st.rate = r.rate; else { const j = await api('rate'); st.rate = j.rate; store.set('rate', { rate: j.rate, t: Date.now() }); } } catch (err) { st.rate = 280; } const ri = $('#mRate', body); if (ri) { ri.value = st.rate; calc(); } })();
  }
  if (st.currency === 'USD') calc();
}
function moneyItemSheet(row) {
  const x = MONEY_ITEMS.find((i) => i.row === Number(row));
  if (!x) return;
  const sh = openSheet(x.type === 'In' ? 'Money in' : 'Expense',
    '<div><div class="big ' + (x.type === 'In' ? 't-ok' : '') + '">' + pkr(x.amount) + '</div>' + (x.original ? '<div class="sub">' + esc(x.original) + '</div>' : '') + '</div>' +
    '<div class="card tight" style="box-shadow:none">' + [['Category', x.cat], [x.type === 'In' ? 'Client' : 'Office or personal', x.type === 'In' ? x.client : x.scope], ['Date', dayLabel(x.date)], ['Note', x.note], ['Added from', x.from]].filter((r) => r[1]).map((r) => '<div class="list-row"><span class="grow sub">' + r[0] + '</span><span>' + esc(r[1]) + '</span></div>').join('') + '</div>' +
    (x.receipt ? '<a class="btn sec block" href="' + esc(x.receipt) + '" target="_blank" rel="noopener">Open receipt</a>' : '') +
    '<button type="button" class="btn danger block" data-del>' + ic('trash') + 'Delete</button>');
  sh.querySelector('[data-del]').onclick = async (e) => {
    busy(e.currentTarget, true, 'Deleting...');
    try {
      await api('moneyDelete', { row: x.row });
      closeSheet();
      Object.keys(localStorage).filter((k) => k.indexOf('rx.cache.money') === 0 || k === 'rx.cache.home').forEach((k) => localStorage.removeItem(k));
      route();
      toast('Deleted', 'Undo', async () => { try { await api('moneyUndo', { row: x.row }); toast('Restored'); Object.keys(localStorage).filter((k) => k.indexOf('rx.cache.money') === 0).forEach((k) => localStorage.removeItem(k)); route(); } catch (ex) { toast(ex.message); } });
    } catch (ex) { busy(e.currentTarget, false); toast(ex.message); }
  };
}
function newInvoiceSheet() {
  const lists = store.get('lists', { clients: [] });
  const sh = openSheet('New invoice',
    '<label class="field">Client<input class="input" id="iClient" list="iClients" placeholder="Client name"><datalist id="iClients">' + (lists.clients || []).map((c) => '<option value="' + esc(c) + '">').join('') + '</datalist></label>' +
    '<label class="field">What for<input class="input" id="iDesc" placeholder="e.g. 20 hook ads, November"></label>' +
    '<div class="row"><label class="field grow">Amount<input class="input" id="iAmount" inputmode="decimal" placeholder="0"></label><label class="field" style="width:120px">Currency<select class="input" id="iCur"><option>USD</option><option>PKR</option></select></label></div>' +
    '<label class="field">Due date<input class="input" type="date" id="iDue" value="' + (() => { const d = new Date(Date.now() + 7 * 86400000); return d.toISOString().slice(0, 10); })() + '"></label>' +
    '<p class="err" id="iErr" role="alert"></p><button type="button" class="btn pri block" id="iSave">Save invoice</button>');
  sh.querySelector('#iSave').onclick = async (e) => {
    const err = $('#iErr', sh);
    const amount = parseFloat(String($('#iAmount', sh).value).replace(/,/g, ''));
    if (!$('#iClient', sh).value.trim()) { err.textContent = 'Add the client.'; return; }
    if (!(amount > 0)) { err.textContent = 'Enter an amount.'; return; }
    busy(e.currentTarget, true);
    try {
      const d = await api('invoiceAdd', { client: $('#iClient', sh).value.trim(), desc: $('#iDesc', sh).value.trim(), amount: amount, currency: $('#iCur', sh).value, due: $('#iDue', sh).value });
      store.set('cache.invoices', { d: d, t: Date.now() }); closeSheet(); toast('Invoice saved'); route();
    } catch (ex) { busy(e.currentTarget, false); err.textContent = ex.message; }
  };
}
async function shareText(title, text, url) {
  if (navigator.share) { try { await navigator.share({ title: title, text: text, url: url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  window.open('https://wa.me/?text=' + encodeURIComponent(text + (url ? ' ' + url : '')), '_blank', 'noopener');
}

/* ---------- TEAM ---------- */
function vTeam() {
  load('team', 'team', {}, (d) => {
    TEAM = d.team;
    let h = '<a class="card row between" href="#/payroll" style="color:inherit"><div class="row"><span class="ibox">' + ic('doc') + '</span><div><div class="strong">Payroll · ' + esc(monthLabel(new Date().getDate() <= 10 ? shiftMonth(thisMonth(), -1) : thisMonth())) + '</div><div class="sub">Salaries, cuts, advances, payslips</div></div></div>' + ic('next') + '</a>';
    h += '<section class="card tight">' + d.team.map((p) => '<a class="list-row" href="#/team/' + encodeURIComponent(p.name) + '" style="color:inherit"><span class="av">' + esc(p.initials) + '</span><div class="grow"><div class="strong ellipsis">' + esc(p.name) + '</div><div class="sub ellipsis">' + (p.salary ? pkr(p.salary) : 'Intern') + ' · ' + p.hours + ' h · ' + p.lates + ' late this month</div></div>' + (p.active ? (p.hasPin ? '' : '<span class="pill late">No PIN</span>') : '<span class="pill grey">Inactive</span>') + '</a>').join('') + '</section>';
    h += '<button type="button" class="btn sec block" data-act="addPerson">' + ic('plus') + 'Add a person</button>';
    return h;
  }, topBar('Team'));
}
let TEAM = [];
function vEditor(name) {
  load('editor.' + name, 'editor', { name: name }, (d) => {
    const p = d.perf || {};
    const maxW = Math.max(1, ...(p.weeks || [0]));
    let h = '<div class="tiles"><div class="card"><div class="k">On time</div><div class="v t-ok">' + (p.onTime == null ? '–' : p.onTime + '%') + '</div></div><div class="card"><div class="k">Revisions</div><div class="v">' + (p.revisions == null ? '–' : p.revisions) + '</div><div class="sub">per task</div></div><div class="card"><div class="k">Hours</div><div class="v">' + d.hours + '</div><div class="sub">this month</div></div></div>';
    h += '<section class="card"><div class="row between"><h2 class="h">Delivered tasks</h2><span class="sub">last 6 weeks · ' + (p.delivered || 0) + ' total</span></div><div style="display:flex;align-items:flex-end;gap:12px;height:80px;margin-top:12px" role="img" aria-label="Tasks delivered per week">' + (p.weeks || []).map((w, i) => '<div style="flex:1;height:' + Math.max(4, w / maxW * 100) + '%;border-radius:4px;background:' + (i === 5 ? 'var(--violet)' : 'var(--bar-out)') + '" title="' + w + '"></div>').join('') + '</div></section>';
    const a = d.advance;
    h += '<section class="card"><div class="row between"><h2 class="h">Salary advance</h2>' + (a.left ? '<span class="pill late">' + pkr(a.left) + ' left</span>' : '<span class="pill grey">None</span>') + '</div>' +
      (a.given ? '<div class="sub" style="margin-top:4px">Given ' + pkr(a.given) + ' · ' + pkr(a.cut) + ' cut each month</div><div class="barbox" style="margin-top:8px"><div class="bar" style="width:' + (a.given ? Math.round(a.repaid / a.given * 100) : 0) + '%"></div></div>' : '<div class="sub" style="margin-top:4px">Give an advance and it’s cut from salary each month.</div>') +
      '<div class="row" style="margin-top:12px"><button type="button" class="btn pri grow" data-act="giveAdvance" data-name="' + esc(d.name) + '">Give advance</button></div></section>';
    h += '<section class="card tight">' +
      '<button type="button" class="list-row" data-act="editPerson" data-name="' + esc(d.name) + '"><span class="grow">Salary</span><span class="strong num">' + (d.salary ? pkr(d.salary) : 'Intern') + '</span></button>' +
      '<button type="button" class="list-row" data-act="editPerson" data-name="' + esc(d.name) + '"><span class="grow">Shift</span><span class="strong">' + esc(d.shift) + '</span></button>' +
      '<button type="button" class="list-row" data-act="editPerson" data-name="' + esc(d.name) + '"><span class="grow">Notion email</span><span class="sub ellipsis" style="max-width:55%">' + esc(d.email || 'Not set') + '</span></button>' +
      '<button type="button" class="list-row" data-act="resetPin" data-name="' + esc(d.name) + '"><span class="grow">PC login PIN</span><span class="strong t-bad">' + (d.hasPin ? 'Change or reset' : 'Not set yet') + '</span></button></section>';
    if (d.stats) h += '<p class="sub" style="margin:0">' + d.stats.lates + ' late this month · ' + d.stats.latesToNextCut + ' more until the next day cut</p>';
    return h;
  }, topBar(name, 'Team', '', '#/team'));
}
function personSheet(name) {
  const p = TEAM.find((t) => t.name === name) || { name: '', salary: '', shiftStart: '', shiftEnd: '', email: '', active: true };
  const sh = openSheet(name ? 'Edit ' + name : 'Add a person',
    (name ? '' : '<label class="field">Name<input class="input" id="pName" autocomplete="off"></label>') +
    '<label class="field">Monthly salary (PKR, blank for intern)<input class="input" id="pSalary" inputmode="numeric" value="' + esc(p.salary || '') + '"></label>' +
    '<div class="row"><label class="field grow">Shift start<input class="input" id="pStart" placeholder="11:00 AM" value="' + esc(p.shiftStart || '') + '"></label><label class="field grow">Shift end<input class="input" id="pEnd" placeholder="7:00 PM" value="' + esc(p.shiftEnd || '') + '"></label></div>' +
    '<p class="sub" style="margin:-8px 0 0">Leave the shift blank to use office time.</p>' +
    '<label class="field">Notion email<input class="input" id="pEmail" type="email" value="' + esc(p.email || '') + '"></label>' +
    '<div class="row between"><span>Active</span><button type="button" class="switch" role="switch" id="pActive" aria-checked="' + (p.active !== false) + '" aria-label="Active"></button></div>' +
    '<p class="err" id="pErr" role="alert"></p><button type="button" class="btn pri block" id="pSave">Save</button>');
  sh.querySelector('#pActive').onclick = (e) => e.currentTarget.setAttribute('aria-checked', e.currentTarget.getAttribute('aria-checked') !== 'true');
  sh.querySelector('#pSave').onclick = async (e) => {
    const nm = name || $('#pName', sh).value.trim();
    if (!nm) { $('#pErr', sh).textContent = 'Add a name.'; return; }
    busy(e.currentTarget, true);
    try {
      await api('teamSave', { name: nm, salary: $('#pSalary', sh).value, shiftStart: $('#pStart', sh).value.trim(), shiftEnd: $('#pEnd', sh).value.trim(), email: $('#pEmail', sh).value.trim(), active: $('#pActive', sh).getAttribute('aria-checked') === 'true' });
      closeSheet(); toast('Saved'); store.del('cache.team'); store.del('cache.editor.' + nm); route();
    } catch (ex) { busy(e.currentTarget, false); $('#pErr', sh).textContent = ex.message; }
  };
}
function advanceSheet(name) {
  const sh = openSheet('Give advance to ' + name,
    '<label class="amount"><span>Rs</span><input id="aAmount" inputmode="numeric" placeholder="0" aria-label="Amount"></label>' +
    '<label class="field">Cut from salary each month (PKR)<input class="input" id="aCut" inputmode="numeric" placeholder="e.g. 5000"></label>' +
    '<label class="field">Note<input class="input" id="aNote" placeholder="Optional"></label>' +
    '<p class="sub" style="margin:0">It’s also added to Money as an office expense.</p><p class="err" id="aErr" role="alert"></p><button type="button" class="btn pri block" id="aSave">Give advance</button>');
  sh.querySelector('#aSave').onclick = async (e) => {
    const amount = parseFloat($('#aAmount', sh).value.replace(/,/g, ''));
    if (!(amount > 0)) { $('#aErr', sh).textContent = 'Enter an amount.'; return; }
    busy(e.currentTarget, true);
    try { await api('advanceAdd', { name: name, amount: amount, cut: $('#aCut', sh).value, note: $('#aNote', sh).value }); closeSheet(); toast('Advance saved'); store.del('cache.editor.' + name); route(); }
    catch (ex) { busy(e.currentTarget, false); $('#aErr', sh).textContent = ex.message; }
  };
}

/* ---------- PAYROLL ---------- */
const pay = { month: new Date().getDate() <= 10 ? shiftMonth(thisMonth(), -1) : thisMonth() };
function vPayroll() {
  load('payroll.' + pay.month, 'payroll', { month: pay.month }, (d) => {
    let h = '<section class="hero"><div style="font-size:12px;opacity:.85">Total to pay</div><div class="big">' + pkr(d.total.toPay) + '</div><div class="row wrap" style="gap:16px;font-size:12px;opacity:.85;margin-top:4px"><span>Salaries ' + pkr(d.total.salary) + '</span><span>Cuts ' + pkr(d.total.cuts) + '</span><span>' + d.total.paid + ' of ' + d.total.paid0 + ' paid</span></div></section>';
    if (!d.rows.length) return h + emptyBox('doc', 'No month tab yet', 'The month tab is created on the 1st.');
    d.rows.forEach((r) => {
      const st = r.paid ? ['ok', 'Paid'] : (r.salary || r.toPay > 0) ? ['late', 'Unpaid'] : ['grey', 'Intern'];
      h += '<section class="card"><div class="row"><span class="av">' + esc(r.initials) + '</span><div class="grow"><div class="strong">' + esc(r.name) + '</div><div class="sub">Salary ' + pkr(r.salary).replace('Rs ', '') + ' · Cuts ' + pkr(r.deduction).replace('Rs ', '') + (r.advanceCut ? ' · Advance ' + pkr(r.advanceCut).replace('Rs ', '') : '') + '</div></div><div style="text-align:right"><div class="strong num">' + pkr(r.toPay) + '</div><span class="pill ' + st[0] + '">' + st[1] + '</span></div></div>' +
        ((r.salary || r.toPay > 0 || r.paid) ? '<div class="row" style="margin-top:12px"><button type="button" class="btn sec grow" data-act="payslip" data-name="' + esc(r.name) + '">' + ic('share') + 'Share payslip</button>' + (r.paid ? '<button type="button" class="btn sec grow t-ok" disabled>Paid ' + esc(dayLabel(r.paid.on)) + '</button>' : '<button type="button" class="btn pri grow" data-act="markPaid" data-name="' + esc(r.name) + '" data-amount="' + r.toPay + '">Mark paid</button>') + '</div>' : '') + '</section>';
    });
    h += '<p class="sub" style="margin:0;text-align:center">Mark paid adds the payment to Money.</p>';
    return h;
  }, topBar('Payroll', 'Team', monthNav(pay.month, 'payMonth'), '#/team'));
}

/* ---------- MORE ---------- */
function vMore() {
  const items = [['tasks', 'Notion deadlines', 'Overdue and due this week', '#/tasks'], ['mega', 'Post an announcement', 'Shows on every office PC', 'announce'], ['repeat', 'Recurring and budgets', 'Auto expenses, spending limits', '#/plan'],
    ['chart', 'Reports and Excel', 'Monthly PDF, export, profit per client', '#/reports'], ['bell', 'Alerts', 'Late, absent, overdue, payments', '#/alerts'], ['gear', 'Settings', 'Theme, app lock, install, sign out', '#/settings']];
  paint(topBar('More') + '<section class="card tight">' + items.map((i) => (i[3].charAt(0) === '#' ? '<a class="list-row" href="' + i[3] + '" style="color:inherit">' : '<button type="button" class="list-row" data-act="' + i[3] + '">') + '<span class="ibox">' + ic(i[0]) + '</span><div class="grow"><div class="strong">' + i[1] + '</div><div class="sub">' + i[2] + '</div></div>' + ic('next') + (i[3].charAt(0) === '#' ? '</a>' : '</button>')).join('') + '</section><p class="sub" style="text-align:center;margin:0">Reelox Admin ' + VERSION + '</p>');
}
function vTasks() {
  load('tasks', 'tasks', {}, (d) => {
    const t = d.tasks;
    if (!t.length) return emptyBox('tasks', 'No open tasks', 'Tasks marked To do, Working or Revision in Notion show up here.');
    const sec = (title, list, pill) => list.length ? '<section class="card tight"><div class="row between" style="padding:12px 0 4px"><h2 class="h">' + title + '</h2><span class="pill ' + pill + '">' + list.length + '</span></div>' + list.map((x) => '<a class="list-row" href="' + esc(x.url) + '" target="_blank" rel="noopener" style="color:inherit"><div class="grow"><div class="strong ellipsis">' + esc(x.title) + '</div><div class="sub ellipsis">' + esc([x.who, x.client, x.status, x.revisions ? x.revisions + ' revisions' : ''].filter(Boolean).join(' · ')) + '</div></div><span class="pill ' + (x.overdue ? 'bad' : x.thisWeek ? 'vio' : 'grey') + '">' + (x.overdue ? x.daysLate + (x.daysLate === 1 ? ' day' : ' days') + ' late' : x.due ? dayLabel(x.due) : 'No date') + '</span></a>').join('') + '</section>' : '';
    return sec('Overdue', t.filter((x) => x.overdue), 'bad') + sec('Due this week', t.filter((x) => x.thisWeek), 'vio') + sec('Later', t.filter((x) => !x.overdue && !x.thisWeek), 'grey');
  }, topBar('Notion deadlines', 'More', '', '#/more'));
}
function announceSheet() {
  const sh = openSheet('Post an announcement',
    '<label class="field">Message<textarea class="input" id="anMsg" maxlength="300" placeholder="e.g. Team meeting today at 4:00 PM."></textarea></label>' +
    '<label class="field">Show until<input class="input" type="date" id="anUntil" value="' + todayYmd() + '" min="' + todayYmd() + '"></label>' +
    '<p class="sub" style="margin:0">It appears on every office PC’s check-in screen.</p><p class="err" id="anErr" role="alert"></p><button type="button" class="btn pri block" id="anSave">' + ic('send') + 'Post</button>');
  sh.querySelector('#anSave').onclick = async (e) => {
    const msg = $('#anMsg', sh).value.trim();
    if (!msg) { $('#anErr', sh).textContent = 'Write a message.'; return; }
    busy(e.currentTarget, true, 'Posting...');
    try { await api('announce', { message: msg, until: $('#anUntil', sh).value }); closeSheet(); toast('Posted to all PCs'); }
    catch (ex) { busy(e.currentTarget, false); $('#anErr', sh).textContent = ex.message; }
  };
}
function vPlan() {
  load('plan', 'plan', {}, (d) => {
    PLAN = d;
    let h = '<section class="card tight"><div class="row between" style="padding:12px 0 4px"><h2 class="h">Recurring</h2><span class="sub">added automatically</span></div>' +
      (d.recurring.length ? d.recurring.map((r) => '<button type="button" class="list-row" data-act="editRecurring" data-row="' + r.row + '"><span class="ibox">' + ic('repeat') + '</span><div class="grow"><div class="strong ellipsis">' + esc(r.name) + '</div><div class="sub">Day ' + r.day + ' of every month · ' + esc(r.category) + (r.active ? '' : ' · paused') + '</div></div><span class="strong num">' + (r.currency === 'USD' ? usd(r.amount) : pkr(r.amount)) + '</span></button>').join('') : '<p class="sub" style="margin:4px 0 12px">Rent, internet, software: add them once and they’re added every month.</p>') + '</section>' +
      '<button type="button" class="btn sec block" data-act="editRecurring">' + ic('plus') + 'Add recurring</button>';
    const over = d.budgets.filter((b) => b.spent > b.limit).length;
    h += '<section class="card tight"><div class="row between" style="padding:12px 0 4px"><h2 class="h">Budgets · ' + esc(monthLabel(thisMonth())) + '</h2>' + (over ? '<span class="pill bad">' + over + ' over</span>' : '') + '</div>' +
      (d.budgets.length ? d.budgets.map((b) => { const p = b.limit ? b.spent / b.limit : 0; return '<button type="button" class="list-row" style="flex-direction:column;align-items:stretch;gap:8px" data-act="editBudget" data-row="' + b.row + '"><div class="row between"><span class="strong">' + esc(b.name) + '</span><span class="sub"><b class="' + (p > 1 ? 't-bad' : '') + '" style="font-weight:600">' + pkr(b.spent) + '</b> of ' + pkr(b.limit).replace('Rs ', '') + '</span></div><div class="barbox"><div class="bar ' + (p > 1 ? 'over' : p > .8 ? 'warn' : '') + '" style="width:' + Math.min(100, p * 100) + '%"></div></div></button>'; }).join('') : '<p class="sub" style="margin:4px 0 12px">Set a monthly limit and get an alert when you cross it.</p>') + '</section>' +
      '<button type="button" class="btn sec block" data-act="editBudget">' + ic('plus') + 'Add budget</button>';
    return h;
  }, topBar('Recurring and budgets', 'More', '', '#/more'));
}
let PLAN = { recurring: [], budgets: [] };
function recurringSheet(row) {
  const r = PLAN.recurring.find((x) => x.row === Number(row)) || { name: '', type: 'Out', category: '', scope: 'Office', currency: 'PKR', amount: '', day: 1, active: true };
  const lists = store.get('lists', { out: [] });
  const sh = openSheet(row ? 'Edit recurring' : 'Add recurring',
    '<label class="field">Name<input class="input" id="rName" value="' + esc(r.name) + '" placeholder="e.g. Office rent"></label>' +
    '<div class="row"><label class="field grow">Amount<input class="input" id="rAmount" inputmode="decimal" value="' + esc(r.amount || '') + '"></label><label class="field" style="width:120px">Currency<select class="input" id="rCur"><option' + (r.currency === 'PKR' ? ' selected' : '') + '>PKR</option><option' + (r.currency === 'USD' ? ' selected' : '') + '>USD</option></select></label></div>' +
    '<label class="field">Category<select class="input" id="rCat">' + (lists.out || []).map((c) => '<option' + (c === r.category ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '</select></label>' +
    '<div class="row"><label class="field grow">Day of month<input class="input" id="rDay" type="number" min="1" max="28" value="' + r.day + '"></label><label class="field grow">Office or personal<select class="input" id="rScope"><option' + (r.scope === 'Office' ? ' selected' : '') + '>Office</option><option' + (r.scope === 'Personal' ? ' selected' : '') + '>Personal</option></select></label></div>' +
    '<div class="row between"><span>Active</span><button type="button" class="switch" role="switch" id="rActive" aria-checked="' + (r.active !== false) + '" aria-label="Active"></button></div>' +
    '<p class="err" id="rErr" role="alert"></p><div class="row">' + (row ? '<button type="button" class="btn danger grow" id="rDel">Delete</button>' : '') + '<button type="button" class="btn pri grow" id="rSave">Save</button></div>');
  sh.querySelector('#rActive').onclick = (e) => e.currentTarget.setAttribute('aria-checked', e.currentTarget.getAttribute('aria-checked') !== 'true');
  const save = async (btn, remove) => {
    if (!remove && (!$('#rName', sh).value.trim() || !(parseFloat($('#rAmount', sh).value) > 0))) { $('#rErr', sh).textContent = 'Add a name and an amount.'; return; }
    busy(btn, true);
    try {
      const d = await api('recurringSave', { row: row ? Number(row) : null, remove: !!remove, name: $('#rName', sh).value.trim(), amount: $('#rAmount', sh).value, currency: $('#rCur', sh).value, category: $('#rCat', sh).value, day: $('#rDay', sh).value, scope: $('#rScope', sh).value, active: $('#rActive', sh).getAttribute('aria-checked') === 'true' });
      store.set('cache.plan', { d: d, t: Date.now() }); closeSheet(); toast(remove ? 'Deleted' : 'Saved'); route();
    } catch (ex) { busy(btn, false); $('#rErr', sh).textContent = ex.message; }
  };
  sh.querySelector('#rSave').onclick = (e) => save(e.currentTarget, false);
  if (row) sh.querySelector('#rDel').onclick = (e) => save(e.currentTarget, true);
}
function budgetSheet(row) {
  const b = PLAN.budgets.find((x) => x.row === Number(row)) || { name: '', limit: '' };
  const lists = store.get('lists', { out: [] });
  const opts = ['Personal total'].concat(lists.out || []);
  const sh = openSheet(row ? 'Edit budget' : 'Add budget',
    '<label class="field">What to limit<select class="input" id="bName">' + opts.map((c) => '<option' + (c === b.name ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '</select></label>' +
    '<label class="field">Monthly limit (PKR)<input class="input" id="bLimit" inputmode="numeric" value="' + esc(b.limit || '') + '"></label>' +
    '<p class="err" id="bErr" role="alert"></p><div class="row">' + (row ? '<button type="button" class="btn danger grow" id="bDel">Delete</button>' : '') + '<button type="button" class="btn pri grow" id="bSave">Save</button></div>');
  const save = async (btn, remove) => {
    if (!remove && !(parseFloat($('#bLimit', sh).value) > 0)) { $('#bErr', sh).textContent = 'Enter a limit.'; return; }
    busy(btn, true);
    try { const d = await api('budgetSave', { row: row ? Number(row) : null, remove: !!remove, name: $('#bName', sh).value, limit: $('#bLimit', sh).value }); store.set('cache.plan', { d: d, t: Date.now() }); closeSheet(); toast(remove ? 'Deleted' : 'Saved'); route(); }
    catch (ex) { busy(btn, false); $('#bErr', sh).textContent = ex.message; }
  };
  sh.querySelector('#bSave').onclick = (e) => save(e.currentTarget, false);
  if (row) sh.querySelector('#bDel').onclick = (e) => save(e.currentTarget, true);
}
const rep = { month: thisMonth(), parts: { Money: true, Attendance: true, Payroll: true, Invoices: false } };
function vReports() {
  const h = topBar('Reports', 'More', '', '#/more') + '<div class="seg" role="group" aria-label="Month"><button type="button" aria-pressed="' + (rep.month === thisMonth()) + '" data-act="repMonth" data-v="0">This month</button><button type="button" aria-pressed="' + (rep.month === shiftMonth(thisMonth(), -1)) + '" data-act="repMonth" data-v="-1">Last month</button></div>' +
    '<div class="tiles" style="grid-template-columns:1fr 1fr">' +
    '<button type="button" class="card" style="text-align:left;cursor:pointer;color:inherit" data-act="report"><span class="ibox">' + ic('doc') + '</span><div class="strong" style="margin-top:12px">Monthly report</div><div class="sub">' + esc(monthLabel(rep.month)) + ' · PDF</div></button>' +
    '<a class="card" href="#/money" data-act="go" data-href="#/money" data-tab="clients" style="color:inherit"><span class="ibox">' + ic('chart') + '</span><div class="strong" style="margin-top:12px">Profit per client</div><div class="sub">Who earns you the most</div></a></div>' +
    '<section class="card"><h2 class="h">Export to Excel</h2><div class="sub" style="margin:4px 0 8px">Pick what to include</div>' +
    Object.keys(rep.parts).map((k) => '<div class="row between" style="padding:8px 0"><span>' + (k === 'Payroll' ? 'Payroll and advances' : k) + '</span><button type="button" class="switch" role="switch" aria-checked="' + rep.parts[k] + '" aria-label="' + k + '" data-act="repPart" data-v="' + k + '"></button></div>').join('') +
    '<button type="button" class="btn pri block" style="margin-top:8px" data-act="export">' + ic('download') + 'Download .xlsx</button></section>' +
    '<p class="sub" style="margin:0">Files are saved in your Google Drive (Reelox Reports and Reelox Exports).</p>';
  paint(h);
}
function vAlerts() {
  load('alerts', 'alerts', {}, (d) => {
    if (!d.alerts.length) return emptyBox('bell', 'No alerts yet', 'Late check-ins, people not in, overdue invoices and tasks, payments and budget alerts show up here.');
    const icon = { late: 'alert', absent: 'team', invoice: 'doc', tasks: 'tasks', revisions: 'repeat', budget: 'target', payment: 'money' };
    return '<section class="card tight">' + d.alerts.map((a) => '<div class="list-row"><span class="ibox">' + ic(icon[a.kind] || 'bell') + '</span><div class="grow"><div class="strong">' + esc(a.title) + '</div><div class="sub">' + esc(a.body) + '</div></div><span class="sub" style="white-space:nowrap">' + esc(ago(new Date(a.at).getTime())) + '</span></div>').join('') + '</section>';
  }, topBar('Alerts', 'More', '', '#/more'));
}

/* ---------- SETTINGS: theme, lock, install, sign out ---------- */
let installEvt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; });
function vSettings() {
  const t = store.get('theme', 'auto');
  const hasPin = !!store.get('lockHash');
  const bio = !!store.get('bioId');
  const standalone = matchMedia('(display-mode: standalone)').matches;
  paint(topBar('Settings', 'More', '', '#/more') +
    '<section class="card"><h2 class="h">Theme</h2><div class="seg" role="group" aria-label="Theme" style="margin-top:12px">' + [['light', 'Light'], ['dark', 'Dark'], ['auto', 'Auto']].map(([k, l]) => '<button type="button" aria-pressed="' + (t === k) + '" data-act="theme" data-v="' + k + '">' + l + '</button>').join('') + '</div><p class="sub" style="margin:8px 0 0">Auto follows your phone or computer.</p></section>' +
    '<section class="card tight"><div class="list-row"><span class="ibox">' + ic('lock') + '</span><div class="grow"><div class="strong">App lock</div><div class="sub">' + (hasPin ? 'On · locks after 2 minutes away' : 'Off · anyone with your phone can open it') + '</div></div><button type="button" class="btn sec" data-act="setPin">' + (hasPin ? 'Change PIN' : 'Set PIN') + '</button></div>' +
    (hasPin && window.PublicKeyCredential ? '<div class="list-row"><span class="ibox">' + ic('finger') + '</span><div class="grow"><div class="strong">Fingerprint or face</div><div class="sub">Unlock without typing the PIN</div></div><button type="button" class="switch" role="switch" aria-checked="' + bio + '" aria-label="Fingerprint unlock" data-act="bio"></button></div>' : '') +
    (hasPin ? '<div class="list-row"><span class="grow sub">Turn the lock off</span><button type="button" class="btn sec" data-act="removePin">Remove PIN</button></div>' : '') + '</section>' +
    (standalone ? '' : '<section class="card row"><span class="ibox">' + ic('install') + '</span><div class="grow"><div class="strong">Install the app</div><div class="sub">' + (installEvt ? 'Adds Reelox Admin to your home screen or Start menu' : /iPhone|iPad/.test(navigator.userAgent) ? 'In Safari: tap Share → Add to Home Screen. Needed for notifications on iPhone.' : 'In Chrome: menu ⋮ → Install app (or Add to Home screen)') + '</div></div>' + (installEvt ? '<button type="button" class="btn pri" data-act="install">Install</button>' : '') + '</section>') +
    pushRow() +
    '<button type="button" class="btn danger block" data-act="signOut">Sign out</button><p class="sub" style="text-align:center;margin:0">Reelox Admin ' + VERSION + '</p>');
}
async function sha(s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('reelox|' + s)); return Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, '0')).join(''); }
function pinSheet() {
  let first = '', val = '';
  const sh = openSheet('Set app PIN', '<p class="sub" style="margin:0" id="psMsg">Pick a 4-digit PIN for this device.</p><div class="pin-dots" style="justify-content:center" aria-hidden="true"><i></i><i></i><i></i><i></i></div><p class="err" id="psErr" role="alert" style="text-align:center"></p>' + padHtml(false));
  const dots = () => $$('.pin-dots i', sh).forEach((d, i) => d.classList.toggle('on', i < val.length));
  sh.addEventListener('click', async (e) => {
    const b = e.target.closest('.pad button'); if (!b) return;
    if (b.dataset.k === 'del') val = val.slice(0, -1); else if (b.dataset.k && val.length < 4) val += b.dataset.k;
    dots();
    if (val.length === 4) {
      if (!first) { first = val; val = ''; setTimeout(dots, 150); $('#psMsg', sh).textContent = 'Type it again.'; }
      else if (val === first) { store.set('lockHash', await sha(val)); closeSheet(); toast('App lock is on'); vSettings(); }
      else { first = ''; val = ''; setTimeout(dots, 150); $('#psErr', sh).textContent = 'The PINs didn’t match. Start again.'; $('#psMsg', sh).textContent = 'Pick a 4-digit PIN for this device.'; }
    }
  });
}
function padHtml(withBio) {
  return '<div class="pad" style="margin:0 auto" role="group" aria-label="PIN pad">' + '123456789'.split('').map((k) => '<button type="button" data-k="' + k + '">' + k + '</button>').join('') +
    (withBio ? '<button type="button" class="ghost" data-k="bio" aria-label="Use fingerprint">' + ic('finger') + '</button>' : '<span></span>') +
    '<button type="button" data-k="0">0</button><button type="button" class="ghost" data-k="del" aria-label="Delete">' + ic('back') + '</button></div>';
}
const b64 = { enc: (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))), dec: (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)) };
async function bioRegister() {
  const cred = await navigator.credentials.create({ publicKey: {
    challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { name: 'Reelox Admin' },
    user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'owner', displayName: 'Reelox owner' },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' }, timeout: 60000 } });
  store.set('bioId', b64.enc(cred.rawId));
}
async function bioCheck() {
  const id = store.get('bioId'); if (!id) return false;
  await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ type: 'public-key', id: b64.dec(id) }], userVerification: 'required', timeout: 60000 } });
  return true;
}

/* ---------- NOTIFICATIONS (Firebase Cloud Messaging) ---------- */
function pushRow() {
  const ok = 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window;
  const on = ok && Notification.permission === 'granted' && store.get('pushOn');
  const blocked = ok && Notification.permission === 'denied';
  return '<section class="card row"><span class="ibox">' + ic('bell') + '</span><div class="grow"><div class="strong">Notifications on this device</div><div class="sub">' +
    (!ok ? (/iPhone|iPad/.test(navigator.userAgent) ? 'On iPhone: add the app to your Home Screen from Safari, then open it from there.' : 'This browser can’t show notifications. Install the app first.') : blocked ? 'Blocked. Allow notifications for this app in your phone or browser settings.' : on ? 'On · late, absent, overdue, payments and more' : 'Off · turn on to get alerts like WhatsApp') + '</div></div>' +
    (ok && !blocked ? (on ? '<button type="button" class="btn sec" data-act="pushTest">Test</button>' : '<button type="button" class="btn pri" data-act="pushOn">Turn on</button>') : '') + '</section>';
}
function loadScript(src) {
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Couldn’t load the notification service. Check your internet.')); document.head.appendChild(s); });
}
async function enablePush() {
  const perm = await Promise.race([Notification.requestPermission(), new Promise((r) => setTimeout(() => r('timeout'), 60000))]);
  if (perm === 'timeout') throw new Error('No answer from the permission prompt. Try again.');
  if (perm !== 'granted') throw new Error('Notifications weren’t allowed.');
  const cfg = await api('pushConfig');
  if (!cfg.ready) throw new Error('Notifications aren’t set up on the server yet.');
  if (!window.firebase) {
    await loadScript('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
    await loadScript('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');
  }
  if (!firebase.apps.length) firebase.initializeApp(cfg.config);
  const reg = await navigator.serviceWorker.ready;
  const token = await firebase.messaging().getToken({ vapidKey: cfg.vapid, serviceWorkerRegistration: reg });
  if (!token) throw new Error('This device didn’t give a notification token.');
  const ua = navigator.userAgent;
  await api('pushRegister', { pushToken: token, device: /Android/.test(ua) ? 'Android phone' : /iPhone|iPad/.test(ua) ? 'iPhone' : /Windows/.test(ua) ? 'Windows PC' : 'Device' });
  store.set('pushOn', true);
}

/* ---------- VOICE ENTRY (free: the browser's own speech recognition + rules, no AI) ---------- */
const VOICE_NUM = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100,
  ek: 1, do: 2, teen: 3, tin: 3, char: 4, chaar: 4, panch: 5, paanch: 5, chhe: 6, che: 6, chay: 6, saat: 7, sat: 7, aath: 8, ath: 8, nau: 9, no: 9, das: 10, dus: 10, gyarah: 11, barah: 12, pandrah: 15, bees: 20, bis: 20, pachees: 25, pacchis: 25, tees: 30, tis: 30, chalees: 40, chalis: 40, pachas: 50, pachaas: 50, saath: 60, sattar: 70, assi: 80, nabbe: 90, sau: 100, dedh: 1.5, derh: 1.5, dhai: 2.5, dhaai: 2.5, adha: 0.5, aadha: 0.5, sava: 1.25, sawa: 1.25 };
const VOICE_MULT = { k: 1e3, thousand: 1e3, hazar: 1e3, hazaar: 1e3, hajar: 1e3, hzar: 1e3, lakh: 1e5, lac: 1e5, lakhs: 1e5, laakh: 1e5, lacs: 1e5, million: 1e6, crore: 1e7, karor: 1e7, hundred: 100, sau: 100 };
const VOICE_CATS = [
  ['Equipment', /\b(ssd|hdd|hard ?drive|hard ?disk|laptop|mouse|keyboard|monitor|ram|mic|microphone|camera|lens|headphones?|headset|gpu|graphics? card|charger|cable|usb|pc|computer|tripod|light|equipment|ups|battery)\b/],
  ['Internet and phone', /\b(internet|wifi|wi-fi|net ka|net bill|broadband|ptcl|nayatel|storm ?fiber|package|phone bill|mobile bill|sim|data)\b/],
  ['Food and tea', /\b(chai|tea|lunch|dinner|khana|khaana|food|biryani|snacks?|pizza|burger|nashta|breakfast|coffee|pani|water|doodh|milk)\b/],
  ['Transport', /\b(petrol|fuel|uber|careem|indrive|in drive|rickshaw|bykea|transport|fare|taxi|parking)\b/],
  ['Rent', /\b(rent|kiraya|kiraaya|kiraye)\b/],
  ['Electricity and gas', /\b(bijli|electricity|light bill|gas|k[- ]?electric|kelectric|ke bill|wapda|sui gas)\b/],
  ['Salaries', /\b(salary|salaries|tankhwa|tankhwah|tankha|payroll)\b/],
  ['Software and subscriptions', /\b(adobe|envato|subscriptions?|software|canva|chatgpt|claude|capcut|premiere|after effects|licen[cs]e|plugins?|domain|hosting|workspace|google one|frame\.?io|notion|epidemic|artlist|storyblocks|motion array)\b/],
  ['Marketing', /\b(ads?|ad spend|facebook ads|meta ads|boost|marketing|promotion|sponsor)\b/],
  ['Shopping', /\b(shopping|kapray|kapre|kapde|clothes|shoes|joote)\b/],
  ['Family', /\b(family|ammi|abbu|ammy|abu ji|wife|biwi|bachon|bachay|kids|school fees?|fees)\b/]
];
const VOICE_IN = /\b(aaye|aaya|aye|aya|aai|aayi|ai|aa gaye|aa gaya|mil gaye|mile|mila|mili|received|receive|recieved|got|income|credit(ed)?|bheje|bhejay|bheja|transfer(red)? kiye|payment aayi|payment aai|payment received|coming|came|incoming|de diye client)\b/;
const VOICE_OUT = /\b(kharid[ae]?|khareed[ae]?|kharida|bought|buy|purchased?|expense|kharcha|kharch|bill|diya|diye|di|de diya|de diye|paid|pay kiya|pay kiye|spent|spend|lagaye|lagay|laga|lage|order kiya|mangwaya|liya|liye|li)\b/;
const VOICE_PERSONAL = /\b(personal|ghar|ghar ka|ghar ke|ghar ki|family|apne liye|mera|meri|ammi|abbu|wife|biwi|bachon)\b/;
function voiceAmount(text) {
  let t = ' ' + text.toLowerCase().replace(/(\d),(?=\d)/g, '$1').replace(/₨|rs\.?|rupees?|rupay[ea]?|rupaye|pkr|peak|pak rupees/g, ' ') + ' ';
  let rate = null;
  t = t.replace(/(?:rate|@|at the rate of|ke rate|rate pe|rate par)\s*(?:of\s*)?(\d+(?:\.\d+)?)/g, (m, r) => { rate = parseFloat(r); return ' '; });
  const words = t.replace(/\$/g, ' $ ').replace(/(\d)(k|lakh|lac)\b/g, '$1 $2').split(/[^a-z0-9.$]+/).filter(Boolean);
  const found = [];
  for (let i = 0; i < words.length; i++) {
    let v = null;
    if (/^\d+(\.\d+)?$/.test(words[i])) v = parseFloat(words[i]);
    else if (VOICE_NUM[words[i]] !== undefined && (VOICE_MULT[words[i + 1]] || VOICE_NUM[words[i + 1]] !== undefined)) v = VOICE_NUM[words[i]];
    if (v === null) continue;
    let j = i + 1;
    while (j < words.length && VOICE_NUM[words[j]] !== undefined && !VOICE_MULT[words[j]] && /^\D/.test(words[j]) && v < 10) { v = v * 10 + VOICE_NUM[words[j]]; j++; }
    let mult = 1;
    while (j < words.length && VOICE_MULT[words[j]]) { mult *= VOICE_MULT[words[j]]; j++; }
    const plain = v * mult;
    if (/^\d/.test(words[i]) && /(tb|gb|mb|inch|ghz)$/.test(words[j] || '')) { i = j - 1; continue; }
    found.push({ value: plain, strong: mult > 1 || plain >= 100 });
    i = j - 1;
  }
  if (!found.length) return { amount: null, rate: rate };
  const strong = found.filter((f) => f.strong);
  const pick = (strong.length ? strong : found).reduce((a, b) => (b.value > a.value ? b : a));
  return { amount: Math.round(pick.value * 100) / 100, rate: rate };
}
function voiceParse(text, lists) {
  const low = ' ' + text.toLowerCase() + ' ';
  const compact = low.replace(/[^a-z0-9]/g, '');
  const am = voiceAmount(text);
  const currency = /\$|dollars?|usd|dalar|dollar/.test(low) ? 'USD' : 'PKR';
  let client = '';
  (lists.clients || []).forEach((c) => {
    const cc = c.toLowerCase().replace(/[^a-z0-9]/g, '');
    const first = c.toLowerCase().split(/\s+/)[0].replace(/[^a-z0-9]/g, '');
    if (!client && (compact.indexOf(cc) > -1 || (first.length >= 4 && new RegExp('\\b' + first).test(low)))) client = c;
  });
  const saysIn = VOICE_IN.test(low), saysOut = VOICE_OUT.test(low);
  let type = 'Out';
  if (saysIn && !saysOut) type = 'In';
  else if (saysIn && saysOut) type = client ? 'In' : 'Out';
  else if (!saysIn && !saysOut && client) type = 'In';
  let category = '';
  if (type === 'In') {
    category = (client || /payment|client|project|retainer|invoice/.test(low)) && lists.in.indexOf('Client payment') > -1 ? 'Client payment' : (lists.in.indexOf('Other income') > -1 ? 'Other income' : lists.in[0]);
  } else {
    for (const [cat, re] of VOICE_CATS) { if (re.test(low) && lists.out.indexOf(cat) > -1) { category = cat; break; } }
    if (!category) category = lists.out.indexOf('Other') > -1 ? 'Other' : '';
  }
  const scope = type === 'Out' && (VOICE_PERSONAL.test(low) || category === 'Family' || category === 'Shopping') ? 'Personal' : 'Office';
  const numWords = Object.keys(VOICE_NUM).filter((w) => w.length > 2).join('|');
  let note = text.replace(/(\d),(?=\d)/g, '$1')
    .replace(new RegExp('\\b(' + numWords + ')\\s+(k|thousand|hazar|hazaar|hajar|lakh|lac|lakhs|million|crore|sau|hundred)\\b', 'gi'), ' ')
    .replace(/\$?\s?\d+(\.\d+)?(?!\s*(tb|gb|mb|inch|ghz)\b)\s*(k|thousand|hazar|hazaar|hajar|lakh|lac|lakhs|million|crore)?\b/gi, ' ')
    .replace(/\b(thousand|hazar|hazaar|hajar|lakh|lac|lakhs)\b/gi, ' ')
    .replace(/\b(rs|rupees?|rupay[ea]?|rupaye|pkr|peak|dollars?|usd|rate|ka|ki|ke|ko|hai|hain|tha|the|thi|wala|wali|and|the|of|is|was|i|my|main|maine|mene|ne|ap|aap|aaj)\b/gi, ' ')
    .replace(/\s+/g, ' ').trim();
  note = note ? note.charAt(0).toUpperCase() + note.slice(1) : '';
  if (note.length > 90) note = note.slice(0, 88) + '…';
  return { type: type, amount: am.amount, currency: currency, rate: am.rate, category: category, scope: scope, client: type === 'In' ? client : '', note: note, heard: text };
}
function voiceLists() {
  return store.get('lists', { out: ['Rent', 'Salaries', 'Internet and phone', 'Food and tea', 'Equipment', 'Transport', 'Other'], in: ['Client payment', 'Other income'], clients: [] });
}
function ensureMic() {
  if ($('#micFab')) return;
  const b = document.createElement('button');
  b.id = 'micFab'; b.type = 'button'; b.className = 'fab'; b.setAttribute('aria-label', 'Add money by voice. Hold and speak, or tap.');
  b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
  ($('#app') || document.body).appendChild(b);
  let downAt = 0, holding = false;
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); downAt = Date.now(); holding = true; voiceStart(); });
  const up = () => { if (!holding) return; holding = false; if (Date.now() - downAt > 450) voiceStop(); };
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
  b.addEventListener('contextmenu', (e) => e.preventDefault());
}
let VOICE = null;
function voiceStart() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { voiceTypeSheet(''); return; }
  if (VOICE) return;
  const rec = new SR();
  rec.lang = store.get('voiceLang', 'en-IN');
  rec.interimResults = true; rec.continuous = true; rec.maxAlternatives = 3;
  VOICE = { rec: rec, text: '', alts: [], done: false };
  const sh = openSheet('Listening...', '<div class="stack" style="align-items:center;text-align:center;gap:16px"><div class="mic-pulse" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></div>' +
    '<p class="sub" id="vHint" style="margin:0">Money, questions, tasks, revisions, leaves… e.g. “40 hazar MovesMethod se aaye” or “Is mahine kitna profit hua?”</p><textarea id="vText" data-nofocus class="input" rows="2" aria-label="What I heard. Tap to fix with the keyboard." placeholder="Listening… tap here to type instead" style="width:100%;font-size:16px"></textarea><p class="sub" id="vEditHint" style="margin:0">Heard it wrong? Tap the text and fix it.</p>' +
    '<div class="row" style="width:100%"><button type="button" class="btn sec grow" id="vCancel">Cancel</button><button type="button" class="btn pri grow" id="vDone">Done</button></div></div>');
  $('#vCancel', sh).onclick = () => { if (VOICE) { VOICE.done = true; try { VOICE.rec.abort(); } catch (e) {} VOICE = null; } closeSheet(); };
  $('#vDone', sh).onclick = () => { if (VOICE && VOICE.editing) { const t = $('#vText', sh).value.trim(); VOICE.done = true; VOICE = null; closeSheet(true); if (t) voiceRoute(t, []); else toast('Nothing to do.'); } else voiceStop(); };
  const obsL = new MutationObserver(() => { if (!document.body.contains(sh)) { obsL.disconnect(); if (VOICE && VOICE.rec === rec && !VOICE.done) { VOICE.done = true; try { rec.abort(); } catch (e) { /* ignore */ } VOICE = null; } } });
  obsL.observe(document.body, { childList: true, subtree: true });
  $('#vText', sh).addEventListener('focus', () => { if (!VOICE || VOICE.editing) return; VOICE.editing = true; try { VOICE.rec.abort(); } catch (e) { /* ignore */ } const h = $('#vEditHint', sh); if (h) h.textContent = 'Fix the text, then tap Done.'; const t = sh.querySelector('.title'); if (t) t.textContent = 'Edit text'; });
  rec.onresult = (e) => {
    let finalT = '', interim = '';
    const alts = [];
    for (let i = 0; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) { finalT += r[0].transcript + ' '; for (let a = 1; a < r.length; a++) alts.push(r[a].transcript); } else interim += r[0].transcript;
    }
    if (!VOICE || VOICE.editing) return;
    VOICE.text = (finalT + interim).trim(); VOICE.alts = alts;
    const el = $('#vText'); if (el) el.value = VOICE.text;
  };
  rec.onerror = (e) => {
    if (!VOICE || VOICE.done || VOICE.editing) return;
    VOICE.done = true; VOICE = null; closeSheet(true);
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') voiceTypeSheet('', 'Microphone is blocked. Allow it in your phone settings, or type here (you can use the keyboard mic).');
    else if (e.error === 'no-speech') toast('I didn’t hear anything. Try again.');
    else voiceTypeSheet('', 'Voice didn’t work here. Type it instead (the keyboard mic works too).');
  };
  rec.onend = () => { if (VOICE && !VOICE.done && !VOICE.editing) voiceFinish(); };
  try { rec.start(); } catch (e) { VOICE = null; closeSheet(true); voiceTypeSheet(''); }
}
function voiceStop() { if (!VOICE || VOICE.done) return; try { VOICE.rec.stop(); } catch (e) { voiceFinish(); } }
function voiceFinish() {
  if (!VOICE) return;
  const text = VOICE.text, alts = VOICE.alts || [];
  VOICE.done = true; VOICE = null;
  closeSheet(true);
  if (!text) { toast('I didn’t hear anything. Try again.'); return; }
  voiceRoute(text, alts);
}
function voiceTypeSheet(text, msg) {
  const sh = openSheet('Add by voice or text', '<p class="sub" style="margin:0">' + esc(msg || 'Type it, or tap the mic on your keyboard and speak.') + '</p><textarea class="input" id="vType" rows="3" placeholder="e.g. Muzammil ko hook ad assign karo, MovesMethod, Friday tak">' + esc(text || '') + '</textarea><button type="button" class="btn pri block" id="vGo">Fill it in</button>');
  setTimeout(() => $('#vType') && $('#vType').focus(), 50);
  $('#vGo', sh).onclick = () => { const t = $('#vType', sh).value.trim(); if (!t) return; closeSheet(true); voiceRoute(t, []); };
}
async function voiceConfirm(p) {
  if (p.currency === 'USD' && !p.rate) { try { const r = store.get('rate'); if (r && Date.now() - r.t < 6 * 3600 * 1000) p.rate = r.rate; else { const j = await api('rate'); p.rate = j.rate; store.set('rate', { rate: j.rate, t: Date.now() }); } } catch (e) { p.rate = 280; } }
  const ok = p.amount > 0 && p.category;
  const amt = p.currency === 'USD' ? '$' + Number(p.amount || 0).toLocaleString('en-US') + ' <span class="sub">≈ ' + pkr((p.amount || 0) * p.rate) + '</span>' : pkr(p.amount || 0);
  const rows = [['Type', p.type === 'In' ? 'Money in' : 'Money out'], ['Category', p.category], [p.type === 'In' ? 'Client' : 'Office or personal', p.type === 'In' ? (p.client || '–') : p.scope], ['Note', p.note || '–']];
  const sh = openSheet(p.type === 'In' ? 'Income' : 'Expense',
    '<div><div class="big ' + (p.type === 'In' ? 't-ok' : '') + '">' + (p.amount ? amt : '<span class="t-bad" style="font-size:20px">No amount heard</span>') + '</div>' + vcHeard(p.heard) + '</div>' +
    '<div class="card tight" style="box-shadow:none">' + rows.map((r) => '<div class="list-row"><span class="grow sub">' + r[0] + '</span><span class="strong">' + esc(r[1]) + '</span></div>').join('') + '</div>' +
    (ok ? '<div><div class="barbox"><div class="bar" id="vBar" style="width:0%;transition:width 3s linear"></div></div><p class="sub" id="vCount" style="margin:8px 0 0">Saving in 3 seconds…</p></div>' : '<p class="err" style="margin:0">' + (p.amount ? 'Pick a category.' : 'Say the amount again, or edit.') + '</p>') +
    '<div class="row"><button type="button" class="btn sec grow" id="vEdit">Edit</button><button type="button" class="btn sec grow" id="vNo">Cancel</button>' + (ok ? '<button type="button" class="btn pri grow" id="vSave">Save now</button>' : '<button type="button" class="btn pri grow" id="vAgain">Try again</button>') + '</div>');
  let timer = null;
  const stop = () => { clearTimeout(timer); timer = null; };
  const save = async () => {
    stop();
    const btn = $('#vSave', sh); if (btn) busy(btn, true);
    try {
      const j = await api('moneyAdd', { type: p.type, amount: p.amount, currency: p.currency, rate: p.rate, category: p.category, scope: p.scope, client: p.client, note: p.note, date: todayYmd(), receipt: null, from: 'Voice' });
      closeSheet();
      Object.keys(localStorage).filter((k) => k.indexOf('rx.cache.money') === 0 || k === 'rx.cache.home').forEach((k) => localStorage.removeItem(k));
      const msg = (p.type === 'In' ? 'Income saved · ' : 'Expense saved · ') + (p.currency === 'USD' ? '$' + p.amount : pkr(p.amount));
      if (j && j.row) toast(msg, 'Undo', async () => { try { await api('moneyDelete', { row: j.row }); toast('Removed'); Object.keys(localStorage).filter((k) => k.indexOf('rx.cache.money') === 0 || k === 'rx.cache.home').forEach((k) => localStorage.removeItem(k)); route(); } catch (ex) { toast(ex.message); } });
      else toast(msg);
      route();
    } catch (ex) { if (btn) busy(btn, false); const c = $('#vCount', sh); if (c) { c.className = 'err'; c.textContent = ex instanceof OfflineError ? 'You’re offline. Connect and tap Save now.' : ex.message; } }
  };
  $('#vNo', sh).onclick = () => { stop(); closeSheet(); };
  $('#vEdit', sh).onclick = () => { stop(); closeSheet(true); addMoneySheet(p.type, { amount: p.amount || '', currency: p.currency, rate: p.rate, category: p.category, scope: p.scope, client: p.client, note: p.note }); };
  if ($('#vAgain', sh)) $('#vAgain', sh).onclick = () => { closeSheet(true); voiceStart(); };
  if (ok) {
    $('#vSave', sh).onclick = save;
    requestAnimationFrame(() => { const b = $('#vBar', sh); if (b) b.style.width = '100%'; });
    timer = setTimeout(() => { if ($('#vSave')) save(); }, 3000);
    const obs = new MutationObserver(() => { if (!document.body.contains(sh)) { stop(); obs.disconnect(); } });
    obs.observe(document.body, { childList: true, subtree: true });
  }
}

/* ---------- VOICE COMMANDS: questions, screens and actions (free, rules only) ---------- */
const VC_WORDNUM = { one: 1, two: 2, three: 3, four: 4, five: 5, ek: 1, do: 2, teen: 3, char: 4, chaar: 4, panch: 5, first: 1, second: 2, third: 3, pehla: 1, pehli: 1, dusra: 2, doosra: 2, dusri: 2, teesra: 3, teesri: 3 };
const VC_DAYS = [['sunday', 'itwar', 'itwaar', 'itvaar'], ['monday', 'peer', 'pir', 'somvar'], ['tuesday', 'mangal', 'mangalvar'], ['wednesday', 'budh', 'budhvar', 'buddh'], ['thursday', 'jumerat', 'jumeraat', 'jumeirat'], ['friday', 'juma', 'jumma', 'jummah'], ['saturday', 'hafta', 'hafte', 'sanichar']];
const VC_MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
function vcYmd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function vcDates(low) {
  const out = [];
  const base = new Date(); base.setHours(12, 0, 0, 0);
  const add = (n) => { const d = new Date(base); d.setDate(d.getDate() + n); return d; };
  const re = /\b(aaj|today|kal|tomorrow|parson|parso|day after tomorrow|(\d{1,2})\s*(?:st|nd|rd|th)?\s*(?:tareekh|tarikh|tarik|date|ko)?\s*(jan\w*|feb\w*|mar\w*|apr\w*|may|jun\w*|jul\w*|aug\w*|sep\w*|oct\w*|nov\w*|dec\w*)?|sunday|itwaa?r|itvaar|monday|peer|pir|somvar|tuesday|mangal(?:var)?|wednesday|budd?h(?:var)?|thursday|jumee?ra+t|jumeirat|friday|jumm?ah?|saturday|haft[ae]|sanichar)\b/g;
  let m;
  while ((m = re.exec(low))) {
    const w = m[1];
    if (w === 'aaj' || w === 'today') out.push(add(0));
    else if (w === 'kal' || w === 'tomorrow') out.push(add(1));
    else if (/^(parson|parso|day after tomorrow)$/.test(w)) out.push(add(2));
    else if (m[2]) {
      const day = Number(m[2]);
      if (day < 1 || day > 31) continue;
      const after = low.slice(m.index + m[0].length, m.index + m[0].length + 3);
      if (!m[3] && !/tareekh|tarikh|tarik|date|\bko\b|st|nd|rd|th/.test(m[0]) && !/^\s*(tak|se)\b/.test(after)) continue;
      const d = new Date(base);
      if (m[3]) { d.setMonth(VC_MONTHS.indexOf(m[3].slice(0, 3))); d.setDate(day); if (d < add(-1)) d.setFullYear(d.getFullYear() + 1); }
      else { d.setDate(day); if (d < add(0)) d.setMonth(d.getMonth() + 1, day); }
      out.push(d);
    } else {
      const idx = VC_DAYS.findIndex((names) => names.some((n) => new RegExp('^' + n.replace(/a+/g, 'a+') + '$').test(w) || w.indexOf(n) === 0));
      if (idx > -1) { let diff = (idx - base.getDay() + 7) % 7; if (diff === 0) diff = 7; out.push(add(diff)); }
    }
  }
  return out.map(vcYmd);
}
async function vcGet(key, action, params, ttl) {
  const c = store.get('vc.' + key);
  if (c && Date.now() - c.t < (ttl || 60000)) return c.d;
  const d = await api(action, params || {});
  store.set('vc.' + key, { d: d, t: Date.now() });
  return d;
}
function vcForget() { Object.keys(localStorage).filter((k) => k.indexOf('rx.vc.') === 0 || k.indexOf('rx.cache.') === 0).forEach((k) => localStorage.removeItem(k)); }
async function vcTeam() { try { const d = await vcGet('team', 'team', {}, 600000); return (d.team || []).filter((p) => p.active !== false).map((p) => p.name); } catch (e) { return []; } }
function vcFindPeople(low, names) {
  const skip = ['abu', 'muhammad', 'raja'];
  const partsOf = (n) => n.toLowerCase().split(/\s+/).filter((p) => p.length >= 3 && skip.indexOf(p) < 0);
  const count = {};
  names.forEach((n) => partsOf(n).forEach((p) => { count[p] = (count[p] || 0) + 1; }));
  const fixed = low.replace(/\bsall?e?ry\b/g, 'salary');
  return names.filter((n) => {
    if (fixed.indexOf(n.toLowerCase()) > -1) return true;
    return partsOf(n).filter((p) => count[p] === 1).some((p) => new RegExp('\\b' + p.slice(0, Math.max(4, p.length - 1))).test(fixed));
  });
}
function vcFindPerson(low, names) {
  let best = '';
  names.forEach((n) => {
    const parts = n.toLowerCase().split(/\s+/).filter((p) => p.length >= 3 && p !== 'abu' && p !== 'muhammad' && p !== 'raja');
    if (!best && (low.indexOf(n.toLowerCase()) > -1 || parts.some((p) => new RegExp('\\b' + p.slice(0, Math.max(4, p.length - 1))).test(low)))) best = n;
  });
  return best;
}
/* salary is paid by the 10th of the next month: until then, "salary" means last month */
function vcPayMonth(low) {
  const mm = low.match(VC_MONTH_RE);
  if (mm || /\b(pichle|pichhle|last|previous|guzishta)\s+(mahine|mahina|month)\b/.test(low)) { const p = vcPeriod(low); return p.kind === 'month' ? p.month : vcMonth(); }
  return new Date().getDate() <= 10 ? vcAddMonths(vcMonth(), -1) : vcMonth();
}
function vcMonth() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
function vcSpeak(text) {
  if (store.get('voiceSpeak', true) === false || !window.speechSynthesis) return;
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text.replace(/Rs /g, 'rupees ').replace(/·/g, ',')); u.lang = 'en-IN'; u.rate = 1; speechSynthesis.speak(u); } catch (e) { /* ignore */ }
}
function vcAnswer(title, lines, spoken) {
  const sh = openSheet(title, (VC_LAST ? vcHeard(VC_LAST) : '') + lines.map((l) => '<p class="' + (l.big ? 'big' : '') + '" style="margin:0">' + l.html + '</p>').join('') +
    '<div class="row"><button type="button" class="btn sec grow" id="vaMute">' + (store.get('voiceSpeak', true) === false ? 'Turn voice on' : 'Mute voice') + '</button><button type="button" class="btn pri grow" id="vaOk">OK</button></div>');
  $('#vaOk', sh).onclick = () => { try { speechSynthesis.cancel(); } catch (e) {} closeSheet(); };
  $('#vaMute', sh).onclick = (e) => { const on = store.get('voiceSpeak', true) === false; store.set('voiceSpeak', on); try { speechSynthesis.cancel(); } catch (x) {} e.currentTarget.textContent = on ? 'Mute voice' : 'Turn voice on'; if (on) vcSpeak(spoken); };
  vcSpeak(spoken);
}
/* confirm card for actions: shows what will happen, runs by itself after 3 s unless you touch it */
function vcAction(title, rows, run, opts) {
  opts = opts || {};
  const sh = openSheet(title, (VC_LAST ? vcHeard(VC_LAST) : '') +
    (opts.field ? '<label class="field">' + esc(opts.field.label) + (opts.field.multi ? '<textarea class="input" id="vaField" rows="3">' + esc(opts.field.value) + '</textarea>' : '<input class="input" id="vaField" value="' + esc(opts.field.value) + '">') + '</label>' : '') +
    '<div class="card tight" style="box-shadow:none">' + rows.filter((r) => r[1] !== undefined && r[1] !== '').map((r) => '<div class="list-row"><span class="grow sub">' + esc(r[0]) + '</span><span class="strong" style="text-align:right">' + esc(r[1]) + '</span></div>').join('') + '</div>' +
    '<div><div class="barbox"><div class="bar" id="vBar" style="width:0%;transition:width 3s linear"></div></div><p class="sub" id="vCount" style="margin:8px 0 0">Doing it in 3 seconds… touch anything to stop</p></div>' +
    '<div class="row"><button type="button" class="btn sec grow" id="vNo">Cancel</button><button type="button" class="btn pri grow" id="vGo">' + esc(opts.go || 'Do it now') + '</button></div>');
  let timer = null;
  const stop = (msg) => { if (timer) { clearTimeout(timer); timer = null; const b = $('#vBar', sh); if (b) { b.style.transition = 'none'; b.style.width = '0%'; } const c = $('#vCount', sh); if (c && msg !== false) c.textContent = 'Paused. Check it, then tap ' + (opts.go || 'Do it now') + '.'; } };
  const go = async () => {
    stop(false);
    const btn = $('#vGo', sh); busy(btn, true);
    try {
      const msg = await run(opts.field ? $('#vaField', sh).value.trim() : null);
      closeSheet(); vcForget(); if (msg) toast(msg); route();
    } catch (ex) { busy(btn, false); const c = $('#vCount', sh); c.className = 'err'; c.textContent = ex instanceof OfflineError ? 'You’re offline. Connect and try again.' : ex.message; }
  };
  $('#vNo', sh).onclick = () => { stop(false); closeSheet(); };
  $('#vGo', sh).onclick = go;
  if (opts.field) { $('#vaField', sh).addEventListener('focus', () => stop()); $('#vaField', sh).addEventListener('input', () => stop()); }
  requestAnimationFrame(() => { const b = $('#vBar', sh); if (b) b.style.width = '100%'; });
  timer = setTimeout(() => { if ($('#vGo')) go(); }, 3000);
  const obs = new MutationObserver(() => { if (!document.body.contains(sh)) { stop(false); obs.disconnect(); } });
  obs.observe(document.body, { childList: true, subtree: true });
}
function vcHelp(heard) {
  vcAnswer('I didn’t catch that', [{ html: 'Try things like:<br>• <b>40 hazar MovesMethod se aaye</b><br>• <b>Is mahine kitna profit hua?</b><br>• <b>Muzammil ko hook ad assign karo, MovesMethod, Friday tak</b><br>• <b>Hook ad v3 revision round 2</b><br>• <b>Shan ki leave approve karo</b><br>• <b>Payroll kholo</b><br>Say <b>“kya kya pooch sakta hoon?”</b> for all questions.' }], 'Sorry, I didn’t understand. Try again.');
}
const VC_SCREENS = [[/\b(payroll|salar(y|ies)|tankhwa)\b/, '#/payroll'], [/\b(leaves?|chutt?i|chhutti)\b/, '#/attendance?leaves'], [/\b(attendance|hazri|haaziri|calendar)\b/, '#/attendance'], [/\binvoices?\b/, 'invoices'], [/\b(clients?)\b/, 'clients'], [/\b(money|paise|paisay|hisab|hisaab|kharche|expenses?)\b/, '#/money'], [/\b(team|editors?)\b/, '#/team'], [/\b(tasks?|notion|deadlines?)\b/, '#/tasks'], [/\b(reports?|excel)\b/, '#/reports'], [/\b(alerts?|notifications?)\b/, '#/alerts'], [/\b(settings?)\b/, '#/settings'], [/\b(budgets?|recurring)\b/, '#/plan'], [/\b(home|dashboard)\b/, '#/home']];
async function voiceRoute(text, alts) {
  VC_LAST = text;
  const low = ' ' + text.toLowerCase().replace(/[’']/g, '').replace(/[?.!,]/g, ' $& ') + ' ';
  const isQuestion = /\?|\b(kitna|kitne|kitni|kaun|kon|kaunse|konse|kaun se|kya|kyaa|how much|how many|who|which|what|batao|bata do|bataiye|btao|status|kis|kiski|kiska|kiske|kisne|kisko|kahan|kab|baqi|baki|baaki|bacha|bachi|help|madad|tell me|where|when|how)\b/.test(low);
  const wantsScreen = /\b(kholo|khol do|kholdo|dikhao|dikha do|open|show me|le chalo|chalo|go to|par jao|pe jao)\b/.test(low);
  try {
    // 1. open a screen
    if (wantsScreen && !/\b(kitna|kitne|kaun)\b/.test(low)) {
      if (/\b(leaderboard|ranking|rank)\b/.test(low)) return vcAskBoard();
      const hit = VC_SCREENS.find(([re]) => re.test(low));
      if (hit) {
        closeSheet(true);
        if (hit[1] === 'invoices' || hit[1] === 'clients') { mon.tab = hit[1]; if (location.hash.indexOf('#/money') === 0) route(); else location.hash = '#/money'; }
        else if (location.hash === hit[1]) route(); else location.hash = hit[1];
        return;
      }
    }
    // 2. announcement
    if (/\b(announce|announcement|elaan|ailan)\b/.test(low)) {
      const msg = text.replace(/^.*?\b(announce(ment)?|elaan|ailan)\b\s*(karo|kar do|karna|that|ke|:)?\s*:?\s*/i, '').replace(/\s*\b(announce|announcement)\s*(karo|kar do)\s*$/i, '').trim();
      return vcAction('Post announcement', [['Shows on', 'every office PC']], async (val) => { if (!val) throw new Error('Say what to announce.'); await api('announce', { message: val }); return 'Announcement posted'; }, { field: { label: 'Message', value: msg.charAt(0).toUpperCase() + msg.slice(1), multi: true }, go: 'Post now' });
    }
    const names = await vcTeam();
    const person = vcFindPerson(low, names);
    const am = voiceAmount(text);
    // 3. revision
    if (/\brevisions?\b/.test(low) && !isQuestion) return vcRevision(text, low);
    // 4. assign a task
    if (/\b(assign|assigned|task de|task do|task dedo|kaam de|kaam do|kaam dedo)\b/.test(low) || (/\b(edit|bana|banao|banana|kaam|task|video|ad|hook|reel|podcast)\s+(do|de|dedo|de do|karo|kar do|karwao)\b/.test(low) && !am.amount && !isQuestion)) {
      if (!person) throw new Error('Who should get the task? Say an editor’s name.');
      const lists = voiceLists();
      let notionClients = [];
      try { notionClients = ((await vcGet('tasks', 'tasks', {}, 300000)).tasks || []).map((t) => t.client).filter(Boolean); } catch (e) { /* offline: sheet list only */ }
      const allClients = (lists.clients || []).concat(notionClients).filter((c, i, arr) => arr.indexOf(c) === i);
      const client = allClients.find((c) => { const cc = c.toLowerCase().replace(/[^a-z0-9]/g, ''); const f = c.toLowerCase().split(/\s+/)[0]; return low.replace(/[^a-z0-9]/g, '').indexOf(cc) > -1 || (f.length >= 4 && new RegExp('\\b' + f).test(low)); }) || '';
      const type = /\b(long|podcast|youtube|vsl|documentary)\b/.test(low) ? 'Long Form' : /\b(ads?|advert)\b/.test(low) ? 'Ad' : /\b(hooks?|short|reels?|shorts|tiktok)\b/.test(low) ? 'Short Form' : 'Other';
      const due = vcDates(low).pop() || '';
      const pFirst = person.toLowerCase().split(/\s+/).filter((p) => p.length >= 3 && p !== 'abu');
      let title = text.replace(new RegExp('\\b(' + [person].concat(pFirst).concat(client ? [client].concat(client.split(/\s+/)) : []).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')\\b', 'gi'), ' ')
        .replace(/\b(ko|ke|ki|ka|ne|liye|assign|assigned|karo|kar do|kardo|task|de do|dedo|do|de|kaam|for|to|please|by|tak|due|client|aaj|kal|parson|today|tomorrow|sunday|monday|tuesday|wednesday|thursday|friday|saturday|juma|jumma|peer|mangal|budh|jumerat|hafta|itwar|\d{1,2}\s*(st|nd|rd|th)?\s*(tareekh|tarikh|date)?)\b/gi, ' ').replace(/[,.:;]+/g, ' ').replace(/\s+/g, ' ').trim();
      title = title ? title.charAt(0).toUpperCase() + title.slice(1) : '';
      return vcAction('Assign a Notion task', [['Editor', person], ['Client', client || '–'], ['Video type', type], ['Due', due ? dayLabel(due) : '–'], ['Status', 'To do']],
        async (val) => { if (!val) throw new Error('Type the task name.'); const j = await api('taskCreate', { name: person, title: val, client: client, type: type, due: due }); return 'Task added in Notion for ' + j.name; },
        { field: { label: 'Task', value: title }, go: 'Add task' });
    }
    // 5. leaves
    if (/\b(leaves?|chutt?i|chhutti|chutti|off)\b/.test(low) && person && !isQuestion) {
      const yes = /\b(approve|approved|manzoor|accept|allow|haan|ok)\b/.test(low), no = /\b(decline|reject|cancel|mana|nahi|nahin|deny)\b/.test(low);
      if (yes || no) {
        const d = await api('leaves');
        const req = (d.pending || []).find((r) => r.name === person);
        if (!req) throw new Error('There’s no pending leave request from ' + person + '.');
        return vcAction(yes ? 'Approve leave' : 'Decline leave', [['Editor', person], ['Dates', dayLabel(req.from) + (req.to && req.to !== req.from ? ' – ' + dayLabel(req.to) : '')], ['Reason', req.reason || '–']],
          async () => { await api('leaveDecide', { row: req.row, approve: yes }); return yes ? 'Leave approved' : 'Leave declined'; }, { go: yes ? 'Approve' : 'Decline' });
      }
      const ds = vcDates(low);
      if (!ds.length) throw new Error('Which day is the leave? Say “kal”, “Friday” or a date.');
      const from = ds[0], to = ds[ds.length - 1] < from ? from : ds[ds.length - 1];
      return vcAction('Add approved leave', [['Editor', person], ['Dates', dayLabel(from) + (to !== from ? ' – ' + dayLabel(to) : '')], ['Salary', 'No cut']],
        async () => { await api('leaveAdd', { name: person, from: from, to: to }); return 'Leave added for ' + person; }, { go: 'Add leave' });
    }
    // 6. salary advance
    if (/\badvance\b/.test(low) && person && am.amount && !isQuestion) {
      const nums = (low.match(/\d[\d,]*(\.\d+)?\s*(k|hazar|hazaar|thousand|lakh)?/g) || []).map((s) => voiceAmount(s).amount).filter(Boolean);
      const cutM = low.match(/(?:har mahine|monthly|per month|mahina|mahine)\D{0,12}(\d[\d,]*\s*(?:k|hazar|hazaar|thousand)?)/) || low.match(/(\d[\d,]*\s*(?:k|hazar|hazaar|thousand)?)\s*(?:har mahine|monthly|per month|mahina|mahine)/);
      const cut = cutM ? voiceAmount(cutM[1]).amount : 0;
      const amount = cut ? Math.max.apply(null, nums.filter((n) => n !== cut).concat([0])) || am.amount : am.amount;
      return vcAction('Give salary advance', [['Editor', person], ['Advance', pkr(amount)], ['Cut each month', cut ? pkr(cut) : 'Full amount next salary']],
        async () => { await api('advanceAdd', { name: person, amount: amount, cut: cut || amount, note: 'Added by voice' }); return 'Advance saved for ' + person; }, { go: 'Save advance' });
    }
    // 7. salary paid
    const salHit = /\b(salary|salaries|sallery|sallary|salry|tankhwa|tankha|tankhwah)\b/.test(low) && /\b(paid|pay|de di|dedi|de do|di|diya|clear|mark|bhej)\b/.test(low) && !isQuestion;
    const payPeople = salHit ? vcFindPeople(low, names) : [];
    if (salHit && payPeople.length > 1) {
      const month = vcPayMonth(low);
      return vcAction('Mark salaries paid', [['Editors', payPeople.join(', ')], ['Month', vcMonthLabel(month)], ['Amount', 'From Payroll (after cuts)'], ['Also adds', 'each payment to Money']],
        async () => {
          const done = [], fail = [];
          for (const p of payPeople) { try { await api('payrollPay', { month: month, name: p }); done.push(p); } catch (e) { fail.push(p + ': ' + e.message); } }
          if (fail.length && !done.length) throw new Error(fail.join(' · '));
          return (done.length ? done.join(', ') + ' marked paid' : '') + (fail.length ? ' · Not done: ' + fail.join(' · ') : '');
        }, { go: 'Mark all paid' });
    }
    if (salHit && person && !am.amount) {
      const month = vcPayMonth(low);
      return vcAction('Mark salary paid', [['Editor', person], ['Month', vcMonthLabel(month)], ['Also adds', 'the payment to Money']],
        async () => { await api('payrollPay', { month: month, name: person }); return person + ' marked paid'; }, { go: 'Mark paid' });
    }
    // 8. invoice
    if (/\binvoice\b/.test(low) && am.amount && !isQuestion) {
      const p = voiceParse(text, voiceLists());
      const client = (voiceLists().clients || []).find((c) => low.replace(/[^a-z0-9]/g, '').indexOf(c.toLowerCase().replace(/[^a-z0-9]/g, '')) > -1 || new RegExp('\\b' + c.toLowerCase().split(/\s+/)[0]).test(low)) || '';
      if (!client) throw new Error('Which client is the invoice for?');
      const due = vcDates(low).pop() || '';
      let rate = null;
      if (p.currency === 'USD') { try { const r = store.get('rate'); rate = r && Date.now() - r.t < 6 * 3600 * 1000 ? r.rate : (await api('rate')).rate; } catch (e) { rate = 280; } }
      return vcAction('New invoice', [['Client', client], ['Amount', p.currency === 'USD' ? '$' + am.amount + ' ≈ ' + pkr(am.amount * rate) : pkr(am.amount)], ['Due', due ? dayLabel(due) : '–']],
        async (val) => { await api('invoiceAdd', { client: client, amount: am.amount, currency: p.currency, rate: rate, desc: val || '', due: due }); return 'Invoice saved'; }, { field: { label: 'Description (optional)', value: '' }, go: 'Save invoice' });
    }
    // 9. budget
    if (/\bbudget\b/.test(low) && am.amount && !isQuestion) {
      const lists = voiceLists();
      let name = /\b(personal|total|overall)\b/.test(low) ? 'Personal total' : '';
      if (!name) { const cats = VOICE_CATS.filter(([cat, re]) => re.test(low) && lists.out.indexOf(cat) > -1); name = cats.length ? cats[0][0] : (lists.out.find((c) => low.indexOf(c.toLowerCase()) > -1) || ''); }
      if (!name) throw new Error('Budget for which category? Say e.g. “food budget 15 hazar”.');
      const plan = await api('plan');
      const ex = (plan.budgets || []).find((b) => b.name === name);
      return vcAction(ex ? 'Change budget' : 'New budget', [['Category', name], ['Monthly limit', pkr(am.amount)], ['Now', ex ? pkr(ex.limit) : '–']],
        async () => { await api('budgetSave', { row: ex ? ex.row : '', name: name, limit: am.amount }); return 'Budget saved'; }, { go: 'Save budget' });
    }
    // 10. recurring
    if (/\b(har mahine|every month|monthly|recurring|har month)\b/.test(low) && am.amount && !isQuestion) {
      const p = voiceParse(text, voiceLists());
      const dm = low.match(/(\d{1,2})\s*(?:st|nd|rd|th)?\s*(?:tareekh|tarikh|date|ko)\b/);
      const day = dm ? Math.min(28, Math.max(1, Number(dm[1]))) : 1;
      const name = (p.note || p.category).replace(/\b(har mahine|every month|monthly|recurring|tareekh|tarikh|date)\b/gi, '').replace(/\s+/g, ' ').trim() || p.category;
      return vcAction('Recurring ' + (p.type === 'In' ? 'income' : 'expense'), [['Category', p.category], ['Amount', p.currency === 'USD' ? '$' + am.amount : pkr(am.amount)], ['Every month on', 'day ' + day], [p.type === 'In' ? 'Client' : 'Office or personal', p.type === 'In' ? p.client || '–' : p.scope]],
        async (val) => { await api('recurringSave', { name: val || name, type: p.type, category: p.category, scope: p.scope, currency: p.currency, amount: am.amount, day: day, active: true }); return 'Recurring saved'; }, { field: { label: 'Name', value: name.charAt(0).toUpperCase() + name.slice(1) }, go: 'Save' });
    }
    // 11. questions
    if (isQuestion) return vcQuestion(low, person, names);
    // 12. money in / out (one or many)
    const parts = vcSplit(text);
    if (parts.length >= 2) return vcMulti(parts, text);
    let p = voiceParse(text, voiceLists());
    if (!p.amount) for (const a of alts || []) { const q = voiceParse(a, voiceLists()); if (q.amount) { p = q; break; } }
    if (!p.amount && !VOICE_IN.test(low) && !VOICE_OUT.test(low) && (person || /\b(salary|salaries|tankhwa|advance|rank|leaderboard|attendance|hazri|tasks?|profit|munafa|budget|rate|invoices?|kharcha|expense|income|overdue|due)\b/.test(low))) return vcQuestion(low, person, names);
    if (!p.amount && !(VOICE_IN.test(low) || VOICE_OUT.test(low) || VOICE_CATS.some(([c, re]) => re.test(low)) || p.client)) return vcHelp(text);
    return voiceConfirm(p);
  } catch (ex) {
    vcAnswer('Couldn’t do that', [{ html: esc(ex instanceof OfflineError ? 'You’re offline. Connect and try again.' : ex.message) }], ex.message);
  }
}
async function vcRevision(text, low) {
  const d = await api('tasks');
  const open = (d.tasks || []).filter((t) => t.status !== 'Approved');
  const rm = low.match(/\bround\s*(\d+|one|two|three|four|five|ek|do|teen|char|chaar|panch)\b/) || low.match(/\b(\d+|first|second|third|pehla|pehli|dusra|doosra|dusri|teesra|teesri)\s*(?:st|nd|rd|th)?\s*(?:round|revision)\b/);
  const round = rm ? (Number(rm[1]) || VC_WORDNUM[rm[1]] || 0) : 0;
  const words = low.replace(/\b(revision|revisions|round|bhejo|bhej do|send|do|de|ki|ka|ke|ko|par|pe|karo|kar do|lagao|\d+(st|nd|rd|th)?|one|two|three|first|second|third|pehla|dusra|teesra)\b/g, ' ').split(/[^a-z0-9]+/).filter((w) => w.length >= 2);
  const score = (t) => { const tl = (t.title || '').toLowerCase(); return words.reduce((s, w) => s + (tl.indexOf(w) > -1 ? (w.length > 3 ? 2 : 1) : 0), 0); };
  const ranked = open.map((t) => ({ t: t, s: score(t) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s);
  const doIt = (t) => vcAction('Send revision', [['Task', t.title], ['Editor', t.who || '–'], ['Round', round ? 'Round ' + round : 'next round'], ['Editor gets', 'a popup on their PC']],
    async () => { const j = await api('taskRevision', { id: t.id, round: round || '' }); return 'Revision round ' + j.round + ' sent'; }, { go: 'Send revision' });
  if (ranked.length && (ranked.length === 1 || ranked[0].s > ranked[1].s)) return doIt(ranked[0].t);
  const pick = (ranked.length ? ranked.map((x) => x.t) : open).slice(0, 6);
  if (!pick.length) throw new Error('No open tasks found in Notion.');
  const sh = openSheet('Which task?', vcHeard(text) + '<div class="card tight" style="box-shadow:none">' + pick.map((t, i) => '<button type="button" class="list-row" data-i="' + i + '"><div class="grow"><div class="strong ellipsis">' + esc(t.title) + '</div><div class="sub ellipsis">' + esc([t.who, t.client, t.status].filter(Boolean).join(' · ')) + '</div></div></button>').join('') + '</div>');
  sh.querySelectorAll('[data-i]').forEach((b) => { b.onclick = () => { closeSheet(true); doIt(pick[Number(b.dataset.i)]); }; });
}
async function vcAskBoard() {
  const b = await api('board');
  const top = (b.rows || []).slice(0, 3);
  if (!top.length) return vcAnswer('Leaderboard', [{ html: 'No points yet this month.' }], 'No points yet this month.');
  const medal = ['🥇', '🥈', '🥉'];
  vcAnswer(b.label + ' leaderboard', top.map((r, i) => ({ html: medal[i] + ' <b>' + esc(r.name) + '</b> · ' + r.pts + ' pts' })), top.map((r, i) => (i + 1) + '. ' + r.name + ', ' + r.pts + ' points').join('. '));
}
/* ---------- VOICE: edit text, many entries at once, and questions (free, rules only) ---------- */
let VC_LAST = '';
function vcHeard(t) {
  return '<div class="sub" style="display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px">You said: “' + esc(t) + '” <button type="button" class="linkbtn" data-vedit>✎ Edit text</button></div>';
}
document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('[data-vedit]');
  if (!b) return;
  e.preventDefault();
  try { speechSynthesis.cancel(); } catch (x) { /* ignore */ }
  closeSheet(true);
  voiceTypeSheet(VC_LAST, 'Fix the text, then tap Fill it in.');
});
/* split "1000 lunch, 1000 petrol aur 20 hazar rent" into separate entries */
function vcMeaningful(s) {
  const skip = Object.keys(VOICE_NUM).concat(Object.keys(VOICE_MULT), ['rs', 'rupees', 'rupee', 'rupay', 'rupaye', 'pkr', 'peak', 'dollar', 'dollars', 'usd', 'for', 'ke', 'ki', 'ka', 'ko', 'pe', 'par', 'mein', 'the', 'and', 'aur', 'aaye', 'aaya', 'aayi', 'diye', 'diya', 'mile', 'mila', 'liye', 'liya', 'hain', 'hai', 'tha', 'thi', 'the', 'gaye', 'gaya', 'received', 'paid', 'total', 'kul', 'more', 'aur', 'bhi', 'aaj', 'kal']);
  return s.toLowerCase().split(/[^a-z]+/).some((w) => w.length >= 3 && skip.indexOf(w) === -1);
}
/* "petrol 2000 uber 650" or "1000 for lunch 1000 for petrol": split where a new amount starts */
function vcSubSplit(s) {
  const re = /(\$\s*)?\b\d+(\.\d+)?\b(\s*(k|thousand|hazar|hazaar|hajar|lakh|lac|lakhs)\b)?(\s*(rs|rupees?|rupay[ea]?|pkr|dollars?|usd)\b)?/gi;
  const hits = [];
  let m;
  while ((m = re.exec(s))) {
    const before = s.slice(Math.max(0, m.index - 12), m.index).toLowerCase(), after = s.slice(m.index + m[0].length, m.index + m[0].length + 10).toLowerCase();
    if (/(rate|@|at)\s*$/.test(before) || /^\s*(tb|gb|mb|kg|inch|ghz|tareekh|tarikh|date|st\b|nd\b|rd\b|th\b|baje|minute|ghante)/.test(after)) continue;
    const v = voiceAmount(m[0]).amount || 0;
    if (v < 100 && !m[4]) continue;
    hits.push({ start: m.index, end: m.index + m[0].length });
  }
  if (hits.length < 2) return [s];
  const gapsOk = hits.slice(1).every((h, i) => vcMeaningful(s.slice(hits[i].end, h.start)));
  if (!gapsOk) return [s];
  const wordFirst = vcMeaningful(s.slice(0, hits[0].start));
  const cuts = wordFirst ? hits.slice(0, -1).map((h) => h.end) : hits.slice(1).map((h) => h.start);
  const out = []; let from = 0;
  cuts.forEach((c) => { out.push(s.slice(from, c).trim()); from = c; });
  out.push(s.slice(from).trim());
  return out.filter(Boolean);
}
function vcSplit(text) {
  const t = text.replace(/(\d),(?=\d{2,3}\b)/g, '$1');
  const parts = [].concat(...t.split(/\s*(?:,|;|\n|\.\s+|\band\b|\baur\b|\bphir\b|\bplus\b|\balso\b|\bthen\b|\btatha\b)\s*/i).map((s) => s.trim()).filter(Boolean).map(vcSubSplit));
  const out = [];
  let pending = '';
  parts.forEach((p) => {
    if (!voiceAmount(p).amount) { pending = (pending + ' ' + p).trim(); return; }
    if (!vcMeaningful(p) && !pending && out.length) { out[out.length - 1] += ' ' + p; return; }
    out.push((pending + ' ' + p).trim()); pending = '';
  });
  if (pending) { if (out.length) out[out.length - 1] += ' ' + pending; else out.push(pending); }
  return out;
}
async function vcMulti(parts, full) {
  const lists = voiceLists();
  const lowFull = ' ' + full.toLowerCase() + ' ';
  const allIn = VOICE_IN.test(lowFull) && !VOICE_OUT.test(lowFull);
  const items = parts.map((s) => {
    const l = ' ' + s.toLowerCase() + ' ';
    let p = voiceParse(s, lists);
    if (allIn && !VOICE_IN.test(l) && !VOICE_OUT.test(l) && p.type === 'Out') { p = voiceParse(s + ' aaye', lists); p.note = p.note.replace(/\s*\baaye\b$/i, '').trim(); }
    return p;
  });
  items.forEach((p, i) => { if (i && p.currency === 'PKR' && items[i - 1].currency === 'USD' && !/\b(rs|rupees?|rupay[ea]?|pkr|hazar|hazaar|thousand|lakh|lac|k)\b|\d\s*k\b/i.test(parts[i])) p.currency = 'USD'; });
  let rate = null;
  if (items.some((p) => p.currency === 'USD')) { try { const r = store.get('rate'); rate = r && Date.now() - r.t < 6 * 3600 * 1000 ? r.rate : (await api('rate')).rate; store.set('rate', { rate: rate, t: Date.now() }); } catch (e) { rate = 280; } }
  items.forEach((p) => { if (p.currency === 'USD' && !p.rate) p.rate = rate; });
  const catOpts = (p) => (p.type === 'In' ? lists.in : lists.out).map((c) => '<option' + (c === p.category ? ' selected' : '') + '>' + esc(c) + '</option>').join('');
  const rowHtml = (p, i) => '<div class="card tight" data-row="' + i + '" style="box-shadow:none;padding:12px;display:flex;flex-direction:column;gap:8px">' +
    '<div class="row" style="gap:8px"><button type="button" class="chip" data-type="' + i + '" aria-label="Money in or out, tap to switch" style="min-width:56px">' + (p.type === 'In' ? 'In' : 'Out') + '</button>' +
    '<span class="sub">' + (p.currency === 'USD' ? '$' : 'Rs') + '</span><input class="input" data-amt="' + i + '" inputmode="decimal" aria-label="Amount" value="' + esc(p.amount || '') + '" style="flex:1;min-width:0">' +
    '<button type="button" class="iconbtn" data-del="' + i + '" aria-label="Remove this entry">×</button></div>' +
    '<select class="input" data-cat="' + i + '" aria-label="Category">' + catOpts(p) + '</select>' +
    '<input class="input" data-note="' + i + '" placeholder="Note" aria-label="Note" value="' + esc(p.note || '') + '">' +
    (p.type === 'In' && p.client ? '<div class="sub">Client: ' + esc(p.client) + '</div>' : '') + '</div>';
  const sh = openSheet(items.length + ' entries', vcHeard(full) + '<div id="vmList" class="stack" style="gap:8px">' + items.map(rowHtml).join('') + '</div>' +
    '<p class="sub" id="vmTotal" style="margin:0"></p>' +
    '<div><div class="barbox"><div class="bar" id="vBar" style="width:0%;transition:width 5s linear"></div></div><p class="sub" id="vCount" style="margin:8px 0 0">Saving all in 5 seconds… touch anything to stop</p></div>' +
    '<div class="row"><button type="button" class="btn sec grow" id="vNo">Cancel</button><button type="button" class="btn pri grow" id="vGo">Save all</button></div>');
  const live = () => items.map((p, i) => ({ p: p, i: i })).filter((x) => !x.p.removed && !x.p.saved);
  const total = () => {
    let tin = 0, tout = 0;
    live().forEach(({ p }) => { const v = (Number(p.amount) || 0) * (p.currency === 'USD' ? p.rate : 1); if (p.type === 'In') tin += v; else tout += v; });
    $('#vmTotal', sh).textContent = 'Total: ' + (tout ? 'out ' + pkr(tout) : '') + (tin && tout ? ' · ' : '') + (tin ? 'in ' + pkr(tin) : '') + (!tin && !tout ? 'Rs 0' : '');
    const n = live().length;
    $('#vGo', sh).textContent = n ? 'Save all (' + n + ')' : 'Nothing to save';
    $('#vGo', sh).disabled = !n;
  };
  let timer = null;
  const stop = () => { if (!timer) return; clearTimeout(timer); timer = null; const b = $('#vBar', sh); if (b) { b.style.transition = 'none'; b.style.width = '0%'; } const c = $('#vCount', sh); if (c && !c.classList.contains('err')) c.textContent = 'Paused. Check them, then tap Save all.'; };
  const list = $('#vmList', sh);
  list.addEventListener('input', (e) => {
    stop();
    const t = e.target;
    if (t.dataset.amt !== undefined) items[Number(t.dataset.amt)].amount = parseFloat(String(t.value).replace(/[^\d.]/g, '')) || 0;
    if (t.dataset.note !== undefined) items[Number(t.dataset.note)].note = t.value;
    if (t.dataset.cat !== undefined) items[Number(t.dataset.cat)].category = t.value;
    total();
  });
  list.addEventListener('change', (e) => { if (e.target.dataset.cat !== undefined) { stop(); items[Number(e.target.dataset.cat)].category = e.target.value; } });
  list.addEventListener('focusin', stop);
  list.addEventListener('click', (e) => {
    const d = e.target.closest('[data-del]'), ty = e.target.closest('[data-type]');
    if (d) { stop(); const i = Number(d.dataset.del); items[i].removed = true; d.closest('[data-row]').remove(); total(); }
    if (ty) {
      stop(); const i = Number(ty.dataset.type), p = items[i];
      p.type = p.type === 'In' ? 'Out' : 'In';
      const opts = p.type === 'In' ? lists.in : lists.out;
      if (opts.indexOf(p.category) === -1) p.category = p.type === 'In' ? (opts.indexOf('Client payment') > -1 ? 'Client payment' : opts[0]) : (opts.indexOf('Other') > -1 ? 'Other' : opts[0]);
      if (p.type === 'Out') p.client = '';
      ty.textContent = p.type; $('[data-cat="' + i + '"]', sh).innerHTML = catOpts(p); total();
    }
  });
  const saved = [];
  let running = false;
  const go = async () => {
    if (running) return;
    stop();
    const todo = live();
    const bad = todo.find(({ p }) => !(Number(p.amount) > 0) || !p.category);
    const c = $('#vCount', sh);
    if (bad) { c.className = 'err'; c.textContent = 'Entry ' + (bad.i + 1) + ' needs an amount and a category.'; return; }
    running = true;
    const btn = $('#vGo', sh); busy(btn, true);
    for (const { p, i } of todo) {
      try {
        const j = await api('moneyAdd', { type: p.type, amount: Number(p.amount), currency: p.currency, rate: p.rate, category: p.category, scope: p.scope, client: p.type === 'In' ? p.client : '', note: p.note, date: todayYmd(), receipt: null, from: 'Voice' });
        p.saved = true; if (j && j.row) saved.push(j.row);
        const el = $('[data-row="' + i + '"]', sh); if (el) el.remove();
      } catch (ex) {
        running = false; busy(btn, false); total();
        c.className = 'err'; c.textContent = (saved.length ? saved.length + ' saved. ' : '') + (ex instanceof OfflineError ? 'You’re offline. Connect and tap Save all again.' : ex.message);
        return;
      }
    }
    closeSheet(); vcForget();
    const n = items.filter((p) => p.saved).length;
    if (saved.length) toast(n + (n === 1 ? ' entry' : ' entries') + ' saved', 'Undo', async () => {
      try { for (const r of saved.slice().sort((a, b) => b - a)) await api('moneyDelete', { row: r }); toast('Removed'); vcForget(); route(); } catch (ex) { toast(ex.message); }
    });
    else toast(n + ' entries saved');
    route();
  };
  $('#vGo', sh).onclick = go;
  $('#vNo', sh).onclick = () => { stop(); closeSheet(); };
  total();
  requestAnimationFrame(() => { const b = $('#vBar', sh); if (b) b.style.width = '100%'; });
  timer = setTimeout(() => { if ($('#vGo') && timer) { timer = null; go(); } }, 5000);
  const obs = new MutationObserver(() => { if (!document.body.contains(sh)) { stop(); obs.disconnect(); } });
  obs.observe(document.body, { childList: true, subtree: true });
}

/* ---- questions ---- */
const VC_MONTH_RE = /\b(january|jan|february|feb|march|april|apr|may|june|jun|july|jul|august|aug|september|sept|sep|october|oct|november|nov|december|dec)\b/;
function vcAddMonths(ym, n) { const d = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1 + n, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
function vcMonthLabel(ym) { return new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }); }
function vcPeriod(low) {
  const now = new Date(); now.setHours(12, 0, 0, 0);
  const cur = vcMonth();
  const day = (n) => { const d = new Date(now); d.setDate(d.getDate() + n); return vcYmd(d); };
  if (/\b(aaj|today)\b/.test(low)) return { kind: 'days', days: [day(0)], months: [cur], label: 'Today' };
  if (/\b(kal|yesterday)\b/.test(low) && !/\b(kal tak|tomorrow)\b/.test(low)) { const y = day(-1); return { kind: 'days', days: [y], months: [y.slice(0, 7)], label: 'Yesterday' }; }
  const mon = (now.getDay() + 6) % 7;
  if (/\b(pichle|pichhle|last|previous|guzishta)\s+(hafte|hafta|week)\b/.test(low)) { const days = []; for (let i = mon + 7; i > mon; i--) days.push(day(-i)); return { kind: 'days', days: days, months: [...new Set(days.map((d) => d.slice(0, 7)))], label: 'Last week' }; }
  if (/\b(is|iss|this)\s+(hafte|hafta|week)\b/.test(low)) { const days = []; for (let i = mon; i >= 0; i--) days.push(day(-i)); return { kind: 'days', days: days, months: [...new Set(days.map((d) => d.slice(0, 7)))], label: 'This week' }; }
  if (/\b(pichle|pichhle|last|previous|guzishta)\s+(mahine|mahina|month)\b/.test(low)) { const m = vcAddMonths(cur, -1); return { kind: 'month', month: m, months: [m], label: vcMonthLabel(m) }; }
  const mm = low.match(VC_MONTH_RE);
  if (mm) {
    const idx = VC_MONTHS.indexOf(mm[1].slice(0, 3));
    let y = now.getFullYear(); if (idx > now.getMonth()) y--;
    const m = y + '-' + String(idx + 1).padStart(2, '0');
    if (m !== cur) return { kind: 'month', month: m, months: [m], label: vcMonthLabel(m) };
  }
  return { kind: 'month', month: cur, months: [cur], label: 'This month' };
}
async function vcMoneyFor(per) {
  const ds = await Promise.all(per.months.map((m) => vcGet('money.' + m, 'money', { month: m }, 60000)));
  if (per.kind === 'month') { const d = ds[0]; return { in: d.in, out: d.out, profit: d.profit, office: d.office, personal: d.personal, categories: d.categories || [], list: d.list || [] }; }
  const list = [].concat(...ds.map((d) => d.list || [])).filter((x) => per.days.indexOf(String(x.date).slice(0, 10)) > -1);
  const r = { in: 0, out: 0, office: 0, personal: 0, list: list, categories: [] };
  const cats = {};
  list.forEach((x) => { const a = Number(x.amount) || 0; if (x.type === 'In') r.in += a; else { r.out += a; cats[x.cat] = (cats[x.cat] || 0) + a; if (x.scope === 'Personal') r.personal += a; else r.office += a; } });
  r.profit = r.in - r.out;
  r.categories = Object.keys(cats).map((k) => ({ name: k, amount: cats[k] })).sort((a, b) => b.amount - a.amount);
  return r;
}
function vcCatFrom(low, lists) {
  const hit = VOICE_CATS.find(([cat, re]) => re.test(low) && lists.out.indexOf(cat) > -1);
  if (hit) return hit[0];
  return lists.out.find((c) => c.length > 3 && low.indexOf(' ' + c.toLowerCase()) > -1) || '';
}
function vcClientFrom(low, lists) {
  const flat = low.replace(/[^a-z0-9]/g, '');
  return (lists.clients || []).find((c) => flat.indexOf(c.toLowerCase().replace(/[^a-z0-9]/g, '')) > -1 || (c.split(/\s+/)[0].length >= 4 && new RegExp('\\b' + c.toLowerCase().split(/\s+/)[0]).test(low))) || '';
}
function vcList(items) { return items.length ? items.map((s) => '• ' + esc(s)).join('<br>') : ''; }
function vcAskHelp() {
  vcAnswer('What you can ask', [{ html: '<b>Money</b><br>• Is mahine kitna profit / kharcha hua?<br>• Petrol pe kitna gaya? Aaj kitna kharch hua?<br>• Sab se zyada kharcha kahan hua? Aakhri kharcha?<br>• Kis client ne sab se zyada diya? Clients pe kitne baqi?<br>• Budget kitna bacha? Dollar rate?' },
    { html: '<b>Salary</b><br>• Muzammil ki salary kitni hai? Total salary?<br>• Kis ki salary baqi hai? Abu Talha ka advance?' },
    { html: '<b>Team</b><br>• Aaj kaun late aaya / nahi aaya? Kitne log aaye?<br>• Sab se zyada late kaun? Shan ne kitne ghante kaam kiya?' },
    { html: '<b>Tasks</b><br>• Overdue tasks? Aaj kya due hai?<br>• Muzammil ke kitne tasks hain? Revision mein kya hai?<br>• Leaderboard? Muzammil ka rank?' }], 'Here is what you can ask.');
}
const vcDate = (x) => dayLabel(String(x.date).slice(0, 10));
async function vcQuestion(low, person, names) {
  const lists = voiceLists();
  const per = vcPeriod(low);
  const today = vcYmd(new Date());
  // help
  if (/\b(kya kya|what can i|help|madad|kya pooch|kya puch|examples?)\b/.test(low)) return vcAskHelp();
  // dollar rate
  if (/\b(dollar|usd)\b/.test(low) && /\b(rate|bhaav|bhav|price|kitne ka|kitne ki)\b/.test(low)) {
    const j = await api('rate');
    return vcAnswer('Dollar rate', [{ html: '1 USD = ' + pkr(j.rate), big: true }, { html: 'Live rate, updated every few hours.' }], 'One dollar is ' + pkr(j.rate));
  }
  // leaderboard and rank
  if (/\b(leaderboard|rank|ranking|position|number one|top editor|winner|jeet|first kaun|aage kaun|points?|top (par|pe|pr)|sab se aage|number 1)\b/.test(low)) {
    const b = await api('board');
    if (person) {
      const r = (b.rows || []).find((x) => x.name === person);
      const txt = r ? person + ' is number ' + r.rank + ' with ' + r.pts + ' points in ' + b.label + '.' : person + ' has no points yet in ' + b.label + '.';
      return vcAnswer(person, [{ html: r ? '#' + r.rank + ' · ' + r.pts + ' pts' : 'No points yet', big: true }, { html: esc(b.label) + (r && r.tasks !== undefined ? ' · ' + r.tasks + ' tasks delivered' : '') }], txt);
    }
    return vcAskBoard();
  }
  // advances
  if (/\badvance\b/.test(low)) {
    const who = person ? [person] : names;
    const eds = await Promise.all(who.map((n) => vcGet('editor.' + n, 'editor', { name: n }, 60000).catch(() => null)));
    if (person) {
      const a = (eds[0] || {}).advance || {};
      const txt = a.left > 0 ? person + ' still owes ' + pkr(a.left) + ' of a ' + pkr(a.given) + ' advance. ' + pkr(a.cut) + ' is cut each month.' : person + ' has no advance left to repay.';
      return vcAnswer(person + ' · advance', [{ html: a.left > 0 ? pkr(a.left) + ' left' : 'No advance', big: true }, { html: a.left > 0 ? 'Given ' + pkr(a.given) + ' · repaid ' + pkr(a.repaid) + ' · ' + pkr(a.cut) + ' cut each month' : '' }], txt);
    }
    const rows = eds.filter((e) => e && e.advance && e.advance.left > 0);
    const txt = rows.length ? 'Advances left: ' + rows.map((e) => e.name + ' ' + pkr(e.advance.left)).join(', ') : 'No one has an advance to repay.';
    return vcAnswer('Salary advances', [{ html: rows.length ? vcList(rows.map((e) => e.name + ': ' + pkr(e.advance.left) + ' left')) : 'No one has an advance to repay.' }], txt);
  }
  // salary
  if (/\b(salary|salaries|tankhwa|tankhwah|tankha|payroll|payslip)\b/.test(low)) {
    const month = vcPayMonth(low);
    const d = await vcGet('payroll.' + month, 'payroll', { month: month }, 60000);
    const rows = d.rows || [];
    if (person) {
      const r = rows.find((x) => x.name === person);
      if (!r) return vcAnswer(person, [{ html: 'No salary row for ' + esc(person) + ' in ' + esc(d.label) + '.' }], 'No salary found for ' + person);
      const paid = r.paid ? 'Paid on ' + dayLabel(r.paid.on) : 'Not paid yet';
      const txt = person + ', ' + d.label + ': salary ' + pkr(r.salary) + (r.deduction ? ', cuts ' + pkr(r.deduction) : '') + (r.advanceCut ? ', advance cut ' + pkr(r.advanceCut) : '') + '. To pay ' + pkr(r.toPay) + '. ' + paid + '.';
      return vcAnswer(person + ' · ' + d.label, [{ html: pkr(r.toPay) + ' to pay', big: true },
        { html: 'Salary ' + pkr(r.salary) + (r.deduction ? ' · cuts ' + pkr(r.deduction) : ' · no cuts') + (r.advanceCut ? ' · advance cut ' + pkr(r.advanceCut) : '') }, { html: '<span class="' + (r.paid ? 't-ok' : 't-late') + '">' + paid + '</span>' }], txt);
    }
    const unpaid = rows.filter((r) => !r.paid && r.toPay > 0);
    if (/\b(baqi|baki|baaki|unpaid|pending|nahi di|nahin di|remaining|kis ki|kiski|kisko|left)\b/.test(low)) {
      const txt = unpaid.length ? 'Not paid yet: ' + unpaid.map((r) => r.name + ' ' + pkr(r.toPay)).join(', ') : 'Everyone is paid for ' + d.label + '.';
      return vcAnswer('Salary not paid · ' + d.label, [{ html: unpaid.length ? vcList(unpaid.map((r) => r.name + ': ' + pkr(r.toPay))) : 'Everyone is paid.' }], txt);
    }
    const t = d.total || {};
    const txt = d.label + ': total salaries ' + pkr(t.salary) + ', cuts ' + pkr(t.cuts) + ', to pay ' + pkr(t.toPay) + '. ' + unpaid.length + ' not paid yet.';
    return vcAnswer('Salaries · ' + d.label, [{ html: pkr(t.toPay) + ' to pay', big: true }, { html: 'Salaries ' + pkr(t.salary) + ' · cuts ' + pkr(t.cuts) }, { html: unpaid.length ? 'Not paid: ' + esc(unpaid.map((r) => r.name).join(', ')) : 'Everyone is paid.' }], txt);
  }
  // invoices and money owed
  if (/\b(invoices?|owe|owed|udhaar|udhar|lene hain|lena hai|receivable)\b/.test(low) || (/\b(baqi|baki|baaki|pending)\b/.test(low) && /\b(clients?|paise|payments?)\b/.test(low))) {
    const d = await api('invoices');
    const open = (d.list || []).filter((i) => !i.paid);
    const od = open.filter((i) => i.days !== null && i.days < 0);
    const txt = open.length ? 'Clients owe ' + (d.owedUsd ? '$' + Number(d.owedUsd).toLocaleString('en-US') + ', about ' : '') + pkr(d.owedPkr) + '. ' + od.length + ' overdue.' : 'No unpaid invoices.';
    return vcAnswer('Unpaid invoices', [{ html: open.length ? pkr(d.owedPkr) : 'Nothing owed', big: true },
      { html: vcList(open.slice(0, 6).map((i) => i.client + ' · ' + (i.currency === 'USD' ? '$' + i.amount : pkr(i.amount)) + (i.days !== null && i.days < 0 ? ' · ' + (-i.days) + ' days overdue' : i.due ? ' · due ' + dayLabel(i.due) : ''))) }], txt);
  }
  // budgets
  if (/\bbudgets?\b/.test(low)) {
    const d = await api('plan');
    const bs = d.budgets || [];
    if (!bs.length) return vcAnswer('Budgets', [{ html: 'No budgets set. Say “food budget 15 hazar” to add one.' }], 'No budgets set.');
    const lines = bs.map((b) => b.name + ': ' + (b.spent > b.limit ? pkr(b.spent - b.limit) + ' over' : pkr(b.limit - b.spent) + ' left') + ' (' + pkr(b.spent) + ' of ' + pkr(b.limit) + ')');
    return vcAnswer('Budgets · this month', [{ html: vcList(lines) }], lines.join('. '));
  }
  // tasks
  if (/\b(deliver|delivery|submit)\b/.test(low) && !/\bdue\b/.test(low)) low = low + ' due ';
  if (/\b(tasks?|kaam|due|overdue|deadlines?|revisions?|notion|videos?)\b/.test(low) && !/\b(ghante|hours)\b/.test(low)) {
    const d = await api('tasks');
    const all = d.tasks || [];
    if (/\boverdue\b/.test(low)) {
      const od = all.filter((t) => t.overdue && (!person || t.who === person));
      const txt = od.length ? od.length + ' overdue: ' + od.slice(0, 5).map((t) => t.title + (t.who && !person ? ' (' + t.who + ')' : '')).join(', ') : 'No overdue tasks' + (person ? ' for ' + person : '') + '.';
      return vcAnswer('Overdue tasks', [{ html: od.length ? vcList(od.slice(0, 8).map((t) => t.title + ' · ' + (t.who || '') + (t.daysLate ? ' · ' + t.daysLate + 'd late' : ''))) : esc(txt) }], txt);
    }
    if (/\bdue\b/.test(low)) {
      const tm = new Date(); tm.setDate(tm.getDate() + 1);
      const want = /\b(kal|tomorrow)\b/.test(low) ? 'tomorrow' : /\b(hafte|week)\b/.test(low) ? 'this week' : 'today';
      const due = all.filter((t) => (!person || t.who === person) && t.status !== 'Approved' && (want === 'this week' ? t.thisWeek || String(t.due) === today : String(t.due) === (want === 'today' ? today : vcYmd(tm))));
      const txt = due.length ? due.length + ' due ' + want + ': ' + due.map((t) => t.title + (t.who && !person ? ' (' + t.who + ')' : '')).join(', ') : 'Nothing due ' + want + '.';
      return vcAnswer('Due ' + want, [{ html: due.length ? vcList(due.map((t) => t.title + ' · ' + (t.who || '') + (t.due ? ' · ' + dayLabel(t.due) : ''))) : esc(txt) }], txt);
    }
    if (/\b(sab se zyada|sabse zyada|most|maximum|max)\b/.test(low) && /\brevisions?\b/.test(low)) {
      const top = all.filter((t) => t.revisions > 0).sort((a, b) => b.revisions - a.revisions).slice(0, 3);
      const txt = top.length ? 'Most revisions: ' + top.map((t) => t.title + ', ' + t.revisions).join('; ') : 'No open task has revisions.';
      return vcAnswer('Most revisions', [{ html: top.length ? vcList(top.map((t) => t.title + ' · ' + t.revisions + ' rounds · ' + (t.who || ''))) : esc(txt) }], txt);
    }
    if (/\brevisions?\b/.test(low)) {
      const rv = all.filter((t) => t.status === 'Revision' && (!person || t.who === person));
      const txt = rv.length ? rv.length + ' in revision: ' + rv.map((t) => t.title + (t.who && !person ? ' (' + t.who + ')' : '')).join(', ') : 'Nothing is in revision.';
      return vcAnswer('In revision', [{ html: rv.length ? vcList(rv.map((t) => t.title + ' · ' + (t.who || ''))) : esc(txt) }], txt);
    }
    const mine = all.filter((t) => (!person || t.who === person) && t.status !== 'Approved');
    const by = {}; mine.forEach((t) => { by[t.status] = (by[t.status] || 0) + 1; });
    const sum = Object.keys(by).map((k) => by[k] + ' ' + k).join(', ');
    const txt = (person || 'The team') + ' has ' + mine.length + ' open tasks' + (sum ? ': ' + sum : '') + '.';
    return vcAnswer((person || 'Team') + ' · tasks', [{ html: mine.length + ' open', big: true }, { html: esc(sum) }, { html: vcList(mine.slice(0, 6).map((t) => t.title + (person ? '' : ' · ' + (t.who || '')))) }], txt);
  }
  // attendance
  if (/\b(sab se zyada|sabse zyada|most|kaun zyada)\b/.test(low) && /\b(late|der)\b/.test(low)) {
    const d = await vcGet('team', 'team', {}, 60000);
    const top = (d.team || []).filter((p) => p.active !== false && p.lates).sort((a, b) => b.lates - a.lates).slice(0, 3);
    const txt = top.length ? 'Most late this month: ' + top.map((p) => p.name + ' ' + p.lates + ' times').join(', ') : 'No one was late this month.';
    return vcAnswer('Most late · this month', [{ html: esc(txt) }], txt);
  }
  if (/\b(ghante|hours)\b/.test(low) && !person) {
    const d = await vcGet('team', 'team', {}, 60000);
    const top = (d.team || []).filter((p) => p.active !== false).sort((a, b) => (b.hours || 0) - (a.hours || 0));
    const txt = 'Hours this month: ' + top.map((p) => p.name + ' ' + (p.hours || 0)).join(', ');
    return vcAnswer('Hours · this month', [{ html: vcList(top.map((p) => p.name + ': ' + (p.hours || 0) + ' h')) }], txt);
  }
  if (person && /\b(attendance|hazri|haaziri|lates?|der|absent|chutti|chhutti|leaves?|present|ghante|hours|aaya|aayi|kitni|kitne)\b/.test(low)) {
    const month = per.kind === 'month' ? per.month : vcMonth();
    const d = await api('attendance', { month: month, name: person });
    const t = d.totals;
    const lab = month === vcMonth() ? 'this month' : vcMonthLabel(month);
    let txt;
    if (/\b(ghante|hours)\b/.test(low)) txt = person + ' worked ' + t.hours + ' hours ' + lab + '.';
    else if (/\b(late|lates|der)\b/.test(low)) txt = person + ' was late ' + t.late + ' times ' + lab + '.';
    else if (/\babsent\b/.test(low)) txt = person + ' was absent ' + t.absent + ' days ' + lab + '.';
    else if (/\b(chutti|chhutti|leaves?)\b/.test(low)) txt = person + ' took ' + t.leave + ' leave days ' + lab + '.';
    else txt = person + ' ' + lab + ': ' + (t.ok + t.late) + ' present, ' + t.late + ' late, ' + t.absent + ' absent, ' + t.leave + ' leave, ' + t.hours + ' hours.';
    return vcAnswer(person + ' · ' + lab, [{ html: esc(txt) }], txt);
  }
  if (/\b(late|der|lait)\b/.test(low)) {
    const d = await api('home');
    const late = (d.today.rows || []).filter((r) => r.kind === 'late' || r.wasLate);
    const txt = late.length ? 'Late today: ' + late.map((r) => r.name + ' (' + r.status.replace(/^Late\s*/, '') + ')').join(', ') : 'No one was late today.';
    return vcAnswer('Late today', [{ html: esc(txt) }], txt);
  }
  if (/\b(nahi aaya|nahi aaye|nahin aaya|nahin aaye|not in|absent|ghair hazir|nahi aya|kaun nahi|missing|gayab)\b/.test(low)) {
    const d = await api('home');
    const miss = (d.today.rows || []).filter((r) => r.kind === 'wait' || r.kind === 'absent');
    const txt = !d.today.workday ? 'Today is a day off.' : miss.length ? 'Not in yet: ' + miss.map((r) => r.name).join(', ') : 'Everyone is in.';
    return vcAnswer('Who’s not in', [{ html: esc(txt) }], txt);
  }
  if (/\b(chutti|chhutti|leave)\b/.test(low) && /\b(aaj|today)\b/.test(low)) {
    const d = await api('home');
    const lv = (d.today.rows || []).filter((r) => r.kind === 'leave');
    const txt = lv.length ? 'On leave today: ' + lv.map((r) => r.name).join(', ') : 'No one is on leave today.';
    return vcAnswer('On leave today', [{ html: esc(txt) }], txt);
  }
  if (/\b(leaves?|chutti|chhutti|requests?)\b/.test(low)) {
    const d = await api('leaves');
    const pn = d.pending || [];
    const txt = pn.length ? pn.length + ' waiting: ' + pn.map((r) => r.name + ' ' + dayLabel(r.from)).join(', ') : 'No leave requests waiting.';
    return vcAnswer('Leave requests', [{ html: esc(txt) }], txt);
  }
  if (/\b(kitne log|kaun kaun|office mein|present|aaye hain|aa gaye|checked in|kitne aaye|kaun aaya)\b/.test(low) && !/\b(paise|rs|rupees?|hazar)\b/.test(low)) {
    const d = await api('home');
    const t = d.today;
    const inn = (t.rows || []).filter((r) => r.kind === 'ok' || r.kind === 'late' || r.kind === 'done');
    const txt = !t.workday ? 'Today is a day off.' : t.present + ' of ' + t.total + ' are in: ' + inn.map((r) => r.name).join(', ') + '.';
    return vcAnswer('In the office', [{ html: t.present + ' of ' + t.total, big: true }, { html: esc(inn.map((r) => r.name + ' (' + r.status + ')').join(', ')) }], txt);
  }
  // clients
  const client = vcClientFrom(low, lists);
  if (/\b(kis client|kaunsa client|konsa client|top client|best client|which client|biggest client)\b/.test(low) || (/\bclients?\b/.test(low) && /\b(sab se zyada|sabse zyada|most|top)\b/.test(low))) {
    const m = await vcMoneyFor(per);
    const by = {}; m.list.filter((x) => x.type === 'In' && x.client).forEach((x) => { by[x.client] = (by[x.client] || 0) + Number(x.amount); });
    const top = Object.keys(by).map((k) => [k, by[k]]).sort((a, b) => b[1] - a[1]);
    const txt = top.length ? per.label + ', top client: ' + top[0][0] + ', ' + pkr(top[0][1]) + '.' : 'No client payments ' + per.label.toLowerCase() + '.';
    return vcAnswer('Clients · ' + per.label, [{ html: top.length ? vcList(top.slice(0, 5).map((x) => x[0] + ': ' + pkr(x[1]))) : esc(txt) }], txt);
  }
  if (client) {
    if (/\b(profit|munafa|margin|cost)\b/.test(low)) {
      const d = await api('clients');
      const c = (d.clients || []).find((x) => x.name === client);
      const txt = c ? client + ' this month: in ' + pkr(c.income) + ', editor cost ' + pkr(c.cost) + ', profit ' + pkr(c.profit) + ' (' + c.margin + '%).' : 'No data for ' + client + ' this month.';
      return vcAnswer(client, [{ html: c ? pkr(c.profit) + ' profit' : 'No data', big: true }, { html: esc(txt) }], txt);
    }
    const m = await vcMoneyFor(per);
    const pays = m.list.filter((x) => x.type === 'In' && x.client === client);
    const sum = pays.reduce((a, x) => a + Number(x.amount), 0);
    const txt = sum ? client + ' paid ' + pkr(sum) + ' ' + per.label.toLowerCase() + ' in ' + pays.length + ' payment' + (pays.length === 1 ? '' : 's') + '.' : 'No payments from ' + client + ' ' + per.label.toLowerCase() + '.';
    return vcAnswer(client + ' · ' + per.label, [{ html: sum ? '<span class="t-ok">' + pkr(sum) + '</span>' : 'No payments', big: true }, { html: vcList(pays.slice(0, 5).map((x) => vcDate(x) + ' · ' + pkr(x.amount) + (x.original ? ' (' + x.original + ')' : ''))) }], txt);
  }
  // money
  const m = await vcMoneyFor(per);
  const lab = per.label;
  const ll = lab.toLowerCase();
  if (/\b(aakhri|akhri|last|latest|recent)\b/.test(low) && !/\b(hafte|week|mahine|month)\b/.test(low)) {
    const wantIn = /\b(income|aaya|aaye|payment|mila)\b/.test(low) && !/\b(kharcha|kharch|expense)\b/.test(low);
    const wantOut = /\b(kharcha|kharch|expense)\b/.test(low);
    const xs = m.list.filter((x) => (wantIn ? x.type === 'In' : wantOut ? x.type === 'Out' : true)).sort((a, b) => String(b.date).localeCompare(String(a.date)) || (b.row || 0) - (a.row || 0));
    const x = xs[0];
    if (!x) return vcAnswer('Last entry', [{ html: 'Nothing yet this month.' }], 'Nothing yet this month.');
    const txt = 'Last ' + (x.type === 'In' ? 'income' : 'expense') + ': ' + pkr(x.amount) + ', ' + (x.note || x.cat) + ', on ' + vcDate(x) + '.';
    return vcAnswer('Last ' + (x.type === 'In' ? 'income' : 'expense'), [{ html: pkr(x.amount), big: true }, { html: esc([x.cat, x.client, x.note, vcDate(x)].filter(Boolean).join(' · ')) }], txt);
  }
  if (/\b(sab se bada|sabse bada|biggest|largest|sab se mehnga|sabse mehnga)\b/.test(low)) {
    const x = m.list.filter((y) => y.type === 'Out').sort((a, b) => b.amount - a.amount)[0];
    const txt = x ? 'Biggest expense ' + ll + ': ' + pkr(x.amount) + ', ' + (x.note || x.cat) + '.' : 'No expenses ' + ll + '.';
    return vcAnswer('Biggest expense · ' + lab, [{ html: x ? pkr(x.amount) : 'None', big: true }, { html: x ? esc([x.cat, x.note, vcDate(x)].filter(Boolean).join(' · ')) : '' }], txt);
  }
  const cat = vcCatFrom(low, lists);
  if (cat && !/\b(profit|munafa)\b/.test(low)) {
    const c = m.categories.find((x) => x.name === cat);
    const n = m.list.filter((x) => x.type === 'Out' && x.cat === cat).length;
    const txt = c ? cat + ' ' + ll + ': ' + pkr(c.amount) + (n ? ' in ' + n + ' entr' + (n === 1 ? 'y' : 'ies') : '') + '.' : 'Nothing spent on ' + cat + ' ' + ll + '.';
    return vcAnswer(cat + ' · ' + lab, [{ html: c ? pkr(c.amount) : 'Rs 0', big: true }, { html: esc(txt) }], txt);
  }
  if (/\b(kahan|kis cheez|kis pe|kis par|category|categories|where|sab se zyada|sabse zyada|most)\b/.test(low) && /\b(kharcha|kharch|kharche|expense|expenses|spend|spent|gaya|gaye|paise)\b/.test(low)) {
    const top = m.categories.slice(0, 4);
    const txt = top.length ? 'Most spent ' + ll + ': ' + top.map((c) => c.name + ' ' + pkr(c.amount)).join(', ') + '.' : 'No expenses ' + ll + '.';
    return vcAnswer('Where money went · ' + lab, [{ html: top.length ? vcList(top.map((c) => c.name + ': ' + pkr(c.amount))) : esc(txt) }], txt);
  }
  if (/\b(personal|ghar|office)\b/.test(low) && !/\b(profit|munafa|income)\b/.test(low)) {
    const txt = lab + ': office ' + pkr(m.office) + ', personal ' + pkr(m.personal) + '.';
    return vcAnswer('Office vs personal · ' + lab, [{ html: 'Office ' + pkr(m.office) }, { html: 'Personal ' + pkr(m.personal) }], txt);
  }
  if (/\b(income|kamai|kamaai|aaya|aaye|aayi|mila|mile|received|earned|revenue|sales?)\b/.test(low) && !/\b(profit|munafa|bachat)\b/.test(low)) {
    const txt = lab + ': income ' + pkr(m.in) + '.';
    return vcAnswer('Income · ' + lab, [{ html: '<span class="t-ok">' + pkr(m.in) + '</span>', big: true }], txt);
  }
  if (/\b(kharcha|kharch|kharche|expense|expenses|spend|spent|gaya|gaye|lage|laga)\b/.test(low) && !/\b(profit|munafa|bachat)\b/.test(low)) {
    const txt = lab + ': spent ' + pkr(m.out) + '. Office ' + pkr(m.office) + ', personal ' + pkr(m.personal) + '.';
    return vcAnswer('Spent · ' + lab, [{ html: pkr(m.out), big: true }, { html: 'Office ' + pkr(m.office) + ' · personal ' + pkr(m.personal) }], txt);
  }
  if (/\b(profit|munafa|bachat|bacha|bache|net|paise|money|hisab|hisaab|kitna hua|status)\b/.test(low)) {
    const txt = lab + ': profit ' + pkr(m.profit) + '. In ' + pkr(m.in) + ', out ' + pkr(m.out) + '.';
    return vcAnswer(lab, [{ html: '<span class="' + (m.profit < 0 ? 't-bad' : 't-ok') + '">' + pkr(m.profit) + '</span>', big: true }, { html: 'Profit · In ' + pkr(m.in) + ' · Out ' + pkr(m.out) }], txt);
  }
  return vcHelp(VC_LAST || low.trim());
}

/* ---------- LOCK and LOGIN screens ---------- */
let locked = false, hiddenAt = 0;
function showLock() {
  if (!store.get('lockHash') || locked) return;
  locked = true;
  const el = document.createElement('div');
  el.id = 'lock'; el.className = 'scrim'; el.style.cssText = 'align-items:stretch;background:var(--bg);z-index:80';
  el.innerHTML = '<div class="center-screen" style="width:100%" role="dialog" aria-modal="true" aria-label="App locked"><div class="logo-mark">' + ic('lock') + '</div><h1 class="title">Reelox Admin is locked</h1><p class="sub" style="margin:0">' + (store.get('bioId') ? 'Use your fingerprint or app PIN' : 'Type your app PIN') + '</p><div class="pin-dots" aria-hidden="true"><i></i><i></i><i></i><i></i></div><p class="err" id="lkErr" role="alert"></p>' + padHtml(!!store.get('bioId')) + '</div>';
  document.body.appendChild(el);
  let val = '';
  const dots = () => $$('.pin-dots i', el).forEach((d, i) => d.classList.toggle('on', i < val.length));
  const unlock = () => { locked = false; el.remove(); };
  const tryBio = async () => { try { if (await bioCheck()) unlock(); } catch (e) { $('#lkErr', el).textContent = 'Fingerprint didn’t work. Use your PIN.'; } };
  el.addEventListener('click', async (e) => {
    const b = e.target.closest('.pad button'); if (!b) return;
    if (b.dataset.k === 'bio') return tryBio();
    if (b.dataset.k === 'del') val = val.slice(0, -1); else if (val.length < 4) val += b.dataset.k;
    dots();
    if (val.length === 4) {
      if (await sha(val) === store.get('lockHash')) unlock();
      else { $('#lkErr', el).textContent = 'Wrong PIN.'; val = ''; setTimeout(dots, 150); }
    }
  });
  el.addEventListener('keydown', (e) => { const b = e.key >= '0' && e.key <= '9' ? el.querySelector('[data-k="' + e.key + '"]') : e.key === 'Backspace' ? el.querySelector('[data-k="del"]') : null; if (b) b.click(); });
  setTimeout(() => { const f = el.querySelector('.pad button'); if (f) f.focus(); }, 30);
  if (store.get('bioId')) setTimeout(tryBio, 300);
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hiddenAt = Date.now();
  else if (hiddenAt && Date.now() - hiddenAt > LOCK_AFTER_MS) { showLock(); if (store.get('token')) route(); }
});
function showLogin() {
  $('#app').innerHTML = '<main class="center-screen" id="view" tabindex="-1"><div class="logo-mark">' + ic('home') + '</div><h1 class="title">Reelox Admin</h1><p class="sub" style="margin:0">Sign in with your admin password</p>' +
    '<form id="loginForm" novalidate><label class="field">Password<input class="input" type="password" id="lgPass" autocomplete="current-password" required></label><p class="err" id="lgErr" role="alert"></p><button class="btn pri block" type="submit" id="lgBtn">Sign in</button></form></main>';
  $('#loginForm').onsubmit = async (e) => {
    e.preventDefault();
    const pass = $('#lgPass').value;
    if (!pass) { $('#lgErr').textContent = 'Type your password.'; return; }
    const btn = $('#lgBtn'); busy(btn, true, 'Signing in...');
    try {
      const ua = navigator.userAgent;
      const device = /Android/.test(ua) ? 'Android phone' : /iPhone|iPad/.test(ua) ? 'iPhone' : /Windows/.test(ua) ? 'Windows PC' : 'Device';
      const j = await api('login', { password: pass, device: device });
      store.set('token', j.token);
      startApp();
    } catch (ex) { busy(btn, false); $('#lgErr').textContent = ex instanceof OfflineError ? 'You’re offline. Connect and try again.' : ex.message; }
  };
  setTimeout(() => $('#lgPass') && $('#lgPass').focus(), 50);
}
function startApp() {
  $('#app').innerHTML = '<div class="shell"><nav class="side" aria-label="Sections"><div class="brand">Reelox Admin</div>' + SIDE.map(([k, l, href]) => '<a href="' + href + '" data-k="' + k + '">' + ic(k) + l + '</a>').join('') + '</nav>' +
    '<main id="view" tabindex="-1"></main></div><nav class="tabbar" aria-label="Sections">' + TABS.map(([k, l, href]) => '<a href="' + href + '" data-k="' + k + '"><span class="ind">' + ic(k) + '</span>' + l + '</a>').join('') + '</nav>';
  ensureMic();
  if (!location.hash) location.hash = '#/home'; else route();
}

/* ---------- actions (event delegation) ---------- */
const ACT = {
  retry: () => route(),
  go: (el) => { if (el.dataset.tab) mon.tab = el.dataset.tab; location.hash = el.dataset.href; },
  addMoney: (el) => addMoneySheet(el.dataset.type),
  announce: () => announceSheet(),
  attTab: (el) => { att.tab = el.dataset.v; if (location.hash !== '#/attendance') history.replaceState(null, '', '#/attendance'); vAttendance(); },
  attName: (el) => { att.name = el.dataset.v; att.day = null; vAttendance(); },
  attMonth: (el) => { att.month = shiftMonth(att.month, Number(el.dataset.k)); att.day = null; vAttendance(); },
  attDay: (el) => { att.day = Number(el.dataset.v); vAttendance(); },
  leaveDecide: async (el) => {
    const yes = el.dataset.yes === '1';
    busy(el, true, yes ? 'Approving...' : 'Declining...');
    try { const d = await api('leaveDecide', { row: Number(el.dataset.row), approve: yes }); store.set('cache.leaves', { d: d, t: Date.now() }); store.del('cache.home'); toast(yes ? 'Leave approved' : 'Leave declined'); vAttendance(); }
    catch (ex) { busy(el, false); toast(ex.message); }
  },
  monTab: (el) => { mon.tab = el.dataset.v; vMoney(); },
  monMonth: (el) => { mon.month = shiftMonth(mon.month, Number(el.dataset.k)); vMoney(); },
  monFilter: (el) => { mon.filter = el.dataset.v; vMoney(); },
  moneyItem: (el) => moneyItemSheet(el.dataset.row),
  newInvoice: () => newInvoiceSheet(),
  remind: (el) => { const i = INVOICES.find((x) => x.row === Number(el.dataset.row)); if (!i) return; shareText('Payment reminder', 'Hi ' + i.client + ', a friendly reminder about ' + i.no + (i.desc ? ' (' + i.desc + ')' : '') + ' for ' + (i.currency === 'USD' ? usd(i.amount) : pkr(i.amount)) + (i.due ? ', due ' + dayLabel(i.due) : '') + '. Thank you! – Reelox Media'); },
  invoicePaid: (el) => { const i = INVOICES.find((x) => x.row === Number(el.dataset.row)); if (!i) return; addMoneySheet('In', { currency: i.currency, amount: i.amount, category: 'Client payment', client: i.client, note: i.no + (i.desc ? ' ' + i.desc : ''), invoiceRow: i.row }); },
  addPerson: () => personSheet(''),
  editPerson: async (el) => {
    const nm = el.dataset.name;
    if (!TEAM.find((t) => t.name === nm)) {
      const c = store.get('cache.team'); if (c && c.d && c.d.team) TEAM = c.d.team;
      if (!TEAM.find((t) => t.name === nm)) { try { const d = await api('team'); TEAM = d.team || []; store.set('cache.team', { d: d, t: Date.now() }); } catch (e) { toast(e.message); return; } }
    }
    personSheet(nm);
  },
  giveAdvance: (el) => advanceSheet(el.dataset.name),
  resetPin: (el) => {
    const nm = el.dataset.name;
    const sh = openSheet('PC login PIN · ' + nm,
      '<label class="field">New 4-digit PIN<input class="input" id="pinNew" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="e.g. 5823"></label>' +
      '<p class="err" id="pinErr" role="alert"></p><button type="button" class="btn pri block" id="pinSet">Set this PIN</button>' +
      '<button type="button" class="btn sec block" id="pinClear" style="margin-top:8px">Clear PIN (they make a new one at next check-in)</button>');
    $('#pinSet', sh).onclick = async (e) => {
      const pin = $('#pinNew', sh).value.trim();
      if (!/^\d{4}$/.test(pin)) { $('#pinErr', sh).textContent = 'The PIN must be 4 digits.'; return; }
      busy(e.currentTarget, true);
      try { await api('setPin', { name: nm, pin: pin }); closeSheet(); toast('PIN set for ' + nm); store.del('cache.team'); store.del('cache.editor.' + nm); route(); } catch (ex) { busy(e.currentTarget, false); $('#pinErr', sh).textContent = ex.message; }
    };
    $('#pinClear', sh).onclick = async (e) => {
      busy(e.currentTarget, true);
      try { await api('resetPin', { name: nm }); closeSheet(); toast('PIN cleared'); store.del('cache.team'); store.del('cache.editor.' + nm); route(); } catch (ex) { busy(e.currentTarget, false); $('#pinErr', sh).textContent = ex.message; }
    };
  },
  payMonth: (el) => { pay.month = shiftMonth(pay.month, Number(el.dataset.k)); vPayroll(); },
  markPaid: async (el) => {
    if (!(await confirmSheet('Mark ' + el.dataset.name + ' as paid?', pkr(Number(el.dataset.amount)) + ' is added to Money as a salary payment.', 'Mark paid'))) return;
    try { const d = await api('payrollPay', { name: el.dataset.name, month: pay.month }); store.set('cache.payroll.' + pay.month, { d: d, t: Date.now() }); store.del('cache.home'); toast('Marked paid'); vPayroll(); } catch (ex) { toast(ex.message); }
  },
  payslip: async (el) => { busy(el, true, 'Making PDF...'); try { const j = await api('payslip', { name: el.dataset.name, month: pay.month }); busy(el, false); await shareText('Payslip', j.text, j.url); } catch (ex) { busy(el, false); toast(ex.message); } },
  editRecurring: (el) => recurringSheet(el.dataset.row || ''),
  editBudget: (el) => budgetSheet(el.dataset.row || ''),
  repMonth: (el) => { rep.month = Number(el.dataset.v) ? shiftMonth(thisMonth(), -1) : thisMonth(); vReports(); },
  repPart: (el) => { rep.parts[el.dataset.v] = !rep.parts[el.dataset.v]; el.setAttribute('aria-checked', rep.parts[el.dataset.v]); },
  report: async (el) => { const w = window.open('', '_blank'); busy(el, true, 'Making PDF...'); try { const j = await api('report', { month: rep.month }); busy(el, false); if (w) w.location = j.url; else location.href = j.url; } catch (ex) { if (w) w.close(); busy(el, false); toast(ex.message); } },
  export: async (el) => { const parts = Object.keys(rep.parts).filter((k) => rep.parts[k]); if (!parts.length) { toast('Pick at least one.'); return; } const w = window.open('', '_blank'); busy(el, true, 'Exporting...'); try { const j = await api('exportXlsx', { month: rep.month, parts: parts }); busy(el, false); if (w) w.location = j.url; else location.href = j.url; } catch (ex) { if (w) w.close(); busy(el, false); toast(ex.message); } },
  theme: (el) => { store.set('theme', el.dataset.v); applyTheme(); vSettings(); },
  pushOn: async (el) => { busy(el, true, 'Turning on...'); try { await enablePush(); toast('Notifications are on'); } catch (ex) { toast(ex.message); } vSettings(); },
  pushTest: async (el) => { busy(el, true, 'Sending...'); try { const j = await api('pushTest'); toast(j.sent ? 'Test sent. Check your notifications.' : 'No device is registered yet.'); } catch (ex) { toast(ex.message); } busy(el, false); },
  setPin: () => pinSheet(),
  removePin: async () => { if (!(await confirmSheet('Turn the lock off?', 'Anyone with this device could open the app.', 'Turn off', true))) return; store.del('lockHash'); store.del('bioId'); toast('App lock is off'); vSettings(); },
  bio: async (el) => {
    if (store.get('bioId')) { store.del('bioId'); toast('Fingerprint unlock is off'); return vSettings(); }
    try { await bioRegister(); toast('Fingerprint unlock is on'); } catch (e) { toast('This device couldn’t set up fingerprint unlock.'); }
    vSettings();
  },
  install: async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; vSettings(); },
  signOut: async () => { if (!(await confirmSheet('Sign out?', 'You’ll need your admin password to sign in again.', 'Sign out', true))) return; try { await api('logout'); } catch (e) { /* signing out anyway */ } Object.keys(localStorage).filter((k) => k.indexOf('rx.') === 0 && k !== 'rx.theme').forEach((k) => localStorage.removeItem(k)); showLogin(); }
};
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const fn = ACT[el.dataset.act];
  if (fn) { if (el.tagName === 'A') e.preventDefault(); fn(el, e); }
});

/* ---------- start ---------- */
window.addEventListener('hashchange', () => { if (store.get('token')) route(); });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
applyTheme();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
if (store.get('token')) { startApp(); showLock(); } else showLogin();
