'use strict';
/* =====================================================================
   Sports Draw – team & academy planner
   Kids Academy (6–16) and Adult Teams (17–45)
   Weekly schedule · Monthly calendar · Yearly development program
   Practice plans with drill drawing board · File uploads
   All data is stored in this browser (localStorage).
   ===================================================================== */

const STORE_KEY = 'sportsdraw.v1';
const MAX_FILE = 2 * 1024 * 1024;

const SECTIONS = {
  kids: {
    title: 'Kids Academy', ages: '6–16 years', emoji: '🧒',
    tagline: 'Fun-first, age-appropriate development plans for young athletes.',
    groups: ['6–7 years', '8–9 years', '10–11 years', '12–13 years', '14–16 years'],
    stages: ['fun', 'learn', 'train'],
    color: '#f2711c',
  },
  adults: {
    title: 'Adult Teams', ages: '17–45 years', emoji: '🏃',
    tagline: 'Season periodisation and weekly planning for competitive and amateur squads.',
    groups: ['17–20 years', '21–34 years', '35–45 years (Veterans)'],
    stages: ['u21', 'senior', 'vets'],
    color: '#2547d0',
  },
};

const STAGES = {
  fun:    { name: 'FUNdamentals', ages: '6–9 years', text: 'Fun, play and movement skills. Lots of ball touches, small-sided games, equal playing time and no early specialisation.' },
  learn:  { name: 'Learning to Train', ages: '10–13 years', text: 'The "golden age" of skill learning. Technique on both sides, basic team principles, speed and agility through games.' },
  train:  { name: 'Training to Train', ages: '14–16 years', text: 'Build the aerobic engine, strength foundations, positional understanding and mental skills. Watch growth spurts and manage load.' },
  u21:    { name: 'Training to Compete', ages: '17–20 years', text: 'Bridge from youth to senior level: position-specific detail, full strength programmes, performing under pressure.' },
  senior: { name: 'Performance', ages: '21–34 years', text: 'Periodised season: pre-season, in-season maintenance, winter break and transition. Peak performance, fewer injuries.' },
  vets:   { name: 'Veterans', ages: '35–45 years', text: 'Stay fit, healthy and competitive. More mobility, recovery and injury prevention; fewer high-intensity sessions per week.' },
};

const SPORTS = ['Football / Soccer', 'Futsal', 'Basketball', 'Volleyball', 'Handball', 'Hockey', 'Tennis', 'Athletics', 'Swimming', 'Other'];

const SESSION_TYPES = {
  training:   { label: 'Training', color: '#2e86de' },
  match:      { label: 'Match', color: '#e84118' },
  tournament: { label: 'Tournament', color: '#b33939' },
  gym:        { label: 'Gym / Strength', color: '#8e44ad' },
  recovery:   { label: 'Recovery', color: '#16a085' },
  theory:     { label: 'Theory / Video', color: '#e1a10f' },
  rest:       { label: 'Rest day', color: '#95a5a6' },
};

const EVENT_TYPES = {
  match:   { label: 'Match', color: '#e84118' },
  tournament: { label: 'Tournament', color: '#b33939' },
  test:    { label: 'Test / Assessment', color: '#0097e6' },
  camp:    { label: 'Camp', color: '#44bd32' },
  meeting: { label: 'Parents / Team meeting', color: '#e1a10f' },
  holiday: { label: 'Holiday / Break', color: '#7f8fa6' },
  other:   { label: 'Other', color: '#273c75' },
};

const PHASES = {
  prep:   { label: 'Preparation', color: '#e1b12c' },
  pre:    { label: 'Pre-season', color: '#e67e22' },
  dev:    { label: 'Development', color: '#44bd32' },
  comp:   { label: 'Competition', color: '#e84118' },
  assess: { label: 'Assessment', color: '#0097e6' },
  camp:   { label: 'Camp / Festival', color: '#8c7ae6' },
  trans:  { label: 'Transition / Rest', color: '#7f8fa6' },
};

const FIELDS = { football: 'Football pitch', court: 'Futsal / Handball court', basketball: 'Basketball court', blank: 'Blank board' };
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const INTENSITY = ['Low', 'Medium', 'High'];
const FILE_CATS = ['Weekly schedule', 'Monthly schedule', 'Yearly program', 'Other'];

/* ---------- yearly program templates (blocks of months, from season start) ---------- */
const B = (months, phase, technical, tactical, physical, mental, goals) => ({ months, phase, technical, tactical, physical, mental, goals });
const TEMPLATES = {
  fun: { start: 8, blocks: [
    B([0, 1], 'prep', 'Ball mastery: dribbling, stopping, turning – both sides', 'Small-sided games 3v3 / 4v4, finding space', 'ABCs: agility, balance, coordination through games', 'Enjoyment, listening, making friends', 'Lots of ball touches; equal playing time for every child'),
    B([2, 3, 4, 5], 'dev', 'Passing & receiving, 1v1 moves, shooting', 'Attack vs defend games, rotate all roles', 'Running, jumping, throwing variety; reaction games', 'Confidence – trying without fear of mistakes', 'Skill badges; use both feet / hands'),
    B([6, 7, 8], 'comp', 'Combine dribble + pass + shot under light pressure', 'Festival games, no fixed positions', 'Short play-based sprints, body control', 'Fair play, respect for referee and opponents', 'Take part in festivals – no league tables'),
    B([9], 'assess', 'Fun skill check', 'End-of-season festival', 'Fun movement tests', 'Celebrate progress with parents', 'Progress card for every child'),
    B([10], 'trans', 'Free play, other sports', '—', 'Swimming, cycling, outdoor play', 'Rest & enjoy', 'Stay active over summer'),
    B([11], 'camp', 'Summer camp skills', 'Small-sided games', 'Re-activate coordination', 'Excitement for the new season', 'Ready for the new season'),
  ]},
  learn: { start: 8, blocks: [
    B([0], 'prep', 'Technique review: first touch, passing both sides', 'Team shape basics (small-sided formats)', 'Speed & agility window: sprint and footwork', 'Personal goal setting with each player', 'Baseline tests (skills + fitness)'),
    B([1, 2, 3], 'dev', 'Receiving on the half-turn, passing range, 1v1', 'Principles: width, depth, support, cover', 'Flexibility, core stability, bodyweight exercises', 'Concentration and communication on the field', 'Master 3 new technical skills'),
    B([4], 'assess', 'Mid-season skill tests', 'Short video review of own games', 'Re-test speed & agility', 'Individual feedback talk', 'Update individual development plan'),
    B([5, 6, 7, 8], 'comp', 'Technique at match speed', 'Transitions attack ↔ defence, set plays', 'Speed endurance through games', 'Handling pressure, winning and losing well', 'League / tournaments – every player gets minutes'),
    B([9], 'assess', 'End-of-season skill tests', 'Try at least 3 positions during season', 'Fitness re-tests', 'Self-evaluation + coach report', 'Season report for parents'),
    B([10], 'trans', 'Free play, multi-sport', '—', 'Active rest, other sports', 'Recharge', '4–6 weeks without structured training'),
    B([11], 'camp', 'Pre-season camp: technique refresh', 'Team building games', 'Gradual fitness build-up', 'Team spirit', 'Ready for the new season'),
  ]},
  train: { start: 8, blocks: [
    B([0], 'pre', 'Position-specific technique', 'Introduce full team system / formation', 'Aerobic base, bodyweight strength, mobility', 'Goal setting, team values', 'Baseline tests: endurance, 10/30 m sprint, skills'),
    B([1, 2, 3], 'comp', 'Technique under pressure, weaker side', 'Pressing, build-up play, defensive organisation', 'Speed & strength (technique-first lifting from 15–16)', 'Focus routines, positive self-talk', 'Compete in league; weekly video review'),
    B([4], 'trans', 'Individual technique clinic', 'Video analysis of first half of season', 'Re-test; monitor growth spurts & load', 'Mid-season reflection', 'Individual player meetings'),
    B([5, 6, 7, 8], 'comp', 'Decision making at speed', 'Game plans vs different opponents, set plays', 'Maintain strength, speed endurance', 'Leadership and responsibility', 'Top results in league / cup'),
    B([9], 'assess', 'End-of-season tests', 'Tactical understanding (video quiz)', 'Fitness re-tests', 'Player review & next-season goals', 'Season report'),
    B([10], 'trans', 'Rest, other sports', '—', 'Light individual programme', 'Recharge', '3–4 weeks off'),
    B([11], 'pre', 'Pre-season technique', 'Refresh team shape', 'Progressive aerobic + strength build-up', 'Team building', 'Ready for season start'),
  ]},
  adult: { start: 6, blocks: [
    B([0, 1], 'pre', 'Technical sharpness, finishing', 'Install game model & team system', 'Aerobic base, strength, injury prevention (core, hamstrings)', 'Team goals & roles', 'Fitness tests; friendly matches'),
    B([2, 3, 4, 5], 'comp', 'Position-specific details', 'Weekly opponent analysis, set plays', 'Maintain: 1–2 strength sessions/week; recovery after matches', 'Focus & consistency', 'Points target for first half of season'),
    B([6], 'trans', 'Individual work', 'Video review of first half', 'Mini pre-season, rebuild strength', 'Recharge & refocus', 'Winter friendlies'),
    B([7, 8, 9, 10], 'comp', 'Sharpness and finishing', 'Game-plan tweaks, in-game management', 'Maintain power & speed, manage load', 'Handling pressure, leadership', 'League / cup objectives'),
    B([11], 'trans', 'Free play / other sports', 'Season review', 'Active rest, individual summer plan', 'Rest', 'Player meetings; plan next season'),
  ]},
};

