// Particles, shockwaves, slash arcs, beams, weapon trails, ground warnings and debris.
import * as THREE from 'three';

const rand = (a, b) => a + Math.random() * (b - a);
const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false };
const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

class Points {
  constructor(max, additive) {
    this.max = max; this.i = 0; this.live = [];
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 4); this.size = new Float32Array(max);
    this.d = Array.from({ length: max }, () => ({ life: 0, vx: 0, vy: 0, vz: 0, t: 1, s0: 1, s1: 0, g: 0, drag: 0, a: 1 }));
    const g = this.geo = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(this.col, 4)); g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uH: { value: 800 } },
      vertexShader: 'attribute vec4 aCol;attribute float aSize;varying vec4 vC;uniform float uH;void main(){vC=aCol;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=aSize*uH/max(.1,-m.z);}',
      fragmentShader: additive
        ? 'varying vec4 vC;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.0,d);gl_FragColor=vec4(vC.rgb*(a*1.4+pow(a,6.)*2.),a*vC.a);}'
        : 'varying vec4 vC;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.25,d);gl_FragColor=vec4(vC.rgb,a*vC.a);}',
    });
    this.mesh = new THREE.Points(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = additive ? 6 : 5;
  }
  emit(x, y, z, vx, vy, vz, life, s0, s1, color, a = 1, grav = 0, drag = 1) {
    const i = this.i; this.i = (i + 1) % this.max; const d = this.d[i];
    Object.assign(d, { life, t: life, vx, vy, vz, s0, s1, g: grav, drag, a });
    this.pos.set([x, y, z], i * 3); this.col.set([color.r, color.g, color.b, a], i * 4); this.size[i] = s0;
  }
  update(dt) {
    for (let i = 0; i < this.max; i++) {
      const d = this.d[i]; if (d.life <= 0) { this.size[i] = 0; continue; }
      d.life -= dt; const k = Math.max(0, d.life / d.t), f = Math.exp(-d.drag * dt), j = i * 3;
      d.vx *= f; d.vz *= f; d.vy = d.vy * f - d.g * dt;
      this.pos[j] += d.vx * dt; this.pos[j + 1] += d.vy * dt; this.pos[j + 2] += d.vz * dt;
      if (this.pos[j + 1] < .05 && d.g > 0) { this.pos[j + 1] = .05; d.vy *= -.35; }
      this.size[i] = d.s1 + (d.s0 - d.s1) * k; this.col[i * 4 + 3] = d.a * Math.min(1, k * 1.8);
    }
    for (const a of ['position', 'aCol', 'aSize']) this.geo.attributes[a].needsUpdate = true;
  }
}

const quad = new THREE.PlaneGeometry(2, 2); quad.rotateX(-Math.PI / 2);
const flat = (frag, u) => new THREE.ShaderMaterial({
  ...add, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color() }, uK: { value: 0 }, uT: { value: 0 }, ...u },
  vertexShader: 'varying vec2 vU;void main(){vU=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'varying vec2 vU;uniform vec3 uC;uniform float uK,uT;void main(){float r=length(vU);float a=0.;' + frag + 'gl_FragColor=vec4(uC*a,a);}',
});
const RING = 'float w=mix(.22,.04,uK);a=smoothstep(w,0.,abs(r-(1.-w)))*(1.-uK)*1.8;';
const MARK = 'float e=smoothstep(.05,0.,abs(r-.94));float f=step(r,uK)*.28;float t=smoothstep(.03,0.,abs(r-uK));float an=atan(vU.y,vU.x);float d=step(.35,fract(an*2.546+uT*.6));a=(e*d*1.3+f+t*.8)*step(r,1.);';

class Pool {
  constructor(n, make, scene) { this.items = Array.from({ length: n }, () => { const m = make(); m.visible = false; m.userData.t = 0; scene.add(m); return m; }); this.i = 0; }
  get() { let m = this.items.find((x) => !x.visible); if (!m) { m = this.items[this.i]; this.i = (this.i + 1) % this.items.length; } m.visible = true; m.userData.t = 0; return m; }
}

