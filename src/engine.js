// Datormotståndaren. Körs i en egen tråd så att bilden aldrig hackar.
import { Chess, from, to, promo, flag, CAP, EP, P, N, B, R, Q, K } from '../server/chess.js';
const MV = [0, 82, 337, 365, 477, 1025, 0], EV = [0, 94, 281, 297, 512, 936, 0], PH = [0, 0, 1, 1, 2, 4, 0];
// värde per ruta, a8 först (mittspel och slutspel)
const T = {
  1: [[0,0,0,0,0,0,0,0,98,134,61,95,68,126,34,-11,-6,7,26,31,65,56,25,-20,-14,13,6,21,23,12,17,-23,-27,-2,-5,12,17,6,10,-25,-26,-4,-4,-10,3,3,33,-12,-35,-1,-20,-23,-15,24,38,-22,0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0,178,173,158,134,147,132,165,187,94,100,85,67,56,53,82,84,32,24,13,5,-2,4,17,17,13,9,-3,-7,-7,-8,3,-1,4,7,-6,1,0,-5,-1,-8,13,8,8,10,13,0,2,-7,0,0,0,0,0,0,0,0]],
  2: [[-167,-89,-34,-49,61,-97,-15,-107,-73,-41,72,36,23,62,7,-17,-47,60,37,65,84,129,73,44,-9,17,19,53,37,69,18,22,-13,4,16,13,28,19,21,-8,-23,-9,12,10,19,17,25,-16,-29,-53,-12,-3,-1,18,-14,-19,-105,-21,-58,-33,-17,-28,-19,-23],[-58,-38,-13,-28,-31,-27,-63,-99,-25,-8,-25,-2,-9,-25,-24,-52,-24,-20,10,9,-1,-9,-19,-41,-17,3,22,22,22,11,8,-18,-18,-6,16,25,16,17,4,-18,-23,-3,-1,15,10,-3,-20,-22,-42,-20,-10,-5,-2,-20,-23,-44,-29,-51,-23,-15,-22,-18,-50,-64]],
  3: [[-29,4,-82,-37,-25,-42,7,-8,-26,16,-18,-13,30,59,18,-47,-16,37,43,40,35,50,37,-2,-4,5,19,50,37,37,7,-2,-6,13,13,26,34,12,10,4,0,15,15,15,14,27,18,10,4,15,16,0,7,21,33,1,-33,-3,-14,-21,-13,-12,-39,-21],[-14,-21,-11,-8,-7,-9,-17,-24,-8,-4,7,-12,-3,-13,-4,-14,2,-8,0,-1,-2,6,0,4,-3,9,12,9,14,10,3,2,-6,3,13,19,7,10,-3,-9,-12,-3,8,10,13,3,-7,-15,-14,-18,-7,-1,4,-9,-15,-27,-23,-9,-23,-5,-9,-16,-5,-17]],
  4: [[32,42,32,51,63,9,31,43,27,32,58,62,80,67,26,44,-5,19,26,36,17,45,61,16,-24,-11,7,26,24,35,-8,-20,-36,-26,-12,-1,9,-7,6,-23,-45,-25,-16,-17,3,0,-5,-33,-44,-16,-20,-9,-1,11,-6,-71,-19,-13,1,17,16,7,-37,-26],[13,10,18,15,12,12,8,5,11,13,13,11,-3,3,8,3,7,7,7,5,4,-3,-5,-3,4,3,13,1,2,1,-1,2,3,5,8,4,-5,-6,-8,-11,-4,0,-5,-1,-7,-12,-8,-16,-6,-6,0,2,-9,-9,-11,-3,-9,2,3,-1,-5,-13,4,-20]],
  5: [[-28,0,29,12,59,44,43,45,-24,-39,-5,1,-16,57,28,54,-13,-17,7,8,29,56,47,57,-27,-27,-16,-16,-1,17,-2,1,-9,-26,-9,-10,-2,-4,3,-3,-14,2,-11,-2,-5,2,14,5,-35,-8,11,2,8,15,-3,1,-1,-18,-9,10,-15,-25,-31,-50],[-9,22,22,27,27,19,10,20,-17,20,32,41,58,25,30,0,-20,6,9,49,47,35,19,9,3,22,24,45,57,40,57,36,-18,28,19,47,31,34,39,23,-16,-27,15,6,9,17,10,5,-22,-23,-30,-16,-16,-23,-36,-32,-33,-28,-22,-43,-5,-32,-20,-41]],
  6: [[-65,23,16,-15,-56,-34,2,13,29,-1,-20,-7,-8,-4,-38,-29,-9,24,2,-16,-20,6,22,-22,-17,-20,-12,-27,-30,-25,-14,-36,-49,-1,-27,-39,-46,-44,-33,-51,-14,-14,-22,-46,-44,-30,-15,-27,1,7,-8,-64,-43,-16,9,8,-15,36,12,-54,8,-28,24,14],[-74,-35,-18,-18,-11,15,4,-17,-12,17,14,17,17,38,23,11,10,17,23,15,20,45,44,13,-8,22,24,27,26,33,26,3,-18,-4,21,24,27,23,9,-11,-19,-3,11,21,23,16,7,-9,-27,-11,4,13,14,4,-5,-17,-53,-34,-21,-11,-28,-14,-24,-43]]
};
const MG = new Int16Array(16 * 128), EG = new Int16Array(16 * 128); for (let y = 1; y < 7; y++) for (let i = 0; i < 64; i++) { const f = i & 7, r = 7 - (i >> 3); MG[y * 128 + r * 16 + f] = MV[y] + T[y][0][i]; EG[y * 128 + r * 16 + f] = EV[y] + T[y][1][i]; MG[(y + 8) * 128 + (7 - r) * 16 + f] = -MV[y] - T[y][0][i]; EG[(y + 8) * 128 + (7 - r) * 16 + f] = -EV[y] - T[y][1][i]; }
const wp = new Int8Array(10), bp = new Int8Array(10), wmin = new Int8Array(10), bmax = new Int8Array(10), PASS = [0, 5, 10, 20, 38, 65, 100, 0];
export function evaluate(g) { // från den som är vid draget
  const b = g.b; let m = 0, e = 0, ph = 0, wb = 0, bb = 0; wp.fill(0); bp.fill(0); wmin.fill(9); bmax.fill(-1);
  for (let s = 0; s < 120; s++) { if (s & 136) { s += 7; continue; } const p = b[s]; if (!p) continue; const i = p * 128 + s; m += MG[i]; e += EG[i]; ph += PH[p & 7]; if (p === P) { const f = (s & 7) + 1, r = s >> 4; wp[f]++; if (r < wmin[f]) wmin[f] = r; } else if (p === 9) { const f = (s & 7) + 1, r = s >> 4; bp[f]++; if (r > bmax[f]) bmax[f] = r; } else if (p === B) wb++; else if (p === 11) bb++; }
  if (wb > 1) { m += 25; e += 45; } if (bb > 1) { m -= 25; e -= 45; }
  for (let s = 0; s < 120; s++) {
    if (s & 136) { s += 7; continue; } const p = b[s]; if (!p) continue; const f = (s & 7) + 1, r = s >> 4;
    if (p === P) { if (bmax[f] <= r && bmax[f - 1] <= r && bmax[f + 1] <= r) { m += PASS[r] >> 1; e += PASS[r]; } if (!wp[f - 1] && !wp[f + 1]) { m -= 12; e -= 14; } if (wp[f] > 1) { m -= 5; e -= 12; } }
    else if (p === 9) { if (wmin[f] >= r && wmin[f - 1] >= r && wmin[f + 1] >= r) { m -= PASS[7 - r] >> 1; e -= PASS[7 - r]; } if (!bp[f - 1] && !bp[f + 1]) { m += 12; e += 14; } if (bp[f] > 1) { m += 5; e += 12; } }
    else if (p === R) { if (!wp[f]) m += bp[f] ? 12 : 25; } else if (p === 12) { if (!bp[f]) m -= wp[f] ? 12 : 25; }
    else if (p === K && ph > 8) { for (let d = -1; d < 2; d++) { const x = f + d; if (x > 0 && x < 9 && !wp[x]) m -= 18; } } else if (p === 14 && ph > 8) for (let d = -1; d < 2; d++) { const x = f + d; if (x > 0 && x < 9 && !bp[x]) m += 18; }
    const y = p & 7; if (y > P && y < Q) { const ds = y === N ? KN : y === B ? DIA : STR, c = p >> 3; let n = 0; for (let i = 0; i < ds.length; i++) { let q = s + ds[i]; while (!(q & 136)) { const x = b[q]; if (x && x >> 3 === c) break; n++; if (x || y === N) break; q += ds[i]; } } const v = (n - (y === N ? 4 : 6)) * (y === N ? 4 : y === B ? 4 : 2); if (c) { m -= v; e -= v; } else { m += v; e += v; } }
  }
  if (ph > 24) ph = 24; const v = (m * ph + e * (24 - ph)) / 24 | 0; return (g.t ? -v : v) + 10;
}
const KN = [-33, -31, -18, -14, 14, 18, 31, 33], DIA = [-17, -15, 15, 17], STR = [-16, -1, 1, 16], VAL = [0, 100, 320, 330, 500, 900, 0], INF = 32000, MATE = 30000;
const SZ = 1 << 19, tk = new Int32Array(SZ), tk2 = new Int32Array(SZ), tm = new Int32Array(SZ), ts = new Int16Array(SZ), td = new Int8Array(SZ), tf = new Uint8Array(SZ);
const hist = new Int32Array(16 * 128), kill = new Int32Array(256), sco = Array.from({ length: 128 }, () => new Int32Array(256)); let g, nodes, stopAt, stopped, path;
const time = () => { if ((++nodes & 2047) === 0 && performance.now() > stopAt) stopped = true; };
function order(l, ply, best) { const s = sco[ply], b = g.b; for (let i = 0; i < l.length; i++) { const m = l[i], c = b[to(m)]; s[i] = m === best ? 1e9 : c || flag(m) === EP ? 1e7 + VAL[c & 7] * 10 - (b[from(m)] & 7) : promo(m) === Q ? 9e6 : m === kill[ply * 2] ? 8e6 : m === kill[ply * 2 + 1] ? 7e6 : hist[b[from(m)] * 128 + to(m)]; } }
function next(l, i, ply) { const s = sco[ply]; let k = i; for (let j = i + 1; j < l.length; j++) if (s[j] > s[k]) k = j; if (k !== i) { const m = l[i], v = s[i]; l[i] = l[k]; s[i] = s[k]; l[k] = m; s[k] = v; } return l[i]; }
function quiet(a, b, ply) {
  time(); if (stopped) return 0; const ch = ply < 100 && g.check(); let best = -INF; if (!ch) { best = evaluate(g); if (best >= b || ply > 100) return best; if (best > a) a = best; } const l = g.gen(!ch); order(l, ply, 0); let n = 0, st = best;
  for (let i = 0; i < l.length; i++) { const m = next(l, i, ply); if (!ch && !promo(m) && st + VAL[g.b[to(m)] & 7] + 180 < a) continue; if (!g.make(m)) continue; n++; const v = -quiet(-b, -a, ply + 1); g.undo(); if (stopped) return 0; if (v > best) { best = v; if (v > a) a = v; if (v >= b) break; } }
  return ch && !n ? ply - MATE : best;
}
function search(d, a, b, ply, nul) {
  if (ply && (g.h >= 100 || rep(ply))) return 0; const ch = g.check(); if (ch && ply < 60) d++; if (d <= 0) return quiet(a, b, ply); time(); if (stopped) return 0; if (ply > 90) return evaluate(g);
  const i0 = g.z & SZ - 1, pv = b - a > 1; let best = 0; if (tk[i0] === g.z && tk2[i0] === g.z2) { best = tm[i0]; if (ply && !pv && td[i0] >= d) { let v = ts[i0]; if (v > MATE - 200) v -= ply; else if (v < 200 - MATE) v += ply; const f = tf[i0]; if (f === 1 || f === 2 && v >= b || f === 3 && v <= a) return v; } }
  let ev = 0; if (!pv && !ch) { ev = evaluate(g); if (d < 4 && ev - 95 * d >= b && Math.abs(b) < MATE - 200) return ev; if (nul && d > 2 && ev >= b && big()) { nullm(); const v = -search(d - 3 - (d > 6 ? 1 : 0), -b, 1 - b, ply + 1, false); g.undoNull(); if (stopped) return 0; if (v >= b) return v > MATE - 200 ? b : v; } }
  const l = g.gen(); order(l, ply, best); let n = 0, bv = -INF, bm = 0, a0 = a; path[ply] = g.key;
  for (let i = 0; i < l.length; i++) {
    const m = next(l, i, ply), q = !g.b[to(m)] && !promo(m) && flag(m) !== EP; if (q && !pv && !ch && n && d < 3 && ev + 120 * d < a && bv > 200 - MATE) continue; if (!g.make(m)) continue; n++; let v; if (n === 1) v = -search(d - 1, -b, -a, ply + 1, true); else { let r = q && d > 2 && n > 3 && !ch ? 1 + (n > 10 ? 1 : 0) + (d > 5 ? 1 : 0) : 0; if (r && pv) r--; v = -search(d - 1 - r, -a - 1, -a, ply + 1, true); if (v > a && r) v = -search(d - 1, -a - 1, -a, ply + 1, true); if (v > a && v < b) v = -search(d - 1, -b, -a, ply + 1, true); } g.undo(); if (stopped) return 0;
    if (v > bv) { bv = v; bm = m; if (v > a) { a = v; if (v >= b) { if (q) { if (kill[ply * 2] !== m) { kill[ply * 2 + 1] = kill[ply * 2]; kill[ply * 2] = m; } const h = g.b[from(m)] * 128 + to(m); hist[h] = Math.min(6e6, hist[h] + d * d); } break; } } } }
  if (!n) return ch ? ply - MATE : 0; tk[i0] = g.z; tk2[i0] = g.z2; tm[i0] = bm; td[i0] = d; ts[i0] = bv > MATE - 200 ? bv + ply : bv < 200 - MATE ? bv - ply : bv; tf[i0] = bv >= b ? 2 : bv > a0 ? 1 : 3; return bv;
}
function rep(ply) { const k = g.key; for (let i = ply - 2; i >= 0 && i >= ply - g.h; i -= 2) if (path[i] === k) return true; const kk = g.keys; let c = 0; for (let i = kk.length - 1; i >= 0; i--) if (kk[i] === k && ++c > 1) return true; return false; }
const big = () => { const b = g.b, c = g.t << 3; for (let s = 0; s < 120; s++) if (!(s & 136)) { const p = b[s]; if (p && (p & 8) === c && (p & 7) > P && (p & 7) < K) return true; } return false; };
const NU = new Chess(); function nullm() { g.u.push([0, 0, g.c, g.e, g.h, g.z, g.z2]); const f = NU; f.z = g.z; g.t ^= 1; g.e = -1; g.h = 0; g.rehash(); } Chess.prototype.undoNull = function () { const [, , c, e, h, z, z2] = this.u.pop(); this.t ^= 1; this.c = c; this.e = e; this.h = h; this.z = z; this.z2 = z2; };
// vanliga öppningar, så att partierna inte blir likadana
const BOOK = `e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1|e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3|e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 d2d3 f8c5|e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 g8f6 d4c6 b7c6|e2e4 e7e5 g1f3 g8f6 f3e5 d7d6 e5f3 f6e4 d2d4 d6d5|e2e4 e7e5 b1c3 g8f6 f2f4 d7d5|e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6|e2e4 c7c5 g1f3 b8c6 d2d4 c5d4 f3d4 g8f6 b1c3 e7e5|e2e4 c7c5 g1f3 e7e6 d2d4 c5d4 f3d4 a7a6|e2e4 c7c5 c2c3 g8f6 e4e5 f6d5 d2d4 c5d4|e2e4 c7c5 b1c3 b8c6 g2g3 g7g6 f1g2 f8g7|e2e4 e7e6 d2d4 d7d5 b1c3 g8f6 c1g5 f8e7|e2e4 e7e6 d2d4 d7d5 e4e5 c7c5 c2c3 b8c6 g1f3|e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 c8f5 e4g3 f5g6|e2e4 c7c6 d2d4 d7d5 e4e5 c8f5 g1f3 e7e6|e2e4 d7d5 e4d5 d8d5 b1c3 d5a5 d2d4 g8f6|d2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 f8e7 e2e3 e8g8|d2d4 d7d5 c2c4 c7c6 g1f3 g8f6 b1c3 d5c4|d2d4 d7d5 c2c4 d5c4 g1f3 g8f6 e2e3 e7e6|d2d4 g8f6 c2c4 g7g6 b1c3 f8g7 e2e4 d7d6 g1f3 e8g8|d2d4 g8f6 c2c4 e7e6 b1c3 f8b4 e2e3 e8g8|d2d4 g8f6 c2c4 e7e6 g1f3 b7b6 g2g3 c8b7|d2d4 d7d5 g1f3 g8f6 c1f4 e7e6 e2e3 f8d6|d2d4 g8f6 c1f4 g7g6 e2e3 f8g7|c2c4 e7e5 b1c3 g8f6 g1f3 b8c6|c2c4 c7c5 g1f3 g8f6 b1c3 b8c6|g1f3 d7d5 g2g3 g8f6 f1g2 e7e6 e1g1 f8e7|g1f3 g8f6 c2c4 g7g6 g2g3 f8g7`.split('|').map(l => l.split(' '));
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.2832 * Math.random());
export const LEVELS = { easy: { d: 1, noise: 130, slip: .16 }, normal: { d: 2, noise: 55, slip: .03 }, hard: { d: 5, noise: 14, book: 1 }, master: { d: 40, ms: 1600, book: 1 }, hint: { d: 40, ms: 900 } };
// hist = alla drag från starten, t.ex. ['e2e4', 'e7e5']. Svar: { move, score } sett från den som drar
export function think(moves, level, ms) {
  const L = LEVELS[level] ?? LEVELS.normal; g = new Chess(); for (const u of moves) g.play(g.find(u)); path = []; nodes = 0; stopped = false; stopAt = performance.now() + Math.min(ms ?? 1e9, L.ms ?? 2500); hist.fill(0); kill.fill(0);
  const root = g.moves(); if (!root.length) return null; if (L.book) { const o = BOOK.filter(l => l.length > moves.length && moves.every((m, i) => l[i] === m)); const u = o[Math.random() * o.length | 0]?.[moves.length], m = u && g.find(u); if (m) return { move: u, score: 10, depth: 0 }; }
  order(root, 0, 0); path[0] = g.key; let best = root[0], bs = -INF, depth = 0, sc = null;
  for (let d = 1; d <= L.d; d++) { // fördjupa ett steg i taget
    let a = -INF, top = 0; const cur = []; for (const m of [best, ...root.filter(x => x !== best)]) { g.make(m); const pad = L.noise ? L.noise * 4 : 0, lo = a - pad; let v = cur.length && !L.noise ? -search(d - 1, -a - 1, -a, 1, true) : -search(d - 1, -INF, L.noise && a > -INF ? -lo : INF, 1, true); if (cur.length && !L.noise && v > a && !stopped) v = -search(d - 1, -INF, -a, 1, true); g.undo(); if (stopped) break; cur.push([m, v]); if (v > a) { a = v; top = m; } }
    if (stopped) { if (top && cur.length > 1 && a > bs - 30) { best = top; bs = a; } break; } best = top; bs = a; sc = cur; depth = d; if (bs > MATE - 200 && MATE - bs <= d) break; if (root.length === 1 && d > 3) break;
  }
  if (L.noise && sc) { if (Math.random() < L.slip && bs < MATE - 200) best = root[Math.random() * root.length | 0]; else if (!(bs > MATE - 200 && level !== 'easy')) { let t = -INF; for (const [m, v] of sc) { const x = v + gauss() * L.noise; if (x > t) { t = x; best = m; } } } }
  return { move: g.uci(best), score: bs, depth, nodes };
}
if (typeof WorkerGlobalScope !== 'undefined') onmessage = e => { const { id, moves, level, ms } = e.data; let r = null; try { r = think(moves, level, ms); } catch (x) { console.error(x); } postMessage({ id, ...r }); };
