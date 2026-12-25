// Арх. физика — кино-забег: главная = кино. Вкладки: задачи с проверкой, тест 180 (каз/рус), формулы.
import * as THREE from 'three';
import { SCENES } from './scenes.js?v=3';
import { openFilm, galleryHTML } from './cine.js?v=3';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const tex = (f, big) => { try { return window.katex ? katex.renderToString(f, { displayMode:!!big, throwOnError:false }) : esc(f); } catch(e) { return esc(f); } };
const store = { get(k, d){ try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch(e) { return d; } }, set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch(e) {} } };
const FILMS = window.FILMS, LEVELS = window.LEVELS, TEST = window.TEST;
const SEEN = 'ap-seen', SOLVED = 'ap-solved', BEST = 'ap-best', WRONG = 'ap-wrong';
let view = 'cinema';

/* ---------- views ---------- */
function show(v){ view = v; document.querySelectorAll('section.view').forEach(s => s.classList.toggle('on', s.id === 'v-' + v)); $('nav').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  if (location.hash.slice(1) !== v) history.replaceState(null, '', v === 'cinema' ? location.pathname : '#' + v);
  if (v === 'cinema') drawCinema(); if (v === 'tasks') drawTasks(); if (v === 'test') drawTest(); if (v === 'formulas') drawFormulas(); hero.run(v === 'cinema'); scrollTo(0, 0); }
$('nav').onclick = e => { const b = e.target.closest('button'); if (b) show(b.dataset.v); };
$('brand').onclick = () => show('cinema');
addEventListener('hashchange', () => { const h = location.hash.slice(1); if (['tasks', 'test', 'formulas', 'cinema'].includes(h) && h !== view) show(h); });

function progress(){ const s = store.get(SEEN, {}), sv = store.get(SOLVED, {}), b = store.get(BEST, null), nT = LEVELS.reduce((a, l) => a + l.tasks.length, 0);
  $('prog').textContent = `фильмы ${FILMS.filter(f => s[f.id]).length}/${FILMS.length} · задачи ${Object.keys(sv).length}/${nT}${b != null ? ` · тест ${b}/30` : ''}`; }

/* ---------- 🎬 cinema ---------- */
const totalMin = () => Math.round(FILMS.reduce((a, f) => a + (f._dur || 140), 0) / 60);
function drawCinema(){ const s = store.get(SEEN, {});
  $('galS').innerHTML = galleryHTML(s, FILMS.filter(f => f.world === 'S'));
  $('galLH').innerHTML = galleryHTML(s, FILMS.filter(f => f.world !== 'S'));
  document.querySelectorAll('.cfilm i').forEach(i => { const f = FILMS.find(x => x.id === i.parentElement.dataset.film); if (f && f._dur) i.textContent = i.textContent.replace(/^[\d.]+ мин/, `${Math.round(f._dur / 6) / 10} мин`); });
  const next = FILMS.find(f => !s[f.id]) || FILMS[0]; $('resume').textContent = Object.keys(s).length ? `Продолжить: ${next.n} · ${next.title}` : `Начать с главы 01`; $('resume').dataset.id = next.id;
  $('stats').innerHTML = [[FILMS.length, 'фильмов с голосом'], [`≈ ${totalMin()}`, 'минут на весь курс'], [12, 'задач практики в кадре'], [180, 'вопросов теста, каз/рус']].map(([b, t]) => `<div><b>${b}</b><span>${t}</span></div>`).join('');
  progress(); }
document.addEventListener('click', e => { const b = e.target.closest('[data-film]'); if (b){ hero.run(false); openFilm(b.dataset.film); } });
$('playAll').onclick = () => { hero.run(false); openFilm(FILMS[0].id, { chain:true }); };
$('resume').onclick = () => { hero.run(false); openFilm($('resume').dataset.id, { chain:true }); };
addEventListener('cine-done', e => { const s = store.get(SEEN, {}); s[e.detail] = 1; store.set(SEEN, s); show('tasks'); const g = document.getElementById('tg-' + e.detail); g && g.scrollIntoView({ behavior:'smooth' }); });
// mark seen when a film reaches its end screen even if the user closes from there
let cineOpen = false;
setInterval(() => { const el = document.getElementById('cine'), P = window.__cine?.P;
  if (el && P?.d?.querySelector?.('.big .again')){ const s = store.get(SEEN, {}); if (!s[P.film.id]){ s[P.film.id] = 1; store.set(SEEN, s); } }
  if (el) cineOpen = true; else if (cineOpen){ cineOpen = false; if (view === 'cinema'){ hero.run(true); drawCinema(); } } }, 700);
