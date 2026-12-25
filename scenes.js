// three.js сцены-объяснялки для «Архитектурной физики». Каждая: {scene,camera,controls,update(t,dt,p),info(p),fit?}
import * as THREE from 'three';

const C = { gold:0xffc94a, cyan:0x4cc3ff, pink:0xff3d7f, green:0x3fd68a, violet:0xb48cff, orange:0xff8a3d, red:0xff5a4e, white:0xeef3f6, dim:0x41505c, wall:0x8a97ad, dark:0x262f42, wood:0xb07a4a };
const mat = (c, o={}) => new THREE.MeshStandardMaterial({ color:c, roughness:.5, metalness:.1, ...o });
const glow = (c, o={}) => new THREE.MeshBasicMaterial({ color:c, ...o });
const box = (w, h, d, c, o) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c, o));
const sph = (r, c, o) => new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16), mat(c, o));
const V = (x=0, y=0, z=0) => new THREE.Vector3(x, y, z);
const lg = Math.log10;
const fmt = (x, d=3) => { if (!isFinite(x)) return '∞'; if (x === 0) return '0'; const a = Math.abs(x); if (a >= 1e5 || a < 1e-2){ const e = Math.floor(lg(a)); return (x/10**e).toFixed(2).replace('.', ',') + '×10' + String(e).replace('-', '⁻').replace(/\d/g, c => '⁰¹²³⁴⁵⁶⁷⁸⁹'[c]); } return String(+x.toPrecision(d)).replace('.', ','); };
export { fmt };

/* text sprite: any length, crisp (3× canvas), optional plate */
function txt(s, { color='#fff', size=1, bg=null, bold=700, border=null }={}){
  const k = 3, fs = 40 * k, cv = document.createElement('canvas'), g = cv.getContext('2d');
  g.font = `${bold} ${fs}px Rubik, sans-serif`; const w = Math.ceil(g.measureText(s).width) + (bg ? 40*k : 12*k), h = fs + (bg ? 26*k : 14*k);
  cv.width = w; cv.height = h; g.font = `${bold} ${fs}px Rubik, sans-serif`;
  if (bg){ g.fillStyle = bg; const r = 14*k; g.beginPath(); g.roundRect(2, 2, w - 4, h - 4, r); g.fill(); if (border){ g.lineWidth = 3*k; g.strokeStyle = border; g.stroke(); } }
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, w/2, h/2 + 2*k);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map:t, depthTest:false, transparent:true })); sp.renderOrder = 10;
  const H = .42 * size; sp.scale.set(H * w / h, H, 1); sp.userData.keep = 1;
  sp.set = (ns) => { if (ns === s) return; s = ns; g.clearRect(0, 0, w, h); const nw = Math.ceil((g.font = `${bold} ${fs}px Rubik, sans-serif`, g.measureText(s).width)) + (bg ? 40*k : 12*k);
    if (nw > cv.width){ cv.width = nw; } const W = cv.width; g.font = `${bold} ${fs}px Rubik, sans-serif`; g.clearRect(0, 0, W, h);
    if (bg){ g.fillStyle = bg; g.beginPath(); g.roundRect(2, 2, W - 4, h - 4, 14*k); g.fill(); if (border){ g.lineWidth = 3*k; g.strokeStyle = border; g.stroke(); } }
    g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, W/2, h/2 + 2*k); t.dispose(); sp.material.map = new THREE.CanvasTexture(cv); sp.material.map.colorSpace = THREE.SRGBColorSpace; sp.scale.set(H * W / h, H, 1); };
  return sp;
}
function line(pts, color, o={}){ const g = new THREE.BufferGeometry().setFromPoints(pts); const m = o.dash ? new THREE.LineDashedMaterial({ color, dashSize:o.dash, gapSize:o.dash*.6, transparent:true, opacity:o.op ?? 1 }) : new THREE.LineBasicMaterial({ color, transparent:true, opacity:o.op ?? 1 }); const l = new THREE.Line(g, m); if (o.dash) l.computeLineDistances(); return l; }
function setLine(l, pts){ l.geometry.setFromPoints(pts); l.geometry.attributes.position.needsUpdate = true; if (l.material.isLineDashedMaterial) l.computeLineDistances(); }
function arrow(dir, origin, len, color){ return new THREE.ArrowHelper(dir.clone().normalize(), origin, len, color, Math.min(.45, len*.35), Math.min(.26, len*.22)); }
function base(camPos=[0,3,10], look=[0,0,0], floorY=-2){
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x223344, 1.1));
  const d = new THREE.DirectionalLight(0xffffff, 1.5); d.position.set(4, 9, 6); scene.add(d);
  const camera = new THREE.PerspectiveCamera(45, 1, .1, 300); camera.position.set(...camPos); camera.lookAt(...look);
  const grid = new THREE.GridHelper(20, 40, 0x2a3a46, 0x1c2a33); grid.position.y = floorY; scene.add(grid);
  return { scene, camera, fit:{ c:V(...look) } };
}
/* loudspeaker: cabinet + cone that pumps */
function speaker(col=C.dark){ const g = new THREE.Group(); const cab = box(1.1, 1.6, 1, col); g.add(cab);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(.42, .3, 32, 1, true), mat(0x11161f, { side:THREE.DoubleSide })); cone.rotation.z = -Math.PI/2; cone.position.set(.56, .2, 0); g.add(cone);
  const dust = sph(.12, C.gold); dust.position.set(.62, .2, 0); g.add(dust);
  const tw = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, .05, 20), mat(0x11161f)); tw.rotation.z = Math.PI/2; tw.position.set(.53, -.45, 0); g.add(tw);
  g.pump = (s) => { cone.position.x = .56 + s*.06; dust.position.x = .62 + s*.07; }; return g; }
/* expanding sound rings (wave fronts) */
function rings(n, color, { flat=true, maxR=6, speed=1.6, op=.8, tube=.025 }={}){
  const g = new THREE.Group(); const R = [];
  for (let i = 0; i < n; i++){ const m = new THREE.Mesh(new THREE.TorusGeometry(1, tube, 6, 64), glow(color, { transparent:true, opacity:op })); if (flat) m.rotation.x = Math.PI/2; g.add(m); R.push(m); }
  g.tick = (t, gain=1, sc=1) => R.forEach((m, i) => { const ph = ((t*speed/maxR + i/n) % 1), r = .2 + ph*maxR*sc; m.scale.setScalar(r); m.material.opacity = op*(1 - ph)*gain; m.visible = gain > .01; });
  return g; }
function person(col=C.cyan){ const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.CapsuleGeometry(.22, .6, 4, 12), mat(col)); b.position.y = .55; g.add(b); const h = sph(.2, 0xffd9b8); h.position.y = 1.2; g.add(h); return g; }