/* ---------- utilities ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const uid = () => Math.random().toString(36).slice(2, 10);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseISO = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const startOfWeek = d => addDays(d, -((d.getDay() + 6) % 7));
const fmt = (d, o) => d.toLocaleDateString('en-GB', o);
const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const initials = s => (s || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
const clone = o => JSON.parse(JSON.stringify(o));

function load() {
  try { const s = JSON.parse(localStorage.getItem(STORE_KEY)); if (s && Array.isArray(s.teams)) return s; } catch (e) { /* ignore */ }
  return { teams: [] };
}
let state = load();
function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); return true; }
  catch (e) { toast('Browser storage is full – remove some uploaded files.', true); return false; }
}
let saveTimer;
function saveSoon() { clearTimeout(saveTimer); saveTimer = setTimeout(save, 400); }
window.addEventListener('beforeunload', () => { clearTimeout(saveTimer); save(); });

function toast(msg, err) {
  const t = $('#toast'); t.textContent = msg; t.className = 'show' + (err ? ' err' : '');
  clearTimeout(toast.t); toast.t = setTimeout(() => (t.className = ''), 2800);
}

const ui = {};
(function resetUI() {
  const t = today();
  ui.week = iso(startOfWeek(t));
  ui.month = `${t.getFullYear()}-${pad(t.getMonth() + 1)}`;
  ui.season = t.getMonth() >= 6 ? t.getFullYear() : t.getFullYear() - 1;
})();

const getTeam = id => state.teams.find(t => t.id === id);
let cur = null; // current team

function stageOf(team) {
  const age = parseInt(team.ageGroup, 10) || 10;
  if (team.section === 'kids') return age < 10 ? 'fun' : age < 14 ? 'learn' : 'train';
  return age < 21 ? 'u21' : age < 35 ? 'senior' : 'vets';
}
function defaultField(sport) {
  if (/basket/i.test(sport)) return 'basketball';
  if (/futsal|handball|volley/i.test(sport)) return 'court';
  if (/football|soccer|hockey/i.test(sport)) return 'football';
  return 'blank';
}
function buildProgram(team, blank) {
  const stage = stageOf(team);
  const tpl = TEMPLATES[team.section === 'kids' ? stage : 'adult'];
  const months = Array.from({ length: 12 }, () => ({ phase: 'dev', technical: '', tactical: '', physical: '', mental: '', goals: '' }));
  if (!blank) {
    tpl.blocks.forEach(b => b.months.forEach(i => {
      const { months: _m, ...rest } = b; months[i] = { ...rest };
      if (stage === 'vets') months[i].physical += ' · extra mobility & recovery';
    }));
  }
  return { startMonth: tpl.start, months };
}

