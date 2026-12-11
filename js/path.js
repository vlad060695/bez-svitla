// A* пошук шляху по сітці (8 напрямків, без зрізання кутів).
import { isPassable, inBounds } from './world.js';

let gScore, came, closed, stamp = 0, stampArr, size = 0;

function ensure(n) {
  if (n === size) return;
  size = n;
  gScore = new Float32Array(n); came = new Int32Array(n);
  closed = new Uint32Array(n); stampArr = new Uint32Array(n);
}

class Heap {
  constructor() { this.a = []; this.f = []; }
  push(i, f) {
    const a = this.a, fa = this.f; let k = a.length; a.push(i); fa.push(f);
    while (k > 0) { const p = (k - 1) >> 1; if (fa[p] <= f) break; a[k] = a[p]; fa[k] = fa[p]; k = p; }
    a[k] = i; fa[k] = f;
  }
  pop() {
    const a = this.a, fa = this.f, top = a[0], li = a.pop(), lf = fa.pop();
    if (a.length) {
      let k = 0; const n = a.length;
      for (;;) {
        let c = 2 * k + 1; if (c >= n) break;
        if (c + 1 < n && fa[c + 1] < fa[c]) c++;
        if (fa[c] >= lf) break;
        a[k] = a[c]; fa[k] = fa[c]; k = c;
      }
      a[k] = li; fa[k] = lf;
    }
    return top;
  }
  get size() { return this.a.length; }
}

const DIRS = [[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,1.414],[1,-1,1.414],[-1,1,1.414],[-1,-1,1.414]];

/**
 * @param opts.through  якщо true — непрохідні будівлі можна «пробивати» (з великою ціною).
 *                      Ворог тоді йде крізь стіну й атакує її (combat.js бачить unit.blockedBy).
 * @param opts.near     якщо true — достатньо дійти до сусідньої з ціллю клітинки.
 */
export function findPath(game, sx, sy, tx, ty, owner, maxIter = 6000, opts = {}) {
  const { w, h, occ, terrain } = game.map;
  sx = Math.floor(sx); sy = Math.floor(sy); tx = Math.floor(tx); ty = Math.floor(ty);
  if (!inBounds(game, tx, ty)) return null;
  ensure(w * h);
  stamp++;
  const start = sy * w + sx, goal = ty * w + tx;
  const heur = (x, y) => { const dx = Math.abs(x - tx), dy = Math.abs(y - ty); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
  const pass = (x, y) => isPassable(game, x, y, owner);
  const cost = (x, y) => {
    if (pass(x, y)) return 0;
    if (!opts.through) return -1;
    const i = y * w + x;
    if (terrain[i] === 3 /*WATER*/ || terrain[i] === 6 /*RUIN*/ || !occ[i]) return -1;
    return 12; // пробивати стіну дорого
  };
  const heap = new Heap();
  stampArr[start] = stamp; gScore[start] = 0; came[start] = -1;
  heap.push(start, heur(sx, sy));
  let iter = 0, bestI = start, bestH = heur(sx, sy);
  while (heap.size && iter++ < maxIter) {
    const cur = heap.pop();
    if (closed[cur] === stamp) continue;
    closed[cur] = stamp;
    const cx = cur % w, cy = (cur / w) | 0;
    const hh = heur(cx, cy);
    if (hh < bestH) { bestH = hh; bestI = cur; }
    if (cur === goal || (opts.near && hh <= 1.5)) return build(cur, w);
    for (const [dx, dy, dc] of DIRS) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const ni = ny * w + nx;
      if (closed[ni] === stamp) continue;
      let c = cost(nx, ny);
      if (c < 0 && ni !== goal) continue;
      if (c < 0) c = 0; // ціль може бути будівлею
      if (dx && dy && (cost(cx + dx, cy) !== 0 || cost(cx, cy + dy) !== 0)) continue;
      const g = gScore[cur] + dc + c;
      if (stampArr[ni] !== stamp || g < gScore[ni]) {
        stampArr[ni] = stamp; gScore[ni] = g; came[ni] = cur;
        heap.push(ni, g + heur(nx, ny));
      }
    }
  }
  // не дійшли — ведемо до найближчої досягнутої точки
  if (opts.partial && bestI !== start) return build(bestI, w);
  return null;
}

function build(i, w) {
  const out = [];
  while (came[i] !== -1 && stampArr[i] === stamp) { out.push({ x: i % w, y: (i / w) | 0 }); i = came[i]; }
  out.reverse();
  return out;
}