export const SCENES = {

/* 1 · longitudinal wave from a speaker: particles compress and stretch */
wave(){
  const { scene, camera, fit } = base([1, 2.6, 11.5], [1, 0, 0]);
  const sp = speaker(); sp.position.set(-4.6, 0, 0); scene.add(sp);
  const NX = 90, NY = 9, NZ = 4, N = NX*NY*NZ, g = new THREE.BufferGeometry(), P = new Float32Array(N*3), Cc = new Float32Array(N*3), x0 = [];
  for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) for (let k = 0; k < NZ; k++){ const n = x0.length; x0.push(-3.9 + i*.11 + (Math.random()-.5)*.03); P[n*3+1] = -1 + j*.25 + (Math.random()-.5)*.05; P[n*3+2] = -.5 + k*.33; }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(Cc, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ size:.09, vertexColors:true })); scene.add(pts);
  const brk = line([V(), V()], C.gold), lb = txt('λ', { color:'#ffc94a', size:1.2 }); scene.add(brk, lb);
  const tag = txt('', { bg:'rgba(10,16,28,.9)', border:'#ffc94a', size:.8 }); tag.position.set(1, 2.3, 0); scene.add(tag);
  const sq = txt('сжатие', { color:'#ff7aa6', size:.65 }), rz = txt('разрежение', { color:'#7fd3ff', size:.65 }); scene.add(sq, rz);
  const ar = arrow(V(1, 0, 0), V(-3.6, -1.8, 0), 9, C.gold); scene.add(ar); const al = txt('направление волны →', { color:'#ffc94a', size:.55 }); al.position.set(.9, -2.15, 0); scene.add(al);
  const cA = new THREE.Color(0xff3d7f), cB = new THREE.Color(0x4cc3ff);
  return { scene, camera, fit,
    controls:[{ id:'f', label:'частота f, Гц', min:100, max:1000, step:10, v:340 }, { id:'A', label:'амплитуда (громкость)', min:.02, max:.12, step:.01, v:.07 }],
    update(t, dt, p){ const lam = 343 / p.f, lv = Math.min(6, Math.max(.8, lam*2.2)), kk = 2*Math.PI/lv, w = 2*Math.PI*.55;
      for (let n = 0; n < N; n++){ const s = Math.sin(kk*(x0[n] + 3.9) - w*t); P[n*3] = x0[n] + p.A*s*(1.5); const c = -Math.cos(kk*(x0[n] + 3.9) - w*t); const col = c > 0 ? cA.clone().lerp(new THREE.Color(0xffffff), 1 - c*.8) : cB.clone().lerp(new THREE.Color(0xffffff), 1 + c*.8); Cc[n*3] = col.r; Cc[n*3+1] = col.g; Cc[n*3+2] = col.b; }
      g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; sp.pump(Math.sin(w*t)*p.A*8);
      // compression crest positions: kk*x - w t = π  (mod 2π)
      let xc = ((w*t + Math.PI) / kk) % lv - 3.9; while (xc < -3.4) xc += lv; const xe = xc + lv;
      setLine(brk, [V(xc, 1.35, 0), V(xc, 1.55, 0), V(xe, 1.55, 0), V(xe, 1.35, 0)]); lb.position.set((xc + xe)/2, 1.85, 0); brk.visible = lb.visible = xe < 6;
      sq.position.set(xc, -1.45, .6); rz.position.set(xc + lv/2 < 6 ? xc + lv/2 : xc - lv/2, -1.45, .6);
      tag.set(`f = ${p.f} Гц   λ = v/f = ${fmt(lam)} м`); },
    info:p => `λ = v / f = 343 / ${p.f} = <b>${fmt(343/p.f)} м</b> · период T = 1/f = ${fmt(1000/p.f)} мс`,
    word(w){ } };
},

/* 2 · hearing range on a log ruler */
hearing(){
  const { scene, camera, fit } = base([0, 2, 12], [0, 0, 0]);
  const X = f => -5.5 + (lg(f) - 0)/5*11;              // 1 Гц … 100 кГц
  const zone = (a, b, col, name, y=0) => { const w = X(b) - X(a), m = box(w, .5, .6, col, { emissive:col, emissiveIntensity:.25 }); m.position.set(X(a) + w/2, y, 0); scene.add(m); const l = txt(name, { color:'#fff', size:.6 }); l.position.set(X(a) + w/2, .7, 0); scene.add(l); return m; };
  zone(1, 16, C.violet, 'инфразвук'); zone(16, 20000, C.gold, 'слышимый звук'); zone(20000, 100000, C.cyan, 'ультразвук');
  [[16, '16 Гц'], [20000, '20 кГц'], [1000, '1 кГц'], [16000, '16 кГц · взрослые']].forEach(([f, s], i) => { const tk = box(.04, .9, .62, 0xffffff); tk.position.set(X(f), -.1, 0); scene.add(tk); const l = txt(s, { color:i < 2 ? '#ffc94a' : '#9fb3c2', size:.5 }); l.position.set(X(f), i % 2 ? -.95 : -.75, 0); scene.add(l); });
  const sens = box(X(3000) - X(1000), .12, .64, C.green, { emissive:C.green, emissiveIntensity:.6 }); sens.position.set((X(1000) + X(3000))/2, .32, 0); scene.add(sens);
  const sl = txt('максимум чувствительности 1–3 кГц', { color:'#3fd68a', size:.5 }); sl.position.set((X(1000) + X(3000))/2, 1.25, 0); scene.add(sl);
  const ear = new THREE.Group(); const lobe = new THREE.Mesh(new THREE.TorusGeometry(.55, .18, 12, 32, Math.PI*1.4), mat(0xffc8a8)); lobe.rotation.z = -.6; ear.add(lobe); const hole = sph(.16, 0x3a2418); hole.position.set(.05, .05, 0); ear.add(hole); ear.position.set(0, 2.4, 0); scene.add(ear);
  const mk = new THREE.Mesh(new THREE.ConeGeometry(.22, .45, 4), glow(0xffffff)); mk.rotation.z = Math.PI; scene.add(mk);
  const tag = txt('', { bg:'rgba(10,16,28,.9)', border:'#ffc94a', size:.7 }); scene.add(tag);
  const rr = rings(5, C.gold, { flat:false, maxR:1.4, speed:1.1, op:.6 }); rr.rotation.y = Math.PI/2; ear.add(rr);
  return { scene, camera, fit,
    controls:[{ id:'lf', label:'частота (лог. шкала): 10^x Гц', min:.3, max:4.9, step:.05, v:3 }],
    update(t, dt, p){ const f = 10**p.lf, x = X(f); mk.position.set(x, .95, 0); tag.position.set(x, 1.75, 0);
      const hear = f >= 16 && f <= 20000; tag.set(`${f >= 1000 ? fmt(f/1000) + ' кГц' : fmt(f) + ' Гц'} — ${hear ? 'слышим' : f < 16 ? 'инфразвук' : 'ультразвук'}`);
      rr.tick(t, hear ? 1 : 0); ear.rotation.y = Math.sin(t*.6)*.2; },
    info:p => { const f = 10**p.lf; return `f = <b>${fmt(f)} Гц</b> — ${f >= 16 && f <= 20000 ? 'в слышимом диапазоне 16 Гц…20 кГц' : f < 16 ? 'ниже 16 Гц — инфразвук' : 'выше 20 кГц — ультразвук'}`; } };
},

/* 3 · speed race in four media */
media(){
  const { scene, camera, fit } = base([0, 4.5, 11], [0, -.3, 0]);
  const M = [['воздух', 340, 0x9fd8ff], ['вода', 1450, 0x3d8bff], ['бетон', 4472, 0xb9b2a5], ['сталь', 5164, 0xc9d3e0]];
  const L = 10, lanes = M.map(([n, v, c], i) => { const z = -1.8 + i*1.2, lane = box(L, .12, .9, c, { roughness:.8 }); lane.position.set(0, -1.2, z); scene.add(lane);
    const pulse = sph(.22, C.gold, { emissive:C.gold, emissiveIntensity:.8 }); scene.add(pulse); const lb = txt(`${n} · ${v} м/с`, { color:'#fff', size:.55 }); lb.position.set(-L/2 - 1.6, -1, z); scene.add(lb); return { pulse, v, z, lb }; });
  const fin = box(.08, .8, 5, 0xffffff); fin.position.set(L/2, -.9, 0); scene.add(fin);
  const tl = txt('', { bg:'rgba(10,16,28,.9)', border:'#ffc94a', size:.7 }); tl.position.set(0, 1.6, 0); scene.add(tl);
  return { scene, camera, fit,
    controls:[{ id:'T', label:'температура воздуха, °C', min:-30, max:40, step:1, v:20 }],
    update(t, dt, p){ const vAir = 331 + .6*p.T; lanes[0].v = vAir; lanes[0].lb.set(`воздух · ${Math.round(vAir)} м/с`);
      const per = 4.2, ph = t % per; lanes.forEach(o => { const x = Math.min(L/2, -L/2 + o.v/5164*L*ph/1.2); o.pulse.position.set(x, -.9, o.z); o.pulse.scale.setScalar(1 + .25*Math.sin(t*12)); });
      tl.set(`в стали в ${fmt(5164/vAir, 2)} раза быстрее, чем в воздухе`); },
    info:p => `v(воздух) ≈ 331 + 0,6·t = <b>${Math.round(331 + .6*p.T)} м/с</b> при ${p.T} °C · теплее воздух — быстрее звук` };
},

