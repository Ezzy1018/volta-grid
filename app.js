import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/* ============================================================
   Volta Grid — Isometric Data Center World
   A scroll journey through 5 districts + click-to-dive focus
   ============================================================ */

// ── Palette ──────────────────────────────────────────────────
const BLUE  = 0x2f5bff;
const WHITE = 0xffffff;
const LIGHT = 0xe7ebf3;
const NAVY  = 0x1c2233;
const BG    = 0xeef0f4;

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const isTouch      = window.matchMedia('(hover:none)').matches;

// ── DOM refs ─────────────────────────────────────────────────
const canvas     = document.getElementById('webgl');
const loader     = document.getElementById('loader');
const loaderPct  = document.getElementById('loaderPct');
const loaderBar  = document.getElementById('loaderBar');
const enterBtn   = document.getElementById('enterBtn');
const labelsEl   = document.getElementById('labels');
const leadersEl  = document.getElementById('leaders');
const introEl    = document.getElementById('intro');
const captionEl  = document.getElementById('caption');
const scrollHint = document.getElementById('scrollHint');
const scrim      = document.getElementById('scrim');
const infoPanel  = document.getElementById('infoPanel');

// ── Renderer ─────────────────────────────────────────────────
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type    = THREE.PCFSoftShadowMap;
renderer.toneMapping       = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();
scene.background = new THREE.Color(BG);
scene.fog        = new THREE.Fog(BG, 55, 160); // atmosphere — distant districts fade

// ── Camera: Perspective-ISO rig (C1) ─────────────────────────
// Low FOV (~24°) reads isometric but gives real parallax + depth.
// We only animate camState.tx/ty/tz (target) and camState.dist (dolly);
// never rotate camera — iso read stays intact.
const ISO      = new THREE.Vector3(1, 0.85, 1).normalize();
const camera   = new THREE.PerspectiveCamera(24, innerWidth / innerHeight, 0.5, 400);
const camState = { tx: 0, ty: 2, tz: 0, dist: 80 };
const camTarget = new THREE.Vector3();

function applyCamera(px = 0, pz = 0) {
  camTarget.set(camState.tx + px, camState.ty, camState.tz + pz);
  camera.position.copy(camTarget).addScaledVector(ISO, camState.dist);
  camera.lookAt(camTarget);
}

// ── Lights ───────────────────────────────────────────────────
const hemi = new THREE.HemisphereLight(0xffffff, 0xd4d9e6, 0.9);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xffffff, 1.6);
sun.position.set(-18, 28, 14);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left   = -60; sun.shadow.camera.right  = 60;
sun.shadow.camera.top    = 60;  sun.shadow.camera.bottom = -60;
sun.shadow.camera.near   = 1;   sun.shadow.camera.far    = 160;
sun.shadow.bias = -0.0004;
scene.add(sun);

const fill = new THREE.DirectionalLight(0xdce4ff, 0.35);
fill.position.set(14, 6, -18);
scene.add(fill);

// Accent point light (per-district glow, will be tweened)
const accentLight = new THREE.PointLight(0x6688ff, 0, 25, 1.5);
accentLight.position.set(0, 8, 0);
scene.add(accentLight);

// ── Stage ────────────────────────────────────────────────────
const stage = new THREE.Group();
scene.add(stage);

// Ground
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(400, 400),
  new THREE.MeshStandardMaterial({ color: 0xf0f2f6, roughness: 0.96, metalness: 0 })
);
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
stage.add(ground);

// World grid — subtle
const grid = new THREE.GridHelper(400, 180, LIGHT, LIGHT);
grid.material.transparent = true; grid.material.opacity = 0.3;
grid.position.y = 0.02;
stage.add(grid);

// ── Procedural Canvas Textures ────────────────────────────────
let serverTex = null, serverEmTex = null;
let batteryTex = null, batteryEmTex = null;
let substationTex = null, substationEmTex = null;

