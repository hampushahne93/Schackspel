// Ett schackbord: två stolar, åskådare, klocka, remi, omspel. Samma kod körs på servern (mot polare) och i webbläsaren (mot datorn).
import { Chess } from './chess.js';
export const CHARS = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'f1', 'f2', 'f3', 'f4', 'f5', 'f6'];
const BOTS = { m1: 'Robban', m2: 'Göran', m3: 'Malik', m4: 'Lennart', m5: 'Micke', m6: 'Sam', f1: 'Sanna', f2: 'Jessica', f3: 'Tove', f4: 'Annika', f5: 'Linnea', f6: 'Nadia' };
const FAST = +globalThis.process?.env?.FAST || 1, T = ms => ms / FAST, now = () => Date.now();
const id = n => [...crypto.getRandomValues(new Uint8Array(n))].map(x => x.toString(16).padStart(2, '0')).join('');
export const LEVELS = ['easy', 'normal', 'hard', 'master'], TIMES = [0, 3, 5, 10, 15], COLORS = ['w', 'b', 'r'], WATCH = 8;

export class Room {
  // o: { solo, level, time, color, brain, restore }
  constructor(code, o, onEmpty = () => { }) {
    Object.assign(this, { code, onEmpty, solo: !!o.brain, brain: o.brain, level: LEVELS.includes(o.level) ? o.level : 'normal', time: TIMES.includes(+o.time) ? +o.time : 0, color: COLORS.includes(o.color) ? o.color : 'r', restore: o.restore, seats: [], waiting: [], phase: 'lobby', timers: {}, seq: 0, round: 0, host: null, tid: 0 }); this.fresh();
  }
  fresh() { this.g = new Chess(); this.moves = []; this.san = []; this.offer = null; this.offered = [-9, -9]; this.result = null; this.clock = [this.time * 60000, this.time * 60000]; this.since = null; this.score = null; }
  all() { return [...this.seats, ...this.waiting]; }
  later(k, ms, fn) { clearTimeout(this.timers[k]); this.timers[k] = setTimeout(() => { try { fn(); } catch (e) { console.error(e); } }, ms); }
  clear(k) { clearTimeout(this.timers[k]); } stop() { this.tid++; for (const k in this.timers) clearTimeout(this.timers[k]); }
  seatOf(color) { return this.seats.findIndex(s => s.color === color); }
  get turn() { return this.phase === 'play' ? this.seatOf(this.g.t) : null; }