/* 4 · decibel tower 0…140 dB */
db(){
  const { scene, camera, fit } = base([3.5, 2.2, 12.5], [0, 1.2, 0], -2.4);
  const H = 7, Y = L => -2.2 + L/140*H;
  const col = new THREE.Mesh(new THREE.BoxGeometry(.7, H, .7), mat(0x1b2536)); col.position.set(0, -2.2 + H/2, 0); scene.add(col);
  for (let L = 0; L <= 140; L += 10){ const tk = box(L % 20 ? .9 : 1.2, .03, .75, 0x9fb3c2); tk.position.set(0, Y(L), 0); scene.add(tk); if (L % 20 === 0){ const l = txt(`${L} дБ`, { color:'#9fb3c2', size:.45 }); l.position.set(-1.25, Y(L), 0); scene.add(l); } }
  const S = [[0, 'порог слышимости', '#3fd68a'], [20, 'шёпот', '#fff'], [40, 'тихий разговор', '#fff'], [60, 'улица', '#fff'], [80, 'машбюро', '#fff'], [90, 'грузовик', '#fff'], [100, 'дисковая пила', '#fff'], [120, 'самолёт, 25 м', '#ff9a6e'], [140, 'порог боли', '#ff3d7f']];
  S.forEach(([L, s, c], i) => { const l = txt(s, { color:c, size:.48, bg:'rgba(10,16,28,.8)' }); l.position.set(2.1 + (i % 2)*.25, Y(L), 0); scene.add(l); const ln = line([V(.4, Y(L), 0), V(1.0, Y(L), 0)], 0x5b6b7c); scene.add(ln); });
  const fill = new THREE.Mesh(new THREE.BoxGeometry(.5, 1, .5), glow(C.gold)); scene.add(fill);
  const tag = txt('', { bg:'rgba(10,16,28,.92)', border:'#ffc94a', size:.62 }); scene.add(tag);
  const sp = speaker(); sp.scale.setScalar(.8); sp.position.set(-3.6, -1.5, 0); scene.add(sp); const rr = rings(5, C.gold, { flat:false, maxR:2.4, speed:1.4 }); rr.rotation.y = Math.PI/2; rr.position.set(-3.1, -1.34, 0); scene.add(rr);
  return { scene, camera, fit,
    controls:[{ id:'L', label:'уровень L, дБ', min:0, max:140, step:1, v:60 }],
    update(t, dt, p){ const y = Y(p.L), h = Math.max(.02, y + 2.2); fill.scale.y = h; fill.position.set(0, -2.2 + h/2, 0); fill.material.color.set(p.L >= 120 ? C.pink : p.L >= 85 ? C.orange : C.gold);
      tag.position.set(0, y + .55, .5); tag.set(`${Math.round(p.L)} дБ`); rr.tick(t, .25 + p.L/140, .4 + p.L/140); sp.pump(Math.sin(t*20)*p.L/140); },
    info:p => `I = I₀·10^(L/10) = <b>${fmt(1e-12*10**(p.L/10))} Вт/м²</b> · p = p₀·10^(L/20) = <b>${fmt(2e-5*10**(p.L/20))} Па</b>` };
},

/* 5 · adding levels: n identical sources + one extra */
sum(){
  const { scene, camera, fit } = base([0, 3.2, 12], [0, .4, 0], -2);
  const spk = []; for (let i = 0; i < 10; i++){ const s = speaker(i % 2 ? 0x2b3448 : C.dark); s.scale.setScalar(.55); s.rotation.y = -Math.PI/2; s.position.set(-4.5 + (i % 5)*1.1, -1.55, -2.4 + Math.floor(i/5)*1.2); scene.add(s); spk.push(s); }
  const ex = speaker(0x5a2a3a); ex.scale.setScalar(.7); ex.rotation.y = -Math.PI/2; ex.position.set(2.2, -1.45, -1.8); scene.add(ex);
  const mkBar = (x, col, name) => { const b = new THREE.Mesh(new THREE.BoxGeometry(.8, 1, .8), mat(col, { emissive:col, emissiveIntensity:.35 })); b.position.x = x; scene.add(b); const l = txt(name, { color:'#9fb3c2', size:.5 }); l.position.set(x, -2.35, .6); scene.add(l); const v = txt('', { color:'#fff', size:.7, bg:'rgba(10,16,28,.85)' }); scene.add(v); return { b, v, x }; };
  const B1 = mkBar(-1, C.cyan, 'один источник'), B2 = mkBar(.4, C.pink, 'второй (другой)'), BS = mkBar(2.6, C.gold, 'СУММА');
  const plus = txt('+', { color:'#fff', size:1.4 }); plus.position.set(-.3, 1, 0); scene.add(plus); const eq = txt('=', { color:'#fff', size:1.4 }); eq.position.set(1.5, 1, 0); scene.add(eq);
  const H = L => .05 + L/100*3.6, setB = (o, L) => { const h = H(L); o.b.scale.y = h; o.b.position.y = -2 + h/2; o.v.position.set(o.x, -2 + h + .45, .5); o.v.set(L > 0 ? `${fmt(L, 3)} дБ` : '—'); o.b.visible = L > 0; };
  const rr = rings(6, C.gold, { maxR:4.5, speed:1.6, op:.5 }); rr.position.set(-2.3, -1.9, -1.8); scene.add(rr);
  return { scene, camera, fit,
    controls:[{ id:'n', label:'одинаковых источников n', min:1, max:10, step:1, v:2 }, { id:'L1', label:'уровень одного L₁, дБ', min:30, max:95, step:1, v:80 }, { id:'L2', label:'ещё один другой L₂, дБ (0 = нет)', min:0, max:95, step:1, v:0 }],
    update(t, dt, p){ spk.forEach((s, i) => { s.visible = i < p.n; s.pump && s.pump(Math.sin(t*18 + i)*.6); }); ex.visible = p.L2 > 0; ex.pump(Math.sin(t*15)*.6);
      const Ls = 10*lg(p.n*10**(p.L1/10) + (p.L2 > 0 ? 10**(p.L2/10) : 0));
      setB(B1, p.L1 + (p.n > 1 ? 0 : 0)); B1.v.set(p.n > 1 ? `${p.L1} дБ × ${p.n}` : `${p.L1} дБ`); setB(B2, p.L2); setB(BS, Ls); plus.visible = eq.visible = true; rr.tick(t, 1, .6 + p.n*.05); },
    info:p => { const Ls = 10*lg(p.n*10**(p.L1/10) + (p.L2 > 0 ? 10**(p.L2/10) : 0)); return p.L2 > 0 ? `L = 10·lg(${p.n}·10^${fmt(p.L1/10)} + 10^${fmt(p.L2/10)}) = <b>${fmt(Ls)} дБ</b> · разность ${Math.abs(10*lg(p.n)+p.L1-p.L2).toFixed(1)} дБ` : `L = L₁ + 10·lg n = ${p.L1} + 10·lg ${p.n} = <b>${fmt(Ls)} дБ</b>`; } };
},

