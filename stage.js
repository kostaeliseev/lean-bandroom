import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const $ = id => document.getElementById(id);
const NAMES = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
const noteName = k => NAMES[((k % 12) + 12) % 12] + (Math.floor(k / 12) - 1);
const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const roster = [
  { name: 'Drums', short: 'Dr', color: 0xd65a31, at: [-0.1, 0, -1.45] },
  { name: 'Bass', short: 'Ba', color: 0x1f8f86, at: [-2.05, 0, 0.05] },
  { name: 'Rhythm', short: 'Rh', color: 0x5b64e0, at: [-0.75, 0, 0.42] },
  { name: 'Triads', short: 'Tr', color: 0xa45bc4, at: [0.85, 0, 0.32] },
  { name: 'Lead', short: 'Ld', color: 0xd45b86, at: [2.05, 0, -0.02] },
  { name: 'Vocals', short: 'Vo', color: 0x3d8eb8, at: [0.08, 0, 1.28] }
];
const strings = [0, 4, 6, 6, 6, 0];
const stringNames = ['E','A','D','G','B','e'];
const drums = { 36: 'Kick', 38: 'Snare', 42: 'Hi-hat', 46: 'Open hat', 45: 'Tom', 41: 'Floor', 49: 'Crash' };

const score = await fetch(new URL('work/score.json', document.baseURI)).then(r => r.json());
const { bars, parts, lyrics, duration } = score;
const stepsOf = b => b ? 16 : 10;
const when = (b, j = 0) => bars[Math.min(b, bars.length - 1)] + ((bars[Math.min(b + 1, bars.length - 1)] - bars[Math.min(b, bars.length - 1)]) || 0) * j / stepsOf(b);
const events = parts.map(part => part.map(([b, j, d, key, vel, string, fret]) => ({
  t: when(b, j), end: when(b, j + d), key, vel, string, fret
})));
const words = lyrics.flatMap(([, line]) => line.map(([t, word, chord]) => ({ t, word, chord })));

const view = $('view');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x10131a);
scene.fog = new THREE.Fog(0x10131a, 9, 18);
const camera = new THREE.PerspectiveCamera(42, 1, 0.08, 40);
camera.position.set(0.2, 2.15, 6.3);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
view.appendChild(renderer.domElement);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.target.set(0, 0.95, 0);
controls.maxPolarAngle = Math.PI * 0.49;
controls.minDistance = 1.1;
controls.maxDistance = 9;

scene.add(new THREE.AmbientLight(0x8d8478, 0.55));
const key = new THREE.DirectionalLight(0xffe1bf, 2.4);
key.position.set(-2, 6, 4);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
scene.add(key);
const fill = new THREE.PointLight(0x8aa4ff, 8, 12);
fill.position.set(2.5, 2.2, 1);
scene.add(fill);

const floor = new THREE.Mesh(
  new THREE.CircleGeometry(6.5, 48),
  new THREE.MeshStandardMaterial({ color: 0x231c16, roughness: 0.92 })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);
const wall = new THREE.Mesh(
  new THREE.PlaneGeometry(14, 5),
  new THREE.MeshStandardMaterial({ color: 0x171b28, roughness: 1 })
);
wall.position.set(0, 2.2, -3.2);
scene.add(wall);
const sign = labelTexture('לאן', '#f4efe6', 72);
const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.7), new THREE.MeshBasicMaterial({ map: sign, transparent: true }));
signMesh.position.set(0, 2.7, -3.12);
scene.add(signMesh);

const skin = new THREE.MeshStandardMaterial({ color: 0xd7b094, roughness: 0.62 });
const wood = new THREE.MeshStandardMaterial({ color: 0x6a442c, roughness: 0.55 });
const dark = new THREE.MeshStandardMaterial({ color: 0x221910, roughness: 0.4, metalness: 0.15 });
const metal = new THREE.MeshStandardMaterial({ color: 0xc5ccd6, metalness: 0.8, roughness: 0.25 });
const capGeo = new THREE.CapsuleGeometry(1, 1, 4, 8);
const ballGeo = new THREE.SphereGeometry(1, 18, 14);