export class Trail {
  constructor(color, scene, n = 16) {
    this.n = n; this.hist = []; const g = this.geo = new THREE.BufferGeometry();
    this.arr = new Float32Array(n * 6); this.alpha = new Float32Array(n * 2);
    g.setAttribute('position', new THREE.BufferAttribute(this.arr, 3)); g.setAttribute('aA', new THREE.BufferAttribute(this.alpha, 1));
    const idx = []; for (let i = 0; i < n - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(idx);
    this.mat = new THREE.ShaderMaterial({ ...add, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color(color) }, uI: { value: 0 } },
      vertexShader: 'attribute float aA;varying float vA;void main(){vA=aA;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying float vA;uniform vec3 uC;uniform float uI;void main(){float a=vA*vA*uI;gl_FragColor=vec4(uC*a*1.5,a);}' });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; scene.add(this.mesh);
  }
  update(rig, dt) {
    const w = rig.weapon, u = w.userData, a = new THREE.Vector3(0, u.base * rig.blade, 0), b = new THREE.Vector3(0, u.tip * rig.blade, 0);
    w.localToWorld(a); w.localToWorld(b);
    if (this.hist[0] && this.hist[0][1].distanceToSquared(b) > 64) this.hist.length = 0;
    this.hist.unshift([a, b]); if (this.hist.length > this.n) this.hist.pop();
    const v = this.hist[1] ? this.hist[1][1].distanceTo(b) / Math.max(dt, .001) : 0;
    const want = rig.blade > .2 ? Math.min(.75, Math.max(0, (v - 6) / 22)) : 0;
    this.mat.uniforms.uI.value += (want - this.mat.uniforms.uI.value) * Math.min(1, dt * 16);
    for (let i = 0; i < this.n; i++) {
      const h = this.hist[Math.min(i, this.hist.length - 1)];
      this.arr.set([h[0].x, h[0].y, h[0].z, h[1].x, h[1].y, h[1].z], i * 6);
      const k = 1 - i / (this.n - 1); this.alpha[i * 2] = k * .25; this.alpha[i * 2 + 1] = k;
    }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.aA.needsUpdate = true;
  }
}

function crescent() {
  const n = 28, pos = [], al = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = (t - .5) * 2.5, th = Math.sin(t * Math.PI) ** .7 * .34;
    for (const [r, v] of [[1, 1], [1 - th, 0]]) { pos.push(Math.sin(a) * r, Math.cos(a) * r - .8, 0); al.push(v * Math.sin(t * Math.PI)); }
    if (i < n) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aA', new THREE.Float32BufferAttribute(al, 1)); g.setIndex(idx); return g;
}
function fistGeo() {
  const parts = [new THREE.BoxGeometry(1, .9, .9)];
  for (let i = 0; i < 4; i++) { const f = new THREE.BoxGeometry(.23, .5, .42); f.translate((i - 1.5) * .25, .14, .6); parts.push(f); }
  const th = new THREE.BoxGeometry(.7, .24, .3); th.translate(-.1, -.32, .62); parts.push(th);
  const w = new THREE.CylinderGeometry(.36, .3, 1.3, 10); w.rotateX(Math.PI / 2); w.translate(0, 0, -1); parts.push(w);
  return THREE.mergeGeometries(parts);
}