// real durations from the voice files
Promise.all(FILMS.map(f => fetch(`vo/${f.id}.json`).then(r => r.ok ? r.json() : null).then(j => { if (j && j.times?.length) f._dur = j.times[j.times.length - 1][1] + 8; }).catch(() => {}))).then(() => view === 'cinema' && drawCinema());

/* hero: a live scene from the course, slowly orbiting; changes every 9 s */
const hero = (() => { const cv = $('heroCv'); let r = null, sc = null, on = false, raf = 0, t0 = performance.now(), idx = 0, built = 0;
  const LIST = [['wave', { f:300 }, 'продольная волна: сжатия и разрежения'], ['room', { V:900, a:.15 }, 'реверберация: лучи гаснут на каждой стене'], ['sum', { n:4, L1:66 }, '4 установки по 60 дБ = 66 дБ'], ['distance', { r:20, line:0, L1:90 }, 'точечный источник: −6 дБ на удвоение'], ['lamp', { h:2, x:1.5, I:400 }, 'E = I·cos α / r²'], ['heat', { di:10, li:.04, tn:-20 }, 'тепло через стену: R₀ = Rв + Σδ/λ + Rн']];
  try { r = new THREE.WebGLRenderer({ canvas:cv, antialias:true, alpha:false }); r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setClearColor(0x0a1016); r.toneMapping = THREE.ACESFilmicToneMapping; } catch(e) { r = null; }
  const build = () => { if (!r) return; if (sc) sc.scene.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose?.(); o.material?.dispose?.(); });
    const [name, prm, cap] = LIST[idx % LIST.length], o = SCENES[name](), p = {}; o.controls.forEach(c => p[c.id] = c.v); Object.assign(p, prm);
    o.scene.background = new THREE.Color(0x0a1016); o.scene.fog = new THREE.Fog(0x0a1016, 12, 34); o.scene.traverse(x => { if (x.isGridHelper) x.material.opacity = .5; });
    const tg = o.fit ? o.fit.c.clone() : new THREE.Vector3(), off = o.camera.position.clone().sub(tg), sph = new THREE.Spherical().setFromVector3(off);
    sc = { ...o, p, tg, sph, cap }; $('heroLive').innerHTML = `<b>в фильме:</b> ${esc(cap)}`; built = performance.now(); };
  const frame = now => { if (!on) return; raf = requestAnimationFrame(frame); const w = cv.clientWidth, h = cv.clientHeight; if (!w) return;
    if (cv.width !== Math.round(w * r.getPixelRatio())) r.setSize(w, h, false);
    if (now - built > 9000){ idx++; build(); }
    const t = (now - t0) / 1000, k = (now - built) / 9000; sc.update(t, 1/60, sc.p);
    const s = sc.sph, th = s.theta - .35 + k * .7, rr = s.radius * (1.02 - .1 * k); sc.camera.position.setFromSpherical(new THREE.Spherical(rr, s.phi, th)).add(sc.tg).add(new THREE.Vector3(-rr * .18, 0, 0)); sc.camera.lookAt(sc.tg.clone().add(new THREE.Vector3(-rr * .18, 0, 0)));
    sc.camera.aspect = w / h; sc.camera.updateProjectionMatrix(); r.render(sc.scene, sc.camera); };
  return { run(v){ if (!r) return; if (v && !on){ on = true; if (!sc) build(); raf = requestAnimationFrame(frame); } else if (!v){ on = false; cancelAnimationFrame(raf); } } };
})();