function initTextures() {
  // Server rack panel
  const cs = document.createElement('canvas'); cs.width = 256; cs.height = 256;
  const xs = cs.getContext('2d');
  xs.fillStyle = '#1a2038'; xs.fillRect(0, 0, 256, 256);
  const sH = 256 / 6;
  for (let i = 0; i < 6; i++) {
    const y = i * sH;
    xs.fillStyle = '#0f131e'; xs.fillRect(6, y + 3, 244, sH - 6);
    xs.strokeStyle = '#222c45'; xs.lineWidth = 1.5;
    for (let x = 20; x < 175; x += 9) {
      xs.beginPath(); xs.moveTo(x, y + 7); xs.lineTo(x, y + sH - 7); xs.stroke();
    }
  }
  serverTex = new THREE.CanvasTexture(cs);

  const cse = document.createElement('canvas'); cse.width = 256; cse.height = 256;
  const xse = cse.getContext('2d');
  xse.fillStyle = '#000'; xse.fillRect(0, 0, 256, 256);
  const cols = ['#2f5bff', '#44ffaa', '#2f5bff'];
  for (let i = 0; i < 6; i++) {
    const y = i * sH;
    for (let k = 0; k < 3; k++) {
      xse.fillStyle = Math.random() > 0.22 ? cols[k] : '#111';
      xse.beginPath(); xse.arc(192 + k * 15, y + sH / 2, 2.8, 0, Math.PI * 2); xse.fill();
    }
  }
  serverEmTex = new THREE.CanvasTexture(cse);

  // Battery panel
  const cb = document.createElement('canvas'); cb.width = 128; cb.height = 128;
  const xb = cb.getContext('2d');
  xb.fillStyle = '#f5f7fb'; xb.fillRect(0, 0, 128, 128);
  xb.strokeStyle = '#cdd4e3'; xb.lineWidth = 1.5;
  for (let y = 14; y < 114; y += 9) {
    xb.beginPath(); xb.moveTo(10, y); xb.lineTo(118, y); xb.stroke();
  }
  xb.fillStyle = '#1c2233'; xb.font = 'bold 7px Inter,sans-serif';
  xb.fillText('VOLTA  RESILIENCE', 12, 120);
  batteryTex = new THREE.CanvasTexture(cb);

  const cbe = document.createElement('canvas'); cbe.width = 128; cbe.height = 128;
  const xbe = cbe.getContext('2d');
  xbe.fillStyle = '#000'; xbe.fillRect(0, 0, 128, 128);
  xbe.fillStyle = '#2f5bff';
  [[14,96,10,4],[28,93,10,7],[42,90,10,10],[56,87,10,13]].forEach(([x,y,w,h]) => xbe.fillRect(x,y,w,h));
  batteryEmTex = new THREE.CanvasTexture(cbe);

  // Substation screen
  const ct = document.createElement('canvas'); ct.width = 128; ct.height = 128;
  const xt = ct.getContext('2d');
  xt.fillStyle = '#111827'; xt.fillRect(0, 0, 128, 128);
  xt.strokeStyle = '#1e2d4a'; xt.lineWidth = 1;
  for (let i = 0; i < 128; i += 14) {
    xt.beginPath(); xt.moveTo(i, 0); xt.lineTo(i, 128); xt.stroke();
    xt.beginPath(); xt.moveTo(0, i); xt.lineTo(128, i); xt.stroke();
  }
  substationTex = new THREE.CanvasTexture(ct);

  const cte = document.createElement('canvas'); cte.width = 128; cte.height = 128;
  const xte = cte.getContext('2d');
  xte.fillStyle = '#000'; xte.fillRect(0, 0, 128, 128);
  xte.strokeStyle = '#2f5bff'; xte.lineWidth = 2.5;
  xte.beginPath();
  [12,64, 36,64, 52,22, 68,106, 84,64, 116,64].reduce((acc,v,i) => {
    if (i % 2 === 0) { acc.x = v; } else { i === 1 ? xte.moveTo(acc.x,v) : xte.lineTo(acc.x,v); }
    return acc;
  }, {});
  xte.stroke();
  substationEmTex = new THREE.CanvasTexture(cte);
}
initTextures();

// ── Material helpers ──────────────────────────────────────────
function matW()  { return new THREE.MeshStandardMaterial({ color: WHITE, roughness: 0.65, metalness: 0.04 }); }
function matL()  { return new THREE.MeshStandardMaterial({ color: LIGHT, roughness: 0.72, metalness: 0.02 }); }
function matN()  { return new THREE.MeshStandardMaterial({ color: NAVY,  roughness: 0.5,  metalness: 0.12 }); }
function matB(em) { return new THREE.MeshStandardMaterial({ color: BLUE, emissive: em ? BLUE : 0, emissiveIntensity: em ? 0.55 : 0, roughness: 0.38, metalness: 0.18 }); }
function rbox(w,h,d,r,mat) { const m = new THREE.Mesh(new RoundedBoxGeometry(w,h,d,3,r), mat); m.castShadow = true; m.receiveShadow = true; return m; }

// ── Platform ─────────────────────────────────────────────────
function makePlatform(radius) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius*1.05, 0.32, 56), matL());
  base.position.y = 0.16; base.receiveShadow = true; base.castShadow = true;
  const top  = new THREE.Mesh(new THREE.CylinderGeometry(radius*0.9, radius*0.9, 0.42, 56), matW());
  top.position.y = 0.43; top.castShadow = true; top.receiveShadow = true;
  const rim  = new THREE.Mesh(new THREE.TorusGeometry(radius*0.9, 0.04, 10, 56), matB(true));
  rim.rotation.x = Math.PI/2; rim.position.y = 0.64;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius*1.08, 0.018, 6, 36), matL());
  ring.rotation.x = Math.PI/2; ring.position.y = 0.018;
  g.add(base, top, rim, ring);
  g.userData.topY = 0.65;
  return g;
}