/* ---------- form helpers ---------- */
const fld = (label, html, cls = '') => `<label class="fld ${cls}"><span>${label}</span>${html}</label>`;
const inp = (name, val, attrs = '') => `<input name="${name}" value="${esc(val)}" ${attrs}>`;
const sel = (name, opts, val, attrs = '') => `<select name="${name}" ${attrs}>${opts.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(val) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
const txt = (name, val, attrs = '') => `<textarea name="${name}" ${attrs}>${esc(val)}</textarea>`;
const pairs = obj => Object.entries(obj).map(([k, v]) => [k, v.label ?? v]);

function openModal({ title, body, onSubmit, onDelete, submitLabel = 'Save' }) {
  const root = $('#modal-root');
  root.innerHTML = `<div class="overlay"><form class="modal" novalidate>
    <div class="modal-head"><h2>${esc(title)}</h2><button type="button" class="icon" data-close>✕</button></div>
    <div class="modal-body">${body}</div>
    <div class="modal-foot">${onDelete ? '<button type="button" class="danger" data-del>Delete</button>' : ''}<span class="spacer"></span>
      <button type="button" class="secondary" data-close>Cancel</button><button type="submit">${submitLabel}</button></div>
  </form></div>`;
  const form = $('form', root);
  form.addEventListener('submit', e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    if (onSubmit(data) !== false) closeModal();
  });
  $$('[data-close]', root).forEach(b => (b.onclick = closeModal));
  if (onDelete) $('[data-del]', root).onclick = () => { if (confirm('Delete this item?')) { onDelete(); closeModal(); } };
  $('.overlay', root).addEventListener('mousedown', e => { if (e.target.classList.contains('overlay')) closeModal(); });
  setTimeout(() => $('input,select,textarea', form)?.focus(), 30);
}
function closeModal() { $('#modal-root').innerHTML = ''; }
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#modal-root').innerHTML) closeModal(); });

/* =====================================================================
   VIEWS
   ===================================================================== */
function viewHome() {
  const n = s => state.teams.filter(t => t.section === s).length;
  const card = (k, desc) => {
    const S = SECTIONS[k];
    return `<a class="split-card ${k}" href="#/${k}"><div class="emoji">${S.emoji}</div><h2>${S.title}</h2>
      <div class="ages">${S.ages}</div><p>${desc}</p>
      <span class="count">${n(k)} team${n(k) === 1 ? '' : 's'}</span><span class="go">Open →</span></a>`;
  };
  return `<section class="hero"><h1>Plan. Draw. Develop.</h1>
    <p>Weekly schedules, monthly calendars, a full-year development program and drawn drills – for academy coaches and adult team coaches.</p></section>
  <div class="split">
    ${card('kids', 'Long-term athlete development for little sportsmen: fun, fundamentals and skills by age stage.')}
    ${card('adults', 'Season periodisation, weekly training load and match preparation for adult squads.')}
  </div>
  <div class="features">
    <div class="card"><h3>📅 Weekly schedule</h3><p>Trainings, matches, gym and rest days for every week.</p></div>
    <div class="card"><h3>🗓 Monthly calendar</h3><p>Matches, tournaments, tests and monthly goals.</p></div>
    <div class="card"><h3>📈 Yearly program</h3><p>12-month development plan with age-appropriate templates.</p></div>
    <div class="card"><h3>✏️ Draw practices</h3><p>Practice plans with drills drawn on a pitch or court.</p></div>
  </div>
  <section class="card no-print"><h3>💾 Backup</h3>
    <p class="muted">Everything is saved in this browser. Download a backup file to keep it safe or move it to another computer.</p>
    <div class="row"><button data-action="export">⬇ Download backup</button>
    <label class="btn secondary">⬆ Restore backup<input type="file" accept=".json,application/json" data-change="import" hidden></label></div></section>`;
}

function viewSection(sec) {
  const S = SECTIONS[sec];
  const teams = state.teams.filter(t => t.section === sec);
  const wk = iso(startOfWeek(today()));
  const stages = S.stages.map(k => `<div class="card stage"><h3>${STAGES[k].name} <span class="pill">${STAGES[k].ages}</span></h3><p>${STAGES[k].text}</p></div>`).join('');
  const list = teams.length ? `<div class="teams">${teams.map(t => {
    const n = (t.weeks[wk] || []).filter(s => s.type !== 'rest').length;
    return `<a class="team-card" href="#/team/${t.id}/week" style="--team:${esc(t.color)}">
      <div class="team-badge">${esc(initials(t.name))}</div>
      <div><h3>${esc(t.name)}</h3><div class="muted small">${esc(t.sport)} · ${esc(t.ageGroup)}</div><div class="muted small">Coach: ${esc(t.coach || '—')}</div></div>
      <div class="team-stats"><span class="chip">${n} session${n === 1 ? '' : 's'} this week</span><span class="chip">${t.practices.length} practice plan${t.practices.length === 1 ? '' : 's'}</span><span class="chip">${t.events.length} events</span></div></a>`;
  }).join('')}</div>` : `<div class="card empty"><div class="big">${S.emoji}</div><h3>No teams yet</h3><p>Create your first ${sec === 'kids' ? 'academy group' : 'team'} to start planning.</p><button data-action="new-team" data-section="${sec}">+ Create team</button></div>`;
  return `<div class="page-head"><div><div class="crumbs"><a href="#/">Home</a> / ${S.title}</div>
      <h1>${S.title} <span class="pill">${S.ages}</span></h1><p class="muted">${S.tagline}</p></div>
      <button data-action="new-team" data-section="${sec}">+ New team</button></div>
    <div class="stages">${stages}</div>
    <h2>Teams</h2>${list}`;
}

function viewTeam(team, tab) {
  const S = SECTIONS[team.section];
  const tabs = [['week', '📅 Weekly'], ['month', '🗓 Monthly'], ['year', '📈 Yearly program'], ['practices', '✏️ Practices'], ['files', '📎 Uploads']];
  const body = { week: viewWeek, month: viewMonth, year: viewYear, practices: viewPractices, files: viewFiles }[tab] || viewWeek;
  return `<div class="page-head" style="--team:${esc(team.color)}">
      <div><div class="crumbs"><a href="#/">Home</a> / <a href="#/${team.section}">${S.title}</a> / ${esc(team.name)}</div>
      <div class="row"><div class="team-badge" style="--team:${esc(team.color)}">${esc(initials(team.name))}</div>
      <div><h1 style="margin:0">${esc(team.name)}</h1><div class="muted">${esc(team.sport)} · ${esc(team.ageGroup)} · Coach: ${esc(team.coach || '—')}${team.venue ? ' · 📍 ' + esc(team.venue) : ''}</div></div></div></div>
      <div class="row no-print"><button class="secondary" data-action="edit-team">Edit team</button><button class="danger" data-action="delete-team">Delete</button></div></div>
    <nav class="tabs">${tabs.map(([k, l]) => `<a href="#/team/${team.id}/${k}" class="${k === tab ? 'active' : ''}">${l}</a>`).join('')}</nav>
    ${body(team)}`;
}

/* ---------- weekly ---------- */
function viewWeek(team) {
  const ws = parseISO(ui.week);
  const list = team.weeks[ui.week] || [];
  const t = iso(today());
  const totals = {};
  let mins = 0, count = 0;
  list.forEach(s => { if (s.type !== 'rest') { count++; mins += +s.duration || 0; totals[s.type] = (totals[s.type] || 0) + 1; } });
  const days = DAYS.map((name, i) => {
    const d = addDays(ws, i);
    const ss = list.filter(s => s.day === i).sort((a, b) => (a.start || '').localeCompare(b.start || ''));
    return `<div class="day ${iso(d) === t ? 'today' : ''}"><div class="day-head"><b>${name}</b><span>${fmt(d, { day: 'numeric', month: 'short' })}</span></div>
      <div class="day-body">${ss.map(s => sessionCard(team, s)).join('')}
      <button class="add-day" data-action="add-session" data-day="${i}">+ Add</button></div></div>`;
  }).join('');
  return `<div class="toolbar">
      <button class="secondary" data-action="week-nav" data-d="-7">‹</button>
      <strong>${fmt(ws, { day: 'numeric', month: 'short' })} – ${fmt(addDays(ws, 6), { day: 'numeric', month: 'short', year: 'numeric' })}</strong>
      <button class="secondary" data-action="week-nav" data-d="7">›</button>
      <button class="ghost" data-action="week-today">This week</button><span class="spacer"></span>
      <button class="secondary" data-action="copy-week">⧉ Copy previous week</button>
      <button class="secondary" data-action="print">🖨 Print</button>
      <button data-action="add-session">+ Add session</button></div>
    <div class="summary"><span class="chip"><b>${count}</b>&nbsp;sessions</span><span class="chip"><b>${(mins / 60).toFixed(1)}</b>&nbsp;hours</span>
      ${Object.entries(totals).map(([k, n]) => `<span class="chip" style="--c:${SESSION_TYPES[k].color}"><i></i>${n} × ${SESSION_TYPES[k].label}</span>`).join('')}</div>
    <div class="week">${days}</div>`;
}
function sessionCard(team, s) {
  const T = SESSION_TYPES[s.type] || SESSION_TYPES.training;
  const p = s.practiceId && team.practices.find(x => x.id === s.practiceId);
  return `<div class="session" style="--c:${T.color}" data-action="edit-session" data-id="${s.id}">
    ${s.type !== 'rest' ? `<div class="s-time">${esc(s.start)} · ${esc(s.duration)} min</div>` : ''}
    <div class="s-type">${T.label}${s.intensity && s.type !== 'rest' ? ' · ' + esc(s.intensity) : ''}</div>
    ${s.focus ? `<div class="s-focus">${esc(s.focus)}</div>` : ''}
    ${s.location ? `<div class="s-loc">📍 ${esc(s.location)}</div>` : ''}
    ${p ? `<div class="s-plan">📋 <a href="#/team/${team.id}/practice/${p.id}" data-action="open-practice" data-pid="${p.id}">${esc(p.title)}</a></div>` : ''}</div>`;
}
function sessionModal(team, s, day) {
  const isNew = !s;
  const v = s || { day: day ?? 0, start: '17:00', duration: 90, type: 'training', focus: '', location: team.venue || '', intensity: 'Medium', practiceId: '', notes: '' };
  openModal({
    title: isNew ? 'Add session' : 'Edit session',
    body: `<div class="grid2">
      ${fld('Day', sel('day', DAYS.map((d, i) => [i, d]), v.day))}
      ${fld('Type', sel('type', pairs(SESSION_TYPES), v.type))}
      ${fld('Start time', inp('start', v.start, 'type="time"'))}
      ${fld('Duration (min)', inp('duration', v.duration, 'type="number" min="0" step="5"'))}
      ${fld('Focus / topic', inp('focus', v.focus, 'placeholder="e.g. Passing & receiving, 1v1 attacking"'), 'span2')}
      ${fld('Location', inp('location', v.location))}
      ${fld('Intensity', sel('intensity', INTENSITY.map(x => [x, x]), v.intensity))}
      ${fld('Linked practice plan', sel('practiceId', [['', '— none —'], ...team.practices.map(p => [p.id, p.title])], v.practiceId), 'span2')}
      ${fld('Notes', txt('notes', v.notes, 'rows="3"'), 'span2')}</div>`,
    onSubmit: d => {
      d.day = +d.day; d.duration = +d.duration || 0;
      const list = (team.weeks[ui.week] ||= []);
      if (isNew) list.push({ id: uid(), ...d }); else Object.assign(s, d);
      save(); render();
    },
    onDelete: isNew ? null : () => { team.weeks[ui.week] = team.weeks[ui.week].filter(x => x !== s); save(); render(); },
  });
}

/* ---------- monthly ---------- */
function sessionsOn(team, d) {
  const wk = iso(startOfWeek(d)); const idx = (d.getDay() + 6) % 7;
  return (team.weeks[wk] || []).filter(s => s.day === idx).sort((a, b) => (a.start || '').localeCompare(b.start || ''));
}
function viewMonth(team) {
  const [y, m] = ui.month.split('-').map(Number);
  const first = new Date(y, m - 1, 1);
  const gs = startOfWeek(first);
  const last = new Date(y, m, 0);
  const cells = Math.ceil(((first.getDay() + 6) % 7 + last.getDate()) / 7) * 7;
  const t = iso(today());
  const note = team.months[ui.month] || {};
  const evs = team.events.filter(e => e.date.startsWith(ui.month)).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  let grid = DAYS.map(d => `<div class="cal-h">${d.slice(0, 3)}</div>`).join('');
  for (let i = 0; i < cells; i++) {
    const d = addDays(gs, i); const k = iso(d);
    const dayEvs = team.events.filter(e => e.date === k);
    const ss = sessionsOn(team, d).filter(s => s.type !== 'rest');
    grid += `<div class="cal-day ${d.getMonth() !== m - 1 ? 'other' : ''} ${k === t ? 'today' : ''}" data-action="add-event" data-date="${k}">
      <div class="cal-num">${d.getDate()}</div>
      ${dayEvs.map(e => `<div class="cal-ev" style="--c:${(EVENT_TYPES[e.type] || EVENT_TYPES.other).color}" data-action="edit-event" data-id="${e.id}" title="${esc(e.title)}">${esc(e.title)}</div>`).join('')}
      ${ss.map(s => `<div class="cal-sess" style="--c:${SESSION_TYPES[s.type].color}" data-action="goto-week" data-week="${iso(startOfWeek(d))}" title="${esc(s.focus)}">${esc(s.start)} ${SESSION_TYPES[s.type].label}</div>`).join('')}
    </div>`;
  }
  return `<div class="toolbar">
      <button class="secondary" data-action="month-nav" data-d="-1">‹</button>
      <strong>${MONTHS[m - 1]} ${y}</strong>
      <button class="secondary" data-action="month-nav" data-d="1">›</button>
      <button class="ghost" data-action="month-today">This month</button><span class="spacer"></span>
      <button class="secondary" data-action="print">🖨 Print</button>
      <button data-action="add-event" data-date="${ui.month}-01">+ Add event</button></div>
    <div class="month-layout"><div><div class="cal">${grid}</div>
      <p class="muted small">Click a day to add a match, tournament, test or other event. Training sessions come from the weekly schedule.</p></div>
      <div class="side">
        <div class="card"><h3>Monthly plan</h3>
          ${fld('Theme of the month', `<input data-input="monthnote" data-k="theme" value="${esc(note.theme || '')}" placeholder="e.g. Ball control & 1v1">`)}
          <div style="height:.6rem"></div>
          ${fld('Goals', `<textarea data-input="monthnote" data-k="goals" rows="4" placeholder="What should players learn this month?">${esc(note.goals || '')}</textarea>`)}
          <div style="height:.6rem"></div>
          ${fld('Notes for parents / players', `<textarea data-input="monthnote" data-k="notes" rows="3">${esc(note.notes || '')}</textarea>`)}</div>
        <div class="card"><h3>Events this month</h3>${evs.length ? `<ul class="ev-list">${evs.map(e => `<li data-action="edit-event" data-id="${e.id}" style="--c:${(EVENT_TYPES[e.type] || EVENT_TYPES.other).color}">
          <span class="date">${parseISO(e.date).getDate()} ${MONTHS[m - 1].slice(0, 3)}</span><span><b>${esc(e.title)}</b><br><span class="muted small">${EVENT_TYPES[e.type]?.label || ''}${e.time ? ' · ' + esc(e.time) : ''}${e.location ? ' · ' + esc(e.location) : ''}</span></span></li>`).join('')}</ul>` : '<p class="muted small">No events yet.</p>'}</div>
      </div></div>`;
}
function eventModal(team, e, date) {
  const isNew = !e;
  const v = e || { title: '', date, time: '', type: 'match', location: '', notes: '' };
  openModal({
    title: isNew ? 'Add event' : 'Edit event',
    body: `<div class="grid2">
      ${fld('Title', inp('title', v.title, 'placeholder="e.g. Match vs Eagles"'), 'span2')}
      ${fld('Type', sel('type', pairs(EVENT_TYPES), v.type))}
      ${fld('Date', inp('date', v.date, 'type="date" required'))}
      ${fld('Time', inp('time', v.time, 'type="time"'))}
      ${fld('Location', inp('location', v.location))}
      ${fld('Notes', txt('notes', v.notes, 'rows="3"'), 'span2')}</div>`,
    onSubmit: d => {
      if (!d.title.trim() || !d.date) { toast('Please enter a title and date', true); return false; }
      if (isNew) team.events.push({ id: uid(), ...d }); else Object.assign(e, d);
      save(); render();
    },
    onDelete: isNew ? null : () => { team.events = team.events.filter(x => x !== e); save(); render(); },
  });
}

/* ---------- yearly ---------- */
function viewYear(team) {
  const stage = STAGES[stageOf(team)];
  const prog = team.programs[ui.season];
  const head = `<div class="toolbar">
      <button class="secondary" data-action="season-nav" data-d="-1">‹</button>
      <strong>Season ${ui.season}/${String(ui.season + 1).slice(2)}</strong>
      <button class="secondary" data-action="season-nav" data-d="1">›</button><span class="spacer"></span>
      ${prog ? `<label class="row small muted">Season starts in <select data-change="startmonth" style="width:auto">${MONTHS.map((mn, i) => `<option value="${i}"${i === prog.startMonth ? ' selected' : ''}>${mn}</option>`).join('')}</select></label>
      <button class="secondary" data-action="program-template">↺ Reset to template</button>
      <button class="secondary" data-action="print">🖨 Print</button>` : ''}</div>
    <div class="stage-box"><b>Stage: ${stage.name} (${stage.ages})</b> – ${stage.text}</div>`;
  if (!prog) {
    return head + `<div class="card empty"><div class="big">📈</div><h3>No yearly program for this season yet</h3>
      <p>Start from an age-appropriate template for <b>${esc(team.ageGroup)}</b> and adjust it, or start with an empty plan.</p>
      <div class="row" style="justify-content:center"><button data-action="program-create">Use ${stage.name} template</button><button class="secondary" data-action="program-create" data-blank="1">Start blank</button></div></div>`;
  }
  const label = i => { const mi = (prog.startMonth + i) % 12; const yr = ui.season + Math.floor((prog.startMonth + i) / 12); return [mi, yr]; };
  const timeline = prog.months.map((mo, i) => `<div style="--c:${PHASES[mo.phase].color}" title="${PHASES[mo.phase].label}">${MONTHS[label(i)[0]].slice(0, 3)}</div>`).join('');
  const legend = Object.values(PHASES).map(p => `<span class="chip" style="--c:${p.color}"><i></i>${p.label}</span>`).join('');
  const ta = (i, k, l, ph) => fld(l, `<textarea data-input="prog" data-i="${i}" data-k="${k}" rows="2" placeholder="${ph}">${esc(prog.months[i][k])}</textarea>`);
  const cards = prog.months.map((mo, i) => {
    const [mi, yr] = label(i);
    return `<div class="month-card" style="--c:${PHASES[mo.phase].color}">
      <div class="mc-head"><strong>${MONTHS[mi]} ${yr}</strong>
        <select data-change="phase" data-i="${i}">${Object.entries(PHASES).map(([k, p]) => `<option value="${k}"${k === mo.phase ? ' selected' : ''}>${p.label}</option>`).join('')}</select></div>
      ${ta(i, 'technical', '⚽ Technical', 'Skills to learn')}
      ${ta(i, 'tactical', '🧠 Tactical', 'Game understanding')}
      ${ta(i, 'physical', '💪 Physical', 'Fitness & movement')}
      ${ta(i, 'mental', '🙂 Mental / social', 'Attitude, teamwork')}
      ${ta(i, 'goals', '🎯 Goals', 'Measurable goals')}</div>`;
  }).join('');
  return head + `<div class="timeline">${timeline}</div><div class="legend">${legend}</div><div class="months">${cards}</div>`;
}

/* ---------- practices ---------- */
const practiceMinutes = p => p.drills.reduce((a, d) => a + (+d.minutes || 0), 0);
function viewPractices(team) {
  const list = [...team.practices].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  return `<div class="toolbar"><span class="muted">Build practice plans from drills and draw each drill on a ${FIELDS[defaultField(team.sport)].toLowerCase()}.</span><span class="spacer"></span>
      <button data-action="new-practice">+ New practice plan</button></div>
    ${list.length ? `<div class="practices">${list.map(p => `<div class="practice-card" data-action="open-practice" data-pid="${p.id}">
        <canvas width="500" height="310" data-thumb="${p.id}|${p.drills[0]?.id || ''}"></canvas>
        <div class="pc-body"><h3 style="font-size:1.05rem">${esc(p.title)}</h3>
          <div class="muted small">${p.date ? fmt(parseISO(p.date), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : 'No date'} · ${practiceMinutes(p)} min · ${p.drills.length} drill${p.drills.length === 1 ? '' : 's'}</div>
          ${p.objective ? `<div class="small" style="margin-top:.3rem">${esc(p.objective)}</div>` : ''}</div>
        <div class="pc-foot"><button class="sm secondary" data-action="dup-practice" data-pid="${p.id}">⧉ Duplicate</button><span class="spacer"></span><button class="sm danger" data-action="del-practice" data-pid="${p.id}">Delete</button></div>
      </div>`).join('')}</div>`
    : `<div class="card empty"><div class="big">✏️</div><h3>No practice plans yet</h3><p>Create a plan, add drills and draw them on the board.</p><button data-action="new-practice">+ New practice plan</button></div>`}`;
}
function viewPractice(team, pid) {
  const p = team.practices.find(x => x.id === pid);
  if (!p) return `<div class="card empty"><h3>Practice not found</h3><a href="#/team/${team.id}/practices">Back to practices</a></div>`;
  const S = SECTIONS[team.section];
  const drills = p.drills.map((d, i) => `<div class="drill">
      <div class="drill-num">${i + 1}</div>
      <div class="drill-fields">
        ${fld('Drill name', `<input data-input="dfield" data-did="${d.id}" data-k="name" value="${esc(d.name)}" placeholder="e.g. Rondo 4v1">`)}
        ${fld('Minutes', `<input type="number" min="0" step="5" data-input="dfield" data-did="${d.id}" data-k="minutes" value="${esc(d.minutes)}">`)}
        ${fld('Intensity', `<select data-input="dfield" data-did="${d.id}" data-k="intensity">${INTENSITY.map(x => `<option${x === d.intensity ? ' selected' : ''}>${x}</option>`).join('')}</select>`)}
        ${fld('Organisation & coaching points', `<textarea rows="5" data-input="dfield" data-did="${d.id}" data-k="description" placeholder="Area size, players, rules, progressions, coaching points…">${esc(d.description)}</textarea>`, 'span3')}
      </div>
      <div class="drill-diagram"><canvas width="680" height="422" data-thumb="${p.id}|${d.id}" data-action="draw-drill" data-did="${d.id}" title="Click to draw"></canvas>
        <div class="row"><button class="sm" data-action="draw-drill" data-did="${d.id}">✏️ Draw</button>
          <button class="sm secondary" data-action="drill-move" data-did="${d.id}" data-d="-1" ${i === 0 ? 'disabled' : ''}>↑</button>
          <button class="sm secondary" data-action="drill-move" data-did="${d.id}" data-d="1" ${i === p.drills.length - 1 ? 'disabled' : ''}>↓</button>
          <button class="sm danger" data-action="drill-del" data-did="${d.id}">✕</button></div></div>
    </div>`).join('');
  return `<div class="page-head"><div><div class="crumbs"><a href="#/">Home</a> / <a href="#/${team.section}">${S.title}</a> / <a href="#/team/${team.id}/practices">${esc(team.name)}</a> / Practice plan</div>
      <h1>${esc(p.title)}</h1><div class="muted">${esc(team.name)} · ${esc(team.ageGroup)} · Total <b id="ptotal">${practiceMinutes(p)}</b> min</div></div>
      <div class="row no-print"><button class="secondary" data-action="back-practices">← Back</button><button class="secondary" data-action="print">🖨 Print</button></div></div>
    <div class="card practice-meta">
      ${fld('Title', `<input data-input="pfield" data-k="title" value="${esc(p.title)}">`)}
      ${fld('Date', `<input type="date" data-input="pfield" data-k="date" value="${esc(p.date)}">`)}
      ${fld('Location', `<input data-input="pfield" data-k="location" value="${esc(p.location)}">`)}
      ${fld('Objective of the session', `<textarea rows="2" data-input="pfield" data-k="objective" placeholder="e.g. Improve passing under pressure">${esc(p.objective)}</textarea>`, 'span3')}
      ${fld('Equipment', `<input data-input="pfield" data-k="equipment" value="${esc(p.equipment)}" placeholder="Balls, cones, bibs, goals…">`, 'span3')}
    </div>
    <h2 style="margin-top:1.2rem">Drills</h2>
    ${drills || '<p class="muted">No drills yet – add a warm-up, main part and cool-down.</p>'}
    <div class="row no-print"><button data-action="drill-add">+ Add drill</button>
      <button class="secondary" data-action="drill-add" data-name="Warm-up" data-min="10" data-int="Low">+ Warm-up</button>
      <button class="secondary" data-action="drill-add" data-name="Small-sided game" data-min="20" data-int="High">+ Game</button>
      <button class="secondary" data-action="drill-add" data-name="Cool-down & stretching" data-min="10" data-int="Low">+ Cool-down</button></div>`;
}

/* ---------- uploads ---------- */
function viewFiles(team) {
  const used = JSON.stringify(state).length / 1024 / 1024;
  const icon = f => /image\//.test(f.type) ? '' : /pdf/.test(f.type) ? '📕' : /sheet|excel|csv/.test(f.type + f.name) ? '📗' : /word|document/.test(f.type) ? '📘' : '📄';
  const cats = FILE_CATS.map(c => {
    const fs = team.files.filter(f => f.category === c);
    if (!fs.length) return '';
    return `<h3 style="margin-top:1rem">${c}</h3><div class="files">${fs.map(f => `<div class="file">
      <div class="thumb" style="${/image\//.test(f.type) ? `background-image:url('${f.dataUrl}')` : ''}">${icon(f)}</div>
      <div class="name">${esc(f.name)}</div><div class="muted small">${(f.size / 1024).toFixed(0)} KB · ${new Date(f.added).toLocaleDateString('en-GB')}</div>
      ${f.note ? `<div class="small">${esc(f.note)}</div>` : ''}
      <div class="row"><button class="sm secondary" data-action="open-file" data-id="${f.id}">Open</button>
      <a class="btn sm secondary" href="${f.dataUrl}" download="${esc(f.name)}">Download</a><span class="spacer"></span>
      <button class="sm danger" data-action="del-file" data-id="${f.id}">✕</button></div></div>`).join('')}</div>`;
  }).join('');
  return `<div class="card no-print"><h3>Upload a schedule or program</h3>
      <p class="muted small">Already have your schedule as a PDF, Excel, Word file or photo? Upload it here (max 2 MB per file).</p>
      <div class="upload">
        ${fld('File', '<input type="file" id="up-file" accept=".pdf,.png,.jpg,.jpeg,.webp,.xlsx,.xls,.csv,.doc,.docx,.txt">')}
        ${fld('Category', `<select id="up-cat">${FILE_CATS.map(c => `<option>${c}</option>`).join('')}</select>`)}
        ${fld('Note', '<input id="up-note" placeholder="e.g. March schedule – U10">')}
        <button data-action="upload">⬆ Upload</button></div>
      <div class="muted small">Storage used: ${used.toFixed(2)} MB of about 5 MB available in this browser.</div></div>
    ${cats || '<div class="card empty" style="margin-top:1rem"><div class="big">📎</div><p>No files uploaded yet.</p></div>'}`;
}

/* ---------- team modal ---------- */
function teamModal(section, team) {
  const S = SECTIONS[section];
  const v = team || { name: '', sport: SPORTS[0], ageGroup: S.groups[0], coach: '', assistant: '', venue: '', color: S.color };
  openModal({
    title: team ? 'Edit team' : `New team – ${S.title}`,
    body: `<div class="grid2">
      ${fld('Team name', inp('name', v.name, `required placeholder="${section === 'kids' ? 'e.g. Little Lions U10' : 'e.g. FC City Seniors'}"`), 'span2')}
      ${fld('Sport', sel('sport', SPORTS.map(s => [s, s]), v.sport))}
      ${fld('Age group', sel('ageGroup', S.groups.map(g => [g, g]), v.ageGroup))}
      ${fld('Head coach', inp('coach', v.coach))}
      ${fld('Assistant coach', inp('assistant', v.assistant))}
      ${fld('Training venue', inp('venue', v.venue))}
      ${fld('Team colour', inp('color', v.color, 'type="color"'))}</div>`,
    onSubmit: d => {
      if (!d.name.trim()) { toast('Please enter a team name', true); return false; }
      if (team) { Object.assign(team, d); save(); render(); return; }
      const t = { id: uid(), section, ...d, weeks: {}, events: [], months: {}, programs: {}, practices: [], files: [], created: Date.now() };
      state.teams.push(t); save();
      location.hash = `#/team/${t.id}/week`;
      toast('Team created');
    },
  });
}