  join(ws, { name, char, token }) {
    let p = this.all().find(s => s.token === token); this.clear('empty');
    if (p) { if (p.ws && p.ws !== ws) { p.ws.room = null; p.ws.close(4001, 'annan flik'); } p.ws = ws; p.name = name; p.char = this.phase === 'lobby' ? char : p.char; p.away = 0; clearTimeout(p.grace); }
    else { p = { token: id(12), pid: id(4), name, char, ws, score: 0, color: 0 }; if (this.seats.length < 2 && this.phase === 'lobby') this.seats.push(p); else if (this.waiting.length < WATCH) this.waiting.push(p); else return null; }
    if (!this.all().some(s => s.pid === this.host && s.ws)) this.host = p.pid; ws.room = this; ws.player = p; this.send(p, { t: 'you', token: p.token, pid: p.pid, code: this.code });
    if (this.solo) { const free = CHARS.filter(c => c !== char), ch = this.restore?.char && this.restore.char !== char ? this.restore.char : free[Math.random() * free.length | 0]; this.seats.push({ token: id(12), pid: id(4), name: BOTS[ch], char: ch, bot: true, score: 0, color: 1 }); this.start(); }
    else { this.push({ k: 'join', name: p.name, pid: p.pid, watch: this.seats.indexOf(p) < 0 }); this.ready2(); }
    return p;
  }
  // partiet börjar av sig självt när båda sitter
  ready2() { if (this.phase === 'lobby' && this.seats.length === 2 && this.seats.every(s => s.ws)) this.later('go', T(2200), () => { if (this.phase === 'lobby' && this.seats.length === 2) this.start(); }); }
  fill() { while (this.seats.length < 2 && this.waiting.length) { const p = this.waiting.shift(); p.score = 0; this.seats.push(p); } }
  leave(p, forGood) {
    p.ws = null; const w = this.waiting.indexOf(p), s = this.seats.indexOf(p); if (w >= 0) this.waiting.splice(w, 1);
    else if (s >= 0) {
      if (this.phase === 'play') { if (forGood) { this.gone = p; this.end({ win: p.color ^ 1, why: 'lämnade' }); } else { p.away = now(); this.later('away', T(45000), () => this.push()); } }
      const go = () => { const i = this.seats.indexOf(p); if (i < 0 || p.ws || this.phase === 'play') return; this.seats.splice(i, 1); if (this.phase === 'lobby') { this.clear('go'); this.fill(); this.ready2(); } this.push(); };
      if (forGood) go(); else if (this.phase !== 'play') p.grace = setTimeout(go, T(20000));
    }
    if (!this.all().some(x => x.pid === this.host && x.ws)) this.host = this.all().find(x => x.ws)?.pid ?? null; this.push({ k: 'leave', name: p.name, forGood });
    if (!this.all().some(x => x.ws)) this.later('empty', T(this.solo ? 10 : 15 * 60000), () => { this.stop(); this.onEmpty(this); });
  }
  start() {
    this.stop(); const [a, b] = this.seats; if (!this.round) a.color = this.color === 'w' ? 0 : this.color === 'b' ? 1 : Math.random() * 2 | 0; else a.color ^= 1; b.color = a.color ^ 1; this.round++; this.fresh(); for (const s of this.seats) s.ready = false; this.phase = 'play';
    const r = this.restore; this.restore = null; if (r) { a.color = r.color; b.color = r.color ^ 1; a.score = r.score?.[0] || 0; b.score = r.score?.[1] || 0; for (const u of r.moves) { const m = this.g.find(u); if (!m) break; this.san.push(this.g.san(m)); this.g.play(m); this.moves.push(u); } if (r.clock) this.clock = r.clock; }
    this.push({ k: 'start' }); const o = this.g.over(); if (o) return this.end(o); this.run(r ? 900 : 1800);
  }
  // starta klockan för den som är vid draget. Den går först när båda har gjort sitt första drag
  run(wait = 0) { this.since = this.time && this.moves.length > 1 ? now() : null; this.clear('flag'); if (this.since) this.later('flag', T(this.clock[this.g.t]) + 30, () => this.flag()); const s = this.seats[this.turn]; if (s?.bot) this.bot(wait); }
  left(c) { return Math.max(0, this.clock[c] - (this.since && this.g.t === c && this.phase === 'play' ? (now() - this.since) * FAST : 0)); }
  flag() { if (this.phase !== 'play') return; const c = this.g.t; if (this.left(c) > 60) return this.run(); this.clock[c] = 0; this.since = null; this.end(this.g.thin(c ^ 1) ? { win: null, why: 'tidmaterial' } : { win: c ^ 1, why: 'tid' }); }
  async bot(wait) {
    const t = ++this.tid, ms = this.time ? Math.max(60, Math.min(1600, this.left(this.g.t) / 35)) : undefined, t0 = now(), min = wait + (this.time && this.left(this.g.t) < 30000 ? 150 : 700 + Math.random() * 900); const r = await this.brain([...this.moves], this.level, ms); if (t !== this.tid || this.phase !== 'play') return;
    this.later('bot', Math.max(0, min - (now() - t0)), () => { if (t !== this.tid || !r?.move) return; this.score = r.score; this.move(this.turn, r.move); });
  }
  move(i, u) {
    if (this.phase !== 'play' || i !== this.turn || typeof u !== 'string') return; const m = this.g.find(u); if (!m) return this.push(); const c = this.g.t; if (this.since) { this.clock[c] = this.left(c); if (!this.clock[c]) return this.flag(); }
    this.san.push(this.g.san(m)); this.g.play(m); this.moves.push(u); if (this.offer != null && this.offer !== i) this.offer = null; const o = this.g.over(); if (o) { this.since = null; this.push({ k: 'move', u, seat: i }); return this.end(o); } this.run(); this.push({ k: 'move', u, seat: i });
  }
  end(r) { this.tid++; this.clear('bot'); this.clear('flag'); this.clear('away'); if (this.since) this.clock[this.g.t] = this.left(this.g.t); this.since = null; this.phase = 'score'; this.result = r; this.offer = null; for (const s of this.seats) { s.ready = false; s.score += r.win == null ? .5 : s.color === r.win ? 1 : 0; } this.push({ k: 'end' }); }
  undo(i) { if (!this.solo || this.phase !== 'play') return; const n = this.turn === i ? 2 : 1; if (this.moves.length < n) return; this.tid++; this.clear('bot'); for (let k = 0; k < n; k++) { this.g.back(); this.moves.pop(); this.san.pop(); } this.run(); this.push({ k: 'undo' }); }
  draw(i) {
    if (this.phase !== 'play') return; if (this.offer != null && this.offer !== i) return this.end({ win: null, why: 'överens' }); if (this.moves.length - this.offered[i] < 6) return this.push({ k: 'nodraw', seat: i ^ 1, soon: true }); this.offered[i] = this.moves.length; const o = this.seats[i ^ 1];
    if (o.bot) { const s = this.score; return this.later('draw', T(900), () => { if (this.phase !== 'play') return; if (this.moves.length > 20 && s != null && (s < -60 || this.moves.length > 70 && s < 25)) this.end({ win: null, why: 'överens' }); else this.push({ k: 'nodraw', seat: i ^ 1 }); }); } this.offer = i; this.push({ k: 'offer', seat: i });
  }
  claim(i) { const o = this.seats[i ^ 1]; if (this.phase === 'play' && o && this.canClaim(o)) this.end({ win: this.seats[i].color, why: 'lämnade' }); }
  canClaim(o) { return !o.bot && !o.ws && o.away && now() - o.away >= T(45000) - 50; }
  again(p) { if (this.phase !== 'score' || this.seats.indexOf(p) < 0) return; p.ready = true; this.seats = this.seats.filter(s => s.bot || s.ws); if (this.seats.length < 2) { this.phase = 'lobby'; this.round = 0; p.score = 0; this.fresh(); this.fill(); this.push(); return this.ready2(); } if (this.seats.every(s => s.bot || s.ready)) this.start(); else this.push({ k: 'again', name: p.name, pid: p.pid }); }
  handle(p, m) {
    const i = this.seats.indexOf(p); switch (m.t) {
      case 'say': { const n = now(); if (n - (p.said || 0) < 500) return; p.said = n; const text = String(m.text || '').replace(/\s+/g, ' ').trim().slice(0, 140); if (text) for (const q of this.all()) this.send(q, { t: 'say', pid: p.pid, name: p.name, text }); return; }
      case 'leave': { const ws = p.ws; if (ws) ws.room = null; return this.leave(p, true); }
      case 'config': if (p.pid === this.host && this.phase === 'lobby') { if (TIMES.includes(m.time)) this.time = m.time; if (COLORS.includes(m.color)) this.color = m.color; this.fresh(); this.push(); } return;
    } if (i < 0) return;
    switch (m.t) { case 'move': return this.move(i, m.u); case 'undo': return this.undo(i); case 'draw': return this.draw(i); case 'nodraw': if (this.offer != null && this.offer !== i) { this.offer = null; this.push({ k: 'nodraw', seat: i }); } return; case 'resign': if (this.phase === 'play') this.end({ win: p.color ^ 1, why: 'gav upp' }); return; case 'claim': return this.claim(i); case 'ready': return this.again(p); }
  }
  send(p, o) { if (p.ws?.readyState === 1) p.ws.send(JSON.stringify(o)); }
  push(ev) {
    this.seq++; const t = this.turn, base = { t: 'state', seq: this.seq, ev: ev ?? null, code: this.code, solo: this.solo, phase: this.phase, host: this.host, level: this.level, time: this.time, color: this.color, round: this.round, turn: t, moves: this.moves, san: this.san, check: this.phase !== 'lobby' && this.g.check(), clock: this.time ? [this.left(0), this.left(1)] : null, run: !!this.since, offer: this.offer, result: this.result, seats: this.seats.map(s => ({ pid: s.pid, name: s.name, char: s.char, bot: !!s.bot, on: !!s.ws || !!s.bot, color: s.color, score: s.score, ready: !!s.ready })), waiting: this.waiting.map(s => s.name) };
    for (const p of this.all()) if (p.ws) { const i = this.seats.indexOf(p), o = this.seats[i ^ 1]; this.send(p, { ...base, me: i, claim: i >= 0 && this.phase === 'play' && !!o && this.canClaim(o) }); }
  }
}
