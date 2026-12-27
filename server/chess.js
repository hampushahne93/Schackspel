// Schackreglerna. Brädet är 0x88: ruta = rad*16 + linje, a1 = 0. Pjäs = typ (1 bonde … 6 kung) + 8 för svart.
export const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6, BLACK = 8;
export const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const LET = '.pnbrqk', SV = ['', '', 'S', 'L', 'T', 'D', 'K'];
export const name = s => 'abcdefgh'[s & 7] + ((s >> 4) + 1), sq = t => t.charCodeAt(0) - 97 + (t.charCodeAt(1) - 49) * 16;
const NO = [-33, -31, -18, -14, 14, 18, 31, 33], DI = [-17, -15, 15, 17], ST = [-16, -1, 1, 16], AL = [...DI, ...ST];
// drag = från | till<<7 | förvandling<<14 | flagga<<17
export const CAP = 1, EP = 2, CAS = 3, DBL = 4;
export const from = m => m & 127, to = m => (m >> 7) & 127, promo = m => (m >> 14) & 7, flag = m => m >> 17;
const mk = (f, t, p, g) => f | t << 7 | p << 14 | g << 17;
let seed = 1234567; const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
const Z = new Int32Array(16 * 128), Z2 = new Int32Array(16 * 128); for (let i = 0; i < Z.length; i++) { Z[i] = rnd(); Z2[i] = rnd(); } const ZC = Array.from({ length: 16 }, rnd), ZC2 = Array.from({ length: 16 }, rnd), ZE = Array.from({ length: 8 }, rnd), ZE2 = Array.from({ length: 8 }, rnd), ZS = rnd(), ZS2 = rnd();
const CR = new Uint8Array(128).fill(15); CR[0] = 13; CR[7] = 14; CR[4] = 12; CR[112] = 7; CR[119] = 11; CR[116] = 3; // rockadrätter: 1 K, 2 Q, 4 k, 8 q