/* =====================================================================
   DRAWING BOARD
   ===================================================================== */
const BW = 1000, BH = 620;
const POINT_TOOLS = ['a', 'b', 'gk', 'cone', 'ball', 'text'];
const LINE_TOOLS = ['run', 'pass', 'dribble', 'zone'];
const TOOLS = [
  ['move', '✋ Move'], ['a', '🔴 Team A'], ['b', '🔵 Team B'], ['gk', '🟡 Keeper'], ['cone', '🔺 Cone'], ['ball', '⚪ Ball'],
  ['run', '➡ Run'], ['pass', '⇢ Pass'], ['dribble', '〰 Dribble'], ['pen', '✏️ Free'], ['zone', '▭ Zone'], ['text', 'T Text'], ['erase', '🧽 Erase'],
];

function drawField(ctx, W, H, field) {
  const s = W / BW;
  ctx.save();
  ctx.setLineDash([]);
  ctx.lineWidth = 3 * s; ctx.strokeStyle = 'rgba(255,255,255,.9)';
  const m = 30 * s, fw = W - 2 * m, fh = H - 2 * m, cy = H / 2;
  const line = (x1, y1, x2, y2) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
  const circle = (x, y, r, fill) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); fill ? (ctx.fillStyle = 'rgba(255,255,255,.9)', ctx.fill()) : ctx.stroke(); };
  if (field === 'football') {
    ctx.fillStyle = '#3d9b4a'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,.05)';
    for (let i = 0; i < 12; i += 2) ctx.fillRect(m + i * fw / 12, m, fw / 12, fh);
    ctx.strokeRect(m, m, fw, fh); line(W / 2, m, W / 2, H - m);
    circle(W / 2, cy, fh * 0.16); circle(W / 2, cy, 4 * s, true);
    [0, 1].forEach(side => {
      const x = side ? W - m : m, dir = side ? -1 : 1;
      const pw = fw * 0.15, ph = fh * 0.58, gw = fw * 0.055, gh = fh * 0.27;
      ctx.strokeRect(side ? x - pw : x, cy - ph / 2, pw, ph);
      ctx.strokeRect(side ? x - gw : x, cy - gh / 2, gw, gh);
      circle(x + dir * fw * 0.105, cy, 4 * s, true);
      ctx.beginPath(); const a = Math.acos((pw - fw * 0.105) / (fh * 0.16));
      ctx.arc(x + dir * fw * 0.105, cy, fh * 0.16, side ? Math.PI - a : -a, side ? Math.PI + a : a); ctx.stroke();
      ctx.strokeRect(side ? x : x - 14 * s, cy - fh * 0.07, 14 * s, fh * 0.14);
    });
  } else if (field === 'basketball') {
    ctx.fillStyle = '#d9a15d'; ctx.fillRect(0, 0, W, H);
    ctx.strokeRect(m, m, fw, fh); line(W / 2, m, W / 2, H - m); circle(W / 2, cy, fh * 0.13);
    [0, 1].forEach(side => {
      const x = side ? W - m : m, dir = side ? -1 : 1;
      const kw = fw * 0.2, kh = fh * 0.34;
      ctx.fillStyle = 'rgba(160,60,30,.35)'; ctx.fillRect(side ? x - kw : x, cy - kh / 2, kw, kh);
      ctx.strokeRect(side ? x - kw : x, cy - kh / 2, kw, kh);
      circle(x + dir * kw, cy, kh / 2);
      const hx = x + dir * fw * 0.055;
      ctx.beginPath(); ctx.arc(hx, cy, fh * 0.46, side ? Math.PI / 2 : -Math.PI / 2, side ? Math.PI * 1.5 : Math.PI / 2); ctx.stroke();
      ctx.strokeStyle = '#e8590c'; circle(hx, cy, 9 * s); ctx.strokeStyle = 'rgba(255,255,255,.9)';
      line(x + dir * fw * 0.035, cy - 22 * s, x + dir * fw * 0.035, cy + 22 * s);
    });
  } else if (field === 'court') {
    ctx.fillStyle = '#2b6cb0'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#3a7fc4'; ctx.fillRect(m, m, fw, fh);
    ctx.strokeRect(m, m, fw, fh); line(W / 2, m, W / 2, H - m); circle(W / 2, cy, fh * 0.13); circle(W / 2, cy, 4 * s, true);
    [0, 1].forEach(side => {
      const x = side ? W - m : m;
      ctx.beginPath(); ctx.arc(x, cy, fh * 0.32, side ? Math.PI / 2 : -Math.PI / 2, side ? Math.PI * 1.5 : Math.PI / 2); ctx.stroke();
      ctx.setLineDash([10 * s, 8 * s]); ctx.beginPath(); ctx.arc(x, cy, fh * 0.45, side ? Math.PI / 2 + 0.25 : -Math.PI / 2 + 0.25, side ? Math.PI * 1.5 - 0.25 : Math.PI / 2 - 0.25); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeRect(side ? x : x - 14 * s, cy - fh * 0.09, 14 * s, fh * 0.18);
    });
  } else {
    ctx.fillStyle = '#f7f9fb'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#e1e6ee'; ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 50 * s) line(x, 0, x, H);
    for (let y = 0; y < H; y += 50 * s) line(0, y, W, y);
  }
  ctx.restore();
}