/* ---------- ✏️ tasks ---------- */
function numIn(str){ let s = String(str).trim().replace(/\s/g, '').replace(/−/g, '-').replace(/,/g, '.'); s = s.replace(/[×x*·]10\^?\(?([-+]?\d+)\)?/i, 'e$1').replace(/^10\^?([-+]?\d+)$/, '1e$1'); const v = parseFloat(s); return isFinite(v) ? v : NaN; }
function check(part, raw){ const x = numIn(raw); if (isNaN(x)) return [0, 'Введи число: 63 · 0,68 · 1e-6 · 10^-6']; const tol = part.tol || .02, rel = Math.abs(x - part.a) / Math.abs(part.a);
  if (rel <= tol) return [1, 'Верно! 🎉']; const r = Math.log10(Math.abs(x / part.a)); if (Math.abs(r - Math.round(r)) < .02 && Math.round(r)) return [0, `Цифры верные, но ошибка в 10^${Math.round(r)} — проверь единицы`];
  return [0, rel < .1 ? 'Очень близко — проверь округление' : 'Пока не то. Открой подсказку']; }
function drawTasks(){ const sv = store.get(SOLVED, {});
  $('tasks').innerHTML = LEVELS.map(L => { const f = FILMS.find(x => x.id === L.id); return `<div class="tgrp" id="tg-${L.id}"><h3>${esc(f ? f.n + ' · ' : '')}${esc(L.name)}</h3>${f ? `<button data-film="${f.id}">▶ фильм</button>` : ''}</div>
    <div class="tasks">${L.tasks.map((t, i) => { const id = `${L.id}:${i}`; return `<div class="task${t.exam ? ' exam' : ''}" data-id="${id}"><div class="src">${t.exam ? '★ ' : ''}${esc(t.src)}${sv[id] ? ' · ✓ решено' : ''}</div><p>${esc(t.t)}</p>
      ${t.parts.map((p, j) => `<div class="row"><label for="in-${L.id}-${i}-${j}">${esc(p.q)}</label><input id="in-${L.id}-${i}-${j}" inputmode="decimal" placeholder="ответ${p.u ? ', ' + esc(p.u) : ''}" data-j="${j}"><button class="go" data-j="${j}">✓</button></div><div class="res" data-r="${j}"></div>`).join('')}
      <div class="acts"><button data-a="hint">💡 Подсказка</button><button data-a="sol">📖 Решение</button></div><div class="hs"></div></div>`; }).join('')}</div>`; }).join('');
  progress(); }
$('tasks').addEventListener('click', e => { const card = e.target.closest('.task'); if (!card) return; const [lv, n] = card.dataset.id.split(':'), t = LEVELS.find(l => l.id === lv).tasks[+n];
  const go = e.target.closest('button.go'), a = e.target.closest('[data-a]')?.dataset.a, hs = card.querySelector('.hs');
  if (go){ const j = +go.dataset.j, [ok, m] = check(t.parts[j], card.querySelector(`input[data-j="${j}"]`).value), r = card.querySelector(`[data-r="${j}"]`); r.className = 'res ' + (ok ? 'ok' : 'no'); r.textContent = m;
    if (ok && [...card.querySelectorAll('.res')].every(x => x.classList.contains('ok'))){ const sv = store.get(SOLVED, {}); sv[card.dataset.id] = 1; store.set(SOLVED, sv); progress(); } }
  if (a === 'hint'){ const k = hs.querySelectorAll('.hint').length; if (k < (t.hints || []).length) hs.insertAdjacentHTML('beforeend', `<div class="hint">💡 ${esc(t.hints[k])}</div>`); }
  if (a === 'sol' && !hs.querySelector('.sol')) hs.insertAdjacentHTML('beforeend', `<div class="sol">📖 ${esc(t.sol)}</div>`); });
$('tasks').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input[data-j]')) e.target.parentElement.querySelector('button.go').click(); });

