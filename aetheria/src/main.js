// Browser shell: input, HUD, menus and saving.
import { WORLD, REGIONS, islandAt, distance } from './world.js';
import { CORES, FIGHTERS, STATS } from './data.js';
import { newProfile, derived, xpToNext, spendPoint, buyCore } from './combat.js';
import { createGame, update, attack, dash, useSkill, startQuest } from './game.js';
import { draw, drawMap, NPCS } from './render.js';
import { drawFighter } from './art.js';
import './style.css';

const SAVE = 'aetheria-save-v1';
const $ = s => document.querySelector(s);
const canvas = $('#world'), ctx = canvas.getContext('2d');
const mini = $('#minimap'), miniCtx = mini.getContext('2d');
const view = { width: innerWidth, height: innerHeight, zoom: 1, camera: { x: 0, y: 0 } };
const keys = new Set(), touch = { x: 0, y: 0 };
let game = null, last = 0, paused = true, toastTimer = 0, attackHeld = false, saveClock = 0;

function load() {
  try {
    const p = JSON.parse(localStorage.getItem(SAVE));
    return p && FIGHTERS[p.fighter] && CORES[p.core] ? { ...newProfile(p.fighter), ...p } : null;
  } catch { return null; }
}
function save() { try { if (game) localStorage.setItem(SAVE, JSON.stringify(game.profile)); } catch { /* storage unavailable */ } }