/* 6 · level vs distance: point source (spheres) or line source (road, cylinders) */
distance(){
  const { scene, camera, fit } = base([0, 6.5, 12], [1.5, -1, 0], -2);
  const src = sph(.35, C.pink, { emissive:C.pink, emissiveIntensity:.6 }); src.position.set(-4, -1.4, 0); scene.add(src);
  const road = box(.9, .06, 14, 0x2b2f36); road.position.set(-4, -1.95, 0); scene.add(road); const cars = []; for (let i = 0; i < 4; i++){ const c = box(.5, .35, .9, [C.red, C.cyan, C.gold, C.green][i]); c.position.set(-4, -1.7, 0); scene.add(c); cars.push(c); }
  const shells = []; for (let i = 0; i < 4; i++){ const s = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI*2, 0, Math.PI/2), glow(C.gold, { transparent:true, opacity:.12, side:THREE.DoubleSide, depthWrite:false })); s.position.set(-4, -1.95, 0); scene.add(s); shells.push(s); }
  const cyls = []; for (let i = 0; i < 4; i++){ const s = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 14, 40, 1, true, 0, Math.PI), glow(C.gold, { transparent:true, opacity:.1, side:THREE.DoubleSide, depthWrite:false })); s.rotation.x = Math.PI/2; s.rotation.y = 0; s.position.set(-4, -1.95, 0); scene.add(s); cyls.push(s); }
  const man = person(); scene.add(man); const tag = txt('', { bg:'rgba(10,16,28,.92)', border:'#ffc94a', size:.62 }); scene.add(tag);
  const rl = line([V(), V()], C.gold, { dash:.2 }); scene.add(rl); const rlab = txt('', { color:'#ffc94a', size:.55 }); scene.add(rlab);
  const X = r => -4 + 1.2 + lg(r)/2*8;                        // 1 … 100 м → screen
  return { scene, camera, fit,
    controls:[{ id:'r', label:'расстояние r, м', min:1, max:100, step:1, v:10 }, { id:'line', label:'тип: 0 — точечный, 1 — линейный (дорога)', min:0, max:1, step:1, v:0 }, { id:'L1', label:'уровень на 1 м, дБ', min:60, max:110, step:1, v:90 }],
    update(t, dt, p){ const ln = p.line > .5; src.visible = !ln; road.visible = ln; cars.forEach((c, i) => { c.visible = ln; c.position.z = ((t*3 + i*3.5) % 14) - 7; });
      shells.forEach((s, i) => { s.visible = !ln; const ph = (t*.35 + i/4) % 1, R = .3 + ph*9; s.scale.setScalar(R); s.material.opacity = .16*(1 - ph); });
      cyls.forEach((s, i) => { s.visible = ln; const ph = (t*.35 + i/4) % 1, R = .3 + ph*9; s.scale.set(R, 1, R); s.material.opacity = .14*(1 - ph); });
      const x = X(p.r); man.position.set(x, -2, 0); const L = p.L1 - (ln ? 10 : 20)*lg(p.r);
      tag.position.set(x, .3, 0); tag.set(`${fmt(L, 3)} дБ`); setLine(rl, [V(-4, -1.9, .3), V(x, -1.9, .3)]); rlab.position.set((x - 4)/2, -1.55, .3); rlab.set(`r = ${p.r} м`); },
    info:p => { const ln = p.line > .5, L = p.L1 - (ln ? 10 : 20)*lg(p.r); return `${ln ? 'линейный: L = L₁ − 10·lg(r₂/r₁)' : 'точечный: L = L₁ − 20·lg(r₂/r₁)'} = <b>${fmt(L)} дБ</b> · удвоил r → −${ln ? 3 : 6} дБ`; } };
},

/* 7 · reverberation: rays bounce in a hall and fade; decay curve */
room(){
  const { scene, camera, fit } = base([5.5, 5, 10.5], [0, -.2, 0], -2);
  const G = new THREE.Group(); scene.add(G);
  const wm = new THREE.MeshStandardMaterial({ color:0x9aa6b8, transparent:true, opacity:.22, side:THREE.DoubleSide, depthWrite:false });
  const hall = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), wm); G.add(hall); const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color:0x9fd8ff })); G.add(edges);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat(C.wood)); floor.rotation.x = -Math.PI/2; G.add(floor);
  const seats = new THREE.Group(); G.add(seats); for (let i = 0; i < 5; i++) for (let j = 0; j < 7; j++){ const s = box(.06, .05, .05, 0x7a2b35); s.position.set(-.1 + i*.11, -.47, -.33 + j*.11); seats.add(s); }
  const src = sph(.12, C.pink, { emissive:C.pink, emissiveIntensity:.8 }); scene.add(src);
  const NR = 70, rays = []; const rg = new THREE.BufferGeometry(), rp = new Float32Array(NR*3), rc = new Float32Array(NR*3); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rg.setAttribute('color', new THREE.BufferAttribute(rc, 3));
  scene.add(new THREE.Points(rg, new THREE.PointsMaterial({ size:.16, vertexColors:true, transparent:true, blending:THREE.AdditiveBlending, depthWrite:false })));
  const reset = () => rays.forEach(r => { r.p.set(0, 0, 0); const a = Math.random()*Math.PI*2, b = Math.acos(2*Math.random() - 1); r.v.set(Math.sin(b)*Math.cos(a), Math.cos(b), Math.sin(b)*Math.sin(a)).multiplyScalar(5); r.e = 1; });
  for (let i = 0; i < NR; i++) rays.push({ p:V(), v:V(), e:1 }); reset();
  // decay plot (canvas texture on a board)
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 300; const g2 = cv.getContext('2d'), tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2), new THREE.MeshBasicMaterial({ map:tx, transparent:true })); board.position.set(-1, 3.2, -2.5); board.userData.keep = 1; scene.add(board);
  const tag = txt('', { bg:'rgba(10,16,28,.92)', border:'#ffc94a', size:.62 }); tag.position.set(2.6, 2.6, 0); scene.add(tag);
  let clock = 0, lastKey = '';
  const draw = (T, ph) => { g2.fillStyle = '#0a101c'; g2.fillRect(0, 0, 512, 300); g2.strokeStyle = '#2c3a52'; g2.lineWidth = 2; g2.strokeRect(1, 1, 510, 298);
    g2.fillStyle = '#9fb3c2'; g2.font = '600 20px Rubik'; g2.fillText('L, дБ', 14, 28); g2.fillText('t, с', 460, 285);
    const x0 = 60, y0 = 40, w = 420, h = 200, tmax = Math.max(3, T*1.6); g2.strokeStyle = '#3d4c63'; g2.beginPath(); g2.moveTo(x0, y0); g2.lineTo(x0, y0 + h); g2.lineTo(x0 + w, y0 + h); g2.stroke();
    g2.setLineDash([6, 6]); g2.strokeStyle = '#ff3d7f'; g2.beginPath(); g2.moveTo(x0, y0 + h*60/70); g2.lineTo(x0 + w, y0 + h*60/70); g2.stroke(); g2.setLineDash([]); g2.fillStyle = '#ff7aa6'; g2.fillText('−60 дБ', x0 + 6, y0 + h*60/70 - 6);
    g2.strokeStyle = '#ffc94a'; g2.lineWidth = 4; g2.beginPath(); const te = ph*tmax; for (let s = 0; s <= 100; s++){ const tt = s/100*te, L = 60*tt/T, x = x0 + tt/tmax*w, y = y0 + Math.min(70, L)/70*h; s ? g2.lineTo(x, y) : g2.moveTo(x, y); } g2.stroke();
    const xT = x0 + T/tmax*w; g2.strokeStyle = '#3fd68a'; g2.lineWidth = 2; g2.beginPath(); g2.moveTo(xT, y0); g2.lineTo(xT, y0 + h); g2.stroke(); g2.fillStyle = '#3fd68a'; g2.font = '700 22px Rubik'; g2.fillText(`T = ${fmt(T, 2)} с`, Math.min(xT + 6, 400), y0 + 22); tx.needsUpdate = true; };
  return { scene, camera, fit,
    controls:[{ id:'V', label:'объём зала V, м³', min:200, max:6000, step:50, v:800 }, { id:'a', label:'средний коэф. поглощения ᾱ', min:.05, max:.6, step:.01, v:.2 }],
    update(t, dt, p){ const k = Math.cbrt(p.V/800), W = 4.6*k*.9, Hh = 2.2*Math.min(1.5, k), D = 2.6*k*.9; const s = Math.min(1, 6/W);
      G.scale.set(W*s, Hh*s, D*s); G.position.y = -2 + Hh*s/2; src.position.set(-W*s*.38, -2 + Hh*s*.45, 0);
      const Sx = 2*(20*10 + 20*4 + 10*4)/800*p.V/ (Math.cbrt(p.V/800)), S = 640*Math.pow(p.V/800, 2/3), T = .163*p.V/(S*p.a);
      clock += dt; const per = Math.max(2.5, T*1.8); if (clock > per){ clock = 0; reset(); }
      const half = V(W*s/2, Hh*s/2, D*s/2), c = V(src.position.x, src.position.y, 0), ctr = G.position;
      rays.forEach((r, i) => { r.p.addScaledVector(r.v, dt); const rel = r.p.clone().add(c).sub(ctr);
        ['x', 'y', 'z'].forEach(ax => { if (Math.abs(rel[ax]) > half[ax]){ r.v[ax] *= -1; r.e *= (1 - p.a); r.p[ax] += r.v[ax]*dt*1.5; } });
        rp[i*3] = r.p.x + c.x; rp[i*3+1] = r.p.y + c.y; rp[i*3+2] = r.p.z + c.z; const e = Math.max(0, r.e); rc[i*3] = e; rc[i*3+1] = .8*e; rc[i*3+2] = .3*e; });
      rg.attributes.position.needsUpdate = true; rg.attributes.color.needsUpdate = true; src.scale.setScalar(clock < .3 ? 1.6 : 1);
      const key = `${p.V}|${p.a}|${Math.floor(clock/per*40)}`; if (key !== lastKey){ lastKey = key; draw(T, Math.min(1, clock/per)); }
      tag.set(`T = 0,163·V/(S·ᾱ) = ${fmt(T, 2)} с`); },
    info:p => { const S = 640*Math.pow(p.V/800, 2/3), T = .163*p.V/(S*p.a), Te = .163*p.V/(-S*Math.log(1 - p.a)); return `S ≈ ${Math.round(S)} м² · A = S·ᾱ = ${Math.round(S*p.a)} м² · Сэбин T = <b>${fmt(T, 2)} с</b> · Эйринг T = ${fmt(Te, 2)} с`; } };
},