function arrowHead(ctx, x1, y1, x2, y2, size) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  ctx.beginPath(); ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - size * Math.cos(a - 0.45), y2 - size * Math.sin(a - 0.45));
  ctx.lineTo(x2 - size * Math.cos(a + 0.45), y2 - size * Math.sin(a + 0.45));
  ctx.closePath(); ctx.fill();
}

function drawShapes(ctx, W, H, shapes, field) {
  const s = W / BW, r = 17 * s;
  const ink = field === 'blank' ? '#1d2433' : '#ffffff';
  const passInk = field === 'blank' ? '#e67e22' : '#ffe14d';
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const sh of shapes) {
    ctx.setLineDash([]);
    switch (sh.t) {
      case 'a': case 'b': case 'gk': {
        const x = sh.x * W, y = sh.y * H;
        ctx.fillStyle = sh.t === 'a' ? '#e74c3c' : sh.t === 'b' ? '#1e6fd9' : '#f5c518';
        ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 4 * s;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0; ctx.lineWidth = 2.5 * s; ctx.strokeStyle = '#fff'; ctx.stroke();
        ctx.fillStyle = sh.t === 'gk' ? '#222' : '#fff';
        ctx.font = `bold ${15 * s}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(sh.n ?? '', x, y + 1 * s);
        break;
      }
      case 'cone': {
        const x = sh.x * W, y = sh.y * H, c = 12 * s;
        ctx.fillStyle = '#ff8c1a'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5 * s;
        ctx.beginPath(); ctx.moveTo(x, y - c); ctx.lineTo(x + c * 0.9, y + c * 0.7); ctx.lineTo(x - c * 0.9, y + c * 0.7); ctx.closePath(); ctx.fill(); ctx.stroke();
        break;
      }
      case 'ball': {
        const x = sh.x * W, y = sh.y * H;
        ctx.fillStyle = '#fff'; ctx.strokeStyle = '#222'; ctx.lineWidth = 1.5 * s;
        ctx.beginPath(); ctx.arc(x, y, 9 * s, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(x, y, 3.5 * s, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'text': {
        ctx.font = `bold ${20 * s}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 4 * s; ctx.strokeStyle = field === 'blank' ? '#fff' : 'rgba(0,0,0,.55)';
        ctx.strokeText(sh.s, sh.x * W, sh.y * H); ctx.fillStyle = ink; ctx.fillText(sh.s, sh.x * W, sh.y * H);
        break;
      }
      case 'zone': {
        const x = Math.min(sh.x1, sh.x2) * W, y = Math.min(sh.y1, sh.y2) * H, w = Math.abs(sh.x2 - sh.x1) * W, h = Math.abs(sh.y2 - sh.y1) * H;
        ctx.fillStyle = field === 'blank' ? 'rgba(37,71,208,.1)' : 'rgba(255,255,255,.16)'; ctx.fillRect(x, y, w, h);
        ctx.setLineDash([8 * s, 6 * s]); ctx.lineWidth = 2 * s; ctx.strokeStyle = ink; ctx.strokeRect(x, y, w, h);
        break;
      }
      case 'pen': {
        ctx.strokeStyle = ink; ctx.lineWidth = 3 * s; ctx.beginPath();
        sh.pts.forEach(([px, py], i) => (i ? ctx.lineTo(px * W, py * H) : ctx.moveTo(px * W, py * H)));
        ctx.stroke(); break;
      }
      case 'run': case 'pass': case 'dribble': {
        const x1 = sh.x1 * W, y1 = sh.y1 * H, x2 = sh.x2 * W, y2 = sh.y2 * H;
        const color = sh.t === 'pass' ? passInk : ink, hs = 14 * s;
        ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 3 * s;
        const len = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / len, uy = (y2 - y1) / len;
        const ex = x2 - ux * hs * 0.8, ey = y2 - uy * hs * 0.8;
        ctx.beginPath();
        if (sh.t === 'dribble') {
          const L = len - hs * 0.8, steps = Math.max(10, Math.round(L / 3));
          for (let i = 0; i <= steps; i++) {
            const t = (i / steps) * L, off = Math.sin(t / (7 * s)) * 5 * s * Math.min(1, (L - t) / (10 * s));
            const px = x1 + ux * t - uy * off, py = y1 + uy * t + ux * off;
            i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
          }
        } else {
          if (sh.t === 'pass') ctx.setLineDash([12 * s, 8 * s]);
          ctx.moveTo(x1, y1); ctx.lineTo(ex, ey);
        }
        ctx.stroke(); ctx.setLineDash([]);
        arrowHead(ctx, x1, y1, x2, y2, hs);
        break;
      }
    }
  }
  ctx.restore();
}