export class FX {
  constructor(scene) {
    this.scene = scene; this.t = 0;
    this.spark = new Points(1500, true); this.smoke = new Points(420, false); scene.add(this.spark.mesh, this.smoke.mesh);
    this.rings = new Pool(14, () => { const m = new THREE.Mesh(quad, flat(RING)); m.renderOrder = 4; return m; }, scene);
    this.marks = new Pool(20, () => { const m = new THREE.Mesh(quad, flat(MARK)); m.renderOrder = 3; return m; }, scene);
    const cg = crescent(), fg = fistGeo();
    this.arcs = new Pool(12, () => new THREE.Mesh(cg, new THREE.ShaderMaterial({ ...add, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color() }, uA: { value: 1 } },
      vertexShader: 'attribute float aA;varying float vA;void main(){vA=aA;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying float vA;uniform vec3 uC;uniform float uA;void main(){float a=vA*uA;gl_FragColor=vec4((uC*1.6+pow(vA,5.)*vec3(.9))*a,a);}' })), scene);
    this.fists = new Pool(8, () => new THREE.Mesh(fg, new THREE.ShaderMaterial({ ...add, uniforms: { uC: { value: new THREE.Color() }, uA: { value: 1 } },
      vertexShader: 'varying vec3 vN,vV;void main(){vec4 m=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-m.xyz);gl_Position=projectionMatrix*m;}',
      fragmentShader: 'varying vec3 vN,vV;uniform vec3 uC;uniform float uA;void main(){float f=pow(1.-abs(dot(vN,vV)),1.6);float a=(.22+f*1.2)*uA;gl_FragColor=vec4(uC*a*1.6,a);}' })), scene);
    const bg = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true); bg.translate(0, .5, 0);
    this.beams = [0, 1].map(() => { const m = new THREE.Mesh(bg, new THREE.ShaderMaterial({ ...add, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color() }, uA: { value: 0 } },
      vertexShader: 'varying vec3 vN,vV;void main(){vec4 m=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-m.xyz);gl_Position=projectionMatrix*m;}',
      fragmentShader: 'varying vec3 vN,vV;uniform vec3 uC;uniform float uA;void main(){float c=pow(abs(dot(vN,vV)),2.);gl_FragColor=vec4(mix(uC,vec3(1.),c*.7)*(.3+c*1.6)*uA,uA);}' })); m.visible = false; m.frustumCulled = false; scene.add(m); return m; });
    this.lights = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xffffff, 0, 34, 1.6); l.userData.k = 0; scene.add(l); return l; }); this.li = 0;
    this.debris = []; this.debrisGeo = new THREE.BoxGeometry(1, 1, 1); this.flying = [];
  }
  col(c) { return c.isColor ? c : new THREE.Color(c); }
  burst(p, color, n = 24, speed = 12, size = .5, life = .5, up = .3) {
    const c = this.col(color);
    for (let i = 0; i < n; i++) {
      tmp.set(rand(-1, 1), rand(-1, 1) + up, rand(-1, 1)).normalize().multiplyScalar(speed * rand(.25, 1));
      this.spark.emit(p.x, p.y, p.z, tmp.x, tmp.y, tmp.z, life * rand(.5, 1.2), size * rand(.5, 1.2), 0, c, 1, 14, 2.2);
    }
  }
  flash(p, color, k = 60, size = 4) {
    const l = this.lights[this.li]; this.li = (this.li + 1) % this.lights.length;
    l.position.copy(p); l.color.set(color); l.userData.k = k * .42; l.intensity = l.userData.k;
    this.spark.emit(p.x, p.y, p.z, 0, 0, 0, .14, size * .7, size * .3, this.col(color), .7, 0, 0);
  }
  dust(p, n = 14, speed = 7, size = 2.4, color = 0x6f6488) {
    const c = this.col(color);
    for (let i = 0; i < n; i++) { const a = rand(0, 6.28), v = speed * rand(.4, 1); this.smoke.emit(p.x + Math.cos(a) * .4, p.y + rand(.1, .6), p.z + Math.sin(a) * .4, Math.cos(a) * v, rand(.4, 2.6), Math.sin(a) * v, rand(.6, 1.3), size * .4, size * rand(.9, 1.6), c, .42, -.5, 2.4); }
  }
  ring(p, color, radius = 6, dur = .5, y = .12) {
    const m = this.rings.get(); m.position.set(p.x, y, p.z); Object.assign(m.userData, { dur, radius }); m.material.uniforms.uC.value.set(color); m.rotation.set(0, 0, 0); return m;
  }
  mark(p, color, radius, dur) {
    const m = this.marks.get(); m.position.set(p.x, .09, p.z); Object.assign(m.userData, { dur, radius }); m.material.uniforms.uC.value.set(color); m.scale.setScalar(radius); return m;
  }
  // A crescent of light that flies from a to b, then calls hit().
  arc(a, b, color, size, dur, roll, hit) { this._fly(this.arcs.get(), a, b, color, size, dur, roll, hit); }
  fist(a, b, color, size, dur, hit) { this._fly(this.fists.get(), a, b, color, size, dur, 0, hit); }
  _fly(m, a, b, color, size, dur, roll, hit) {
    m.material.uniforms.uC.value.set(color); m.userData.flyA = a.clone(); m.userData.flyB = b.clone();
    Object.assign(m.userData, { size, dur, hit, roll }); m.position.copy(a); m.lookAt(b); m.rotateZ(roll); this.flying.push(m);
  }
  beam(i, a, b, color, w, alpha) {
    const m = this.beams[i]; if (alpha <= .001) { m.visible = false; return; }
    m.visible = true; m.position.copy(a); tmp.subVectors(b, a); const L = tmp.length(); m.quaternion.setFromUnitVectors(UP, tmp.normalize()); m.scale.set(w, L, w);
    m.material.uniforms.uC.value.set(color); m.material.uniforms.uA.value = alpha;
  }
  chunk(p, size, mat, speed = 12, life = 4) {
    let d = this.debris.find((x) => x.life <= 0);
    if (!d) { if (this.debris.length > 46) d = this.debris[0]; else { d = { m: new THREE.Mesh(this.debrisGeo, mat), v: new THREE.Vector3(), w: new THREE.Vector3() }; d.m.castShadow = true; this.scene.add(d.m); this.debris.push(d); } }
    d.m.material = mat; d.m.visible = true; d.m.position.copy(p); d.m.scale.set(...size); d.m.rotation.set(rand(0, 6), rand(0, 6), rand(0, 6));
    d.v.set(rand(-1, 1), rand(.4, 1.3), rand(-1, 1)).multiplyScalar(speed); d.w.set(rand(-7, 7), rand(-7, 7), rand(-7, 7)); d.life = life; d.r = Math.min(...size) * .5; return d;
  }
  clear() { for (const p of [this.rings, this.marks, this.arcs, this.fists]) p.items.forEach((m) => { m.visible = false; }); this.beams.forEach((b) => { b.visible = false; }); this.flying.length = 0; }
  update(dt) {
    this.t += dt; this.spark.update(dt); this.smoke.update(dt);
    for (const m of this.rings.items) if (m.visible) { const u = m.userData; u.t += dt; const k = u.t / u.dur; if (k >= 1) m.visible = false; else { m.scale.setScalar(u.radius * (1 - (1 - k) ** 2) + .01); m.material.uniforms.uK.value = k; } }
    for (const m of this.marks.items) if (m.visible) { const u = m.userData; u.t += dt; const k = u.t / u.dur; if (k >= 1) m.visible = false; else { m.material.uniforms.uK.value = k; m.material.uniforms.uT.value = this.t; } }
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const m = this.flying[i], u = m.userData; u.t += dt; const k = Math.min(1, u.t / u.dur);
      m.position.lerpVectors(u.flyA, u.flyB, k); m.scale.setScalar(u.size * (.25 + .75 * Math.min(1, k * 2.2))); m.material.uniforms.uA.value = 1;
      if (k >= 1) { m.visible = false; this.flying.splice(i, 1); if (u.hit) u.hit(); }
    }
    for (const l of this.lights) { l.userData.k *= Math.exp(-9 * dt); l.intensity = l.userData.k; }
    for (const d of this.debris) if (d.life > 0) {
      d.life -= dt; d.v.y -= 30 * dt; d.m.position.addScaledVector(d.v, dt);
      d.m.rotation.x += d.w.x * dt; d.m.rotation.y += d.w.y * dt; d.m.rotation.z += d.w.z * dt;
      if (d.m.position.y < d.r && d.v.y < 0) { d.m.position.y = d.r; if (d.v.y < -6 && Math.random() < .5) this.dust(d.m.position, 3, 3, 1.4); d.v.y *= -.32; d.v.x *= .6; d.v.z *= .6; d.w.multiplyScalar(.5); }
      if (d.life < .6) d.m.scale.multiplyScalar(Math.exp(-6 * dt)); if (d.life <= 0) d.m.visible = false;
    }
  }
}
