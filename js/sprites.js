// STUB — буде замінено агентом ІНТЕРФЕЙС
export function drawBuilding(ctx, b, ts, game) {
  ctx.fillStyle = b.owner === 'player' ? '#a0784a' : '#666';
  ctx.fillRect(b.x * ts + 2, b.y * ts + 2, b.w * ts - 4, b.h * ts - 4);
}
export function drawUnit(ctx, u, ts, game) {
  ctx.fillStyle = u.owner === 'player' ? '#f2c230' : '#c33';
  ctx.beginPath(); ctx.arc(u.x * ts, u.y * ts, 6, 0, 7); ctx.fill();
}
export function drawTree(ctx, px, py, ts, r, wood) {
  ctx.fillStyle = '#2f5a23'; ctx.beginPath(); ctx.arc(px + ts / 2, py + ts / 2, 11, 0, 7); ctx.fill();
}
export function drawFx(ctx, f, ts, game) {}