/* ---------- 📝 test ---------- */
const T = { mode:'exam', lang:store.get('ap-lang', 'both'), list:[], i:0, ans:[], t0:0, timer:0, done:false };
const MODES = [['exam', 'Экзамен: 30 за 45 мин'], ['S', 'Акустика (23)'], ['L', 'Свет (92)'], ['H', 'Тепло и климат (65)'], ['all', 'Все 180 по порядку'], ['wrong', 'Мои ошибки'], ['cards', 'Формулы-картинки (31)']];
const shuffle = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--){ const j = Math.random() * (i + 1) | 0; [b[i], b[j]] = [b[j], b[i]]; } return b; };
function startTest(mode){ T.mode = mode; T.i = 0; T.ans = []; T.done = false; clearInterval(T.timer);
  const mcq = TEST.filter(q => !q.card && q.o.length === 4), wrong = store.get(WRONG, []);
  T.list = mode === 'exam' ? shuffle(mcq).slice(0, 30) : mode === 'all' ? TEST.filter(q => !q.card) : mode === 'wrong' ? mcq.filter(q => wrong.includes(q.n)) : mode === 'cards' ? TEST.filter(q => q.card !== undefined) : mcq.filter(q => q.th === mode);
  T.list = T.list.map(q => ({ q, order:shuffle([0, 1, 2, 3].slice(0, q.o.length)) }));
  if (mode === 'exam'){ T.t0 = Date.now(); T.timer = setInterval(() => { const el = document.querySelector('.tmr'); if (!el) return; const left = 45*60 - (Date.now() - T.t0) / 1000; if (left <= 0){ finish(); return; } el.textContent = `⏱ ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`; }, 1000); }
  drawTest(); }
function drawTest(){
  $('modes').innerHTML = MODES.map(([k, s]) => `<button data-m="${k}" class="${T.mode === k ? 'on' : ''}">${esc(s)}</button>`).join('');
  $('langs').innerHTML = [['both', 'каз + рус'], ['ru', 'рус'], ['kz', 'қаз']].map(([k, s]) => `<button data-l="${k}" class="${T.lang === k ? 'on' : ''}" style="min-height:36px;font-size:14px">${s}</button>`).join('');
  if (!T.list.length && T.mode !== 'wrong'){ startTest(T.mode); return; }
  if (!T.list.length){ $('test').innerHTML = `<div class="qbox"><h3>Ошибок пока нет</h3><p>Реши экзамен или тему — неверные ответы соберутся здесь.</p></div>`; return; }
  if (T.done) return result();
  const it = T.list[T.i], q = it.q, a = T.ans[T.i], L = T.lang;
  const txt = (o) => L === 'kz' ? esc(o.kz) : L === 'ru' ? esc(o.ru) : esc(o.ru) + (o.kz && o.kz !== o.ru ? `<small>${esc(o.kz)}</small>` : '');
  const dots = `<div class="dots">${T.list.map((x, k) => `<i class="${T.ans[k] == null ? '' : T.ans[k] === 0 ? 'ok' : 'no'}${k === T.i ? ' cur' : ''}"></i>`).join('')}</div>`;
  let body;
  if (T.mode === 'cards'){ body = `<div class="fcard">${q.card ? esc(q.card) : '— в исходном файле формула не читается: смотри вариант A в бумажном билете'}</div>${q.note ? `<div class="note">${esc(q.note)}</div>` : ''}`; }
  else body = it.order.map(k => `<button class="op${a != null ? (k === 0 ? ' ok' : k === a ? ' bad' : '') : ''}" data-k="${k}">${txt(q.o[k])}</button>`).join('') + (a != null && q.note ? `<div class="note">⚠ ${esc(q.note)}</div>` : '');
  $('test').innerHTML = `<div class="qbox"><div class="qmeta"><span>№${q.n} в билете</span><span>${T.i + 1} / ${T.list.length}</span>${T.mode === 'exam' ? '<span class="tmr">⏱ 45:00</span>' : ''}<span>${{ S:'акустика', L:'свет', H:'тепло и климат' }[q.th]}</span></div>
    <h3>${L === 'kz' ? esc(q.kz) : esc(q.ru)}</h3>${L === 'both' && q.kz !== q.ru ? `<div class="kz">${esc(q.kz)}</div>` : ''}${body}
    <div class="qnav"><button data-n="-1" class="ghost">← Назад</button><button data-n="1" class="go">${T.i === T.list.length - 1 ? (T.mode === 'cards' ? 'Сначала' : 'Итог') : 'Дальше →'}</button>${T.mode === 'exam' ? '<button data-n="end" class="ghost">Сдать</button>' : ''}</div>${dots}</div>`;
  if (window.katex === undefined) setTimeout(() => {}, 0); }