/* 8 · first reflection delay: direct vs reflected path */
echo(){
  const { scene, camera, fit } = base([0, 4.5, 12], [0, .5, 0], -2);
  const stage = box(2, .4, 3, C.wood); stage.position.set(-4.5, -1.8, 0); scene.add(stage);
  const src = sph(.25, C.pink, { emissive:C.pink, emissiveIntensity:.7 }); src.position.set(-4.5, -1, 0); scene.add(src);
  const ceil = box(11, .15, 3, 0x7d8aa0); scene.add(ceil);
  const man = person(); scene.add(man);
  const dl = line([V(), V()], C.cyan), rl = line([V(), V(), V()], C.gold); scene.add(dl, rl);
  const pd = sph(.13, C.cyan, { emissive:C.cyan, emissiveIntensity:1 }), pr = sph(.13, C.gold, { emissive:C.gold, emissiveIntensity:1 }); scene.add(pd, pr);
  const tag = txt('', { bg:'rgba(10,16,28,.92)', border:'#ffc94a', size:.6 }); tag.position.set(0, 3.3, 0); scene.add(tag);
  const l1 = txt('l₁', { color:'#ffc94a', size:.6 }), l2 = txt('l₂', { color:'#ffc94a', size:.6 }), r0 = txt('r₀', { color:'#4cc3ff', size:.6 }); scene.add(l1, l2, r0);
  return { scene, camera, fit,
    controls:[{ id:'x', label:'расстояние до слушателя, м (×1/2)', min:4, max:16, step:.5, v:10 }, { id:'h', label:'высота потолка, м (×1/2)', min:2, max:12, step:.5, v:6 }],
    update(t, dt, p){ const sc = .5, xL = -4.5 + p.x*sc, H = -1 + p.h*sc; ceil.position.set(0, H + .08, 0); man.position.set(xL, -2, 0);
      const S = V(-4.5, -1, 0), Lp = V(xL, -.8, 0), M = V((S.x + Lp.x)/2, H, 0); setLine(dl, [S, Lp]); setLine(rl, [S, M, Lp]);
      const r = S.distanceTo(Lp)/sc, a = S.distanceTo(M)/sc, b = M.distanceTo(Lp)/sc, d = a + b - r, ms = d/340*1000;
      const per = 2.4, ph = (t % per)/per, vt = ph*(a + b)*1.15; pd.position.copy(vt < r ? S.clone().lerp(Lp, vt/r) : Lp); pr.position.copy(vt < a ? S.clone().lerp(M, vt/a) : vt < a + b ? M.clone().lerp(Lp, (vt - a)/b) : Lp);
      l1.position.copy(S.clone().lerp(M, .5)).add(V(-.3, .2, 0)); l2.position.copy(M.clone().lerp(Lp, .5)).add(V(.3, .2, 0)); r0.position.copy(S.clone().lerp(Lp, .5)).add(V(0, -.35, 0));
      tag.set(`Δ = l₁ + l₂ − r₀ = ${fmt(d, 2)} м   t = ${Math.round(ms)} мс ${ms > 50 ? '— ЭХО!' : ms <= 30 ? '— отлично' : '— ещё можно'}`); tag.material.color.set(ms > 50 ? 0xff9a9a : 0xffffff); },
    info:p => { const sc = .5, S = V(-4.5, -1, 0), Lp = V(-4.5 + p.x*sc, -.8, 0), M = V((S.x + Lp.x)/2, -1 + p.h*sc, 0), r = S.distanceTo(Lp)/sc, d = (S.distanceTo(M) + M.distanceTo(Lp))/sc - r; return `Δ = <b>${fmt(d, 2)} м</b> · t = Δ/c = <b>${Math.round(d/.34)} мс</b> (норма 20–30 мс, предел 50 мс)`; } };
},

