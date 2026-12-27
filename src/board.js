import { Stage, T, V, TOP, ease, clamp } from './stage.js'; import { Chess, from, to, promo, flag, CAS, EP } from '../server/chess.js';
const K = 1.2, SQ = .0625, BY = TOP + .0157, X = s => ((s & 7) - 3.5) * SQ, Z = s => (3.5 - (s >> 4)) * SQ, YS = [0, 1, .94, .86, .9, .86, .86], HGT = [0, .066, .1, .124, .097, .136, .152].map((h, i) => h * YS[i]);
const NAMES = ['', 'Pawn_Body', 'Knight', 'Bishop', 'Castle', 'Queen', 'King'];
// Var står varje pjäs efter alla drag? Slagna pjäser får ett nummer i ordningen de togs
export function track(moves) {
  const g = new Chess(), at = new Map(), all = []; for (let s = 0; s < 120; s++) if (!(s & 136) && g.b[s]) { const p = { id: s, y: g.b[s] & 7, c: g.b[s] >> 3, sq: s, cap: -1 }; all.push(p); at.set(s, p); } const n = [0, 0]; let last = null;
  for (const u of moves) { const m = g.find(u); if (!m) break; const f = from(m), t = to(m), p = at.get(f), cs = flag(m) === EP ? t + (g.t ? 16 : -16) : t, x = at.get(cs); last = { p, f, t, cap: null, rook: null }; if (x) { x.sq = -1; x.cap = n[x.c]++; at.delete(cs); last.cap = x; } at.delete(f); at.set(t, p); p.sq = t; if (promo(m)) { p.y = promo(m); last.promo = true; } if (flag(m) === CAS) { const r = f & 112, k = (t & 7) === 6, rk = at.get(r + (k ? 7 : 0)); at.delete(rk.sq); rk.sq = r + (k ? 5 : 3); at.set(rk.sq, rk); last.rook = rk; } g.play(m); }
  return { all, at, g, last };
}
const DEMO = 'e2e4 e7e5 g1f3 d7d6 d2d4 c8g4 d4e5 g4f3 d1f3 d6e5 f1c4 g8f6 f3b3 d8e7 b1c3 c7c6 c1g5 b7b5 c3b5 c6b5 c4b5 b8d7 e1c1 a8d8 d1d7 d8d7 h1d1 e7e6 b5d7 f6d7 b3b8 d7b8 d1d8'.split(' ');