function renderDiagram(canvas, drill) {
  const ctx = canvas.getContext('2d');
  drawField(ctx, canvas.width, canvas.height, drill?.field || 'blank');
  if (drill) drawShapes(ctx, canvas.width, canvas.height, drill.shapes || [], drill.field);
  if (!drill || !(drill.shapes || []).length) {
    ctx.save(); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, canvas.height - 34 * canvas.width / 680, canvas.width, 34 * canvas.width / 680);
    ctx.fillStyle = '#fff'; ctx.font = `600 ${15 * canvas.width / 680}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(drill ? 'Click to draw this drill' : 'No drills yet', canvas.width / 2, canvas.height - 17 * canvas.width / 680); ctx.restore();
  }
}

function openBoard(team, drill, onSave) {
  let shapes = clone(drill.shapes || []);
  let field = drill.field || defaultField(team.sport);
  let tool = 'a', drag = null;
  const hist = [];
  const root = $('#modal-root');
  root.innerHTML = `<div class="board-overlay"><div class="board">
    <div class="board-bar">${TOOLS.map(([k, l]) => `<button type="button" class="tool${k === tool ? ' on' : ''}" data-tool="${k}">${l}</button>`).join('')}
      <span class="sep"></span><select id="bfield">${Object.entries(FIELDS).map(([k, l]) => `<option value="${k}"${k === field ? ' selected' : ''}>${l}</option>`).join('')}</select>
      <button type="button" class="tool" data-cmd="undo">↶ Undo</button><button type="button" class="tool" data-cmd="clear">🗑 Clear</button></div>
    <canvas width="${BW}" height="${BH}"></canvas>
    <div class="board-foot"><span class="muted small" id="bhint"></span><span class="spacer"></span>
      <button type="button" class="secondary" data-cmd="cancel">Cancel</button><button type="button" data-cmd="save">Save drawing</button></div>
  </div></div>`;
  const cv = $('canvas', root), ctx = cv.getContext('2d');
  const hints = {
    move: 'Drag any player, cone, arrow or zone to move it.', erase: 'Click an item to remove it.', pen: 'Drag to draw freely.',
    run: 'Drag from start to end to draw a run (solid arrow).', pass: 'Drag to draw a pass (dashed arrow).', dribble: 'Drag to draw a dribble (wavy arrow).',
    zone: 'Drag to mark an area / grid.', text: 'Click where the label should go.',
  };
  const setHint = () => ($('#bhint').textContent = hints[tool] || 'Click on the field to place. Players are numbered automatically.');
  const redraw = preview => { drawField(ctx, BW, BH, field); drawShapes(ctx, BW, BH, preview ? [...shapes, preview] : shapes, field); };
  const pos = e => { const r = cv.getBoundingClientRect(); return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) }; };
  const push = () => { hist.push(JSON.stringify(shapes)); if (hist.length > 80) hist.shift(); };
  const segDist = (p, x1, y1, x2, y2) => {
    const px = p.x * BW, py = p.y * BH, ax = x1 * BW, ay = y1 * BH, bx = x2 * BW, by = y2 * BH;
    const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L));
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  };
  const hit = p => {
    for (let i = shapes.length - 1; i >= 0; i--) {
      const sh = shapes[i];
      if ('x' in sh && Math.hypot((sh.x - p.x) * BW, (sh.y - p.y) * BH) < 22) return i;
      if (sh.t === 'zone') {
        const inX = p.x >= Math.min(sh.x1, sh.x2) && p.x <= Math.max(sh.x1, sh.x2), inY = p.y >= Math.min(sh.y1, sh.y2) && p.y <= Math.max(sh.y1, sh.y2);
        if (inX && inY) return i;
      } else if ('x1' in sh && segDist(p, sh.x1, sh.y1, sh.x2, sh.y2) < 12) return i;
      if (sh.t === 'pen' && sh.pts.some(([x, y]) => Math.hypot((x - p.x) * BW, (y - p.y) * BH) < 12)) return i;
    }
    return -1;
  };
  const moveShape = (sh, dx, dy) => {
    if ('x' in sh) { sh.x += dx; sh.y += dy; }
    if ('x1' in sh) { sh.x1 += dx; sh.y1 += dy; sh.x2 += dx; sh.y2 += dy; }
    if (sh.pts) sh.pts = sh.pts.map(([x, y]) => [x + dx, y + dy]);
  };
  const nextNum = t => { const used = shapes.filter(s => s.t === t).map(s => +s.n || 0); let n = 1; while (used.includes(n)) n++; return n; };

  cv.addEventListener('pointerdown', e => {
    e.preventDefault();
    const p = pos(e);
    cv.setPointerCapture(e.pointerId);
    if (POINT_TOOLS.includes(tool)) {
      const sh = { t: tool, x: p.x, y: p.y };
      if (tool === 'a' || tool === 'b') sh.n = nextNum(tool);
      if (tool === 'gk') sh.n = 1;
      if (tool === 'text') { const s = prompt('Label text:'); if (!s) return; sh.s = s; }
      push(); shapes.push(sh); redraw();
    } else if (LINE_TOOLS.includes(tool)) drag = { kind: 'line', x1: p.x, y1: p.y };
    else if (tool === 'pen') drag = { kind: 'pen', pts: [[p.x, p.y]] };
    else if (tool === 'move') { const i = hit(p); if (i >= 0) { push(); drag = { kind: 'move', i, last: p }; } }
    else if (tool === 'erase') { const i = hit(p); if (i >= 0) { push(); shapes.splice(i, 1); redraw(); } }
  });
  cv.addEventListener('pointermove', e => {
    if (!drag) { if (tool === 'move' || tool === 'erase') cv.style.cursor = hit(pos(e)) >= 0 ? 'pointer' : 'default'; return; }
    const p = pos(e);
    if (drag.kind === 'line') redraw({ t: tool, x1: drag.x1, y1: drag.y1, x2: p.x, y2: p.y });
    else if (drag.kind === 'pen') { drag.pts.push([p.x, p.y]); redraw({ t: 'pen', pts: drag.pts }); }
    else if (drag.kind === 'move') { moveShape(shapes[drag.i], p.x - drag.last.x, p.y - drag.last.y); drag.last = p; redraw(); }
  });
  const end = e => {
    if (!drag) return;
    const p = pos(e);
    if (drag.kind === 'line' && Math.hypot((p.x - drag.x1) * BW, (p.y - drag.y1) * BH) > 12) { push(); shapes.push({ t: tool, x1: drag.x1, y1: drag.y1, x2: p.x, y2: p.y }); }
    if (drag.kind === 'pen' && drag.pts.length > 2) { push(); shapes.push({ t: 'pen', pts: drag.pts.filter((_, i) => i % 2 === 0 || i === drag.pts.length - 1) }); }
    drag = null; redraw();
  };
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', () => { drag = null; redraw(); });

  $('.board-bar', root).addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.tool) { tool = b.dataset.tool; $$('[data-tool]', root).forEach(x => x.classList.toggle('on', x === b)); cv.style.cursor = (tool === 'move' || tool === 'erase') ? 'default' : 'crosshair'; setHint(); }
    if (b.dataset.cmd === 'undo' && hist.length) { shapes = JSON.parse(hist.pop()); redraw(); }
    if (b.dataset.cmd === 'clear' && shapes.length && confirm('Clear the whole drawing?')) { push(); shapes = []; redraw(); }
  });
  $('#bfield').addEventListener('change', e => { field = e.target.value; redraw(); });
  $('.board-foot', root).addEventListener('click', e => {
    const c = e.target.closest('button')?.dataset.cmd;
    if (c === 'cancel') closeModal();
    if (c === 'save') { onSave(shapes, field); closeModal(); }
  });
  const keys = e => {
    if (!document.body.contains(cv)) return document.removeEventListener('keydown', keys);
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && hist.length) { e.preventDefault(); shapes = JSON.parse(hist.pop()); redraw(); }
  };
  document.addEventListener('keydown', keys);
  setHint(); redraw();
}

/* =====================================================================
   ROUTER & EVENTS
   ===================================================================== */
function render() {
  const [route, a, b, c] = location.hash.replace(/^#\/?/, '').split('/');
  const app = $('#app');
  let section = null; cur = null;
  if (route === 'kids' || route === 'adults') { section = route; app.innerHTML = viewSection(route); }
  else if (route === 'team') {
    const team = getTeam(a);
    if (!team) { location.hash = '#/'; return; }
    cur = team; section = team.section;
    app.innerHTML = b === 'practice' ? viewPractice(team, c) : viewTeam(team, b || 'week');
  } else app.innerHTML = viewHome();
  document.body.className = 'theme-' + (section || 'home');
  $$('[data-nav]').forEach(n => n.classList.toggle('active', n.dataset.nav === section));
  $$('canvas[data-thumb]').forEach(cv => {
    const [pid, did] = cv.dataset.thumb.split('|');
    const p = cur?.practices.find(x => x.id === pid);
    renderDiagram(cv, p?.drills.find(d => d.id === did));
  });
}
let lastRoute = '';
window.addEventListener('hashchange', () => {
  const r = location.hash.split('/').slice(0, 3).join('/');
  if (r !== lastRoute) window.scrollTo(0, 0);
  lastRoute = r; closeModal(); render();
});

const currentPractice = () => { const [, , , b, c] = location.hash.split('/'); return b === 'practice' ? cur?.practices.find(p => p.id === c) : null; };

const ACTIONS = {
  'new-team': el => teamModal(el.dataset.section),
  'edit-team': () => teamModal(cur.section, cur),
  'delete-team': () => {
    if (!confirm(`Delete "${cur.name}" and all its schedules, programs and practices? This cannot be undone.`)) return;
    const sec = cur.section; state.teams = state.teams.filter(t => t !== cur); save(); location.hash = '#/' + sec;
  },
  print: () => window.print(),
  export: () => {
    const blob = new Blob([JSON.stringify(state, null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `sports-draw-backup-${iso(today())}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  },
  // weekly
  'week-nav': el => { ui.week = iso(addDays(parseISO(ui.week), +el.dataset.d)); render(); },
  'week-today': () => { ui.week = iso(startOfWeek(today())); render(); },
  'goto-week': (el, e) => { e.stopPropagation(); ui.week = el.dataset.week; location.hash = `#/team/${cur.id}/week`; },
  'add-session': el => sessionModal(cur, null, el.dataset.day != null ? +el.dataset.day : 0),
  'edit-session': el => sessionModal(cur, (cur.weeks[ui.week] || []).find(s => s.id === el.dataset.id)),
  'copy-week': () => {
    const prev = cur.weeks[iso(addDays(parseISO(ui.week), -7))] || [];
    if (!prev.length) return toast('The previous week has no sessions to copy.', true);
    const now = cur.weeks[ui.week] || [];
    if (now.length && !confirm('Replace this week\'s sessions with a copy of the previous week?')) return;
    cur.weeks[ui.week] = prev.map(s => ({ ...s, id: uid() })); save(); render(); toast(`Copied ${prev.length} sessions`);
  },
  // monthly
  'month-nav': el => { const [y, m] = ui.month.split('-').map(Number); const d = new Date(y, m - 1 + +el.dataset.d, 1); ui.month = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; render(); },
  'month-today': () => { const t = today(); ui.month = `${t.getFullYear()}-${pad(t.getMonth() + 1)}`; render(); },
  'add-event': el => eventModal(cur, null, el.dataset.date),
  'edit-event': (el, e) => { e.stopPropagation(); eventModal(cur, cur.events.find(x => x.id === el.dataset.id)); },
  // yearly
  'season-nav': el => { ui.season += +el.dataset.d; render(); },
  'program-create': el => { cur.programs[ui.season] = buildProgram(cur, !!el.dataset.blank); save(); render(); },
  'program-template': () => { if (confirm('Replace this season\'s program with the age-appropriate template?')) { cur.programs[ui.season] = buildProgram(cur); save(); render(); } },
  // practices
  'new-practice': () => {
    const p = { id: uid(), title: 'New practice', date: iso(today()), location: cur.venue || '', objective: '', equipment: '', drills: [] };
    cur.practices.push(p); save(); location.hash = `#/team/${cur.id}/practice/${p.id}`;
  },
  'open-practice': (el, e) => { e.stopPropagation(); location.hash = `#/team/${cur.id}/practice/${el.dataset.pid}`; },
  'back-practices': () => (location.hash = `#/team/${cur.id}/practices`),
  'dup-practice': (el, e) => {
    e.stopPropagation(); const p = cur.practices.find(x => x.id === el.dataset.pid);
    const c = clone(p); c.id = uid(); c.title += ' (copy)'; c.drills.forEach(d => (d.id = uid())); cur.practices.push(c); save(); render();
  },
  'del-practice': (el, e) => {
    e.stopPropagation(); if (!confirm('Delete this practice plan?')) return;
    cur.practices = cur.practices.filter(x => x.id !== el.dataset.pid); save(); render();
  },
  'drill-add': el => {
    const p = currentPractice();
    p.drills.push({ id: uid(), name: el.dataset.name || '', minutes: +(el.dataset.min || 15), intensity: el.dataset.int || 'Medium', description: '', shapes: [], field: defaultField(cur.sport) });
    save(); render();
    setTimeout(() => $$('.drill').pop()?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
  },
  'drill-move': el => {
    const p = currentPractice(); const i = p.drills.findIndex(d => d.id === el.dataset.did); const j = i + +el.dataset.d;
    if (j < 0 || j >= p.drills.length) return; [p.drills[i], p.drills[j]] = [p.drills[j], p.drills[i]]; save(); render();
  },
  'drill-del': el => { if (!confirm('Remove this drill?')) return; const p = currentPractice(); p.drills = p.drills.filter(d => d.id !== el.dataset.did); save(); render(); },
  'draw-drill': el => {
    const p = currentPractice(); const d = p.drills.find(x => x.id === el.dataset.did);
    openBoard(cur, d, (shapes, field) => { d.shapes = shapes; d.field = field; save(); render(); });
  },
  // files
  upload: () => {
    const f = $('#up-file').files[0];
    if (!f) return toast('Choose a file first.', true);
    if (f.size > MAX_FILE) return toast('File is larger than 2 MB. Please compress it or split it.', true);
    const reader = new FileReader();
    reader.onload = () => {
      cur.files.push({ id: uid(), name: f.name, type: f.type, size: f.size, category: $('#up-cat').value, note: $('#up-note').value, dataUrl: reader.result, added: Date.now() });
      if (!save()) { cur.files.pop(); return; }
      toast('File uploaded'); render();
    };
    reader.readAsDataURL(f);
  },
  'open-file': async el => {
    const f = cur.files.find(x => x.id === el.dataset.id);
    const blob = await (await fetch(f.dataUrl)).blob();
    window.open(URL.createObjectURL(blob), '_blank');
  },
  'del-file': el => { if (!confirm('Delete this file?')) return; cur.files = cur.files.filter(x => x.id !== el.dataset.id); save(); render(); },
};