function capsule(r, h, material) {
  const mesh = new THREE.Mesh(capGeo, material);
  mesh.scale.set(r, h * 0.5 + r, r);
  mesh.castShadow = true;
  return mesh;
}
function person(color) {
  const g = new THREE.Group();
  const cloth = new THREE.MeshStandardMaterial({ color, roughness: 0.72 });
  const torso = capsule(0.16, 0.36, cloth);
  torso.position.y = 1.02;
  const head = new THREE.Mesh(ballGeo, skin);
  head.scale.setScalar(0.115);
  head.position.y = 1.46;
  head.castShadow = true;
  for (const x of [-0.1, 0.1]) {
    const leg = capsule(0.055, 0.42, dark);
    leg.position.set(x, 0.42, 0);
    g.add(leg);
  }
  g.add(torso, head);
  return { group: g, cloth, head };
}
const fretScratch = new THREE.Vector3();
function fretPoint(fret, string, count, out = fretScratch) {
  return out.set(0.045 + fret * 0.036, 0.012, (string - (count - 1) / 2) * 0.009);
}
function instrument(count, color) {
  const g = new THREE.Group();
  g.position.set(-0.08, 1.02, 0.12);
  g.rotation.x = -0.72;
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 14), dark);
  body.scale.set(1.15, 0.28, 1.45);
  body.position.set(-0.08, -0.01, 0);
  body.castShadow = true;
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.018, 0.012 + count * 0.009), wood);
  neck.position.set(0.34, 0, 0);
  g.add(body, neck);
  const leds = [];
  const wireMat = [];
  for (let s = 0; s < count; s++) {
    const wire = new THREE.Mesh(
      new THREE.CylinderGeometry(s ? 0.0011 : 0.0016, 0.0011, 0.7, 4),
      new THREE.MeshStandardMaterial({ color: 0xdedede, emissive: 0x000000, metalness: 0.6, roughness: 0.25 })
    );
    wire.rotation.z = Math.PI / 2;
    wire.position.set(0.34, 0.012, (s - (count - 1) / 2) * 0.009);
    wireMat.push(wire.material);
    g.add(wire);
    leds[s] = [];
    for (let f = 0; f <= 16; f++) {
      const led = new THREE.Mesh(
        ballGeo,
        new THREE.MeshStandardMaterial({ color: 0x2a241c, emissive: 0x000000, roughness: 0.35 })
      );
      led.scale.setScalar(f % 12 === 0 ? 0.012 : 0.008);
      led.position.copy(fretPoint(f, s, count));
      leds[s][f] = led;
      g.add(led);
    }
  }
  for (const fret of [3, 5, 7, 9, 12]) {
    const inlay = new THREE.Mesh(ballGeo, new THREE.MeshStandardMaterial({ color: 0xf0e2c8 }));
    inlay.scale.setScalar(0.006);
    inlay.position.set(0.045 + fret * 0.036, 0.011, 0);
    g.add(inlay);
  }
  const hand = new THREE.Mesh(ballGeo, skin);
  hand.scale.setScalar(0.045);
  g.add(hand);
  const fingers = Array.from({ length: 4 }, () => {
    const finger = new THREE.Mesh(ballGeo, skin);
    finger.scale.setScalar(0.016);
    g.add(finger);
    return finger;
  });
  const pick = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.012, 0.05), new THREE.MeshStandardMaterial({ color }));
  pick.position.set(0.02, 0.03, 0);
  g.add(pick);
  return { group: g, leds, wireMat, hand, fingers, pick, count, color };
}

function drumKit() {
  const g = new THREE.Group();
  const piece = (x, y, z, r, h, color) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 18), new THREE.MeshStandardMaterial({ color, roughness: 0.45 }));
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    g.add(mesh);
    return mesh;
  };
  const pads = {
    36: piece(0.02, 0.18, 0.34, 0.16, 0.22, 0x2b2118),
    38: piece(0.16, 0.48, 0.16, 0.09, 0.07, 0xe7e1d6),
    45: piece(-0.02, 0.72, 0.02, 0.08, 0.08, 0xd65a31),
    41: piece(0.4, 0.4, 0.08, 0.11, 0.12, 0xd65a31)
  };
  const hat = new THREE.Group();
  const hatMat = metal.clone();
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.012, 20), hatMat);
  const bottom = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.012, 20), hatMat);
  top.position.y = 0.018;
  hat.add(top, bottom);
  hat.position.set(-0.32, 0.72, 0.12);
  g.add(hat);
  pads[42] = pads[46] = hat;
  const crash = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.012, 24), metal.clone());
  crash.position.set(0.48, 1.02, -0.08);
  crash.rotation.z = 0.25;
  g.add(crash);
  pads[49] = crash;
  const stickGeo = new THREE.CapsuleGeometry(0.008, 0.28, 3, 6);
  const makeStick = (x, z) => {
    const stick = new THREE.Mesh(stickGeo, wood);
    stick.position.set(x, 0.86, z);
    stick.rotation.z = 0.8;
    stick.userData.rest = stick.position.clone();
    g.add(stick);
    return stick;
  };
  const beater = new THREE.Mesh(ballGeo, new THREE.MeshStandardMaterial({ color: 0xf2f2f2 }));
  beater.scale.setScalar(0.035);
  beater.position.set(0.02, 0.24, 0.16);
  beater.userData.rest = beater.position.clone();
  g.add(beater);
  return { group: g, pads, left: makeStick(-0.18, 0.18), right: makeStick(0.22, 0.2), beater };
}

