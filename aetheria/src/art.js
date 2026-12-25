// Procedural anime-style fighters: big head, spiky hair, bright eyes, bold outline.
const INK = '#1b1630';

function shape(ctx, fill, draw, line = 3) {
  ctx.beginPath(); draw(); ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  ctx.lineWidth = line; ctx.strokeStyle = INK; ctx.stroke();
}

export function drawFighter(ctx, o) {
  const { x, y, t = 0, facing = 0, moving = false, hair = INK, coat = '#d1495b', weapon = 'fist',
    swing = 0, scale = 1, flash = false, aura = null, foe = false } = o;
  const side = Math.cos(facing) < 0 ? -1 : 1;
  const step = moving ? Math.sin(t * 12) * 6 : 0;
  const bob = moving ? Math.abs(Math.sin(t * 12)) * 3 : Math.sin(t * 2.5) * 1.5;
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale); ctx.lineJoin = 'round';
  ctx.fillStyle = '#00000045'; ctx.beginPath(); ctx.ellipse(0, 22, 21, 8, 0, 0, Math.PI * 2); ctx.fill();
  if (aura) {
    ctx.globalAlpha = .3; ctx.fillStyle = aura; ctx.beginPath();
    for (let i = 0; i <= 18; i++) {
      const a = i / 18 * Math.PI * 2, r = i % 2 ? 34 : 44 + Math.sin(t * 9 + i) * 7;
      ctx.lineTo(Math.cos(a) * r * .85, -12 + Math.sin(a) * r * 1.1);
    }
    ctx.fill(); ctx.globalAlpha = 1;
  }
  ctx.scale(side, 1); ctx.translate(0, -bob);
  // legs
  shape(ctx, '#2d2a45', () => ctx.rect(-10 + step, 9, 8, 14));
  shape(ctx, '#2d2a45', () => ctx.rect(2 - step, 9, 8, 14));
  // scarf and coat
  shape(ctx, foe ? '#2d2a45' : '#ffd166', () => { ctx.moveTo(-8, -8); ctx.lineTo(-30, -5 + Math.sin(t * 7) * 4); ctx.lineTo(-10, 0); });
  shape(ctx, flash ? '#fff' : coat, () => { ctx.moveTo(-10, -10); ctx.lineTo(10, -10); ctx.lineTo(15, 13); ctx.lineTo(-15, 13); });
  shape(ctx, '#f4f1ea', () => { ctx.moveTo(-5, -10); ctx.lineTo(5, -10); ctx.lineTo(0, 2); }, 2);
  // head
  shape(ctx, flash ? '#fff' : foe ? '#d9b8c4' : '#ffd9b8', () => ctx.arc(0, -24, 16, 0, Math.PI * 2));
  // hair
  shape(ctx, hair, () => {
    ctx.moveTo(-17, -18);
    [[-27, -30], [-17, -32], [-22, -47], [-8, -40], [-2, -52], [6, -40], [20, -47], [15, -33], [24, -30], [16, -24], [9, -33], [4, -27], [-1, -34], [-9, -26], [-11, -16]]
      .forEach(([px, py]) => ctx.lineTo(px, py));
  });
  if (foe) shape(ctx, '#ffe8a3', () => { ctx.moveTo(6, -40); ctx.lineTo(14, -55); ctx.lineTo(15, -37); }, 2);
  // eyes
  for (const ex of [2, 11]) {
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(ex, -22, 3.4, 4.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = foe ? '#e5383b' : '#3a2d8f'; ctx.beginPath(); ctx.ellipse(ex + .8, -21.5, 2.2, 3.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(ex, -24.5, 1.8, 1.8);
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ex - 4, -28); ctx.lineTo(ex + 4, foe ? -26 : -28.5); ctx.stroke();
  }
  // arm and weapon
  const a = swing > 0 ? -1.5 + (1 - swing) * 2.7 : .5;
  ctx.translate(8, -4); ctx.rotate(a);
  if (weapon !== 'fist') shape(ctx, '#e8f1ff', () => { ctx.moveTo(13, -3); ctx.lineTo(44, -2); ctx.lineTo(50, 1); ctx.lineTo(13, 3); }, 2);
  shape(ctx, coat, () => ctx.rect(0, -4, 12, 8), 2);
  shape(ctx, '#ffd9b8', () => ctx.arc(15, 0, weapon === 'fist' ? 7 : 5, 0, Math.PI * 2), 2);
  if (weapon === 'twin') { ctx.rotate(1.9); shape(ctx, '#e8f1ff', () => { ctx.moveTo(10, -2); ctx.lineTo(38, 0); ctx.lineTo(10, 3); }, 2); }
  ctx.restore();
}

export function drawBoat(ctx, x, y, t) {
  ctx.save(); ctx.translate(x, y + Math.sin(t * 3) * 2);
  shape(ctx, '#8a5a36', () => { ctx.moveTo(-48, 10); ctx.lineTo(48, 10); ctx.lineTo(30, 34); ctx.lineTo(-30, 34); });
  shape(ctx, '#f4f1ea', () => { ctx.moveTo(-28, -62); ctx.quadraticCurveTo(-60, -30, -28, 0); });
  ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-28, -68); ctx.lineTo(-28, 10); ctx.stroke();
  ctx.restore();
}
