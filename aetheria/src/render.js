import { WORLD, REGIONS } from './world.js';
import { CORES, FIGHTERS } from './data.js';
import { drawFighter, drawBoat } from './art.js';

const TAU = Math.PI * 2;
const DECOR = { coast: '#2f9e6b', forest: '#1f6b3a', volcanic: '#3b2a2a', ice: '#dff6ff', mystic: '#d8b4fe', ruins: '#9fb8b0' };

function circle(ctx, x, y, r, fill) { ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
function label(ctx, text, x, y, size, color = '#fff') {
  ctx.font = `800 ${size}px system-ui`; ctx.textAlign = 'center';
  ctx.lineWidth = 4; ctx.strokeStyle = '#140f26'; ctx.strokeText(text, x, y);
  ctx.fillStyle = color; ctx.fillText(text, x, y);
}

function drawIsland(ctx, island, seeThrough) {
  const { x, y, rx, ry } = island;
  if (!seeThrough(x, y, Math.max(rx, ry) + 80)) return;
  const oval = (grow, fill, dy = 0) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.ellipse(x, y + dy, rx + grow, ry + grow, 0, 0, TAU); ctx.fill(); };
  oval(45, '#3fb6c955'); oval(8, '#163a4a', 26); oval(0, '#e8d29a'); oval(-55, island.color);
  for (let i = 0; i < 120; i++) {
    const a = i * 2.399, r = Math.sqrt((i + .5) / 120) * .88, px = x + Math.cos(a) * rx * r, py = y + Math.sin(a) * ry * r;
    if (!seeThrough(px, py, 60)) continue;
    if (i % 3 === 0) { // tree, crystal or rock
      ctx.fillStyle = '#00000030'; ctx.beginPath(); ctx.ellipse(px, py + 6, 24, 9, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#6b4a35'; ctx.fillRect(px - 4, py - 16, 8, 22);
      circle(ctx, px, py - 28, 22, DECOR[island.biome]); circle(ctx, px - 7, py - 34, 9, '#ffffff38');
    } else circle(ctx, px, py, 4 + i % 4 * 2, '#ffffff22');
  }
  label(ctx, island.name.toUpperCase(), x, y - ry + 70, 34);
  label(ctx, `Lv ${island.level}+`, x, y - ry + 98, 18, '#ffe8a3');
}

// Quest masters stand next to each island landmark; the Core dealer lives in the first village.
export const NPCS = [
  ...WORLD.landmarks.map((l, i) => ({ type: 'quest', island: WORLD.islands[i].id, x: l.x - 110, y: l.y + 10, name: 'Quest Master' })),
  { type: 'dealer', x: WORLD.landmarks[0].x + 130, y: WORLD.landmarks[0].y + 20, name: 'Core Dealer' }
];

function house(ctx, x, y, name) {
  ctx.fillStyle = '#00000035'; ctx.beginPath(); ctx.ellipse(x, y + 8, 62, 14, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#f4ead2'; ctx.fillRect(x - 42, y - 52, 84, 60);
  ctx.fillStyle = '#b23a48'; ctx.beginPath(); ctx.moveTo(x - 66, y - 46); ctx.lineTo(x, y - 96); ctx.lineTo(x + 66, y - 46); ctx.fill();
  ctx.fillStyle = '#4a3326'; ctx.fillRect(x - 12, y - 28, 24, 36);
  label(ctx, name, x, y - 106, 15, '#ffe8a3');
}

export function draw(ctx, game, view) {
  const { width, height, zoom, camera } = view, p = game.player, t = game.time;
  ctx.fillStyle = '#12587a'; ctx.fillRect(0, 0, width, height);
  ctx.save(); ctx.scale(zoom, zoom); ctx.translate(-camera.x, -camera.y);
  const vw = width / zoom, vh = height / zoom;
  const visible = (x, y, m = 100) => x > camera.x - m && x < camera.x + vw + m && y > camera.y - m && y < camera.y + vh + m;
  ctx.strokeStyle = '#ffffff20'; ctx.lineWidth = 3;
  for (let gx = Math.floor(camera.x / 160) * 160; gx < camera.x + vw; gx += 160)
    for (let gy = Math.floor(camera.y / 120) * 120; gy < camera.y + vh; gy += 120) {
      ctx.beginPath(); ctx.arc(gx + Math.sin(t + gy) * 14, gy, 20, .5, 2.6); ctx.stroke();
    }
  for (const island of WORLD.islands) drawIsland(ctx, island, visible);
  for (const l of WORLD.landmarks) if (visible(l.x, l.y, 160)) house(ctx, l.x, l.y - 20, l.name);
  for (const s of game.strikes) if (s.delay < .4) { ctx.strokeStyle = s.color + 'aa'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(s.x, s.y, s.radius * .7, 0, TAU); ctx.stroke(); }

  const actors = [];
  for (const n of NPCS) if (visible(n.x, n.y)) actors.push({ y: n.y, draw() {
    drawFighter(ctx, { x: n.x, y: n.y, t, facing: p.x < n.x ? Math.PI : 0, hair: n.type === 'dealer' ? '#57e389' : '#e9ecef', coat: n.type === 'dealer' ? '#4a2c6d' : '#c9a227' });
    label(ctx, n.type === 'dealer' ? '◆ ' + n.name : '❗ ' + n.name, n.x, n.y - 66, 14, '#ffe8a3');
  } });
  for (const e of game.enemies) if (e.alive && visible(e.x, e.y)) actors.push({ y: e.y, draw() {
    const s = e.boss ? 1.75 : 1, color = REGIONS[e.island].color;
    if (e.windup > 0) { ctx.fillStyle = '#ff3b5c45'; ctx.beginPath(); ctx.arc(e.x, e.y, e.boss ? 115 : 70, 0, TAU); ctx.fill(); }
    drawFighter(ctx, { x: e.x, y: e.y, t: t + e.homeX, facing: e.facing, moving: e.moving, hair: e.boss ? '#f1f1f1' : color, coat: e.boss ? color : '#3d3552',
      weapon: e.boss ? 'sword' : 'fist', swing: e.windup > 0 ? 1 : 0, scale: s, flash: e.flash > 0, foe: true, aura: e.boss ? color : e.slow > 0 ? '#8fe3ff' : null });
    const top = e.y - 62 * s, w = e.boss ? 110 : 56;
    label(ctx, `${e.name} · ${e.level}`, e.x, top - 8, e.boss ? 17 : 12, e.boss ? '#ffb3c1' : '#fff');
    ctx.fillStyle = '#140f26'; ctx.fillRect(e.x - w / 2 - 2, top - 2, w + 4, 10);
    ctx.fillStyle = '#ff5d6c'; ctx.fillRect(e.x - w / 2, top, w * Math.max(0, e.hp / e.maxHp), 6);
  } });
  actors.push({ y: p.y, draw() {
    const f = FIGHTERS[game.profile.fighter];
    ctx.globalAlpha = p.invuln > .5 && Math.floor(t * 12) % 2 ? .45 : 1;
    drawFighter(ctx, { x: p.x, y: p.y, t, facing: p.facing, moving: p.moving && !p.sailing, hair: f.hair, coat: f.coat, weapon: f.weapon,
      swing: p.swing, aura: p.swing > 0 || p.dashTime > 0 ? CORES[game.profile.core].color : null });
    if (p.sailing) drawBoat(ctx, p.x, p.y, t);
    ctx.globalAlpha = 1;
  } });
  actors.sort((a, b) => a.y - b.y).forEach(a => a.draw());

  ctx.lineCap = 'round';
  for (const s of game.shots) {
    ctx.strokeStyle = s.color; ctx.lineWidth = s.size; ctx.globalAlpha = .45;
    ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.vx * .09, s.y - s.vy * .09); ctx.stroke(); ctx.globalAlpha = 1;
    circle(ctx, s.x, s.y, s.size, s.color); circle(ctx, s.x, s.y, s.size * .5, '#fff');
  }
  for (const f of game.effects) {
    ctx.globalAlpha = Math.min(1, f.life * 4); ctx.strokeStyle = f.color;
    if (f.type === 'ring') { ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, TAU); ctx.stroke(); }
    if (f.type === 'slash') { ctx.lineWidth = 12; ctx.beginPath(); ctx.arc(f.x, f.y, f.r * .8, f.a - 1.1, f.a + 1.1); ctx.stroke(); }
    if (f.type === 'beam') {
      for (const [w, c] of [[f.width, f.color], [f.width * .35, '#fff']]) {
        ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.x + Math.cos(f.a) * f.length, f.y + Math.sin(f.a) * f.length); ctx.stroke();
      }
    }
    if (f.type === 'pillar') { ctx.fillStyle = f.color; ctx.fillRect(f.x - f.r / 2, f.y - 280, f.r, 280); }
    if (f.type === 'name') label(ctx, f.text, f.x, f.y, 22, f.color);
    ctx.globalAlpha = 1;
  }
  for (const n of game.texts) label(ctx, n.text, n.x, n.y, 20, n.color);
  ctx.restore();
}

export function drawMap(ctx, game, w, h, detailed) {
  const sx = w / WORLD.width, sy = h / WORLD.height;
  ctx.clearRect(0, 0, w, h); ctx.fillStyle = '#0d3b56'; ctx.fillRect(0, 0, w, h);
  for (const i of WORLD.islands) {
    ctx.fillStyle = game.profile.seen.includes(i.id) ? i.color : '#3c4a5c';
    ctx.beginPath(); ctx.ellipse(i.x * sx, i.y * sy, i.rx * sx, i.ry * sy, 0, 0, TAU); ctx.fill();
    if (detailed) label(ctx, `${i.name} (${i.level}+)`, i.x * sx, i.y * sy, Math.max(9, w / 55));
  }
  circle(ctx, game.player.x * sx, game.player.y * sy, detailed ? 6 : 3, '#ffe45e');
}