// ── Node build functions ──────────────────────────────────────
function buildServerRack() {
  const g = new THREE.Group();
  const cab = rbox(3.2, 3.8, 2.3, 0.13, matW()); cab.position.y = 1.9; g.add(cab);
  const pm = new THREE.MeshStandardMaterial({ map: serverTex, emissiveMap: serverEmTex, emissive: 0xffffff, emissiveIntensity: 1.1, roughness: 0.45, metalness: 0.1 });
  const face = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.3, 0.04), pm); face.position.set(0, 1.9, 1.18); face.castShadow = true; g.add(face);
  const grill = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.3, 0.04), matN()); grill.position.set(0, 1.9, -1.18); g.add(grill);
  const fanR = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.06, 8, 22), matN()); fanR.rotation.x = Math.PI/2; fanR.position.y = 3.85;
  const fanS = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.09, 10), matB(true)); fanS.position.y = 3.85;
  g.add(fanR, fanS);
  return g;
}
function buildCabinet() {
  const g = new THREE.Group();
  const body = rbox(2.4, 3.4, 2.4, 0.12, matW()); body.position.y = 1.7; g.add(body);
  const pm = new THREE.MeshStandardMaterial({ map: serverTex, emissiveMap: serverEmTex, emissive: 0xffffff, emissiveIntensity: 0.95, roughness: 0.5, metalness: 0.1 });
  const face = new THREE.Mesh(new THREE.BoxGeometry(1.9, 3.0, 0.04), pm); face.position.set(0, 1.7, 1.22); face.castShadow = true; g.add(face);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.52, 8), matN()); pole.position.y = 3.66;
  const tip  = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), matB(true)); tip.position.y = 3.92;
  g.add(pole, tip); return g;
}
function buildBattery() {
  const g = new THREE.Group();
  const crate = rbox(3.6, 1.7, 2.5, 0.1, matW()); crate.position.y = 0.85; g.add(crate);
  const bm = new THREE.MeshStandardMaterial({ map: batteryTex, emissiveMap: batteryEmTex, emissive: 0xffffff, emissiveIntensity: 1.2, roughness: 0.4, metalness: 0.14 });
  const pR = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.3, 0.02), bm); pR.position.set(0, 0.85, 1.26);
  const pL = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.3, 0.02), bm); pL.position.set(0, 0.85, -1.26);
  g.add(pR, pL);
  const well = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.85, 2.1), matN()); well.position.y = 0.85; g.add(well);
  for (let i = 0; i < 4; i++) {
    const x = -1.05 + i * 0.7;
    const cell = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 1.85, 14), matL()); cell.rotation.z = Math.PI/2; cell.position.set(x, 0.85, 0);
    const cap  = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 10), matB(true)); cap.rotation.z = Math.PI/2; cap.position.set(x + 0.94, 0.85, 0);
    g.add(cell, cap);
  }
  return g;
}
function buildTower() {
  const g = new THREE.Group();
  const body = rbox(2.1, 3.1, 2.1, 0.13, matW()); body.position.y = 1.55; g.add(body);
  for (let s = -1; s <= 1; s += 2) {
    for (let f = 0; f < 4; f++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.3, 0.82), matL()); fin.position.set(s*1.1, 1.4, -0.62 + f*0.42); g.add(fin);
    }
  }
  const sm = new THREE.MeshStandardMaterial({ map: substationTex, emissiveMap: substationEmTex, emissive: 0xffffff, emissiveIntensity: 1.5, roughness: 0.3, metalness: 0.1 });
  const scr = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.05, 0.025), sm); scr.position.set(0, 2.15, 1.07); g.add(scr);
  for (let i = -1; i <= 1; i++) {
    const stk = new THREE.Group();
    for (let h = 0; h < 4; h++) {
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.23 - h*0.028, 0.27 - h*0.028, 0.13, 14), matN()); r.position.y = h*0.15; stk.add(r);
    }
    const term = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), matB(true)); term.position.y = 0.63; stk.add(term);
    stk.position.set(i*0.52, 3.05, 0); g.add(stk);
  }
  return g;
}
function buildPin() {
  const g = new THREE.Group();
  const lx = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.022, 0.08), matN()); lx.position.y = 0.01;
  const lz = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.022, 4.2), matN()); lz.position.y = 0.01;
  g.add(lx, lz);
  [[-1.9,-1.9],[1.9,-1.9],[-1.9,1.9],[1.9,1.9]].forEach(([cx,cz]) => {
    const d = new THREE.Mesh(new THREE.CylinderGeometry(0.055,0.055,0.22,8), matB(true)); d.position.set(cx,0.11,cz); g.add(d);
  });
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.65,1.65,1.65), new THREE.MeshPhysicalMaterial({ color:0xbcd0ff, transmission:0.92, transparent:true, opacity:0.35, roughness:0.08, metalness:0.08, thickness:1.6 }));
  glass.position.y = 1.45; g.add(glass);
  const scanRing = new THREE.Mesh(new THREE.TorusGeometry(0.62,0.03,8,30), matB(true));
  scanRing.rotation.x = Math.PI/2; scanRing.position.y = 1.45; scanRing.userData.spinningRing = true; g.add(scanRing);
  const pin = new THREE.Group();
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.37, 22, 22), matB(true)); head.position.y = 0.4;
  const tip  = new THREE.Mesh(new THREE.ConeGeometry(0.29, 0.6, 22), matB(true)); tip.position.y = -0.12; tip.rotation.x = Math.PI;
  const dot  = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 14), matW()); dot.position.y = 0.42;
  pin.add(head, tip, dot); pin.position.y = 2.55; pin.userData.floater = true; g.add(pin);
  return g;
}
function buildDoc() {
  const g = new THREE.Group();
  const r1 = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.02, 6, 30), matB(true)); r1.rotation.x = Math.PI/2; r1.position.y = 0.2; r1.userData.telemetryRing = true;
  const r2 = new THREE.Mesh(new THREE.TorusGeometry(1.28, 0.014, 6, 22), matL()); r2.rotation.x = Math.PI/2; r2.position.y = 0.2; r2.userData.telemetryRing = true;
  g.add(r1, r2);
  const tile = rbox(1.65, 1.95, 0.17, 0.13, matW()); tile.rotation.x = -0.32; tile.position.y = 2.05; tile.userData.floater = true;
  for (let i = 0; i < 4; i++) {
    const ln = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.08, 0.02), i===0 ? matB(true) : matL()); ln.position.set(0, 0.5 - i*0.33, 0.095); tile.add(ln);
  }
  g.add(tile); return g;
}
function buildCube() {
  const g = new THREE.Group();
  const box = rbox(1.55, 1.55, 1.55, 0.16, matW()); box.position.y = 2.15; box.userData.floater = true;
  const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.6,1.6,1.6)), new THREE.LineBasicMaterial({ color:BLUE, transparent:true, opacity:0.65 })); box.add(edge);
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.4), matB(true)); core.userData.coreSpin = true; box.add(core);
  const orbit = new THREE.Mesh(new THREE.TorusGeometry(0.68,0.02,6,22), matB(true)); orbit.rotation.x = 0.5; orbit.rotation.y = 0.5; box.add(orbit);
  g.add(box);
  const cR = new THREE.Mesh(new THREE.CylinderGeometry(0.13,0.13,1.05,10), matN()); cR.position.set(0.42,0.52,0);
  const cL = new THREE.Mesh(new THREE.CylinderGeometry(0.13,0.13,1.05,10), matN()); cL.position.set(-0.42,0.52,0);
  g.add(cR, cL); return g;
}