/* 9 · sound insulation of a wall: m, m+m, m+d+m, a gap */
wall(){
  const { scene, camera, fit } = base([0, 3.5, 11], [0, -.3, 0], -2);
  const sp = speaker(); sp.position.set(-4, -1.2, 0); scene.add(sp);
  const W = new THREE.Group(); scene.add(W);
  const lay = [box(.35, 3.6, 4, C.wall), box(.35, 3.6, 4, C.wall)]; lay.forEach(l => W.add(l));
  const wool = box(.5, 3.5, 3.9, 0xf2d06b, { roughness:1 }); W.add(wool);
  const gap = box(.9, .25, .3, 0x000000); gap.material = glow(C.pink); W.add(gap);
  const rl = rings(6, C.gold, { flat:false, maxR:3.4, speed:1.6, op:.7 }); rl.rotation.y = Math.PI/2; rl.position.set(-3.4, -.9, 0); scene.add(rl);
  const rr = rings(6, C.gold, { flat:false, maxR:3.4, speed:1.6, op:.7 }); rr.rotation.y = Math.PI/2; rr.position.set(.6, -.9, 0); scene.add(rr);
  const man = person(C.green); man.position.set(4, -2, 0); scene.add(man);
  const tag = txt('', { bg:'rgba(10,16,28,.92)', border:'#ffc94a', size:.62 }); tag.position.set(0, 2.4, 0); scene.add(tag);
  const nm = txt('', { color:'#ffc94a', size:.6 }); nm.position.set(0, -2.4, 1); scene.add(nm);
  return { scene, camera, fit,
    controls:[{ id:'type', label:'конструкция: 0 — m, 1 — m+m, 2 — m+d+m', min:0, max:2, step:1, v:0 }, { id:'gap', label:'щель, % площади', min:0, max:3, step:.5, v:0 }],
    update(t, dt, p){ const ty = Math.round(p.type); lay[1].visible = ty > 0; wool.visible = ty === 2; lay[0].position.x = ty === 0 ? 0 : ty === 1 ? -.18 : -.45; lay[1].position.x = ty === 1 ? .18 : .45;
      gap.visible = p.gap > 0; gap.scale.set(1, 1 + p.gap, 1); gap.position.set(0, -.9, 0);
      let Rw = [47, 53, 57][ty]; if (p.gap > 0){ const tau = (1 - p.gap/100)*10**(-Rw/10) + p.gap/100; Rw = 10*lg(1/tau); }
      rl.tick(t, 1); rr.tick(t, Math.max(.04, Math.min(1, (70 - Rw)/40))); sp.pump(Math.sin(t*16)*.8);
      tag.set(`Rw ≈ ${Math.round(Rw)} дБ`); nm.set(['одна масса m', 'две массы вплотную m+m', 'масса–пружина–масса m+d+m'][ty] + (p.gap > 0 ? ` + щель ${p.gap}%` : '')); },
    info:p => { const ty = Math.round(p.type); let Rw = [47, 53, 57][ty]; if (p.gap > 0){ const tau = (1 - p.gap/100)*10**(-Rw/10) + p.gap/100; Rw = 10*lg(1/tau); } return `R = 10·lg(1/τ) ≈ <b>${Math.round(Rw)} дБ</b>${p.gap > 0 ? ' — щель съела изоляцию!' : ty === 2 ? ' · воздушный зазор с ватой: +10 дБ' : ty === 1 ? ' · вторая масса: +6 дБ' : ''}`; } };
},

/* 10 · impact noise through a floor slab; floating floor */
impact(){
  const { scene, camera, fit } = base([4, 2.5, 10.5], [0, -.2, 0], -2.6);
  const slab = box(7, .35, 4, C.wall); slab.position.y = 0; scene.add(slab);
  const pad = box(6.6, .18, 3.8, 0xf2d06b, { roughness:1 }); pad.position.y = .27; scene.add(pad);
  const screed = box(6.6, .22, 3.8, 0xc9c2b4); scene.add(screed);
  const below = box(7, .1, 4, C.wood); below.position.y = -2.55; scene.add(below);
  const shoe = new THREE.Group(); const sole = box(.9, .18, .4, 0x2b3448); shoe.add(sole); const leg = box(.3, 1, .3, 0x3d4c63); leg.position.set(-.2, .58, 0); shoe.add(leg); scene.add(shoe);
  const rr = rings(5, C.gold, { flat:false, maxR:2.2, speed:1.8 }); rr.position.set(0, -.4, 0); scene.add(rr);
  const man = person(C.green); man.position.set(1.8, -2.5, 0); man.scale.setScalar(.8); scene.add(man);
  const tag = txt('', { bg:'rgba(10,16,28,.92)', border:'#ffc94a', size:.6 }); tag.position.set(-1.8, -1.3, 1.2); scene.add(tag);
  const nm = txt('', { color:'#ffc94a', size:.55 }); nm.position.set(0, 1.9, 0); scene.add(nm);
  return { scene, camera, fit,
    controls:[{ id:'fl', label:'плавающий пол: 0 — нет, 1 — есть', min:0, max:1, step:1, v:0 }],
    update(t, dt, p){ const fl = p.fl > .5; pad.visible = fl; screed.position.y = fl ? .47 : .29; const top = fl ? .58 : .4;
      const ph = (t*1.6) % 1, y = top + .1 + Math.abs(Math.sin(ph*Math.PI))*1.1; shoe.position.set(-.6, y, 0); const hit = ph < .08 || ph > .92;
      slab.position.y = hit ? (fl ? -.005 : -.03)*Math.sin(t*90) : 0; rr.tick(t, fl ? .18 : 1); const Ln = fl ? 58 : 78;
      tag.set(`Lnw ≈ ${Ln} дБ ${fl ? '✓' : '✗'}`); nm.set(fl ? 'стяжка на упругом слое — «плавающий пол»' : 'шаги прямо по плите'); },
    info:p => `Lₙ = L + 10·lg(A/A₀), A₀ = 10 м² · индекс Lnw: <b>чем МЕНЬШЕ, тем лучше</b> · ${p.fl > .5 ? 'упругий слой гасит удар' : 'удар идёт в плиту и вниз'}` };
},

/* 11 · protecting a district: highway, noise screen, sound shadow, floors */
city(){
  const { scene, camera, fit } = base([2, 7, 13], [1, -.6, 0], -2);
  const road = box(1.6, .05, 16, 0x2b2f36); road.position.set(-5, -1.97, 0); scene.add(road); const cars = []; for (let i = 0; i < 6; i++){ const c = box(.6, .4, 1.1, [C.red, C.cyan, C.gold, C.green, C.violet, C.orange][i]); c.position.set(-5 + (i % 2 ? .4 : -.4), -1.75, 0); scene.add(c); cars.push(c); }
  const scr = box(.2, 1.8, 14, 0x6f8fa8, { transparent:true, opacity:.85 }); scr.position.set(-3.6, -1.1, 0); scene.add(scr);
  const bld = box(2.2, 6, 4, 0xd9cdb6); bld.position.set(2.4, 1, 0); scene.add(bld); const wins = []; for (let f = 0; f < 9; f++){ const w = box(.05, .35, 3.2, 0x9fd8ff, { emissive:0x9fd8ff, emissiveIntensity:.2 }); w.position.set(1.28, -1.5 + f*.62, 0); scene.add(w); wins.push(w); }
  const tree = []; for (let i = 0; i < 5; i++){ const tr = new THREE.Group(); const tk = box(.12, .6, .12, 0x6b4a2b); tk.position.y = .3; tr.add(tk); const cr = sph(.45, 0x3fa65a); cr.position.y = .85; tr.add(cr); tr.position.set(-1.4, -2, -5 + i*2.5); scene.add(tr); tree.push(tr); }
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glow(0x4cc3ff, { transparent:true, opacity:.18, side:THREE.DoubleSide, depthWrite:false })); scene.add(sh);
  const rl = rings(6, C.gold, { flat:false, maxR:4, speed:1.6, op:.5 }); rl.rotation.y = Math.PI/2; rl.position.set(-4.6, -1.2, 0); scene.add(rl);
  const tag = txt('', { bg:'rgba(10,16,28,.92)', border:'#ffc94a', size:.6 }); tag.position.set(0, 4.5, 0); scene.add(tag);
  return { scene, camera, fit,
    controls:[{ id:'scr', label:'шумозащитный экран: 0/1', min:0, max:1, step:1, v:1 }, { id:'d', label:'расстояние дом — магистраль, м', min:10, max:60, step:5, v:30 }],
    update(t, dt, p){ cars.forEach((c, i) => { c.position.z = ((t*(i % 2 ? 4 : -4) + i*2.6) % 16 + 16) % 16 - 8; }); const on = p.scr > .5; scr.visible = on;
      const xb = -5 + 1.2 + p.d/60*7; bld.position.x = xb + 1.1; wins.forEach((w, f) => { w.position.x = xb - .02; });
      // sound shadow behind the screen: a triangle from screen top down to the ground
      sh.visible = on; if (on){ const hTop = 1.8, len = 6; sh.geometry.dispose(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-3.5, -2 + hTop, 0, -3.5, -2, 0, -3.5 + len, -2, 0]), 3)); sh.geometry = g; }
      const L0 = 80 - 10*lg(p.d/7.5) - (on ? 15 : 0); rl.tick(t, 1); wins.forEach((w, f) => { const hy = -1.5 + f*.62 + 2, shaded = on && hy < 1.8 - (xb + 3.5)*(1.8/6) + .2; w.material.emissiveIntensity = shaded ? .15 : .6; w.material.color.set(shaded ? 0x9fd8ff : 0xff9a6e); });
      tag.set(`у фасада ≈ ${Math.round(L0)} дБА · ${on ? 'экран −15…24 дБА' : 'без экрана'}`); },
    info:p => `отодвинуть дом на 30–45 м от магистрали → −20…25 дБА · экран даёт «звуковую тень» (до −20…24 дБА), но <b>верхние этажи выше тени</b> · спальни — во двор` };
},

