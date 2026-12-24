// The lot outside the data center: moon, fog, pylons and a graveyard for retired hardware.
import * as THREE from 'three';
import { mergeGeometries, RoundedBoxGeometry } from 'three';
import { toon, glow } from './characters.js';

let seed = 42; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const rr = (a, b) => a + rnd() * (b - a);
const NOISE = 'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}float fb(vec2 p){return n(p)*.5+n(p*2.1+3.)*.27+n(p*4.3+7.)*.15;}';

export const ARENA = 43;

const EPITAPHS = [['Floppy disk', 'Full at last'], ['Dial-up', 'Connection lost'], ['Fax machine', 'No reply'], ['Pager', 'Nobody called'], ['Dot matrix', 'Out of paper'], ['Screensaver', 'Now resting']];

function groundTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 2048; const g = c.getContext('2d'), k = 2048 / 180, P = (x) => 1024 + x * k;
  g.fillStyle = '#4a4168'; g.fillRect(0, 0, 2048, 2048);
  for (let i = 0; i < 5200; i++) { g.fillStyle = ['rgba(28,20,48,.22)', 'rgba(110,100,140,.13)', 'rgba(62,82,88,.2)'][i % 3]; g.beginPath(); g.ellipse(rnd() * 2048, rnd() * 2048, rr(3, 26), rr(2, 12), rnd() * 3, 0, 7); g.fill(); }
  g.fillStyle = '#57516b'; g.beginPath(); g.roundRect(P(-47), P(-47), 94 * k, 94 * k, 60); g.fill();
  g.save(); g.clip();
  for (let i = 0; i < 9000; i++) { g.fillStyle = i % 2 ? 'rgba(30,24,46,.16)' : 'rgba(170,160,200,.07)'; g.fillRect(rnd() * 2048, rnd() * 2048, rr(1, 4), rr(1, 4)); }
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(24,18,38,${rr(.08, .22)})`; g.beginPath(); g.ellipse(rnd() * 2048, rnd() * 2048, rr(20, 90), rr(14, 50), rnd() * 3, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(236,226,196,.5)'; g.lineWidth = 5; for (const z of [18, 34]) for (let x = -39; x <= 39; x += 6) { g.beginPath(); g.moveTo(P(x), P(z)); g.lineTo(P(x), P(z + 8.5)); g.stroke(); }
  for (const z of [18, 42.5]) { g.beginPath(); g.moveTo(P(-39), P(z)); g.lineTo(P(39), P(z)); g.stroke(); }
  g.strokeStyle = 'rgba(18,12,30,.6)'; g.lineWidth = 2.4; for (let i = 0; i < 46; i++) { let x = rnd() * 2048, y = rnd() * 2048, a = rnd() * 6; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 9; j++) { a += rr(-.7, .7); x += Math.cos(a) * 24; y += Math.sin(a) * 24; g.lineTo(x, y); } g.stroke(); }
  g.restore(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export class World {
  constructor(scene) {
    this.scene = scene; this.party = 0; this.t = 0;
    scene.fog = new THREE.FogExp2(0x33264f, .0105);
    // Sky with a moon that can be moved behind Glonzo and swollen for the big number.
    this.moonDir = new THREE.Vector3(.36, .4, -.84).normalize(); this.moonHome = this.moonDir.clone(); this.moonSize = .075;
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uM: { value: this.moonDir }, uS: { value: this.moonSize }, uT: { value: 0 }, uP: { value: 0 } },
      vertexShader: 'varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 vD;uniform vec3 uM;uniform float uS,uT,uP;${NOISE}
        void main(){vec3 d=normalize(vD);float y=max(d.y,0.);
          vec3 lo=mix(vec3(.17,.105,.26),vec3(.26,.055,.2),uP),mi=mix(vec3(.07,.045,.17),vec3(.1,.02,.13),uP),hi=vec3(.018,.01,.055);
          vec3 c=mix(lo,mi,smoothstep(0.,.3,y));c=mix(c,hi,smoothstep(.2,.8,y));
          
          float a=acos(clamp(dot(d,uM),-1.,1.));vec3 r=normalize(cross(uM,vec3(0,1,0))),u=cross(r,uM);vec2 p=vec2(dot(d,r),dot(d,u))/uS;
          float disc=smoothstep(uS*1.01,uS*.985,a);float cr=fb(p*1.9+5.);vec3 mc=vec3(1.,.9,.64)*(1.02-.42*smoothstep(.42,.62,cr))*(1.-.22*dot(p,p));
          c+=vec3(1.,.82,.55)*(exp(-max(0.,a-uS)*9.)*.24+exp(-max(0.,a-uS)*34.)*.22)*(1.-.35*uP);c=mix(c,mc*(1.12-.42*uP),disc);
          float cl=fb(vec2(atan(d.x,d.z)*3.+uT*.012,d.y*9.));c=mix(c,c*.5+vec3(.06,.04,.1),smoothstep(.45,.8,cl)*smoothstep(.75,.1,y)*(1.-disc*.55));
          gl_FragColor=vec4(c,1.);}`,
    })); this.sky.renderOrder = -10; this.sky.frustumCulled = false; scene.add(this.sky);

    const st = [], sz = []; for (let i = 0; i < 900; i++) { const u = rr(.06, 1), a = rnd() * 6.283, q = Math.sqrt(1 - u * u); st.push(Math.cos(a) * q * 390, u * 390, Math.sin(a) * q * 390); sz.push(rnd() ** 5 * 2.6 + 1); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(st, 3)); sg.setAttribute('aS', new THREE.Float32BufferAttribute(sz, 1));
    this.stars = new THREE.Points(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 }, uM: { value: this.moonDir } }, vertexShader: 'attribute float aS;varying float vA;uniform float uT;uniform vec3 uM;void main(){vec3 d=normalize(position);vA=(.45+.3*sin(uT*1.7+position.x))*smoothstep(.04,.3,d.y)*smoothstep(.95,.86,dot(d,uM));gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=aS*1.7;}', fragmentShader: 'varying float vA;void main(){float a=smoothstep(1.,.2,length(gl_PointCoord-.5)*2.)*vA;gl_FragColor=vec4(vec3(.85,.88,1.)*a,a);}' })); this.stars.renderOrder = -9; this.stars.frustumCulled = false; scene.add(this.stars);

    this.hemi = new THREE.HemisphereLight(0x8f84d8, 0x3a2a48, 1.5); scene.add(this.hemi);
    this.moon = new THREE.DirectionalLight(0xfff0cc, 2.5); this.moon.castShadow = true; const sh = this.moon.shadow; sh.mapSize.set(2048, 2048); sh.bias = -.0006; sh.normalBias = .05; Object.assign(sh.camera, { left: -38, right: 38, top: 40, bottom: -30, near: 5, far: 160 }); scene.add(this.moon, this.moon.target);
    this.rim = new THREE.DirectionalLight(0x8a5cff, 1.1); this.rim.position.set(30, 18, 40); scene.add(this.rim);
    this.key = new THREE.SpotLight(0xfff2d8, 0, 60, .5, .6, 1); scene.add(this.key, this.key.target);

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), toon({ map: groundTexture() })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
    const far = new THREE.Mesh(new THREE.RingGeometry(88, 400, 40), toon({ color: 0x2c2444 })); far.rotation.x = -Math.PI / 2; far.position.y = -.05; scene.add(far);
    this._fog(); this._graves(); this._yard(); this._skyline(); this._spots(); this._props();
  }

  _fog() {
    this.fogMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uD: { value: .34 }, uC: { value: new THREE.Color(0x8f86b8) } },
      vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `varying vec3 vW;uniform float uT,uD;uniform vec3 uC;${NOISE}void main(){vec2 p=vW.xz*.06;float f=fb(p+vec2(uT*.05,uT*.022)+fb(p*1.7-uT*.03)*.9);float r=length(vW.xz);float a=smoothstep(.3,.75,f)*uD*(.55+.45*smoothstep(14.,50.,r))*smoothstep(130.,70.,r);float c=length(vW-cameraPosition);a*=smoothstep(1.,7.,c);gl_FragColor=vec4(uC*(.7+f*.5),a);}` });
    for (const y of [.25, .75, 1.3]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), this.fogMat); m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = 2; this.scene.add(m); }
  }

  inst(geo, mat, list, shadow = true) { const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(); list.forEach(([x, y, z, ry = 0, s = 1, rx = 0, rz = 0], i) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); Array.isArray(s) ? o.scale.set(...s) : o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere(); this.scene.add(m); return m; }

  _graves() {
    const spots = []; for (let ring = 0; ring < 4; ring++) { const R = 51 + ring * 7.5, c = 26 + ring * 6; for (let i = 0; i < c; i++) { const a = (i + rr(-.22, .22) + ring * .5) / c * Math.PI * 2; if (rnd() < .16) continue; spots.push([Math.sin(a) * (R + rr(-1.5, 1.5)), Math.cos(a) * (R + rr(-1.5, 1.5)), a + Math.PI + rr(-.25, .25)]); } }
    const stone = new RoundedBoxGeometry(2, 2.8, .45, 3, .2), by = [[], [], [], [], [], []], crt = [], tower = [], mounds = [];
    spots.forEach(([x, z, r], i) => { const k = i % 5; mounds.push([x + Math.sin(r) * 1.7, 0, z + Math.cos(r) * 1.7, r, [1.3, .4, 2.1]]); if (k < 3) by[i % 6].push([x, rr(.9, 1.35), z, r, rr(.95, 1.25), rr(-.14, .08), rr(-.12, .12)]); else if (k === 3) crt.push([x, rr(.55, 1), z, r, rr(1.1, 1.6), rr(-.2, .1), rr(-.3, .3)]); else tower.push([x, rr(.9, 1.5), z, r, rr(1, 1.35), rr(-.12, .1), rr(-.2, .2)]); });
    by.forEach((list, i) => {
      const c = document.createElement('canvas'); c.width = 256; c.height = 360; const g = c.getContext('2d'); g.fillStyle = '#8b85a0'; g.fillRect(0, 0, 256, 360); for (let j = 0; j < 260; j++) { g.fillStyle = `rgba(${j % 2 ? '30,24,46' : '200,195,220'},.1)`; g.fillRect(rnd() * 256, rnd() * 360, rr(4, 40), rr(2, 12)); }
      g.fillStyle = '#2a2338'; g.textAlign = 'center'; g.font = '34px Shrikhand, Georgia, serif'; g.fillText('Here lies', 128, 82, 220); g.font = '42px Shrikhand, Georgia, serif'; g.fillText(EPITAPHS[i][0], 128, 146, 226); g.font = 'bold 25px "Barlow Semi Condensed", sans-serif'; g.fillText(EPITAPHS[i][1], 128, 202, 220);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const plain = toon({ color: 0x7d7794 }), face = toon({ map: t }); this.inst(stone, plain, list); const pl = new THREE.PlaneGeometry(1.7, 2.4); pl.translate(0, 0, .235); this.inst(pl, face, list, false);
    });
    const cg = mergeGeometries([new THREE.BoxGeometry(1.5, 1.25, .8), new THREE.BoxGeometry(1.1, .9, .7).translate(0, 0, -.7)]); this.inst(cg, toon({ color: 0xa79f8a }), crt); const sg = new THREE.PlaneGeometry(1.2, .92); sg.translate(0, .03, .41);
    this.graveGlow = new THREE.MeshBasicMaterial({ color: 0x59d98a }); this.inst(sg, this.graveGlow, crt, false); this.inst(mergeGeometries([new THREE.BoxGeometry(1, 2.4, 1.6), new THREE.BoxGeometry(.8, .12, .1).translate(0, .8, .82), new THREE.BoxGeometry(.8, .12, .1).translate(0, .55, .82)]), toon({ color: 0x5d566f }), tower);
    this.inst(new THREE.SphereGeometry(1, 10, 6), toon({ color: 0x3e3350 }), mounds, false);
  }

  _yard() {
    // Dead trees
    const trees = []; const branch = (o, dir, len, r, d) => { const e = o.clone().addScaledVector(dir, len), g = new THREE.CylinderGeometry(r * .62, r, len, 5); g.translate(0, len / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)); g.translate(o.x, o.y, o.z); trees.push(g); if (d) for (let i = 0; i < 2 + (rnd() < .4 ? 1 : 0); i++) branch(e, dir.clone().add(new THREE.Vector3(rr(-.9, .9), rr(-.15, .5), rr(-.9, .9))).normalize(), len * rr(.6, .82), r * .6, d - 1); };
    for (let i = 0; i < 15; i++) { const a = i / 15 * 6.283 + rr(-.15, .15), R = rr(56, 82); branch(new THREE.Vector3(Math.sin(a) * R, -.2, Math.cos(a) * R), new THREE.Vector3(rr(-.15, .15), 1, rr(-.15, .15)).normalize(), rr(3.4, 5.4), rr(.4, .65), 4); }
    const tm = new THREE.Mesh(mergeGeometries(trees), toon({ color: 0x241a30 })); this.scene.add(tm);
    // Power pylons and sagging lines
    const bar = (a, b, r = .16) => { const d = b.clone().sub(a), L = d.length(), g = new THREE.CylinderGeometry(r, r, L, 4); g.translate(0, L / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(a.x, a.y, a.z); return g; };
    const v = (x, y, z) => new THREE.Vector3(x, y, z), gs = []; const pos = [[-96, -74], [-40, -104], [30, -108], [92, -78], [120, -20]];
    const wires = []; pos.forEach(([x, z], i) => { const w = 5, H = 34, o = (a, b, c) => v(x + a, b, z + c); for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) gs.push(bar(o(sx * w, 0, sz * w), o(sx * .8, H, sz * .8), .26)); for (let k = 0; k < 5; k++) { const f = 1 - k / 6, y = H * k / 5; for (const s of [1, -1]) { gs.push(bar(o(-w * f, y, s * w * f), o(w * (f - .16), y + H / 5, s * w * (f - .16)))); gs.push(bar(o(w * f, y, s * w * f), o(-w * (f - .16), y + H / 5, s * w * (f - .16)))); } } for (const y of [24, 30]) gs.push(bar(o(-9, y, 0), o(9, y, 0), .3)); if (i) { const [px, pz] = pos[i - 1]; for (const [dx, y] of [[-9, 24], [9, 24], [-9, 30], [9, 30]]) { const pts = []; for (let t = 0; t <= 14; t++) { const k = t / 14; pts.push(v(px + (x - px) * k + dx, y - Math.sin(k * Math.PI) * 6, pz + (z - pz) * k)); } for (let t = 0; t < 14; t++) wires.push(pts[t], pts[t + 1]); } } });
    this.scene.add(new THREE.Mesh(mergeGeometries(gs), new THREE.MeshBasicMaterial({ color: 0x1c1430 }))); this.scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(wires), new THREE.LineBasicMaterial({ color: 0x1c1430 })));
    // Lot lamps
    const poles = [], heads = []; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + .39, x = Math.sin(a) * 48, z = Math.cos(a) * 48; poles.push([x, 4.5, z, a]); heads.push([x - Math.sin(a) * 1.4, 8.9, z - Math.cos(a) * 1.4, a]); }
    this.inst(new THREE.CylinderGeometry(.12, .18, 9, 6), toon({ color: 0x2b2340 }), poles); this.inst(new THREE.BoxGeometry(.7, .22, 1.7), toon({ color: 0x2b2340 }), heads); const lg = new THREE.BoxGeometry(.55, .1, 1.3); lg.translate(0, -.14, 0); this.lampMat = glow(0xffb45e, 2); this.inst(lg, this.lampMat, heads, false);
    const cone = new THREE.ConeGeometry(4.2, 9, 20, 1, true); cone.translate(0, -4.6, 0); this.coneMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color(0xffa94f) }, uA: { value: .16 } }, vertexShader: 'varying float vY;varying vec3 vN,vV;void main(){vY=uv.y;vec4 m=modelViewMatrix*instanceMatrix*vec4(position,1.);vN=normalize(normalMatrix*mat3(instanceMatrix)*normal);vV=normalize(-m.xyz);gl_Position=projectionMatrix*m;}', fragmentShader: 'varying float vY;varying vec3 vN,vV;uniform vec3 uC;uniform float uA;void main(){float a=pow(vY,1.7)*pow(abs(dot(vN,vV)),1.5)*uA;gl_FragColor=vec4(uC*a,a);}' }); this.inst(cone, this.coneMat, heads, false).renderOrder = 4;
  }

  _skyline() {
    const b = []; for (let i = 0; i < 90; i++) { const a = rnd() * 6.283, R = rr(210, 300), h = rr(8, 46); b.push([Math.sin(a) * R, h / 2, Math.cos(a) * R, a, [rr(9, 22), h, rr(9, 16)]]); }
    const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#1a1230'; g.fillRect(0, 0, 64, 128); for (let y = 4; y < 128; y += 8) for (let x = 4; x < 64; x += 8) if (rnd() < .22) { g.fillStyle = rnd() < .8 ? '#8a6a4a' : '#5f86a0'; g.fillRect(x, y, 3.5, 4); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; this.inst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ map: t, fog: false }), b, false);
  }

  _spots() {
    // Coloured light shafts for the dance number.
    const cg = new THREE.ConeGeometry(2.6, 34, 32, 1, true); cg.translate(0, -17, 0); this.shafts = [0x63f5c8, 0xffa92e, 0xff62c0, 0x8a5cff, 0xffe9a8, 0xff62c0].map((c, i) => { const m = new THREE.Mesh(cg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color(c) }, uA: { value: 0 } }, vertexShader: 'varying float vY;varying vec3 vN,vV;void main(){vY=uv.y;vec4 m=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-m.xyz);gl_Position=projectionMatrix*m;}', fragmentShader: 'varying float vY;varying vec3 vN,vV;uniform vec3 uC;uniform float uA;void main(){float a=(.12+vY*.88)*pow(abs(dot(vN,vV)),2.4)*smoothstep(0.,.25,vY)*uA;gl_FragColor=vec4(uC*a,a);}' })); m.visible = false; m.userData.i = i; m.renderOrder = 4; this.scene.add(m); return m; });
  }

  _props() {
    // Things worth throwing: cars, generators, dumpsters.
    const car = (color) => { const g = new THREE.Group(), body = toon({ color }), dk = toon({ color: 0x1e1a2c }), gl = toon({ color: 0x5b7f96 }); const M = (ge, m, x, y, z, r) => { const o = new THREE.Mesh(ge, m); o.position.set(x, y, z); if (r) o.rotation.set(...r); o.castShadow = true; g.add(o); return o; };
      M(new RoundedBoxGeometry(2.1, .75, 4.6, 2, .22), body, 0, .72, 0); M(new RoundedBoxGeometry(1.8, .72, 2.3, 2, .26), gl, 0, 1.3, -.2); M(new RoundedBoxGeometry(1.62, .2, 1.9, 2, .1), body, 0, 1.62, -.2); for (const x of [-.98, .98]) for (const z of [-1.45, 1.45]) M(new THREE.CylinderGeometry(.42, .42, .3, 14), dk, x, .42, z, [0, 0, Math.PI / 2]); for (const x of [-.7, .7]) { M(new THREE.BoxGeometry(.42, .18, .1), glow(0xffeebb, 1.3), x, .8, 2.28); M(new THREE.BoxGeometry(.42, .16, .1), glow(0xff3322, 1.1), x, .8, -2.28); } g.userData = { r: 2.2, h: .9 }; return g; };
    const gen = () => { const g = new THREE.Group(), a = new THREE.Mesh(new RoundedBoxGeometry(2.2, 2, 3.4, 2, .1), toon({ color: 0xd8a52e })), b = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1, 2), toon({ color: 0x2b2340 })), c = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, 1.2, 8), toon({ color: 0x4b4560 })); a.position.y = 1.1; b.position.set(0, 1.2, .2); c.position.set(.6, 2.5, -1.1); for (const m of [a, b, c]) { m.castShadow = true; g.add(m); } g.userData = { r: 2.2, h: 1.2 }; return g; };
    const bin = () => { const g = new THREE.Group(), a = new THREE.Mesh(new RoundedBoxGeometry(3, 1.6, 1.8, 2, .1), toon({ color: 0x2f6b5a })), b = new THREE.Mesh(new RoundedBoxGeometry(3.1, .2, 1.95, 2, .08), toon({ color: 0x22303c })); a.position.y = .95; b.position.y = 1.82; b.rotation.x = -.08; for (const m of [a, b]) { m.castShadow = true; g.add(m); } g.userData = { r: 2, h: 1 }; return g; };
    this.homes = [[car(0xb5384a), -27, 23, .05], [car(0x3f7fa8), -15, 22.6, 3.1], [car(0xd8d2e6), 15.2, 23, .02], [car(0x7a5aa8), 27.2, 38, 3.2], [car(0xd98a3a), 9, 38.4, .08], [car(0x4f9a6a), 33, 22.8, 0], [gen(), -33, -14, 1.2], [gen(), 34, -10, -.9], [bin(), 38, 8, 1.4], [bin(), -38, 6, -1.5]];
    this.props = this.homes.map(([m]) => { this.scene.add(m); return { mesh: m, state: 'idle', vel: new THREE.Vector3(), spin: new THREE.Vector3(), r: m.userData.r, h: m.userData.h, t: 0 }; }); this.resetProps();
  }
  resetProps() { this.homes.forEach(([m, x, z, r], i) => { m.position.set(x, 0, z); m.rotation.set(0, r, 0); m.scale.setScalar(1); m.visible = true; this.props[i].state = 'idle'; }); }

  // stage: {pos, dir} while dancing; dir points from Glonzo to the audience.
  update(dt, focus, stage, beat) {
    this.t += dt; const want = stage ? 1 : 0; this.party += (want - this.party) * (1 - Math.exp(-2.2 * dt)); const p = this.party;
    this.stars.material.uniforms.uT.value = this.sky.material.uniforms.uT.value = this.fogMat.uniforms.uT.value = this.t; this.sky.material.uniforms.uP.value = p; this.fogMat.uniforms.uD.value = .34 + p * .3; this.fogMat.uniforms.uC.value.setHex(0x8f86b8).lerp(tint, p * .45);
    if (stage) { dir.copy(stage.dir).negate(); dir.y = .5; dir.normalize(); } else dir.copy(this.moonHome); this.moonDir.lerp(dir, 1 - Math.exp(-2.4 * dt)).normalize(); this.sky.material.uniforms.uS.value = .075 + p * .33;
    this.moon.position.copy(focus).addScaledVector(light, 80); this.moon.target.position.copy(focus); this.moon.intensity = 2.5 - p * 1.35; this.hemi.intensity = 1.5 - p * .5; this.scene.fog.density = .0105 + p * .002;
    const pulse = Math.max(0, 1 - ((beat % 1) + 1) % 1 * 1.6); this.key.intensity = p * (30 + pulse * 16); this.graveGlow.color.setRGB(.2 + p * pulse * .8, .75, .5 - p * .2);
    if (stage) { this.key.position.copy(stage.pos).addScaledVector(stage.dir, 13); this.key.position.y = 15; this.key.target.position.copy(stage.pos); this.key.target.position.y = 1; side.set(stage.dir.z, 0, -stage.dir.x); }
    for (const m of this.shafts) { m.visible = p > .02; if (!m.visible) continue; const i = m.userData.i, k = (i - 2.5); m.position.copy(stage ? stage.pos : focus).addScaledVector(side, k * 6.4); if (stage) m.position.addScaledVector(stage.dir, -13); m.position.y = 31; m.rotation.set(Math.sin(beat * Math.PI / 4 + i) * .16, 0, Math.sin(beat * Math.PI / 2 + i * 1.3) * .3); m.material.uniforms.uA.value = p * (.2 + pulse * .22); }
  }
}
const tint = new THREE.Color(0xc58ad8), dir = new THREE.Vector3(), side = new THREE.Vector3(1, 0, 0), light = new THREE.Vector3(-.45, .8, .42).normalize();