// ── WORLD DISTRICTS (C2) ──────────────────────────────────────
// 5 districts spread across the world plane along a dolly path.
// Each district has a world origin; nodes are relative to it.
// District 0: Site & Land          (far left)
// District 1: Grid Interconnect    (mid-left corridor)
// District 2: Data Center Core     (center – the hub)
// District 3: Battery Storage      (mid-right)
// District 4: Compute + Substation (far right)

const DISTRICT_ORIGINS = [
  new THREE.Vector3(-70, 0,  10),  // D0: Site & Land
  new THREE.Vector3(-32, 0, -8),   // D1: Grid Interconnect
  new THREE.Vector3(  0, 0,  2),   // D2: Data Center Core (hub)
  new THREE.Vector3( 30, 0,  12),  // D3: Battery Storage
  new THREE.Vector3( 62, 0, -6),   // D4: Compute + Edge Sub
];

const NODES = [
  // District 2 – hub
  { id:'core',     district:2, build:buildServerRack, r:3.0,  pos:[0, 0],    side:'right', hub:true,
    title:'Data Center Core',    desc:'The load at the center of the system — every node exists to keep this powered, 24/7.',
    stats:[['Design load','250 MW'],['Uptime target','99.999%'],['Cooling','Liquid + air']] },
  // District 3
  { id:'battery',  district:3, build:buildBattery,    r:2.6,  pos:[0, 3],    side:'right',
    title:'Battery Storage',     desc:'Behind-the-meter BESS that absorbs demand spikes and bridges any gap in supply.',
    stats:[['Capacity','400 MWh'],['Response','< 50 ms'],['Chemistry','LFP']] },
  // District 4
  { id:'compute',  district:4, build:buildCabinet,    r:2.4,  pos:[-4, -3],  side:'right',
    title:'Compute Racks',       desc:'Dense server cabinets drawing continuous, high-density power for AI training and inference.',
    stats:[['Rack density','80 kW/rack'],['PUE','1.15'],['Racks','3,200+']] },
  { id:'edge',     district:4, build:buildTower,      r:2.2,  pos:[ 5,  4],  side:'right',
    title:'Edge Substation',     desc:'Steps and meters the power delivered to the campus under the long-term supply contract.',
    stats:[['Voltage','345 kV → 34.5 kV'],['Transformers','4 × 300 MVA'],['Redundancy','N+1']] },
  // District 1
  { id:'grid',     district:1, build:buildCube,       r:1.8,  pos:[0, 0],    side:'left',
    title:'Grid Interconnect',   desc:'A secured, high-capacity tie to the wider power grid, permitted early to skip multi-year queues.',
    stats:[['Capacity','500 MW'],['Queue saved','~3 yrs'],['Status','Secured']] },
  // District 0
  { id:'site',     district:0, build:buildPin,        r:2.2,  pos:[ 3, -2],  side:'left',
    title:'Site & Land',         desc:'A strategic plot with room to scale and direct proximity to high-capacity grid infrastructure.',
    stats:[['Footprint','600 acres'],['Expansion','3 phases'],['Grid distance','1.2 mi']] },
  { id:'contract', district:0, build:buildDoc,        r:1.8,  pos:[-3,  5],  side:'left',
    title:'Supply Contract',     desc:'Structured long-term power purchase agreements — up to 20 years — for predictable cost.',
    stats:[['Term','Up to 20 yrs'],['Market','PJM / ERCOT'],['Price','Fixed + index']] },
];

// Build scene objects
const nodeObjs = [];
let hub = null;