const lyricCanvas = document.createElement('canvas');
lyricCanvas.width = 512;
lyricCanvas.height = 180;
const lyricTex = new THREE.CanvasTexture(lyricCanvas);
lyricTex.colorSpace = THREE.SRGBColorSpace;
const lyricCard = new THREE.Mesh(
  new THREE.PlaneGeometry(0.78, 0.27),
  new THREE.MeshBasicMaterial({ map: lyricTex, transparent: true })
);

const players = roster.map((info, index) => {
  const body = person(info.color);
  body.group.position.set(...info.at);
  scene.add(body.group);
  const mark = new THREE.Mesh(new THREE.CircleGeometry(0.34, 20), new THREE.MeshBasicMaterial({ color: info.color, transparent: true, opacity: 0.28 }));
  mark.rotation.x = -Math.PI / 2;
  mark.position.set(info.at[0], 0.012, info.at[2]);
  scene.add(mark);
  const spot = new THREE.SpotLight(info.color, 5, 5, 0.55, 0.6, 1);
  spot.position.set(info.at[0], 3.1, info.at[2] + 0.4);
  spot.target.position.set(...info.at);
  scene.add(spot, spot.target);
  let played = null;
  if (strings[index]) played = instrument(strings[index], info.color);
  if (index === 0) played = drumKit();
  if (played) body.group.add(played.group);
  if (index === 5) {
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.15, 8), metal);
    stand.position.set(0.22, 0.58, 0.18);
    const mic = new THREE.Mesh(ballGeo, dark);
    mic.scale.setScalar(0.055);
    mic.position.set(0.22, 1.18, 0.2);
    body.group.add(stand, mic);
    lyricCard.position.set(0, 1.78, 0.05);
    body.group.add(lyricCard);
    played = { mic };
  }
  return { ...info, index, ...body, played, mark, spot, on: true, cursor: 0 };
});