function notify(message) {
  const el = $('#toast'); el.textContent = message; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  view.width = innerWidth; view.height = innerHeight;
  view.zoom = Math.max(.55, Math.min(1, Math.min(innerWidth, innerHeight) / 620));
  canvas.width = Math.round(view.width * dpr); canvas.height = Math.round(view.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener('resize', resize);

function start(profile) {
  game = createGame(profile, { notify, changed: () => { save(); buildSkills(); } });
  view.camera.x = game.player.x - view.width / view.zoom / 2;
  view.camera.y = game.player.y - view.height / view.zoom / 2;
  closePanel(); buildSkills(); save();
  notify('Talk to the Quest Master to begin!');
}

// ---------- panels ----------
function openPanel(title, html) {
  paused = true; keys.clear(); attackHeld = false; releaseStick();
  $('#panelTitle').textContent = title; $('#panelBody').innerHTML = html; $('#panel').hidden = false;
}
function closePanel() { $('#panel').hidden = true; paused = false; }
$('#closePanel').onclick = () => { if (game) closePanel(); };

function chooseFighter() {
  openPanel('Choose your fighter', `<div class="cards">${Object.entries(FIGHTERS).map(([id, f]) =>
    `<button class="card" data-fighter="${id}"><canvas width="120" height="130" data-face="${id}"></canvas><b>${f.name}</b><small>${f.title}</small><small>HP ${f.hp} · SPD ${f.speed} · ATK ${f.melee}</small></button>`).join('')}</div>`);
  $('#closePanel').hidden = true;
  document.querySelectorAll('[data-face]').forEach(c => {
    const f = FIGHTERS[c.dataset.face];
    drawFighter(c.getContext('2d'), { x: 60, y: 96, t: 1, hair: f.hair, coat: f.coat, weapon: f.weapon, scale: 1.4 });
  });
  document.querySelectorAll('[data-fighter]').forEach(b => b.onclick = () => { $('#closePanel').hidden = false; start(newProfile(b.dataset.fighter)); });
}

function statsPanel() {
  const p = game.profile, d = derived(p);
  openPanel(`Lv ${p.level} ${FIGHTERS[p.fighter].name}`, `<p>Stat points: <b>${p.points}</b> · XP ${p.xp}/${xpToNext(p.level)}</p>
    ${Object.entries(STATS).map(([id, name]) => `<div class="row"><span>${name}<small>${p.stats[id]} points</small></span><button data-stat="${id}" ${p.points ? '' : 'disabled'}>+1</button></div>`).join('')}
    <p><small>HP ${Math.round(d.maxHp)} · Melee ${Math.round(d.melee)} · Core x${d.skillScale.toFixed(2)} · Essence ${d.maxEssence}</small></p>
    <button class="danger" id="reset">New game</button>`);
  document.querySelectorAll('[data-stat]').forEach(b => b.onclick = () => { spendPoint(p, b.dataset.stat); save(); statsPanel(); });
  $('#reset').onclick = e => {
    if (e.target.dataset.sure) { try { localStorage.removeItem(SAVE); } catch { /* ignore */ } game = null; chooseFighter(); }
    else { e.target.dataset.sure = 1; e.target.textContent = 'Tap again to erase progress'; }
  };
}

function corePanel(shop) {
  const p = game.profile;
  openPanel(shop ? 'Soul Core Dealer' : 'Your Soul Cores', `<p>Coins: <b>${p.coins}</b></p>${Object.entries(CORES).map(([id, c]) => {
    const owned = p.owned.includes(id), action = p.core === id ? 'Equipped' : owned ? 'Equip' : shop ? `${c.price} 🪙` : 'Visit dealer';
    const off = p.core === id || (!owned && (!shop || p.level < c.level || p.coins < c.price));
    return `<div class="row"><span><b style="color:${c.color}">${c.icon} ${c.name}</b><small>Lv ${c.level}+ · ${c.skills.map(s => s.name).join(', ')}</small></span><button data-core="${id}" ${off ? 'disabled' : ''}>${action}</button></div>`;
  }).join('')}`);
  document.querySelectorAll('[data-core]').forEach(b => b.onclick = () => {
    buyCore(p, b.dataset.core); game.player.cooldowns = [0, 0, 0]; save(); buildSkills(); corePanel(shop);
  });
}

function questPanel(npc) {
  const p = game.profile, island = WORLD.islands.find(i => i.id === npc.island), q = p.quest;
  openPanel(`${island.name} quest`, `<p>Defeat <b>5 ${REGIONS[npc.island].foe}</b> (Lv ${island.level}).</p>
    ${p.level < island.level ? `<p class="warn">Recommended level ${island.level}. You are ${p.level}.</p>` : ''}
    ${q && q.island === npc.island ? `<p>In progress: ${q.done}/${q.need}</p>` : '<button class="big" id="accept">Accept quest</button>'}`);
  const accept = $('#accept');
  if (accept) accept.onclick = () => { startQuest(game, npc.island); closePanel(); };
}

function mapPanel() {
  openPanel('World map', `<canvas id="bigmap" width="640" height="480"></canvas><p><small>Fast travel to a discovered island:</small></p>
    <div class="travel">${WORLD.islands.map((i, n) => `<button data-go="${n}" ${game.profile.seen.includes(i.id) ? '' : 'disabled'}>${i.name}</button>`).join('')}</div>`);
  drawMap($('#bigmap').getContext('2d'), game, 640, 480, true);
  document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => {
    const l = WORLD.landmarks[b.dataset.go]; Object.assign(game.player, { x: l.x, y: l.y + 90, invuln: 1.5 });
    view.camera.x = l.x - view.width / view.zoom / 2; view.camera.y = l.y - view.height / view.zoom / 2; closePanel();
  });
}

const nearbyNpc = () => NPCS.find(n => distance(game.player, n) < 110);
function interact() { const n = nearbyNpc(); if (n) n.type === 'dealer' ? corePanel(true) : questPanel(n); }

// ---------- HUD ----------
function buildSkills() {
  const core = CORES[game.profile.core];
  $('#skills').innerHTML = core.skills.map((s, i) => `<button class="skill" data-skill="${i}" style="--c:${core.color}"><span>${core.icon}</span><small>${s.name}</small><em></em></button>`).join('');
  document.querySelectorAll('[data-skill]').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); useSkill(game, Number(b.dataset.skill)); }));
}

