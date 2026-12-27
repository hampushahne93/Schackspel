import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'; import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'; import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { buildWorld, TOP } from './world.js'; import { Person, buildClips } from './person.js';
const ease = t => 1 - Math.pow(1 - t, 3), clamp = T.MathUtils.clamp, V = (x, y, z) => new T.Vector3(x, y, z);
// Jag sitter alltid närmast, motståndaren mittemot. Åskådare och startmenyn ser bordet från sidan
export const HALF = .56, D = HALF + .17; const ME = { x: 0, z: D, ry: Math.PI }, OPP = { x: 0, z: -D, ry: 0 }, LEFT = { x: -D, z: 0, ry: Math.PI / 2 }, RIGHT = { x: D, z: 0, ry: -Math.PI / 2 };
export { T, V, ease, clamp, TOP };
// Rummet, spelarna och kameran. Brädet och pjäserna ligger i board.js
export class Stage {
  constructor(canvas, on) {
    this.on = on; const mobile = matchMedia('(pointer:coarse)').matches; this.hi = !mobile;
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.06; r.localClippingEnabled = true; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; this.maxPR = Math.min(devicePixelRatio, mobile ? 1.6 : 2); r.setPixelRatio(this.maxPR);
    this.scene = new T.Scene(); this.scene.background = new T.Color(0x0c1212); this.cam = new T.PerspectiveCamera(58, 1, .04, 20); this.scene.add(this.cam);
    this.people = new Map(); this.src = {}; this.tw = []; this.yaw = 0; this.pitch = 0; this.dragYaw = 0; this.dragPitch = 0; this.t = 0; this.ray = new T.Raycaster(); this.mouse = new T.Vector2(9, 9); this.lastDrag = -9; this.mode = 'menu'; this.camPos = V(0, 1.5, 2); this.fps = [];
    this.input(canvas); addEventListener('resize', () => this.resize()); this.resize();
  }
  async load(progress) {
    const man = new T.LoadingManager(); man.onProgress = (_, a, b) => progress?.(a / b); const L = new T.TextureLoader(man); this.gl = new GLTFLoader(man).setMeshoptDecoder(MeshoptDecoder);
    const [env, anim] = await Promise.all([new HDRLoader(man).loadAsync('/assets/ljus.hdr'), fetch('/assets/anim.json').then(r => r.json()), document.fonts.load('700 40px Bricolage')]);
    env.mapping = T.EquirectangularReflectionMapping; const pm = new T.PMREMGenerator(this.r); this.scene.environment = pm.fromEquirectangular(env).texture; this.scene.environmentIntensity = 1.5; pm.dispose(); env.dispose();
    buildClips(anim); this.w = await buildWorld(this.scene, L, this.gl, this.hi); this.w.setTable(HALF);
    await this.props(L); }
  model(ch) {
    return this.src[ch] ??= this.gl.loadAsync(`/assets/${ch}.glb`).then(g => {
      const hair = []; g.scene.traverse(o => {
        if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; const m = o.material; m.envMapIntensity = 1; for (const k of ['map', 'normalMap']) if (m[k]) m[k].anisotropy = this.hi ? 8 : 4;
        if (m.name === 'opacity') { m.transparent = false; m.alphaTest = .5; m.side = T.DoubleSide; m.roughness = .62; hair.push(o); }
        if (m.name === 'head') { m.normalScale.setScalar(1.1); // huden släpper igenom lite varmt ljus
          m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
            { float e = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 2.5); float lum = dot(reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, vec3(.4)); reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(.05, .02, .012) * (1. + 1.6 * e) + diffuseColor.rgb * vec3(.20, .06, .03) * lum * (1. - lum) * .6; }`); }; }
        if (m.name === 'body') m.normalScale.setScalar(1.15);
      });
      // håret ritas två gånger: en tät kärna och mjuka toppar ovanpå
      for (const o of hair) { const f = o.clone(); f.material = o.material.clone(); Object.assign(f.material, { name: 'opacity', transparent: true, depthWrite: false, alphaTest: .03 }); f.castShadow = false; f.renderOrder = 1; if (o.isSkinnedMesh) f.bind(o.skeleton, o.bindMatrix); o.parent.add(f); } return g.scene;
    });
  }
  resize() { const w = innerWidth, h = innerHeight; this.r.setSize(w, h, false); this.cam.aspect = w / h; const a = w / h; this.cam.fov = a > 1.95 ? 55 : a > 1.5 ? 60 : a > 1 ? 66 : a > .7 ? 72 : 80; this.cam.updateProjectionMatrix(); this.portrait = a < 1; }
  input(c) {
    let d = null; const set = e => this.mouse.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2);
    c.addEventListener('pointerdown', e => { if (d) return; set(e); d = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: this.dragYaw, pitch: this.dragPitch, moved: false, touch: e.pointerType !== 'mouse' }; d.hold = this.mode === 'play' && this.press(d.touch); c.setPointerCapture(e.pointerId); });
    c.addEventListener('pointermove', e => { if (d && e.pointerId !== d.id) return; set(e); if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (Math.hypot(dx, dy) > 9) d.moved = true; if (d.moved && d.hold) this.drag(d.touch); else if (d.moved && this.mode === 'play') { this.dragYaw = clamp(d.yaw + dx * .0032, -1.25, 1.25); this.dragPitch = clamp(d.pitch + dy * .0022, -.35, .5); this.lastDrag = this.t; } });
    const up = e => { if (!d || e.pointerId !== d.id) return; set(e); const q = d; d = null; if (e.type === 'pointerup' && this.mode === 'play') { if (q.moved && q.hold) this.drop(true); else if (!q.moved) this.tap(q.hold); } else this.drop(false); if (q.touch) this.mouse.set(9, 9); }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('pointerleave', () => { if (!d) this.mouse.set(9, 9); });
  }
  hits(list) { this.ray.setFromCamera(this.mouse, this.cam); return this.ray.intersectObjects(list, false); }
  // ---- animationer
  tween(dur, fn, done, delay = 0) { this.tw.push({ t: -delay, d: dur, fn, done }); }
  // ---- tillstånd
  slotOf(i) { const S = this.S; if (S.phase === 'lobby') return i ? RIGHT : LEFT; if (S.me < 0) return S.seats[i]?.color ? RIGHT : LEFT; return i === S.me ? ME : OPP; }
  wait(sec, fn) { this.tween(.001, () => { }, fn, sec); }
  sync(S) { const prev = this.S; this.S = S; this.syncPeople(S); const fresh = !prev || prev.code !== S.code || prev.me !== S.me; this.game(S, fresh ? null : S.ev, fresh ? null : prev); }
  syncPeople(S) {
    const keep = new Set(); S.seats.forEach((s, i) => {
      keep.add(s.pid); let e = this.people.get(s.pid); const sl = this.slotOf(i), own = i === S.me && S.phase !== 'lobby';
      if (!e || e.char !== s.char || e.own !== own) { if (e) this.dismiss(s.pid); e = { char: s.char, own, g: new T.Group() }; e.chair = this.w.chair(); e.mug = this.w.drink(i); e.g.add(e.chair, e.mug); e.chair.visible = !own; this.scene.add(e.g); this.people.set(s.pid, e); this.model(s.char).then(src => { if (this.people.get(s.pid) !== e) return; const p = e.p = new Person(src, s.char); p.own = own; e.g.add(p.root); if (own) p.body.traverse(o => { if (!o.isMesh) return; if (o.material.name !== 'body') o.visible = false; else { o.material = o.material.clone(); o.material.clippingPlanes = [this.clip ??= new T.Plane(V(0, 0, -1), 1), new T.Plane(V(0, -1, 0), 1.06)]; } }); }); }
      e.i = i; e.slot = sl; e.g.position.set(sl.x, 0, sl.z); e.g.rotation.y = sl.ry; e.mug.position.set(.44, TOP - .0008, .225); e.mug.visible = !own;
    }); for (const k of [...this.people.keys()]) if (!keep.has(k)) this.dismiss(k);
  }
  dismiss(k) { const e = this.people.get(k); if (!e) return; this.scene.remove(e.g); this.people.delete(k); }
  headPos(i) { const s = this.slotOf(i), e = this.people.get(this.S.seats[i]?.pid), v = V(s.x, 1.3, s.z); if (e?.p && !e.own) { e.p.b.Head.getWorldPosition(v); v.y += .08; } return v; }
  // ---- varje bildruta
  frame(dt) {
    this.t += dt; const S = this.S; this.w.update(this.t, dt); for (const w of [...this.tw]) { w.t += dt; if (w.t < 0) continue; const k = Math.min(1, w.t / w.d); w.fn(k); if (k >= 1) { this.tw.splice(this.tw.indexOf(w), 1); w.done?.(); } }
    if (S) for (const e of this.people.values()) {
      if (!e.p) continue; const act = S.phase === 'play' && S.turn === e.i; e.glance = (e.glance ?? 1) - dt; if (e.glance < 0) { e.glance = 2.5 + Math.random() * 5; e.gk = Math.random(); }
      // den som är vid draget tittar på brädet, den andra tittar upp ibland
      const o = S.seats.length > 1 ? e.i ^ 1 : e.i, up = !act && e.gk > .55, look = this.busy?.seat === e.i ? this.busy.at : this.focus; if (up && o !== e.i) e.p.look.copy(o === S.me ? this.camPos : this.headPos(o)); else if (up) e.p.look.set(0, 1.2, 1.5); else e.p.look.copy(look).setY(TOP);
    }
    this.camera(dt); this.board(dt); if (S && S.me >= 0) { const e = this.people.get(S.seats[S.me].pid); if (e?.p) e.p.root.visible = !e.own; } for (const e of this.people.values()) e.p?.update(Math.min(dt, .1)); this.r.render(this.scene, this.cam);
  }
  camera(dt) {
    const c = this.cam, S = this.S, k = 1 - Math.exp(-3.2 * dt), a0 = c.aspect; let p, pit, look = 0;
    if (this.mode === 'menu') { const a = Math.sin(this.t * .07) * .3 + .22, R = this.portrait ? 2.0 : 1.62; c.position.set(Math.sin(a) * R, 1.42 + Math.sin(this.t * .1) * .04, Math.cos(a) * R); c.lookAt(this.portrait ? 0 : -.44 * Math.cos(a), this.portrait ? .62 : .93, this.portrait ? 0 : .44 * Math.sin(a)); this.camPos.copy(c.position); this.pitch = null; return; }
    const spec = !S || S.me < 0; if (this.clip) this.clip.constant = D - .06; if (this.t - this.lastDrag > 3.5) { const q = 1 - Math.exp(-1.6 * dt); this.dragYaw -= this.dragYaw * q; this.dragPitch -= this.dragPitch * q; }
    if (this.top) { p = V(0, this.portrait ? 1.86 : 1.66, this.portrait ? .2 : .27); pit = this.portrait ? -1.36 : -1.24; }
    else { p = this.portrait ? V(0, 1.72, .92) : V(0, spec ? 1.64 : 1.72, spec ? 1.0 : .7); pit = this.portrait ? -.8 : spec ? -.66 : -.78; }
    this.eye ??= p.clone(); if (this.snap || this.pitch == null) { this.eye.copy(p); this.pitch = pit; this.snap = false; } this.eye.lerp(p, k); this.pitch += (pit - this.pitch) * k; this.camPos.copy(this.eye); c.position.copy(this.eye); c.position.y += Math.sin(this.t * 1.1) * .002;
    const mx = this.mouse.x < 2 && this.hi && !this.held ? this.mouse.x : 0; this.px = (this.px ?? 0) + (mx * -.035 - (this.px ?? 0)) * k; c.rotation.set(this.pitch + this.dragPitch, this.dragYaw + this.px, 0, 'YXZ'); c.updateMatrixWorld();
  }
  tags() { const S = this.S, o = []; if (!S) return o; S.seats.forEach((s, i) => { if (i === S.me) return; const v = this.headPos(i); v.y += .19; v.project(this.cam); const behind = v.z > 1; o.push({ i, x: behind ? (v.x > 0 ? -1.2 : 1.2) : v.x, y: v.y }); }); return o; }
  quality(dt) { this.fps.push(dt); if (this.fps.length < 50) return; const a = this.fps.sort((x, y) => x - y)[25]; this.fps = []; const p = this.r.getPixelRatio(); if (a > 1 / 28 && p > .8) this.r.setPixelRatio(Math.max(.8, p * .82)), this.resize(); else if (a < 1 / 57 && p < this.maxPR && (this.ups = (this.ups ?? 0) + 1) < 3) this.r.setPixelRatio(Math.min(this.maxPR, p * 1.1)), this.resize(); }
}