/* 12 · point lamp: E = I·cos α / r² */
lamp(){
  const { scene, camera, fit } = base([4, 3.2, 10], [0, -.6, 0], -2);
  const table = box(7, .12, 4, C.wood); table.position.y = -1.94; scene.add(table);
  const bulb = sph(.22, 0xfff4cc, { emissive:0xfff1b8, emissiveIntensity:2 }); scene.add(bulb); const cord = line([V(), V()], 0x9fb3c2); scene.add(cord);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 40, 1, true), glow(0xfff1b8, { transparent:true, opacity:.12, side:THREE.DoubleSide, depthWrite:false })); scene.add(cone);
  const spot = new THREE.Mesh(new THREE.CircleGeometry(1, 48), glow(0xfff1b8, { transparent:true, opacity:.35 })); spot.rotation.x = -Math.PI/2; scene.add(spot);
  const M = sph(.09, C.gold, { emissive:C.gold }); scene.add(M); const rl = line([V(), V()], C.gold), nl = line([V(), V()], C.cyan, { dash:.15 }); scene.add(rl, nl);
  const lr = txt('r', { color:'#ffc94a', size:.7 }), la = txt('α', { color:'#4cc3ff', size:.7 }), lM = txt('M', { color:'#fff', size:.55 }); scene.add(lr, la, lM);
  const tag = txt('', { bg:'rgba(10,16,28,.92)', border:'#ffc94a', size:.6 }); tag.position.set(0, 2.9, 0); scene.add(tag);
  return { scene, camera, fit,
    controls:[{ id:'h', label:'высота лампы над столом h, м', min:.5, max:3, step:.1, v:2 }, { id:'x', label:'точка M сбоку, м', min:0, max:3, step:.1, v:1.5 }, { id:'I', label:'сила света I, кд', min:50, max:1000, step:10, v:400 }],
    update(t, dt, p){ const y0 = -1.87, B = V(-1.5, y0 + p.h*1.1, 0), Mp = V(-1.5 + p.x*1.1, y0 + .01, 0); bulb.position.copy(B); setLine(cord, [B, V(B.x, 4, 0)]);
      cone.scale.set(1.6 + p.h*.5, p.h*1.1, 1.6 + p.h*.5); cone.position.set(B.x, y0 + p.h*1.1/2, 0); spot.position.set(B.x, y0 + .01, 0); spot.scale.setScalar(1.6 + p.h*.5); spot.material.opacity = Math.min(.6, p.I/1000*.8/(p.h*p.h)*1.5);
      M.position.copy(Mp); setLine(rl, [B, Mp]); setLine(nl, [B, V(B.x, y0, 0)]); lr.position.copy(B.clone().lerp(Mp, .5)).add(V(.25, .15, 0)); la.position.copy(B).add(V(.12 + p.x*.08, -.6, 0)); lM.position.copy(Mp).add(V(0, -.28, .2));
      const r = Math.hypot(p.h, p.x), ca = p.h/r, E = p.I*ca/(r*r); bulb.material.emissiveIntensity = 1 + p.I/400; tag.set(`E = I·cos α / r² = ${fmt(E, 3)} лк`); },
    info:p => { const r = Math.hypot(p.h, p.x), ca = p.h/r; return `r = √(h² + x²) = ${fmt(r)} м · cos α = ${fmt(ca)} · E = <b>${fmt(p.I*ca/(r*r))} лк</b> · под лампой E = I/h² = ${fmt(p.I/(p.h*p.h))} лк`; } };
},

/* 13 · daylight factor КЕО: room with a window, sky dome */
daylight(){
  const { scene, camera, fit } = base([5.5, 3, 9], [0, -.4, 0], -2);
  const room = new THREE.Group(); scene.add(room);
  const fl = box(6, .1, 4, C.wood); fl.position.y = -2; room.add(fl); const back = box(.1, 3.4, 4, 0xd9d2c3); back.position.set(-3, -.3, 0); room.add(back);
  const wl = box(.12, 3.4, 4, 0xd9d2c3, { transparent:true, opacity:.25 }); wl.position.set(3, -.3, 0); room.add(wl); const ceil = box(6, .1, 4, 0xe9e2d3, { transparent:true, opacity:.25 }); ceil.position.y = 1.4; room.add(ceil);
  const win = box(.14, 1, 2.2, 0x9fd8ff, { emissive:0x9fd8ff, emissiveIntensity:.8, transparent:true, opacity:.8 }); room.add(win);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(9, 32, 16, 0, Math.PI*2, 0, Math.PI/2), glow(0x6fb8ff, { transparent:true, opacity:.12, side:THREE.BackSide, depthWrite:false })); sky.position.set(4, -2, 0); scene.add(sky);
  const wp = box(6, .02, 4, C.green, { transparent:true, opacity:.25 }); wp.position.y = -2 + .8*.95; room.add(wp); const wpl = txt('рабочая поверхность 0,8 м', { color:'#3fd68a', size:.45 }); wpl.position.set(-1.6, -1.05, 2.1); scene.add(wpl);
  const M = sph(.1, C.gold, { emissive:C.gold }); scene.add(M); const rays = []; for (let i = 0; i < 9; i++){ const l = line([V(), V()], 0xfff1b8, { op:.55 }); scene.add(l); rays.push(l); }
  const tag = txt('', { bg:'rgba(10,16,28,.92)', border:'#ffc94a', size:.58 }); tag.position.set(0, 2.6, 0); scene.add(tag);
  const sun = txt('Eн — снаружи, под всем небом', { color:'#9fd8ff', size:.45 }); sun.position.set(5.5, 2.2, 0); scene.add(sun);
  return { scene, camera, fit,
    controls:[{ id:'wh', label:'высота окна, м', min:.6, max:2.6, step:.1, v:1.4 }, { id:'d', label:'глубина точки M от окна, м', min:.5, max:5.5, step:.25, v:3 }],
    update(t, dt, p){ const wy = -2 + .9 + p.wh/2; win.scale.y = p.wh; win.position.set(3, Math.min(1.3 - p.wh/2, wy), 0);
      const yM = -2 + .8*.95 + .02, Mp = V(3 - p.d, yM, 0); M.position.copy(Mp);
      const top = win.position.y + p.wh/2, bot = win.position.y - p.wh/2; rays.forEach((l, i) => { const yy = bot + (top - bot)*i/8; const s = V(3, yy, (i - 4)*.2); setLine(l, [s.clone().add(s.clone().sub(Mp).normalize().multiplyScalar(2.5)), Mp]); });
      const a1 = Math.atan2(top - yM, p.d), a2 = Math.atan2(Math.max(0, bot - yM), p.d), e = Math.max(.1, (Math.sin(a1)**2 - Math.sin(a2)**2)*50*.55*(2.2/4));   /* rough sky-patch model */
      tag.set(`e = Eв / Eн · 100% ≈ ${fmt(e, 2)} %`); },
    info:p => `КЕО e = Eв / Eн · 100% — доля наружной освещённости (под всем небом), которая доходит до точки M внутри · норма для жилья 0,5% · нормируют на высоте <b>0,8 м от пола</b>` };
},