NODES.forEach((cfg) => {
  const origin = DISTRICT_ORIGINS[cfg.district];
  const group  = new THREE.Group();
  group.position.set(origin.x + cfg.pos[0], 0, origin.z + cfg.pos[1]);

  const platform = makePlatform(cfg.r);         group.add(platform);
  const model    = cfg.build();
  model.position.y = platform.userData.topY;    group.add(model);

  // Invisible hit cylinder for raycasting
  const hit = new THREE.Mesh(
    new THREE.CylinderGeometry(cfg.r + 0.5, cfg.r + 0.5, 9, 10),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hit.position.y = 3.5; group.add(hit);

  // Label anchor
  const anchor = new THREE.Object3D(); anchor.position.y = platform.userData.topY + 5; group.add(anchor);

  // Start scaled to 0 for assembly reveal
  group.scale.set(0.01, 0.01, 0.01);

  stage.add(group);
  const obj = { cfg, group, model, platform, hit, anchor };
  nodeObjs.push(obj);
  if (cfg.hub) hub = obj;
});

// ── Grid-routing helpers ───────────────────────────────────────
// Returns a point at t∈[0,1] along a piecewise-linear waypoint path.
const _pv = new THREE.Vector3();
function pathAt(waypoints, t, out) {
  out = out || new THREE.Vector3();
  let total = 0;
  const lens = [];
  for (let i = 1; i < waypoints.length; i++) {
    const l = waypoints[i - 1].distanceTo(waypoints[i]);
    lens.push(l); total += l;
  }
  let dist = ((t % 1) + 1) % 1 * total;
  for (let i = 0; i < lens.length; i++) {
    if (dist <= lens[i] + 1e-4) {
      const k = lens[i] > 0 ? Math.min(dist / lens[i], 1) : 0;
      return out.lerpVectors(waypoints[i], waypoints[i + 1], k);
    }
    dist -= lens[i];
  }
  return out.copy(waypoints[waypoints.length - 1]);
}

// ── Pipes: hub → every other node (L-shaped grid rails) ───────
const pipes = [];
function makePipe(from, to) {
  const RAIL_Y = 0.03;   // on the ground
  const RAIL_H = 0.045;  // very flat
  const RAIL_W = 0.09;   // razor thin — PCB-trace style

  const ax = from.group.position.x, az = from.group.position.z;
  const bx = to.group.position.x,   bz = to.group.position.z;

  // L-shape: X-axis first → then Z-axis (world-axis-aligned = grid-aligned)
  const waypoints = [
    new THREE.Vector3(ax, RAIL_Y, az),
    new THREE.Vector3(bx, RAIL_Y, az),  // corner at same Z as hub, target X
    new THREE.Vector3(bx, RAIL_Y, bz),
  ];

  const railMat = new THREE.MeshStandardMaterial({
    color: BLUE, emissive: BLUE, emissiveIntensity: 0.4,
    roughness: 0.2, metalness: 0.1,
    transparent: true, opacity: 0,
  });

  const segments = [];
  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i], b = waypoints[i + 1];
    const dx = b.x - a.x, dz = b.z - a.z;
    const len = Math.sqrt(dx * dx + dz * dz);
    if (len < 0.05) continue;
    const isX = Math.abs(dx) > Math.abs(dz);
    const seg = new THREE.Mesh(
      new THREE.BoxGeometry(isX ? len : RAIL_W, RAIL_H, isX ? RAIL_W : len),
      railMat.clone()
    );
    seg.position.set((a.x + b.x) * 0.5, RAIL_Y + RAIL_H * 0.5, (a.z + b.z) * 0.5);
    stage.add(seg);
    segments.push(seg);
  }

  // Tiny corner dot at the L-bend
  const cSz = RAIL_W * 2.0;
  const cornerMat = new THREE.MeshStandardMaterial({
    color: BLUE, emissive: BLUE, emissiveIntensity: 1.0,
    transparent: true, opacity: 0,
  });
  const corner = new THREE.Mesh(new THREE.BoxGeometry(cSz, RAIL_H * 1.4, cSz), cornerMat);
  corner.position.set(waypoints[1].x, RAIL_Y + RAIL_H, waypoints[1].z);
  stage.add(corner);

  // THREE.Line overlay — crisp hairline at any distance
  const lineGeo = new THREE.BufferGeometry().setFromPoints(waypoints);
  const lineMat = new THREE.LineBasicMaterial({ color: BLUE, transparent: true, opacity: 0 });
  const line = new THREE.Line(lineGeo, lineMat);
  stage.add(line);

  // Moving dots: flat discs lying on the ground — isometric-native look
  const dots = [];
  for (let i = 0; i < 3; i++) {
    const d = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.06, 18),  // flat disc
      new THREE.MeshStandardMaterial({
        color: BLUE, emissive: BLUE, emissiveIntensity: 1.2,
        roughness: 0.1, metalness: 0.0
      })
    );
    d.visible = false;
    d.position.y = RAIL_Y + 0.05;
    stage.add(d);
    dots.push({ mesh: d, offset: i / 3 });
  }

  return { segments, corner, line, lineMat, waypoints, dots };
}
nodeObjs.forEach(n => { if (!n.cfg.hub) pipes.push(makePipe(hub, n)); });

// ── Atmospheric Particles (C3) ────────────────────────────────
const PARTICLE_COUNT = 320;
const particleGeo  = new THREE.BufferGeometry();
const particlePos  = new Float32Array(PARTICLE_COUNT * 3);
const particleSeed = new Float32Array(PARTICLE_COUNT);
for (let i = 0; i < PARTICLE_COUNT; i++) {
  particlePos[i*3]   = (Math.random() - 0.5) * 200;
  particlePos[i*3+1] = Math.random() * 18 + 1;
  particlePos[i*3+2] = (Math.random() - 0.5) * 180;
  particleSeed[i]    = Math.random() * Math.PI * 2;
}
particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePos, 3));
const particleMat  = new THREE.PointsMaterial({ color: 0x7a8fc4, size: 0.22, transparent: true, opacity: 0.45, sizeAttenuation: true });
const particles    = new THREE.Points(particleGeo, particleMat);
stage.add(particles);

// ── HTML Labels ───────────────────────────────────────────────
const labelData = [];
nodeObjs.forEach(n => {
  const el = document.createElement('div');
  el.className = 'label ' + n.cfg.side;
  el.innerHTML = `<div class="label__title" role="button" tabindex="0">${n.cfg.title}</div><div class="label__desc">${n.cfg.desc}</div>`;
  labelsEl.appendChild(el);
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  const dot  = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); dot.setAttribute('r', '3');
  leadersEl.appendChild(line); leadersEl.appendChild(dot);
  const titleEl = el.querySelector('.label__title');
  // Whole card is clickable; keyboard Enter on the pill for a11y
  el.addEventListener('click', () => focusNode(n));
  titleEl.addEventListener('keydown', e => { if (e.key === 'Enter') focusNode(n); });
  labelData.push({ node: n, el, line, dot, sx: 0, sy: 0 });
});

// ── Label safe-area + collision resolver (B) ──────────────────
const HERO_SAFE_X = 0.42; // left 42% of screen is copy territory — hide labels there
const LABEL_MIN_GAP = 48;