function finish(){ clearInterval(T.timer); T.done = true; const ok = T.ans.filter(x => x === 0).length; if (T.mode === 'exam'){ const b = store.get(BEST, null); if (b == null || ok > b) store.set(BEST, ok); } progress(); result(); }
function result(){ const ok = T.ans.filter(x => x === 0).length, n = T.list.length, g = T.mode === 'exam' ? (ok >= 27 ? 'отлично' : ok >= 21 ? 'хорошо' : ok >= 15 ? 'удовлетворительно' : 'неудовлетворительно') : '';
  const bad = T.list.filter((x, k) => T.ans[k] != null && T.ans[k] !== 0);
  $('test').innerHTML = `<div class="qbox"><div class="score">${ok} / ${n}</div><p>${g ? `Оценка: <b>${g}</b>. ` : ''}${bad.length ? `Ошибки сохранены в «Мои ошибки».` : 'Без ошибок!'}</p>
    ${bad.map(x => `<div class="op ok" style="cursor:default"><b>№${x.q.n}.</b> ${esc(x.q.ru)}<small>✓ ${esc(x.q.o[0].ru)}</small>${x.q.note ? `<small>⚠ ${esc(x.q.note)}</small>` : ''}</div>`).join('')}
    <div class="qnav"><button class="go" data-m="${T.mode}">Ещё раз</button><button class="ghost" data-film="${({ S:'s3', L:'l1', H:'h1' })[bad[0]?.q.th] || 's1'}">▶ Посмотреть фильм по теме</button></div></div>`; }
$('modes').onclick = e => { const b = e.target.closest('[data-m]'); if (b) startTest(b.dataset.m); };
$('langs').onclick = e => { const b = e.target.closest('[data-l]'); if (b){ T.lang = b.dataset.l; store.set('ap-lang', T.lang); drawTest(); } };
$('test').addEventListener('click', e => { const op = e.target.closest('.op[data-k]'), nv = e.target.closest('[data-n]'), m = e.target.closest('[data-m]');
  if (m) return startTest(m.dataset.m);
  if (op && T.ans[T.i] == null){ const k = +op.dataset.k; T.ans[T.i] = k; const w = new Set(store.get(WRONG, [])), n = T.list[T.i].q.n; k === 0 ? w.delete(n) : w.add(n); store.set(WRONG, [...w]); drawTest(); return; }
  if (nv){ if (nv.dataset.n === 'end') return finish(); const d = +nv.dataset.n; if (d > 0 && T.i === T.list.length - 1){ if (T.mode === 'cards'){ T.i = 0; return drawTest(); } return finish(); } T.i = Math.max(0, Math.min(T.list.length - 1, T.i + d)); drawTest(); } });
addEventListener('keydown', e => { if (view !== 'test' || document.getElementById('cine') || e.target.closest('input')) return; if (e.key === 'ArrowRight') document.querySelector('#test [data-n="1"]')?.click(); if (e.key === 'ArrowLeft') document.querySelector('#test [data-n="-1"]')?.click(); if (/^[1-4]$/.test(e.key)) document.querySelectorAll('#test .op[data-k]')[+e.key - 1]?.click(); });

/* ---------- ∑ formulas ---------- */
function drawFormulas(){ const go = () => { $('flist').innerHTML = window.FLIST.map(G => `<div class="fg"><h3>${esc(G.g)}</h3>${G.items.map(([f, s]) => `<div>${tex(f)}<small>${esc(s)}</small></div>`).join('')}</div>`).join(''); };
  window.katex ? go() : setTimeout(drawFormulas, 300);
  const D = [[0, 3], [1, 2.7], [2, 2.2], [3, 1.8], [4, 1.4], [5, 1.2], [6, .9], [7, .8], [8, .7], [12, .3]];
  $('dl').innerHTML = `<table><tr><th>L₁ − L₂, дБ</th>${D.map(d => `<td>${d[0]}</td>`).join('')}</tr><tr><th>δL, дБ</th>${D.map(d => `<td>${String(d[1]).replace('.', ',')}</td>`).join('')}</tr></table>`;
  const N = [1, 2, 3, 4, 5, 6, 7, 8, 10]; $('lgn').innerHTML = `<table><tr><th>n</th>${N.map(n => `<td>${n}</td>`).join('')}</tr><tr><th>10·lg n, дБ</th>${N.map(n => `<td>${String(Math.round(10*Math.log10(n)*10)/10).replace('.', ',')}</td>`).join('')}</tr></table>`; }

/* ---------- boot ---------- */
{ const h = location.hash.slice(1); show(['tasks', 'test', 'formulas'].includes(h) ? h : 'cinema'); }