export class Chess {
  constructor(fen = START) { this.load(fen); }
  load(fen) {
    const [b, t, c, e, h, n] = fen.split(' '); this.b = new Uint8Array(128); this.k = [0, 0]; let r = 7, f = 0;
    for (const x of b) { if (x === '/') { r--; f = 0; } else if (x > '0' && x < '9') f += +x; else { const l = x.toLowerCase(), i = LET.indexOf(l) + (x === l ? 8 : 0); this.b[r * 16 + f] = i; if ((i & 7) === K) this.k[i >> 3] = r * 16 + f; f++; } }
    this.t = t === 'b' ? 1 : 0; this.c = ['K', 'Q', 'k', 'q'].reduce((a, x, i) => a | (c.includes(x) ? 1 << i : 0), 0); this.e = e && e !== '-' ? sq(e) : -1; this.h = +h || 0; this.n = +n || 1; this.u = []; this.rehash(); this.keys = [this.key]; return this;
  }
  rehash() { let a = 0, d = 0; for (let s = 0; s < 128; s++) if (!(s & 136) && this.b[s]) { a ^= Z[this.b[s] * 128 + s]; d ^= Z2[this.b[s] * 128 + s]; } a ^= ZC[this.c]; d ^= ZC2[this.c]; if (this.t) { a ^= ZS; d ^= ZS2; } if (this.e >= 0) { a ^= ZE[this.e & 7]; d ^= ZE2[this.e & 7]; } this.z = a; this.z2 = d; }
  get key() { return this.z * 4294967296 + (this.z2 >>> 0); }
  fen() { let o = ''; for (let r = 7; r >= 0; r--) { let g = 0; for (let f = 0; f < 8; f++) { const p = this.b[r * 16 + f]; if (!p) { g++; continue; } if (g) { o += g; g = 0; } const l = LET[p & 7]; o += p & 8 ? l : l.toUpperCase(); } if (g) o += g; if (r) o += '/'; } return `${o} ${this.t ? 'b' : 'w'} ${['K', 'Q', 'k', 'q'].filter((_, i) => this.c >> i & 1).join('') || '-'} ${this.e >= 0 ? name(this.e) : '-'} ${this.h} ${this.n}`; }
  attacked(s, by) { // hotas rutan av sida by (0 vit, 1 svart)?
    const b = this.b, c = by << 3, d = by ? 16 : -16; let q = s + d - 1; if (!(q & 136) && b[q] === (P | c)) return true; q += 2; if (!(q & 136) && b[q] === (P | c)) return true;
    for (let i = 0; i < 8; i++) { q = s + NO[i]; if (!(q & 136) && b[q] === (N | c)) return true; q = s + AL[i]; if (!(q & 136) && b[q] === (K | c)) return true; }
    for (let i = 0; i < 8; i++) { const o = AL[i], w = i < 4 ? B : R; q = s + o; while (!(q & 136)) { const p = b[q]; if (p) { if (p >> 3 === by && ((p & 7) === w || (p & 7) === Q)) return true; break; } q += o; } } return false;
  }
  check(s = this.t) { return this.attacked(this.k[s], s ^ 1); }
  gen(caps = false) { // drag utan hänsyn till egen schack
    const b = this.b, t = this.t, o = []; for (let s = 0; s < 120; s++) {
      if (s & 136) { s += 7; continue; } const p = b[s]; if (!p || p >> 3 !== t) continue; const y = p & 7;
      if (y === P) {
        const d = t ? -16 : 16, last = t ? 0 : 7, one = s + d; if (!b[one]) { if (one >> 4 === last) { o.push(mk(s, one, Q, 0)); if (!caps) o.push(mk(s, one, N, 0), mk(s, one, R, 0), mk(s, one, B, 0)); } else if (!caps) { o.push(mk(s, one, 0, 0)); if (s >> 4 === (t ? 6 : 1) && !b[one + d]) o.push(mk(s, one + d, 0, DBL)); } }
        for (let i = -1; i < 2; i += 2) { const q = one + i; if (q & 136) continue; if (b[q] && b[q] >> 3 !== t) { if (q >> 4 === last) { o.push(mk(s, q, Q, CAP)); if (!caps) o.push(mk(s, q, N, CAP), mk(s, q, R, CAP), mk(s, q, B, CAP)); } else o.push(mk(s, q, 0, CAP)); } else if (q === this.e) o.push(mk(s, q, 0, EP)); } continue;
      }
      const ds = y === N ? NO : y === B ? DI : y === R ? ST : AL, slide = y > N && y < K;
      for (let i = 0; i < ds.length; i++) { let q = s + ds[i]; while (!(q & 136)) { const c = b[q]; if (c) { if (c >> 3 !== t) o.push(mk(s, q, 0, CAP)); break; } if (!caps) o.push(mk(s, q, 0, 0)); if (!slide) break; q += ds[i]; } }
      if (y === K && !caps) { const r = t ? 112 : 0, e = t ^ 1; if (s === r + 4) { const kr = this.c >> (t * 2) & 1, qr = this.c >> (t * 2 + 1) & 1; if ((kr || qr) && !this.attacked(s, e)) { if (kr && !b[r + 5] && !b[r + 6] && !this.attacked(r + 5, e) && !this.attacked(r + 6, e)) o.push(mk(s, r + 6, 0, CAS)); if (qr && !b[r + 3] && !b[r + 2] && !b[r + 1] && !this.attacked(r + 3, e) && !this.attacked(r + 2, e)) o.push(mk(s, r + 2, 0, CAS)); } } }
    } return o;
  }
  put(s, p) { this.b[s] = p; this.z ^= Z[p * 128 + s]; this.z2 ^= Z2[p * 128 + s]; } del(s) { const p = this.b[s]; this.b[s] = 0; this.z ^= Z[p * 128 + s]; this.z2 ^= Z2[p * 128 + s]; }
  // gör draget. false = egen kung i schack (draget är då redan taget tillbaka)
  make(m) {
    const f = from(m), g = to(m), w = flag(m), t = this.t, p = this.b[f], cs = w === EP ? g + (t ? 16 : -16) : g, cap = this.b[cs]; this.u.push([m, cap, this.c, this.e, this.h, this.z, this.z2]);
    if (cap) this.del(cs); this.del(f); this.put(g, promo(m) ? promo(m) | t << 3 : p); if ((p & 7) === K) this.k[t] = g;
    if (w === CAS) { const r = t << 6 | t << 5 | t << 4, a = g === r + 6 ? r + 7 : r, d = g === r + 6 ? r + 5 : r + 3; const x = this.b[a]; this.del(a); this.put(d, x); }
    this.z ^= ZC[this.c]; this.z2 ^= ZC2[this.c]; this.c &= CR[f] & CR[g]; this.z ^= ZC[this.c]; this.z2 ^= ZC2[this.c]; if (this.e >= 0) { this.z ^= ZE[this.e & 7]; this.z2 ^= ZE2[this.e & 7]; } this.e = -1;
    if (w === DBL) { const l = g - 1, r = g + 1, x = P | (t ^ 1) << 3; if (!(l & 136) && this.b[l] === x || !(r & 136) && this.b[r] === x) { this.e = (f + g) / 2; this.z ^= ZE[g & 7]; this.z2 ^= ZE2[g & 7]; } }
    this.h = cap || (p & 7) === P ? 0 : this.h + 1; if (t) this.n++; this.t ^= 1; this.z ^= ZS; this.z2 ^= ZS2; if (this.attacked(this.k[t], t ^ 1)) { this.undo(); return false; } return true;
  }
  undo() {
    const [m, cap, c, e, h, z, z2] = this.u.pop(), f = from(m), g = to(m), w = flag(m), t = this.t ^= 1, p = promo(m) ? P | t << 3 : this.b[g]; this.b[g] = 0; this.b[f] = p; if ((p & 7) === K) this.k[t] = f; if (cap) this.b[w === EP ? g + (t ? 16 : -16) : g] = cap;
    if (w === CAS) { const r = t ? 112 : 0, a = g === r + 6 ? r + 7 : r, d = g === r + 6 ? r + 5 : r + 3; this.b[a] = this.b[d]; this.b[d] = 0; } this.c = c; this.e = e; this.h = h; this.z = z; this.z2 = z2; if (t) this.n--;
  }
  moves() { return this.gen().filter(m => this.make(m) && (this.undo(), true)); }
  uci(m) { return name(from(m)) + name(to(m)) + (promo(m) ? LET[promo(m)] : ''); }
  find(u) { return this.moves().find(m => this.uci(m) === u); }
  // svensk notation: K D T L S
  san(m) {
    const f = from(m), g = to(m), y = this.b[f] & 7, w = flag(m); let o; if (w === CAS) o = (g & 7) === 6 ? 'O-O' : 'O-O-O'; else {
      const cap = w === CAP || w === EP; o = SV[y]; if (y === P) { if (cap) o += name(f)[0]; } else { const l = this.moves().filter(x => x !== m && to(x) === g && (this.b[from(x)] & 7) === y).map(from); if (l.length) o += !l.some(x => (x & 7) === (f & 7)) ? name(f)[0] : !l.some(x => x >> 4 === f >> 4) ? name(f)[1] : name(f); }
      o += (cap ? 'x' : '') + name(g) + (promo(m) ? '=' + SV[promo(m)] : ''); }
    this.make(m); if (this.check()) o += this.moves().length ? '+' : '#'; this.undo(); return o;
  }
  // spela ett drag på riktigt och minns ställningen för upprepning
  play(m) { this.make(m); this.keys.push(this.key); } back() { this.undo(); this.keys.pop(); }
  thin(side = null) { // för lite pjäser för matt. Med side: kan den sidan alls matta?
    const n = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]], col = new Set(); let minor = 0; for (let s = 0; s < 120; s++) { if (s & 136) continue; const p = this.b[s], y = p & 7; if (!p || y === K) continue; if (side != null && p >> 3 !== side) { continue; } if (y === P || y >= R) return false; minor++; n[p >> 3][y]++; if (y === B) col.add((s + (s >> 4)) & 1); }
    if (side != null) return minor === 0; return minor < 2 || !(n[0][N] + n[1][N]) && col.size === 1;
  }
  over() { // null eller { win: 0|1|null, why }
    if (!this.moves().length) return this.check() ? { win: this.t ^ 1, why: 'matt' } : { win: null, why: 'patt' }; if (this.thin()) return { win: null, why: 'material' };
    const k = this.key; if (this.keys.filter(x => x === k).length >= 3) return { win: null, why: 'upprepning' }; if (this.h >= 100) return { win: null, why: 'femtio' }; return null;
  }
}