function hud() {
  const p = game.player, pr = game.profile, d = derived(pr), island = islandAt(p.x, p.y), core = CORES[pr.core];
  $('#name').textContent = FIGHTERS[pr.fighter].name; $('#level').textContent = 'Lv ' + pr.level; $('#coins').textContent = '🪙 ' + pr.coins;
  $('#health').style.width = Math.max(0, p.hp / d.maxHp * 100) + '%';
  $('#energy').style.width = p.essence / d.maxEssence * 100 + '%';
  $('#xp').style.width = pr.xp / xpToNext(pr.level) * 100 + '%';
  $('#realmName').textContent = island?.name || 'Open Sea ⛵';
  const q = pr.quest;
  $('#objective').textContent = q ? `${REGIONS[q.island].foe}: ${q.done}/${q.need}` : 'Find a ❗ Quest Master';
  $('#statsBtn').classList.toggle('alert', pr.points > 0);
  document.querySelectorAll('[data-skill]').forEach(b => {
    const i = Number(b.dataset.skill), s = core.skills[i], locked = pr.level < s.level, cd = p.cooldowns[i];
    b.classList.toggle('off', locked || cd > 0 || p.essence < s.cost);
    b.querySelector('em').textContent = locked ? '🔒' + s.level : cd > 0 ? Math.ceil(cd) : '';
  });
  const npc = nearbyNpc(), talk = $('#talk');
  talk.hidden = !npc; if (npc) talk.textContent = npc.type === 'dealer' ? 'Shop Soul Cores' : 'Talk to Quest Master';
  drawMap(miniCtx, game, mini.width, mini.height, false);
}

// ---------- input ----------
const MOVE = { w: [0, -1], a: [-1, 0], s: [0, 1], d: [1, 0], arrowup: [0, -1], arrowleft: [-1, 0], arrowdown: [0, 1], arrowright: [1, 0] };
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === 'escape' && game) return closePanel();
  if (paused || !game) return;
  if (MOVE[k]) { e.preventDefault(); keys.add(k); }
  if (k === 'j' || k === ' ') { e.preventDefault(); attack(game); }
  if (k === 'shift' || k === 'k') dash(game);
  if (['1', '2', '3'].includes(k)) useSkill(game, Number(k) - 1);
  if (k === 'e') interact();
  if (k === 'm') mapPanel();
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => { keys.clear(); attackHeld = false; });
const stick = $('#stick'); let pointer = null;
function moveStick(e) {
  const r = stick.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2;
  const len = Math.hypot(dx, dy) || 1, m = Math.min(1, len / 40);
  touch.x = dx / len * m; touch.y = dy / len * m;
  stick.style.setProperty('--dx', touch.x * 30 + 'px'); stick.style.setProperty('--dy', touch.y * 30 + 'px');
}
function releaseStick() { pointer = null; touch.x = touch.y = 0; stick.style.setProperty('--dx', '0px'); stick.style.setProperty('--dy', '0px'); }
stick.addEventListener('pointerdown', e => { pointer = e.pointerId; stick.setPointerCapture(pointer); moveStick(e); });
stick.addEventListener('pointermove', e => { if (e.pointerId === pointer) moveStick(e); });
['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => stick.addEventListener(n, releaseStick));
$('#attack').addEventListener('pointerdown', e => { e.preventDefault(); attackHeld = true; });
['pointerup', 'pointercancel'].forEach(n => addEventListener(n, () => { attackHeld = false; }));
$('#dash').addEventListener('pointerdown', e => { e.preventDefault(); dash(game); });
$('#talk').onclick = interact;
$('#statsBtn').onclick = statsPanel;
$('#coreBtn').onclick = () => corePanel(false);
$('#mapBtn').onclick = mapPanel;

function frame(now) {
  const dt = Math.min(.04, (now - last) / 1000 || 0); last = now;
  if (game) {
    if (!paused) {
      if (attackHeld) attack(game);
      let x = touch.x, y = touch.y;
      for (const k of keys) if (MOVE[k]) { x += MOVE[k][0]; y += MOVE[k][1]; }
      update(game, { x, y }, dt);
      const c = view.camera, ease = Math.min(1, dt * 7);
      c.x += (game.player.x - view.width / view.zoom / 2 - c.x) * ease;
      c.y += (game.player.y - view.height / view.zoom / 2 - c.y) * ease;
      if ((saveClock += dt) > 5) { saveClock = 0; save(); }
    }
    draw(ctx, game, view); hud();
  }
  requestAnimationFrame(frame);
}

resize();
const saved = load();
saved ? start(saved) : chooseFighter();
requestAnimationFrame(frame);