const _v = new THREE.Vector3();
function updateLabels() {
  const w = innerWidth, h = innerHeight;
  const heroSafePx = w * HERO_SAFE_X;

  // Step 1: project all anchors to screen
  labelData.forEach(L => {
    L.node.anchor.getWorldPosition(_v); _v.project(camera);
    L.sx = (_v.x * 0.5 + 0.5) * w;
    L.sy = (-_v.y * 0.5 + 0.5) * h;
  });

  // Step 2: collision resolver — sort per side by sy, push overlapping labels down
  ['left','right'].forEach(side => {
    const group = labelData.filter(L => L.node.cfg.side === side).sort((a,b) => a.sy - b.sy);
    for (let i = 1; i < group.length; i++) {
      const delta = group[i].sy - group[i-1].sy;
      if (delta < LABEL_MIN_GAP) group[i].sy += LABEL_MIN_GAP - delta;
    }
  });

  // Step 3: place + visibility
  const stopIdx = Math.round(scrollP * (STOPS.length - 1));
  labelData.forEach(L => {
    const { sx, sy, node, el, line, dot } = L;
    const off = node.cfg.side === 'right' ? 74 : -74;
    const lx  = sx + off;
    el.style.left = (node.cfg.side === 'right' ? lx : lx - 192) + 'px';
    el.style.top  = sy + 'px';

    const edgeX = node.cfg.side === 'right' ? lx - 6 : lx + 6;
    line.setAttribute('x1', sx); line.setAttribute('y1', sy);
    line.setAttribute('x2', edgeX); line.setAttribute('y2', sy);
    dot.setAttribute('cx', sx);  dot.setAttribute('cy', sy);

    // Progressive disclosure (B)
    let visible = true;
    if (focused) {
      visible = false; // hide all labels when focused
    } else {
      // In overview (stop 0): hide labels projecting into hero safe area
      if (stopIdx === 0 && sx < heroSafePx) visible = false;
      // On scroll stops 1-3: only show nodes belonging to that stop's district(s)
      const districtFocus = STOPS[stopIdx] ? STOPS[stopIdx].districts : null;
      if (districtFocus && !districtFocus.includes(node.cfg.district)) {
        el.classList.add('dim');
      } else {
        el.classList.remove('dim');
      }
    }

    const opacity = visible ? '' : '0';
    el.style.opacity = opacity;
    line.style.opacity = opacity;
    dot.style.opacity  = opacity;
  });
}

// ── Camera dolly PATH (C2) ────────────────────────────────────
// Scroll t∈[0,1] samples these camera target keyframes.
// The path TRAVELS through world space — left district to right.
const STOPS = [
  // Stop 0 — wide overview, cluster right of center (hero copy left)
  { t: [6, 2.5, 2],   dist: 88,  cap: null,             districts: null },
  // Stop 1 — D0: Site & Land corridor
  { t: [-66, 2.2, 8],  dist: 52,  cap: { n: '01 · Site', t: 'Where it begins', d: 'A 600-acre strategic plot, selected for grid proximity and room to scale across three build phases.' }, districts: [0] },
  // Stop 2 — D1: Grid Interconnect
  { t: [-30, 2.2, -5], dist: 48,  cap: { n: '02 · Grid', t: 'The tie that binds', d: 'A secured high-capacity grid interconnect, queue jumped years ahead of schedule.' }, districts: [1] },
  // Stop 3 — D2: Data Center Core
  { t: [0, 2.4, 0],    dist: 55,  cap: { n: '03 · Core', t: 'The load that drives it all', d: '250 MW of continuous power, 99.999% uptime. Every other element exists to protect this.' }, districts: [2] },
  // Stop 4 — D3: Battery Storage
  { t: [30, 2.2, 12],  dist: 50,  cap: { n: '04 · Resilience', t: 'Power that never blinks', d: '400 MWh of LFP behind-the-meter storage. Sub-50ms response to any grid transient.' }, districts: [3] },
  // Stop 5 — D4: Compute + Substation
  { t: [62, 2.2, -4],  dist: 54,  cap: { n: '05 · Compute', t: 'Density, delivered', d: '3,200+ racks at 80 kW each, served through a dedicated 345 kV step-down substation.' }, districts: [4] },
  // Stop 6 — pull back, wide system view
  { t: [4, 3.2, 2],    dist: 110, cap: { n: '06 · The System', t: 'Every piece, connected', d: 'One dedicated power program — land to live load. Click any node to dive in.' }, districts: null },
];

function sampleStops(p, out) {
  const f = p * (STOPS.length - 1);
  const i = Math.min(Math.floor(f), STOPS.length - 2);
  const k = f - i;
  const s = k * k * (3 - 2 * k); // smoothstep
  const A = STOPS[i], B = STOPS[i + 1];
  out.tx   = A.t[0] + (B.t[0] - A.t[0]) * s;
  out.ty   = A.t[1] + (B.t[1] - A.t[1]) * s;
  out.tz   = A.t[2] + (B.t[2] - A.t[2]) * s;
  out.dist = A.dist + (B.dist - A.dist) * s;
}

let scrollP = 0, targetScrollP = 0, lenis = null, activeStop = -1;

function computeScroll() {
  const max = document.body.scrollHeight - innerHeight;
  targetScrollP = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
  scrollHint.style.opacity = targetScrollP > 0.02 ? '0' : '1';
}
function initScroll() {
  if (!reduceMotion && window.Lenis) {
    lenis = new Lenis({ duration: 1.2, smoothWheel: true });
    lenis.on('scroll', computeScroll);
    function raf(t) { lenis.raf(t); requestAnimationFrame(raf); }
    requestAnimationFrame(raf);
  }
  window.addEventListener('scroll', computeScroll, { passive: true });
  computeScroll();
}

const _camTarget = { tx: 6, ty: 2.5, tz: 2, dist: 88 };
function updateCaption(p) {
  const idx = Math.round(p * (STOPS.length - 1));
  if (idx === activeStop) return;
  activeStop = idx;
  const cap = STOPS[idx].cap;
  if (idx === 0 || !cap) {
    introEl.classList.add('show'); captionEl.classList.remove('show');
  } else {
    introEl.classList.remove('show'); captionEl.classList.remove('show');
    captionEl.querySelector('.caption__num').textContent = cap.n;
    captionEl.querySelector('.caption__title').textContent = cap.t;
    captionEl.querySelector('.caption__desc').textContent = cap.d;
    setTimeout(() => captionEl.classList.add('show'), 60);
  }
  // Per-district light shift (C3)
  shiftLightForStop(idx);
}