function paintLyric(word) {
  const ctx = lyricCanvas.getContext('2d');
  ctx.clearRect(0, 0, 512, 180);
  if (!word) return lyricTex.needsUpdate = true;
  ctx.fillStyle = '#f2d3a2';
  ctx.font = '600 28px Palatino, Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(word.chord || '', 256, 42);
  ctx.fillStyle = '#f4efe6';
  ctx.font = '700 72px Arial';
  ctx.direction = 'rtl';
  ctx.fillText(word.word, 256, 128);
  lyricTex.needsUpdate = true;
}
function labelTexture(text, color, size) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 200;
  const ctx = c.getContext('2d');
  ctx.fillStyle = color;
  ctx.font = `700 ${size}px Palatino, Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.direction = 'rtl';
  ctx.fillText(text, 256, 130);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const lineup = $('lineup');
roster.forEach((info, i) => {
  const row = document.createElement('div');
  row.className = 'player on';
  row.style.borderColor = '#' + info.color.toString(16).padStart(6, '0');
  row.innerHTML = `<button class="dot" style="background:#${info.color.toString(16).padStart(6, '0')}" aria-label="Show or hide ${info.name}">${info.short}</button><button class="name">${info.name}</button>`;
  row.querySelector('.dot').onclick = () => toggle(i);
  row.querySelector('.name').onclick = () => focus(i);
  lineup.append(row);
  players[i].row = row;
});

let watch = -1;
let fly = 0;
const camFrom = new THREE.Vector3();
const lookFrom = new THREE.Vector3();
const camTo = camera.position.clone();
const lookTo = controls.target.clone();
function focus(i) {
  watch = i;
  const p = players[i].group.position;
  camFrom.copy(camera.position);
  lookFrom.copy(controls.target);
  if (i === 0) { camTo.set(p.x + 1.2, 2.2, p.z + 1.2); lookTo.set(p.x + 0.08, 0.72, p.z + 0.16); }
  else if (i === 5) { camTo.set(p.x + 0.35, 1.68, p.z + 1.7); lookTo.set(p.x, 1.4, p.z); }
  else { camTo.set(p.x - 0.15, 1.62, p.z + 1.45); lookTo.set(p.x + 0.28, 1.02, p.z); }
  fly = calm ? 0.01 : 1;
  paintLineup();
}
function showWide() {
  watch = -1;
  camFrom.copy(camera.position);
  lookFrom.copy(controls.target);
  camTo.set(0.2, 2.15, 6.3);
  lookTo.set(0, 0.95, 0);
  fly = calm ? 0.01 : 1;
  paintLineup();
}
$('wide').onclick = showWide;
function toggle(i) {
  players[i].on = !players[i].on;
  if (players[i].on) focus(i);
  else paintLineup();
}
function paintLineup() {
  players.forEach(p => {
    p.group.visible = p.on;
    p.mark.visible = p.on;
    p.spot.intensity = p.on ? 5 : 0;
    if (gains[p.index]) gains[p.index].gain.value = p.on ? 1 : 0;
    p.row.classList.toggle('on', p.on);
    p.row.classList.toggle('watch', p.index === watch);
  });
  lyricCard.visible = players[5].on;
}

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let down = null;
renderer.domElement.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener('pointerup', e => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(players.filter(p => p.on).map(p => p.group), true);
  const owner = hits.length && players.find(p => {
    let o = hits[0].object;
    while (o) { if (o === p.group) return true; o = o.parent; }
    return false;
  });
  if (owner) focus(owner.index);
});

let ctx, gains = [], playing = false, offset = 0, origin = 0, run = 0, ready = false;
const waves = {};
function position() { return playing && ready ? Math.min(duration, offset + Math.max(0, ctx.currentTime - origin)) : offset; }
function sample(i, k) {
  const id = i + ':' + k;
  if (waves[id]) return waves[id];
  const sr = ctx.sampleRate;
  const drum = i === 0;
  const seconds = drum ? (k === 49 ? 0.9 : k === 42 ? 0.1 : 0.28) : 2.4;
  const buffer = ctx.createBuffer(1, Math.ceil(sr * seconds), sr);
  const data = buffer.getChannelData(0);
  const hz = 440 * 2 ** ((k - 69) / 12);
  let last = 0;
  for (let n = 0; n < data.length; n++) {
    const t = n / sr;
    const p = Math.PI * 2 * hz * t;
    const noise = Math.random() * 2 - 1;
    let val;
    if (drum) {
      if (k === 36) val = Math.sin(Math.PI * 2 * (52 * t + 2 * (1 - Math.exp(-48 * t)))) * Math.exp(-16 * t);
      else if (k === 38) val = (noise * 0.64 + Math.sin(Math.PI * 2 * 188 * t) * 0.38) * Math.exp(-19 * t);
      else if (k === 42 || k === 46 || k === 49) val = (noise - last) * 0.28 * Math.exp(-7 * t / seconds);
      else val = Math.sin(Math.PI * 2 * (k === 45 ? 140 : 98) * t) * Math.exp(-12 * t);
      last = noise;
    } else {
      const pick = 0.7 * Math.sin(p) + 0.22 * Math.sin(2 * p) + 0.1 * Math.sin(3 * p);
      val = i === 5 ? Math.sin(p) * 0.55 : i === 1 ? pick : Math.tanh(1.5 * pick);
      val *= Math.min(1, t * 220) * Math.exp(-(i === 5 ? 0.25 : 1.3) * t);
    }
    data[n] = val;
  }
  return waves[id] = buffer;
}
const nodes = new Set();
let eventIndex = 0;
function stop() {
  offset = position();
  playing = ready = false;
  run++;
  for (const node of nodes) { try { node.stop(); } catch {} }
  nodes.clear();
  $('play').textContent = 'Play';
  $('play').setAttribute('aria-label', 'Play');
}
function schedule(now) {
  const level = [0.55, 0.42, 0.11, 0.1, 0.18, 0.22];
  while (eventIndex < flat.length && flat[eventIndex].t < now + 0.16) {
    const event = flat[eventIndex++];
    if (!players[event.i].on || event.end < now) continue;
    const source = ctx.createBufferSource();
    const amp = ctx.createGain();
    source.buffer = sample(event.i, event.key);
    amp.gain.value = level[event.i] * event.vel / 110;
    amp.connect(gains[event.i]);
    const at = origin + Math.max(now, event.t) - offset;
    if (event.i) {
      const end = at + Math.max(0.03, event.end - Math.max(now, event.t));
      amp.gain.setValueAtTime(amp.gain.value, end);
      amp.gain.linearRampToValueAtTime(0, end + 0.03);
      source.stop(end + 0.04);
    }
    source.start(at);
    nodes.add(source);
    source.onended = () => nodes.delete(source);
  }
}
const flat = events.flatMap((list, i) => list.map(event => ({ ...event, i }))).sort((a, b) => a.t - b.t);
async function start(t) {
  stop();
  const id = run;
  offset = t >= duration ? 0 : t;
  playing = true;
  $('play').textContent = 'Pause';
  $('play').setAttribute('aria-label', 'Pause');
  ctx ||= new AudioContext();
  if (!gains.length) gains = players.map(() => { const gain = ctx.createGain(); gain.connect(ctx.destination); return gain; });
  players.forEach((player, i) => { gains[i].gain.value = player.on ? 1 : 0; });
  await ctx.resume();
  if (id !== run) return;
  origin = ctx.currentTime + 0.05;
  eventIndex = flat.findIndex(event => event.t >= offset - 0.2);
  if (eventIndex < 0) eventIndex = flat.length;
  ready = true;
}
$('play').onclick = () => playing ? stop() : start(offset);
let scrubbing = false;
$('seek').onpointerdown = () => { scrubbing = true; };
$('seek').oninput = () => { if (!playing) offset = +$('seek').value; };
$('seek').onchange = () => { scrubbing = false; playing ? start(+$('seek').value) : offset = +$('seek').value; };
window.addEventListener('pointerup', () => { scrubbing = false; });

function live(list, t, player) {
  while (player.cursor < list.length && list[player.cursor].end < t) player.cursor++;
  const out = [];
  for (let i = player.cursor; i < list.length && list[i].t <= t; i++) if (list[i].end > t) out.push(list[i]);
  return out;
}
function recentHits(list, t, cursor) {
  const out = [];
  for (let i = Math.min(cursor, list.length) - 1; i >= 0 && t - list[i].t < 0.36; i--) {
    if (list[i].t <= t) out.push(list[i]);
  }
  return out;
}
const v = new THREE.Vector3();
const fingerOffset = new THREE.Vector3(-0.01, 0.02, 0);
let shownWord = '';
function poseInstrument(player, notes, t) {
  const board = player.played;
  board.wireMat.forEach(m => { m.emissive.setHex(0); m.emissiveIntensity = 1; });
  board.leds.flat().forEach(led => {
    led.material.emissive.setHex(0);
    led.material.emissiveIntensity = 1;
    led.scale.setScalar(0.008);
  });
  notes.forEach(note => {
    if (note.fret < 0 || note.string < 0) return;
    const led = board.leds[note.string]?.[note.fret];
    if (led) {
      led.material.emissive.setHex(0xfff1d6);
      led.material.emissiveIntensity = 8;
      led.scale.setScalar(0.032);
    }
    const wire = board.wireMat[note.string];
    if (wire) { wire.emissive.setHex(player.color); wire.emissiveIntensity = 2.5; }
  });
  const fretted = notes.filter(note => note.fret >= 0);
  if (fretted.length) {
    v.set(0, 0, 0);
    fretted.forEach(note => v.add(fretPoint(note.fret, note.string, board.count)));
    v.multiplyScalar(1 / fretted.length);
    board.hand.position.lerp(v, calm ? 1 : 0.35);
    board.fingers.forEach((finger, n) => {
      const note = fretted[n];
      finger.visible = Boolean(note);
      if (note) finger.position.copy(fretPoint(note.fret, note.string, board.count)).add(fingerOffset);
    });
  }
  const onset = notes.reduce((latest, note) => Math.max(latest, note.t), -1);
  const strike = Math.max(0, 1 - (t - onset) / 0.12);
  board.pick.position.y = 0.03 + (calm ? 0 : Math.sin(strike * Math.PI) * 0.035);
}
function glow(object, color) {
  const meshes = object.material ? [object] : object.children;
  meshes.forEach(mesh => mesh.material?.emissive?.setHex(color));
}
function poseDrums(player, notes, t) {
  const kit = player.played;
  Object.values(kit.pads).forEach(pad => glow(pad, 0));
  let left = null, right = null, kick = null;
  notes.forEach(note => {
    const pad = kit.pads[note.key];
    if (pad) glow(pad, 0xf2d3a2);
    if (note.key === 36) kick = note;
    else if (note.key === 42 || note.key === 46) left = note;
    else right = note;
  });
  const move = (stick, note) => {
    const target = note ? kit.pads[note.key].position : stick.userData.rest;
    const age = note ? t - note.t : 1;
    const hit = note && !calm ? Math.sin(Math.min(age, 0.12) / 0.12 * Math.PI) : 0;
    stick.position.lerpVectors(stick.userData.rest, target, 0.35 + hit * 0.55);
  };
  move(kit.left, left);
  move(kit.right, right);
  const kickTarget = kick ? kit.pads[36].position : kit.beater.userData.rest;
  kit.beater.position.lerp(kickTarget, kick && !calm ? 0.45 : 0.12);
  if (kit.pads[42]) {
    const open = notes.some(note => note.key === 46);
    kit.pads[42].children[0].position.y = open ? 0.045 : 0.016;
  }
}
function describe(player, notes) {
  if (!notes.length) return player.name + ' rests';
  if (player.index === 0) return [...new Set(notes.map(note => drums[note.key] || 'Drum'))].join(' · ');
  if (player.index === 5) return notes.map(note => noteName(note.key)).join(' ');
  return notes.slice(0, 4).map(note => `${stringNames[note.string] || ''} fret ${note.fret} · ${noteName(note.key)}`).join('  ');
}

const clock0 = performance.now();
function frame(ms) {
  const dt = Math.min(0.05, (ms - (frame.last || ms)) / 1000);
  frame.last = ms;
  const t = position();
  if (!scrubbing) $('seek').value = t;
  $('clock').textContent = clock(t);
  if (playing && ready) {
    if (t >= duration) { stop(); offset = 0; }
    else schedule(t);
  }
  let headline = null;
  players.forEach(player => {
    const notes = live(events[player.index], t, player);
    const shown = player.index === 0 ? recentHits(events[0], t, player.cursor) : notes;
    if (!player.on) return;
    player.group.position.y = calm ? 0 : Math.sin(t * 4.55 + player.index) * 0.012;
    if (player.index === 0) poseDrums(player, shown, t);
    else if (strings[player.index]) poseInstrument(player, notes, t);
    else player.head.rotation.x = notes.length ? 0.12 : 0;
    if (player.index === watch || (watch < 0 && shown.length && !headline)) headline = [player, shown];
  });
  let word = null;
  for (const item of words) { if (item.t <= t) word = item; else break; }
  if ((word?.word || '') !== shownWord) { shownWord = word?.word || ''; paintLyric(word); }
  if (headline) {
    $('note').textContent = headline[0].name;
    $('detail').textContent = headline[0].index === 5 && word ? `${word.chord ? word.chord + ' · ' : ''}${word.word}` : describe(headline[0], headline[1]);
  } else {
    $('note').textContent = players.some(p => p.on) ? 'Rest' : 'Empty stage';
    $('detail').textContent = players.some(p => p.on) ? 'Waiting for the next note' : 'Turn a player on';
  }
  if (fly > 0) {
    fly = Math.max(0, fly - dt / 0.7);
    const k = 1 - fly * fly;
    camera.position.lerpVectors(camFrom, camTo, k);
    controls.target.lerpVectors(lookFrom, lookTo, k);
  }
  lyricCard.lookAt(camera.position);
  controls.update();
  renderer.render(scene, camera);
}
function resize() {
  const w = innerWidth, h = innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
}
addEventListener('resize', resize);
resize();
renderer.setAnimationLoop(frame);
paintLineup();
paintLyric(null);

window.addEventListener('keydown', e => {
  if (e.key === ' ') { e.preventDefault(); $('play').click(); }
  if (e.key >= '1' && e.key <= '6') focus(e.key - 1);
  if (e.key === '0') showWide();
});
window.addEventListener('unhandledrejection', error => { $('error').textContent = error.reason?.message || 'The stage could not start.'; });