/* 14 · heat flow through a layered wall: R = δ/λ, U = 1/R₀, q = Δt/R₀ */
heat(){
  const { scene, camera, fit } = base([2.6, 2.4, 10], [0, -.2, 0], -2.2);
  const brick = box(1, 4, 3.6, 0xb5553c), ins = box(1, 4, 3.6, 0xf2d06b, { roughness:1 }), pl = box(.15, 4, 3.6, 0xe9e2d3); scene.add(brick, ins, pl);
  const prof = line([V(), V(), V(), V(), V(), V()], C.pink); scene.add(prof);
  const flow = []; for (let i = 0; i < 9; i++){ const a = arrow(V(1, 0, 0), V(), .6, C.orange); scene.add(a); flow.push(a); }
  const tin = txt('внутри +20 °C', { color:'#ff9a6e', size:.55 }), tout = txt('снаружи', { color:'#7fd3ff', size:.55 }), tag = txt('', { bg:'rgba(10,16,28,.92)', border:'#ffc94a', size:.58 }); tag.position.set(0, 2.7, 0); scene.add(tin, tout, tag);
  const lb = txt('кирпич λ = 0,7', { color:'#fff', size:.42 }), li = txt('утеплитель', { color:'#111', size:.42 }); scene.add(lb, li);
  return { scene, camera, fit,
    controls:[{ id:'di', label:'толщина утеплителя δ, см', min:0, max:20, step:1, v:10 }, { id:'li', label:'λ утеплителя, Вт/(м·°C)', min:.03, max:.1, step:.005, v:.04 }, { id:'tn', label:'наружная температура, °C', min:-40, max:0, step:1, v:-20 }],
    update(t, dt, p){ const sb = .38, si = Math.max(.02, p.di/100*6), x0 = -1.6; pl.position.x = x0 - .075; brick.scale.x = sb/1*1.3; brick.position.x = x0 + sb*1.3/2; ins.scale.x = si; ins.position.x = x0 + sb*1.3 + si/2; ins.visible = p.di > 0;
      const Rb = .38/.7, Ri = p.di/100/p.li, Rv = .115, Rn = .043, R0 = Rv + Rb + Ri + Rn, q = (20 - p.tn)/R0;
      const T1 = 20 - q*Rv, T2 = T1 - q*Rb, T3 = T2 - q*Ri, Y = T => -1.6 + (T + 40)/60*3.4, xe = x0 + sb*1.3 + si;
      setLine(prof, [V(x0 - 1.2, Y(20), 1.9), V(x0 - .15, Y(T1), 1.9), V(x0 + sb*1.3, Y(T2), 1.9), V(xe, Y(T3), 1.9), V(xe + 1.2, Y(p.tn), 1.9), V(xe + 1.2, Y(p.tn), 1.9)]);
      flow.forEach((a, i) => { const ph = (t*.5 + i/9) % 1; a.position.set(x0 - 1 + ph*(xe - x0 + 2), -1.6 + (i % 3)*1.3, -1.2 + Math.floor(i/3)*1.1); a.setLength(.25 + q/60, .18, .12); });
      tin.position.set(x0 - 1.1, Y(20) + .35, 1.9); tout.position.set(xe + 1.1, Y(p.tn) - .3, 1.9); tout.set(`снаружи ${p.tn} °C`); lb.position.set(x0 + sb*.65, 1.6, 1.9); li.position.set(xe - si/2, 1.1, 1.9); li.visible = p.di > 0;
      tag.set(`R₀ = ${fmt(R0, 3)} м²·°C/Вт   U = ${fmt(1/R0, 2)}   q = ${fmt(q, 3)} Вт/м²`); },
    info:p => { const Rb = .38/.7, Ri = p.di/100/p.li, R0 = .115 + Rb + Ri + .043; return `R = δ/λ: кирпич ${fmt(Rb)} + утеплитель ${fmt(Ri)} · R₀ = Rв + Σδ/λ + Rн = <b>${fmt(R0)}</b> · U = 1/R₀ = ${fmt(1/R0)} · q = Δt/R₀ = <b>${fmt((20 - p.tn)/R0)} Вт/м²</b>`; } };
},

/* 15 · climate: temperature and pressure drop with height */
mountain(){
  const { scene, camera, fit } = base([0, 2.5, 13], [0, .8, 0], -2);
  const m = new THREE.Mesh(new THREE.ConeGeometry(4.5, 6.5, 7, 4), mat(0x5d7a5a, { flatShading:true })); m.position.set(-1, 1.25, -1); scene.add(m);
  const snow = new THREE.Mesh(new THREE.ConeGeometry(1.45, 2.1, 7, 1), mat(0xffffff, { flatShading:true })); snow.position.set(-1, 3.45, -1); scene.add(snow);
  const Y = km => -2 + km/4*6.5; for (let k = 0; k <= 4; k++){ const tk = box(.5, .03, .03, 0x9fb3c2); tk.position.set(3.4, Y(k), 0); scene.add(tk); const l = txt(`${k} км`, { color:'#9fb3c2', size:.45 }); l.position.set(4.1, Y(k), 0); scene.add(l); }
  const pole = box(.06, 6.5, .06, 0x9fb3c2); pole.position.set(3.4, Y(2), 0); scene.add(pole);
  const balloon = sph(.35, C.pink, { emissive:C.pink, emissiveIntensity:.3 }); scene.add(balloon); const tag = txt('', { bg:'rgba(10,16,28,.92)', border:'#ffc94a', size:.58 }); scene.add(tag);
  const clouds = []; for (let i = 0; i < 4; i++){ const c = new THREE.Group(); for (let j = 0; j < 4; j++){ const s = sph(.35 + Math.random()*.2, 0xffffff, { transparent:true, opacity:.8 }); s.position.set(j*.4, Math.random()*.2, Math.random()*.3); c.add(s); } c.position.set(-6 + i*4, Y(1.5 + (i % 2)*1.2), -2); scene.add(c); clouds.push(c); }
  return { scene, camera, fit,
    controls:[{ id:'h', label:'высота h, м', min:0, max:4000, step:100, v:1000 }, { id:'t0', label:'температура у земли, °C', min:-10, max:35, step:1, v:20 }],
    update(t, dt, p){ const km = p.h/1000; balloon.position.set(2.4, Y(km) + .3 + Math.sin(t*1.5)*.05, 0); tag.position.set(.6, Y(km) + .9, .5); clouds.forEach((c, i) => { c.position.x = ((-6 + i*4 + t*.3) % 16 + 16) % 16 - 8; });
      tag.set(`h = ${p.h} м: t ≈ ${fmt(p.t0 - 6*km, 3)} °C · давление падает`); },
    info:p => `t(h) = t₀ − 6 °C × h(км) = <b>${fmt(p.t0 - 6*p.h/1000, 3)} °C</b> (в тесте: «на 1 °C через 100 м») · давление с высотой <b>убывает</b>, ветер <b>растёт</b>` };
},

};