function shiftLightForStop(idx) {
  if (!window.gsap) return;
  const palette = [
    { sunColor: 0xfff8f0, sunInt: 1.6, accentColor: 0x8899ff, accentInt: 0 },   // 0 wide
    { sunColor: 0xfff0e8, sunInt: 1.4, accentColor: 0x44aaff, accentInt: 0.8 }, // 1 site
    { sunColor: 0xf0f8ff, sunInt: 1.5, accentColor: 0x4466ff, accentInt: 1.0 }, // 2 grid
    { sunColor: 0xffffff, sunInt: 1.8, accentColor: 0x2f5bff, accentInt: 1.4 }, // 3 core
    { sunColor: 0xfff4ec, sunInt: 1.6, accentColor: 0x44ffaa, accentInt: 1.1 }, // 4 battery
    { sunColor: 0xf5f0ff, sunInt: 1.7, accentColor: 0x9966ff, accentInt: 1.0 }, // 5 compute
    { sunColor: 0xffffff, sunInt: 1.55,accentColor: 0x2f5bff, accentInt: 0.4 }, // 6 pull-back
  ];
  const p = palette[Math.min(idx, palette.length - 1)];
  const c = new THREE.Color(p.sunColor);
  gsap.to(sun.color, { r: c.r, g: c.g, b: c.b, duration: 1.4, ease: 'power2.inOut' });
  gsap.to(sun, { intensity: p.sunInt, duration: 1.4, ease: 'power2.inOut' });
  const ac = new THREE.Color(p.accentColor);
  gsap.to(accentLight.color, { r: ac.r, g: ac.g, b: ac.b, duration: 1.2, ease: 'power2.inOut' });
  gsap.to(accentLight, { intensity: p.accentInt, duration: 1.2, ease: 'power2.inOut' });
  // Move accent light toward district
  if (idx > 0 && idx < STOPS.length - 1) {
    const s = STOPS[idx];
    gsap.to(accentLight.position, { x: s.t[0], z: s.t[2], duration: 1.4, ease: 'power2.inOut' });
  }
}

// ── Focus / dive ──────────────────────────────────────────────
let focused = null;
const infoCat   = document.getElementById('infoCat');
const infoTitle = document.getElementById('infoTitle');
const infoDesc  = document.getElementById('infoDesc');
const infoStats = document.getElementById('infoStats');

function focusNode(n) {
  if (focused === n) return;
  focused = n;
  document.body.classList.add('focus-locked');
  if (lenis) lenis.stop();
  scrim.classList.add('show');
  introEl.classList.remove('show'); captionEl.classList.remove('show');

  const p = n.group.position;
  if (window.gsap) {
    gsap.killTweensOf(camState);
    // Dolly-push toward node + frame left so panel doesn't cover it
    gsap.to(camState, { tx: p.x - 3, ty: 3, tz: p.z + 1.5, dist: 42, duration: 1.2, ease: 'power3.inOut' });
    gsap.to(n.group.position, { y: 1.0, duration: 0.6, ease: 'power2.out' });
    // Emissive pulse on target node
    n.model.traverse(c => {
      if (c.isMesh && c.material && c.material.emissiveIntensity !== undefined) {
        gsap.to(c.material, { emissiveIntensity: c.material.emissiveIntensity * 1.8, duration: 0.5, ease: 'power2.out', yoyo: true, repeat: 1 });
      }
    });
  } else {
    camState.tx = p.x - 3; camState.tz = p.z + 1.5; camState.dist = 42;
  }

  infoCat.textContent   = 'Node · ' + n.cfg.id;
  infoTitle.textContent = n.cfg.title;
  infoDesc.textContent  = n.cfg.desc;
  infoStats.innerHTML   = n.cfg.stats.map(s => `<li><b>${s[1]}</b><span>${s[0]}</span></li>`).join('');
  infoPanel.classList.add('show');
}

function resetFocus() {
  if (!focused) return;
  const prev = focused;
  if (window.gsap) {
    gsap.to(prev.group.position, { y: 0, duration: 0.5, ease: 'power2.out' });
    gsap.killTweensOf(camState);
  } else {
    prev.group.position.y = 0;
  }
  focused = null;
  document.body.classList.remove('focus-locked');
  if (lenis) lenis.start();
  scrim.classList.remove('show');
  infoPanel.classList.remove('show');
  activeStop = -1;
}

// A1 FIX: scrim is the click-catcher during focus
scrim.addEventListener('click', resetFocus);

document.getElementById('infoClose').addEventListener('click', resetFocus);
document.getElementById('infoCta').addEventListener('click', () => { resetFocus(); document.getElementById('modal').classList.add('show'); });
window.addEventListener('keydown', e => { if (e.key === 'Escape') { resetFocus(); document.getElementById('modal').classList.remove('show'); } });

// Canvas click: ONLY focus picking — NO resetFocus here (scrim handles empty-click)
canvas.addEventListener('click', () => { const n = pickNode(); if (n) focusNode(n); });

// ── Hover ─────────────────────────────────────────────────────
const raycaster = new THREE.Raycaster();
const pointer   = new THREE.Vector2(-2, -2);
let hovered = null, mouseX = 0, mouseY = 0;

window.addEventListener('pointermove', e => {
  pointer.x = (e.clientX / innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / innerHeight) * 2 + 1;
  mouseX = e.clientX / innerWidth - 0.5;
  mouseY = e.clientY / innerHeight - 0.5;
});
function pickNode() {
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(nodeObjs.map(n => n.hit), false);
  return hits.length ? nodeObjs.find(n => n.hit === hits[0].object) : null;
}
function setHover(node) {
  if (hovered === node) return;
  if (hovered && hovered !== focused) gsapTo(hovered.group.position, { y: 0, duration: 0.3 });
  hovered = node;
  document.body.style.cursor = node ? 'pointer' : 'default';
  labelData.forEach(L => {
    L.el.classList.toggle('active', !!node && L.node === node);
    L.el.classList.toggle('dimmed', !!node && L.node !== node);
  });
  if (node && node !== focused) gsapTo(node.group.position, { y: 0.6, duration: 0.3, ease: 'power3.out' });
}
function gsapTo(t, v) { if (window.gsap) gsap.to(t, v); else Object.assign(t, v); }