const INPUTS = {
  monthnote: el => { (cur.months[ui.month] ||= {})[el.dataset.k] = el.value; saveSoon(); },
  prog: el => { cur.programs[ui.season].months[+el.dataset.i][el.dataset.k] = el.value; saveSoon(); },
  pfield: el => { currentPractice()[el.dataset.k] = el.value; saveSoon(); },
  dfield: el => {
    const p = currentPractice(); const d = p.drills.find(x => x.id === el.dataset.did);
    d[el.dataset.k] = el.dataset.k === 'minutes' ? +el.value || 0 : el.value;
    if (el.dataset.k === 'minutes') $('#ptotal').textContent = practiceMinutes(p);
    saveSoon();
  },
};

const CHANGES = {
  phase: el => { cur.programs[ui.season].months[+el.dataset.i].phase = el.value; save(); render(); },
  startmonth: el => { cur.programs[ui.season].startMonth = +el.value; save(); render(); },
  import: el => {
    const f = el.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const data = JSON.parse(r.result);
        if (!Array.isArray(data.teams)) throw new Error('bad file');
        if (!confirm(`Restore backup with ${data.teams.length} team(s)? This replaces the data currently in this browser.`)) return;
        state = data; save(); render(); toast('Backup restored');
      } catch (e) { toast('This is not a valid Sports Draw backup file.', true); }
      el.value = '';
    };
    r.readAsText(f);
  },
};

document.addEventListener('click', e => {
  const el = e.target.closest('[data-action]');
  if (!el || el.disabled || !ACTIONS[el.dataset.action]) return;
  e.preventDefault();
  ACTIONS[el.dataset.action](el, e);
});
document.addEventListener('input', e => { const k = e.target.dataset?.input; if (k && INPUTS[k]) INPUTS[k](e.target); });
document.addEventListener('change', e => { const k = e.target.dataset?.change; if (k && CHANGES[k]) CHANGES[k](e.target); });

render();