export class ChessScene extends Stage {
  async props(L) {
    const g = await this.gl.loadAsync('/assets/schack.glb'), M = this.mesh = {}; g.scene.updateMatrixWorld(true); g.scene.traverse(o => {
      if (!o.isMesh) return; const m = o.material, n = m.name; o.castShadow = o.receiveShadow = true; for (const k of ['map', 'normalMap', 'roughnessMap']) if (m[k]) m[k].anisotropy = this.hi ? 8 : 4; m.envMapIntensity = .75; M[n] = o;
      if (/Black/.test(n) && !/Top/.test(n)) n === 'King_Black' ? m.color.set(.62, .98, .8) : m.color.set(1.05, 1.28, 1.16); if (/White/.test(n) && !/Top/.test(n)) m.color.set(1.12, 1.08, 1.0); if (n === 'Chessboard') { m.envMapIntensity = .4; m.roughness = 1.7; m.color.setScalar(1.08); }
    });
    // glaskulorna på bönderna
    const glass = (n, c, o) => { M[n].material = new T.MeshPhysicalMaterial({ color: c, roughness: .04, metalness: 0, transparent: true, opacity: o, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.9, specularIntensity: 1 }); }; glass('Pawn_Top_White', 0xfff3d6, .8); glass('Pawn_Top_Black', 0x1c6a55, .86);
    this.root = new T.Group(); this.root.scale.setScalar(K); this.root.position.y = TOP * (1 - K); this.scene.add(this.root); const b = new T.Group(); b.add(M.Chessboard); b.position.y = TOP - .0011; b.rotation.y = Math.PI; this.root.add(b);
    this.men = new Map(); this.sel = null; this.held = null; this.legal = new Map(); this.focus = V(0, TOP, 0); this.hint = null; this.anim = 0;
    const tex = f => { const c = document.createElement('canvas'); c.width = c.height = 128; f(c.getContext('2d')); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }, mat = (f, o = 1) => new T.MeshBasicMaterial({ map: tex(f), transparent: true, opacity: o, depthWrite: false, toneMapped: false });
    const full = c => x => { x.fillStyle = c; x.fillRect(4, 4, 120, 120); }, glow = c => x => { const q = x.createRadialGradient(64, 64, 8, 64, 64, 74); q.addColorStop(0, c + 'ff'); q.addColorStop(1, c + '66'); x.fillStyle = q; x.fillRect(3, 3, 122, 122); };
    this.HM = { last: mat(full('#e9ad48'), .42), sel: mat(full('#ffcf6e'), .72), dot: mat(x => { x.fillStyle = '#ffcf6e'; x.strokeStyle = 'rgba(50,25,0,.55)'; x.lineWidth = 5; x.beginPath(); x.arc(64, 64, 21, 0, 7); x.fill(); x.stroke(); }, .95), ring: mat(x => { x.strokeStyle = '#ff9d4a'; x.lineWidth = 12; x.beginPath(); x.arc(64, 64, 54, 0, 7); x.stroke(); }, .95), check: mat(glow('#f0361d'), .8), hint: mat(full('#59c3ff'), .6), over: mat(full('#ffffff'), .35) };
    this.hg = new T.PlaneGeometry(SQ, SQ).rotateX(-Math.PI / 2); this.marks = new T.Group(); this.root.add(this.marks); this.over = new T.Mesh(this.hg, this.HM.over); this.over.visible = false; this.root.add(this.over);
    // bokstäver och siffror runt brädet
    this.labels = [0, 1].map(bl => { const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'), k = 1024 / .706; x.fillStyle = '#d9b66c'; x.font = '600 25px Bricolage, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (let i = 0; i < 8; i++) { const o = 512 + (i - 3.5) * SQ * k; x.fillText('abcdefgh'[bl ? 7 - i : i], o, 512 + .2735 * k); x.fillText(String(bl ? i + 1 : 8 - i), 512 - .2735 * k, o); } const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; const m = new T.Mesh(new T.PlaneGeometry(.706, .706).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.y = BY + .0014; m.receiveShadow = true; m.rotation.y = bl ? Math.PI : 0; this.root.add(m); return m; });
    this.hitM = new T.MeshBasicMaterial({ visible: false }); this.plane = new T.Plane(V(0, 1, 0), -(TOP + (BY - TOP) * K));
  }
  body(y, c) { const s = c ? 'Black' : 'White', a = this.mesh[NAMES[y] + '_' + s], o = a.clone(); if (y === 1) { const t = new T.Group(), g = new T.Group(); t.add(this.mesh['Pawn_Top_' + s].clone()); t.position.set(-.0312, -.0149, .0312); g.add(o, t); return g; } return o; }
  man(p) {
    let e = this.men.get(p.id); if (!e) { e = { id: p.id, c: p.c, g: new T.Group(), lift: 0 }; const h = new T.Mesh(new T.CylinderGeometry(.019, .025, HGT[p.y], 10).translate(0, HGT[p.y] / 2, 0), this.hitM); h.userData.id = p.id; e.hit = h; e.g.add(h); this.root.add(e.g); this.men.set(p.id, e); e.new = true; e.jit = ((p.id * 37) % 13 - 6) * .012; }
    if (e.y !== p.y) { if (e.b) e.g.remove(e.b); e.b = new T.Group(); e.b.add(this.body(p.y, p.c)); e.b.scale.y = YS[p.y]; e.y = p.y; e.g.add(e.b); } e.p = p; return e;
  }
  rot(e) { return (e.c ? Math.PI : 0) + (e.y === 2 ? .62 : e.jit * 3); }
  // rutans plats, eller platsen vid sidan av brädet för den som är slagen
  spot(p) { if (p.sq >= 0) return V(X(p.sq), BY, Z(p.sq)); const d = p.c ? 1 : -1, i = p.cap; return V(d * (.2985 + (i % 2) * .036), BY, d * (.225 - (i >> 1) * .058 - (i % 2) * .027)); }
  size(p) { return p.sq >= 0 ? 1 : .74; }
  place(e) { e.g.position.copy(this.spot(e.p)); e.g.rotation.set(0, this.rot(e), 0); e.g.scale.setScalar(this.size(e.p)); e.busy = false; e.new = false; }
  glide(e, dur, delay = 0, arc = .05, done) { const a = V(), b = this.spot(e.p), s1 = this.size(e.p); let s0, q0, n = this.anim; e.busy = true; e.new = false; const q1 = new T.Quaternion().setFromAxisAngle(V(0, 1, 0), this.rot(e)); this.tween(dur, k => { if (n !== this.anim && !e.free) return; if (s0 == null) { a.copy(e.g.position); s0 = e.g.scale.x; q0 = e.g.quaternion.clone(); } const t = k < .5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k); e.g.position.lerpVectors(a, b, t); e.g.position.y += Math.sin(Math.min(1, k * 1.02) * Math.PI) ** .7 * arc; e.g.quaternion.slerpQuaternions(q0, q1, t); e.g.scale.setScalar(s0 + (s1 - s0) * t); }, () => { if (n !== this.anim) return; this.place(e); done?.(); }, delay); }
  settle() { this.anim++; this.busy = null; for (const e of this.men.values()) if (e.busy || e.fallen) { if (e.p) this.place(e); e.fallen = false; } }

  game(S, ev, prev) {
    const T0 = this.tr = track(S.moves ?? []), k = ev?.k; this.root.rotation.y = S.me >= 0 && S.phase !== 'lobby' && S.seats[S.me].color ? Math.PI : S.me < 0 || S.phase === 'lobby' ? -Math.PI / 2 : 0; this.root.updateMatrixWorld(true); const bl = S.me >= 0 && this.root.rotation.y > 1; this.labels[0].visible = !bl; this.labels[1].visible = bl;
    if (!prev || prev.moves?.length !== S.moves.length || prev.phase !== S.phase || k === 'start') { this.sel = null; this.held = null; this.hint = null; }
    if (k === 'move' && prev && prev.moves.length === S.moves.length - 1) this.moved(S, ev, T0);
    else if (!prev || k === 'start' || S.moves.length !== prev.moves.length) { this.settle(); let i = 0; const soft = (k === 'start' && prev?.phase !== 'lobby' || k === 'undo') && this.men.size; for (const p of T0.all) { const e = this.man(p); if (soft && !e.new && (e.g.position.distanceTo(this.spot(p)) > .004)) this.glide(e, .45, k === 'undo' ? 0 : i++ * .022, .06, () => k === 'undo' && this.on.sound('put')); else this.place(e); } if (k === 'start' && soft) this.wait(.6, () => this.on.sound('put')); }
    if (S.phase === 'score' && S.result?.win != null && prev?.phase === 'play' && S.result.why !== 'tid') { const e = this.men.get([4, 116][S.result.win ^ 1]), n = this.anim; this.wait(S.result.why === 'matt' ? 1.6 : .4, () => { if (n === this.anim) this.fall(e); }); }
    this.legal = new Map(); if (S.phase === 'play' && S.turn === S.me && S.me >= 0) for (const m of T0.g.moves()) { const f = from(m); if (!this.legal.has(f)) this.legal.set(f, []); this.legal.get(f).push(m); } this.draw();
    if (S.phase !== 'play') this.idle = 0; else if (k === 'move' || k === 'start') this.idle = 0;
  }
  fall(e) { e.fallen = true; const q = e.g.quaternion.clone(), a = new T.Quaternion().setFromAxisAngle(V(.8, 0, .6).normalize(), 1.44), n = this.anim, y = e.g.position.y; this.tween(.75, k => { if (n !== this.anim) return; const t = k * k, b = k > .8 ? Math.sin((k - .8) / .2 * Math.PI) * .05 : 0; e.g.quaternion.copy(new T.Quaternion().slerp(a, t - b).multiply(q)); e.g.position.y = y + .021 * t; }, () => this.on.sound('fall')); }
  moved(S, ev, tr) {
    const l = tr.last, own = ev.seat === S.me, drop = own && this.dropped === ev.u; this.dropped = null; this.settle(); for (const p of tr.all) { const e = this.men.get(p.id); if (!e) this.place(this.man(p)); else if (!(l.promo && p === l.p)) this.man(p); else e.p = p; if (p !== l.p && p !== l.cap && p !== l.rook) this.place(e ?? this.men.get(p.id)); }
    const e = this.men.get(l.p.id), P = this.people.get(S.seats[ev.seat].pid)?.p, t0 = drop ? 0 : own ? .02 : .55, t1 = drop ? .07 : own ? .42 : 1.12, t2 = t1 + .4, h = HGT[e.y] * .86 * K;
    const w = V(), at = () => { e.g.getWorldPosition(w); w.y += h; return w; }; if (P && !own) { P.carry(at, t0, t1, t2); this.busy = { seat: ev.seat, at: at().clone() }; this.wait(t2, () => { this.busy = null; }); }
    this.glide(e, t1 - t0, t0, drop ? 0 : .055 + (l.cap || (e.y === 2) ? .05 : 0), () => { if (l.promo) { this.man(l.p); this.on.sound('win'); } this.on.sound(l.cap ? 'take' : 'put'); if (S.check) this.on.sound('check'); }); if (l.cap) this.glide(this.men.get(l.cap.id), .5, Math.max(0, t1 - .16), .13); if (l.rook) this.glide(this.men.get(l.rook.id), .4, t1 + .05, .1, () => this.on.sound('put'));
    this.root.localToWorld(this.focus.set(X(l.t), TOP, Z(l.t)));
  }
  // ---- markeringar på rutorna
  draw() {
    const S = this.S, o = []; if (!S) return; const add = (s, k, y = 0) => o.push([s, k, y]), l = this.tr.last; if (l && S.phase !== 'lobby') { add(l.f, 'last'); add(l.t, 'last'); } if (S.check && !S.demo) add(this.tr.g.k[this.tr.g.t], 'check', 1);
    if (this.hint) { add(this.hint[0], 'hint', 2); add(this.hint[1], 'hint', 2); } if (this.sel != null) { add(this.sel, 'sel', 2); for (const m of new Map((this.legal.get(this.sel) ?? []).map(m => [to(m), m])).values()) add(to(m), this.tr.at.has(to(m)) || flag(m) === EP ? 'ring' : 'dot', 3); }
    const c = this.marks.children; while (c.length < o.length) { const m = new T.Mesh(this.hg, this.HM.last); this.marks.add(m); } c.forEach((m, i) => { const q = o[i]; m.visible = !!q; if (!q) return; m.material = this.HM[q[1]]; m.position.set(X(q[0]), BY + .0016 + q[2] * .0002, Z(q[0])); m.renderOrder = 2 + q[2]; });
  }
  setHint(u) { const g = this.tr.g, m = u && g.find(u); this.hint = m ? [from(m), to(m)] : null; this.draw(); }
  // ---- välja och flytta
  under() { // rutan under pekaren: dels pjäsen man träffar, dels rutan på själva brädet
    if (this.mouse.x > 2) return {}; const h = this.hits([...this.men.values()].filter(e => e.p.sq >= 0 && this.held?.id !== e.id).map(e => e.hit))[0], p = V(); this.ray.setFromCamera(this.mouse, this.cam); let sq = null; if (this.ray.ray.intersectPlane(this.plane, p)) { this.root.worldToLocal(p); const f = Math.floor(p.x / SQ + 4), r = Math.floor(4 - p.z / SQ); if (f >= 0 && f < 8 && r >= 0 && r < 8) sq = r * 16 + f; } return { man: h ? this.men.get(h.object.userData.id).p.sq : null, sq };
  }
  mine(s) { return s != null && this.legal.has(s); }
  aim(s, f = this.sel) { return s != null && f != null && (this.legal.get(f) ?? []).filter(m => to(m) === s); }
  press() { const { man, sq } = this.under(); if (this.sel != null && (this.aim(man)?.length || (man === this.sel || !this.mine(man)) && this.aim(sq)?.length)) return false; const s = this.mine(man) ? man : this.mine(sq) ? sq : null; if (s == null) return false; this.was = this.sel === s; this.sel = s; this.held = { id: this.tr.at.get(s).id, on: false }; this.draw(); this.on.sound('pick'); return true; }
  tap(hold) { this.held = null; if (hold) { if (this.was) { this.sel = null; this.draw(); } return; } if (this.sel == null) return this.on.miss?.(this.under()); const { man, sq } = this.under(), a = [man, sq].map(s => this.aim(s)).find(l => l?.length); if (a) return this.go(a, false); this.sel = null; this.draw(); }
  drag(touch) { if (!this.held) return; this.held.on = true; this.held.touch = touch; }
  drop(ok) { const h = this.held; this.held = null; if (!h) return; const e = this.men.get(h.id), { sq } = ok ? this.under() : {}, a = this.aim(sq); this.over.visible = false; if (a?.length) { e.lift = 0; e.g.position.set(X(sq), BY + .012, Z(sq)); return this.go(a, true); } e.g.position.copy(this.spot(e.p)); }
  go(l, drop) { const u = l.map(m => this.tr.g.uci(m)); this.sel = null; this.draw(); if (l.length > 1) { this.promo = { l, drop }; return this.on.promo(u); } this.dropped = drop ? u[0] : null; this.on.move(u[0]); }
  promote(u) { const p = this.promo; this.promo = null; if (!u) { const e = this.men.get(this.tr.at.get(from(p.l[0])).id); return this.place(e); } this.dropped = p.drop ? u : null; this.on.move(u); }
  board(dt) {
    const S = this.S, k = 1 - Math.exp(-14 * dt); if (!S || !this.tr) return; if (S.demo && this.mode === 'menu') this.demo(dt);
    const u = this.mode === 'play' && !this.held ? this.under() : {}, act = this.mine(u.man) || this.mine(u.sq) || this.sel != null && (this.aim(u.man)?.length || this.aim(u.sq)?.length); this.r.domElement.style.cursor = this.held?.on ? 'grabbing' : act ? 'pointer' : 'grab';
    for (const e of this.men.values()) { if (e.busy || e.fallen || this.promo) continue; const h = this.held?.on && this.held.id === e.id; if (h) { const p = V(); this.ray.setFromCamera(this.mouse, this.cam); if (this.ray.ray.intersectPlane(this.plane, p)) { this.root.worldToLocal(p); e.g.position.x += (clamp(p.x, -.34, .34) - e.g.position.x) * Math.min(1, k * 2.2); e.g.position.z += (clamp(p.z, -.34, .34) - e.g.position.z) * Math.min(1, k * 2.2); } const s = this.under().sq; this.over.visible = this.aim(s)?.length > 0; if (this.over.visible) this.over.position.set(X(s), BY + .0026, Z(s)); this.over.renderOrder = 7; } const up = h ? .03 : e.p.sq >= 0 && e.p.sq === this.sel ? .013 : 0; e.lift += (up - e.lift) * k; e.g.position.y = BY + e.lift; }
    // den som tänker länge tar sig om hakan
    if (S.phase === 'play' && S.turn != null) { this.idle = (this.idle ?? 0) + dt; const s = S.seats[S.turn], e = this.people.get(s?.pid); if (this.idle > 5 && e?.p && !e.own) { this.idle = -14 - Math.random() * 10; e.p.ponder(); } }
  }
  demo(dt) { this.dt = (this.dt ?? 2) - dt; if (this.dt > 0 || !this.people.size || [...this.people.values()].some(e => !e.p)) return; this.dt = 3.2 + Math.random() * 2.5; const S = this.S, n = S.moves.length, m = n >= DEMO.length ? [] : DEMO.slice(0, n + 1); if (!m.length) this.dt = 2; const g = track(m).g; this.sync({ ...S, seq: S.seq - 1, moves: m, phase: 'play', turn: g.t, check: false, ev: m.length ? { k: 'move', u: m[n], seat: n % 2 } : { k: 'start' } }); }
}
export const demoMoves = DEMO.slice(0, 16);