// ── Touch ─────────────────────────────────────────────────────
if (isTouch) {
  canvas.addEventListener('touchstart', e => {
    const tch = e.touches[0];
    pointer.x = (tch.clientX / innerWidth) * 2 - 1;
    pointer.y = -(tch.clientY / innerHeight) * 2 + 1;
    const n = pickNode();
    if (n) focusNode(n); else if (focused) resetFocus();
  }, { passive: true });
}

// ── Loader ────────────────────────────────────────────────────
const LOADER_DURATION = 1500;
const loaderStart = performance.now();
let started = false, introDone = false;

function enterSite() {
  if (started) return; started = true;
  loader.classList.add('hidden');
  document.body.classList.remove('is-loading');
  initScroll();
  playIntro();
}
enterBtn.addEventListener('click', enterSite);

// ── Intro: assemble districts on reveal (C5) ──────────────────
function playIntro() {
  introEl.classList.add('show');

  // Nodes pop in staggered, grouped by district order
  nodeObjs.forEach((n, i) => {
    gsapTo(n.group.scale, { x: 1, y: 1, z: 1, duration: 0.75, ease: 'back.out(1.5)', delay: 0.08 * i });
  });

  // Grid rails fade in, then dots appear
  pipes.forEach((p, i) => {
    const delay = 0.55 + i * 0.08;
    if (window.gsap) {
      p.segments.forEach(seg => {
        gsap.to(seg.material, { opacity: 1, duration: 0.65, delay, ease: 'power2.inOut' });
      });
      gsap.to(p.corner.material, { opacity: 1, duration: 0.4, delay, ease: 'power2.inOut' });
      gsap.to(p.lineMat, { opacity: 0.55, duration: 0.7, delay, ease: 'power2.inOut' });
      gsap.delayedCall(delay + 0.7, () => { p.dots.forEach(d => { d.mesh.visible = true; }); });
    } else {
      p.segments.forEach(seg => { seg.material.opacity = 1; });
      p.corner.material.opacity = 1;
      p.lineMat.opacity = 0.55;
      p.dots.forEach(d => { d.mesh.visible = true; });
    }
  });

  setTimeout(() => { introDone = true; }, 1800);
}

// ── Main loop ─────────────────────────────────────────────────
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();

  // Loader progress
  if (!started) {
    const elapsed = performance.now() - loaderStart;
    const shown   = Math.min(100, Math.round((elapsed / LOADER_DURATION) * 100));
    loaderPct.textContent  = shown;
    loaderBar.style.width  = shown + '%';
    if (shown >= 100) enterBtn.classList.add('show');
  }

  // Camera scroll drive
  if (!focused) {
    scrollP += (targetScrollP - scrollP) * 0.07;
    sampleStops(scrollP, _camTarget);
    camState.tx   += (_camTarget.tx   - camState.tx)   * 0.085;
    camState.ty   += (_camTarget.ty   - camState.ty)   * 0.085;
    camState.tz   += (_camTarget.tz   - camState.tz)   * 0.085;
    camState.dist += (_camTarget.dist - camState.dist) * 0.085;
    updateCaption(scrollP);
  }

  const par = reduceMotion || focused ? 0 : 1;
  applyCamera(mouseX * 1.8 * par, mouseY * 1.4 * par);

  // Micro-animations
  if (!reduceMotion) {
    nodeObjs.forEach((n, i) => {
      n.model.traverse(c => {
        if (!c.userData) return;
        if (c.userData.floater) {
          if (c.userData._by === undefined) c.userData._by = c.position.y;
          c.position.y = c.userData._by + Math.sin(t * 1.35 + i * 0.8) * 0.13;
          c.rotation.y += 0.004;
        }
        if (c.userData.spinningRing) c.rotation.z += 0.016;
        if (c.userData.telemetryRing) c.rotation.z -= 0.009;
        if (c.userData.coreSpin) { c.rotation.y += 0.022; c.rotation.x += 0.011; }
      });
    });

    // Particle drift
    const pos = particleGeo.attributes.position;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      pos.setY(i, pos.getY(i) + Math.sin(t * 0.3 + particleSeed[i]) * 0.004);
    }
    pos.needsUpdate = true;
  }

  // Flat disc dots slide along L-shaped grid rails
  pipes.forEach(p => p.dots.forEach(d => {
    if (d.mesh.visible) {
      d.offset = (d.offset + 0.002) % 1;
      pathAt(p.waypoints, d.offset, d.mesh.position);
      // Pin Y exactly to rail surface — no float, stays isometric-flat
      d.mesh.position.y = p.waypoints[0].y + 0.065;
      // Very subtle scale breath (XZ only — keeps it flat)
      const breath = 1 + Math.sin(t * 5 + d.offset * 8) * 0.15;
      d.mesh.scale.set(breath, 1, breath);
    }
  }));

  // Hover picking — only in overview
  if (introDone && !isTouch && !focused) setHover(pickNode());
  else if (focused && hovered) setHover(null);

  updateLabels();
  renderer.render(scene, camera);
}

applyCamera(0, 0);
animate();

// ── Modal ─────────────────────────────────────────────────────
const modal = document.getElementById('modal');
document.getElementById('navCta').addEventListener('click', () => modal.classList.add('show'));
document.getElementById('modalClose').addEventListener('click', () => modal.classList.remove('show'));
modal.addEventListener('click', e => { if (e.target === modal) modal.classList.remove('show'); });
document.getElementById('contactForm').addEventListener('submit', function(e) {
  e.preventDefault(); document.getElementById('formNote').style.display = 'block'; this.reset();
});

// ── Resize ────────────────────────────────────────────────────
window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
});
