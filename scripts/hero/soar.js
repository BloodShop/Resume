/**
 * Chapter: Glider flight — golden hour over Makhtesh Ramon.
 * A sailplane is flown by a small autopilot: circle the thermal, climb, glide
 * to the next one. Bank, climb rate and the telemetry ribbon's colour all come
 * from the simulation. Click the crater floor to move the thermal.
 */

import {
  THREE, BRAND, damp, wrapAngle, hash2, fbm, ridged, seeded, smoothstep, makeSky, skyMid, Ribbon, Particles, textures
} from "./common.js";

const SKY_KEYS = [
  { t: 0, top: 0x3d79c4, horizon: 0xf0d8b8, sun: 0xfff1db, sunIntensity: 3.4, elevation: 38, hemiSky: 0xc4dcf2, hemiGround: 0x9c7450, hemiIntensity: 0.85, exposure: 0.95, cloud: 0xffffff },
  { t: 0.5, top: 0x3a6db5, horizon: 0xf3c28e, sun: 0xffcf8f, sunIntensity: 3.3, elevation: 17, hemiSky: 0xa9bddb, hemiGround: 0x96633f, hemiIntensity: 0.75, exposure: 1.0, cloud: 0xfff0dc },
  { t: 1, top: 0x2a3363, horizon: 0xff8f5a, sun: 0xff8a4a, sunIntensity: 2.6, elevation: 4, hemiSky: 0x7d7fae, hemiGround: 0x7a4a38, hemiIntensity: 0.65, exposure: 1.08, cloud: 0xffc9a8 }
];
const SUN_AZIMUTH = -0.85;

const COLORS = {
  sand: 0xe2c49a,
  sandPale: 0xecd8b6,
  wadi: 0xf1e2c6,
  limestone: 0xd9ccb6,
  strata: [0xeed6b0, 0xd08a5c, 0xe6bb88, 0xb8705a, 0xdca373, 0xc99a7e],
  mountain: 0xb4876a,
  acacia: 0x6f8c4c,
  trunk: 0x6b4a33,
  bird: 0x2b2420
};

const CRATER = { a: 74, b: 46, rot: 0.35, floor: 0, plateau: 17 };
const WORLD = { size: 420, segments: 168 };
const craterCos = Math.cos(CRATER.rot);
const craterSin = Math.sin(CRATER.rot);

const tmpV = new THREE.Vector3();
const tmpColor = new THREE.Color();
const accentColor = new THREE.Color(BRAND.accent);
const tealColor = new THREE.Color(BRAND.teal);
const whiteColor = new THREE.Color(0xffffff);
const trailColor = new THREE.Color();

export function createSoar() {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xf3c28e, 0.0034);

  const hemi = new THREE.HemisphereLight(0xffffff, 0x000000, 1);
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { near: 10, far: 420, left: -110, right: 110, top: 110, bottom: -110 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.6;
  scene.add(hemi, sun, sun.target);
  const sunDirection = new THREE.Vector3();

  const sky = makeSky({ top: 0x3a6db5, horizon: 0xf3c28e });
  scene.add(sky.mesh);
  scene.userData.sky = sky.mesh;

  const terrain = buildTerrain();
  scene.add(terrain, buildDistantRanges(), buildScatter());

  const clouds = buildClouds();
  scene.add(clouds.group);

  const glider = buildGlider();
  scene.add(glider.group);

  const telemetry = new Ribbon(150, 0.95);
  const tipLeft = new Ribbon(90, 0.09);
  const tipRight = new Ribbon(90, 0.09);
  scene.add(telemetry.mesh, tipLeft.mesh, tipRight.mesh);

  const motes = new Particles({ count: 360, color: 0xfff0d8, size: 0.5, opacity: 0.6 });
  scene.add(motes.points);

  const marker = buildMarker();
  scene.add(marker.mesh);

  const birds = buildBirds(5);
  scene.add(birds.group);

  const thermal = {
    center: new THREE.Vector2(-8, 6),
    goal: new THREE.Vector2(-8, 6),
    radius: 13,
    strength: 2.4,
    lastUserMove: -Infinity,
    nextWander: 26
  };

  const sim = {
    time: 0,
    pos: new THREE.Vector3(thermal.center.x + thermal.radius, 21, thermal.center.y),
    heading: Math.PI,
    turnRate: 0,
    bank: 0,
    vario: 0,
    speed: 8.6,
    sampleClock: 0,
    moteClock: 0
  };

  const chapter = {
    scene,
    exposure: 1,
    camera: { fov: 42, near: 0.5, far: 1400 },
    views: [
      { name: "Overview", theta: 2.35, phi: 1.47, radius: 46, autoOrbit: 0.045 },
      { name: "Chase", theta: 0.55, phi: 1.3, radius: 17, follow: true }
    ],
    limits: { phi: [0.75, 1.56] },
    focus: new THREE.Vector3().copy(sim.pos),
    look: new THREE.Vector3().copy(sim.pos),
    heading: sim.heading,
    hint: "Click the crater floor to move the thermal",
    action: {
      label: "Move thermal",
      icon: "fa-wind",
      run() {
        moveThermal(randomThermalSpot(thermal.center));
      }
    },
    timeOfDay: {
      value: 0.45,
      set(t) {
        this.value = t;
        applyTimeOfDay(t);
      }
    },
    groundHeight: terrainHeight,
    onPointer(raycaster) {
      const hit = raycaster.intersectObject(terrain, false)[0];
      if (!hit) {
        return false;
      }
      moveThermal(clampToCrater(hit.point.x, hit.point.z, 0.62), true);
      return true;
    },
    update,
    hud() {
      const dx = sim.pos.x - thermal.center.x;
      const dz = sim.pos.z - thermal.center.y;
      const gliding = Math.hypot(dx, dz) > thermal.radius * 2.4;
      const vario = sim.vario * 1.3;
      return {
        state: gliding ? "Gliding to lift" : vario > 0.2 ? "Climbing in thermal" : "Centering",
        stats: [
          ["Alt", `${Math.round(400 + sim.pos.y * 26)} m`],
          ["Vario", `${vario >= 0 ? "+" : "−"}${Math.abs(vario).toFixed(1)} m/s`, vario > 0.15 ? "up" : vario < -0.15 ? "down" : ""],
          ["Speed", `${Math.round(sim.speed * 11)} km/h`]
        ]
      };
    }
  };

  applyTimeOfDay(chapter.timeOfDay.value);
  return chapter;

  /* ------------------------------------------------------------------ */

  function moveThermal(spot, fromUser = false) {
    thermal.goal.copy(spot);
    thermal.lastUserMove = sim.time;
    thermal.nextWander = sim.time + 40;
    marker.show(spot.x, terrainHeight(spot.x, spot.y), spot.y);
    if (fromUser) {
      chapter.dirty = true;
    }
  }

  function update(dt, view) {
    sim.time += dt;

    if (sim.time > thermal.nextWander && sim.time - thermal.lastUserMove > 30) {
      thermal.goal.copy(randomThermalSpot(thermal.center));
      thermal.nextWander = sim.time + 34 + Math.random() * 14;
    }
    thermal.center.lerp(thermal.goal, dt ? 1 - Math.exp(-dt * 1.4) : 1);

    const dx = sim.pos.x - thermal.center.x;
    const dz = sim.pos.z - thermal.center.y;
    const dist = Math.hypot(dx, dz);

    let headingGoal;
    if (dist > thermal.radius * 2.4) {
      headingGoal = Math.atan2(-dx, -dz);
    } else {
      const bearing = Math.atan2(dx, dz);
      const radialError = THREE.MathUtils.clamp((dist - thermal.radius) / thermal.radius, -1, 1);
      headingGoal = bearing + Math.PI / 2 + radialError * 0.65;
    }
    const err = wrapAngle(headingGoal - sim.heading);
    sim.turnRate = damp(sim.turnRate, THREE.MathUtils.clamp(err * 1.5, -0.78, 0.78), 2.2, dt);
    sim.heading = wrapAngle(sim.heading + sim.turnRate * dt);

    const core = Math.exp(-Math.pow(dist / 17, 2));
    const cloudBase = 1 - smoothstep(sim.pos.y, 31, 40);
    const groundRescue = sim.pos.y < 16 ? (16 - sim.pos.y) * 0.7 : 0;
    sim.vario = damp(sim.vario, thermal.strength * core * cloudBase - 0.85 + groundRescue, 1.4, dt);
    sim.pos.y = THREE.MathUtils.clamp(sim.pos.y + sim.vario * dt, 12, 42);

    sim.bank = damp(sim.bank, -sim.turnRate * 1.02, 3, dt);
    sim.speed = 8.6 + Math.abs(sim.bank) * 1.6 - sim.vario * 0.15;
    sim.pos.x += Math.sin(sim.heading) * sim.speed * dt;
    sim.pos.z += Math.cos(sim.heading) * sim.speed * dt;

    glider.group.position.copy(sim.pos);
    glider.group.rotation.set(-sim.vario * 0.035, sim.heading, sim.bank, "YXZ");
    glider.group.updateMatrixWorld();

    sim.sampleClock += dt;
    const record = sim.sampleClock >= 0.05;
    if (record) {
      sim.sampleClock = 0;
    }
    trailColor.copy(tealColor).lerp(accentColor, THREE.MathUtils.clamp((sim.vario + 0.9) / 2.6, 0, 1));
    telemetry.track(glider.tail(), glider.span(), trailColor, 0.82, record);
    tipLeft.track(glider.tipL(), glider.up(), whiteColor, 0.32, record);
    tipRight.track(glider.tipR(), glider.up(), whiteColor, 0.32, record);

    // Thermal column: dust motes spiralling up from the floor.
    const groundY = terrainHeight(thermal.center.x, thermal.center.y);
    sim.moteClock += dt;
    while (sim.moteClock > 0.02) {
      sim.moteClock -= 0.02;
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 7;
      const speed = 1.8 + Math.random() * 2.2;
      motes.emit(thermal.center.x + Math.cos(a) * r, groundY + 0.5, thermal.center.y + Math.sin(a) * r,
        -Math.sin(a) * 1.2, speed, Math.cos(a) * 1.2, 9 + Math.random() * 6, 0.35 + Math.random() * 0.35);
    }
    motes.update(dt, { swirl: 0.35, drag: 0.02 });

    clouds.update(dt, thermal.center);
    birds.update(dt, sim.time, thermal.center, sim.pos.y);
    marker.update(dt);

    // Camera targets for the engine.
    chapter.heading = sim.heading;
    if (view.follow) {
      chapter.focus.copy(sim.pos);
      chapter.look.set(sim.pos.x + Math.sin(sim.heading) * 6, sim.pos.y + 1.2, sim.pos.z + Math.cos(sim.heading) * 6);
    } else {
      tmpV.set(thermal.center.x, sim.pos.y - 2, thermal.center.y).lerp(sim.pos, 0.45);
      chapter.focus.lerp(tmpV, dt ? 1 - Math.exp(-dt * 1.2) : 1);
      chapter.look.copy(chapter.focus).lerp(sim.pos, 0.55);
      chapter.look.y += 3;
    }
    sun.target.position.set(0, 0, 0);
    sun.position.copy(sunDirection).multiplyScalar(220);
  }

  function applyTimeOfDay(t) {
    const a = t <= 0.5 ? SKY_KEYS[0] : SKY_KEYS[1];
    const b = t <= 0.5 ? SKY_KEYS[1] : SKY_KEYS[2];
    const f = smoothstep((t - a.t) / (b.t - a.t), 0, 1);
    const mixColor = (key, out) => out.set(a[key]).lerp(tmpColor.set(b[key]), f);
    const mixNum = (key) => a[key] + (b[key] - a[key]) * f;

    const elevation = THREE.MathUtils.degToRad(mixNum("elevation"));
    sunDirection.set(Math.cos(elevation) * Math.sin(SUN_AZIMUTH), Math.sin(elevation), Math.cos(elevation) * Math.cos(SUN_AZIMUTH)).normalize();
    mixColor("top", sky.uniforms.topColor.value);
    skyMid(sky.uniforms.topColor.value, sky.uniforms.midColor.value);
    mixColor("horizon", sky.uniforms.horizonColor.value);
    mixColor("sun", sky.uniforms.sunColor.value);
    sky.uniforms.sunDirection.value.copy(sunDirection);
    scene.fog.color.copy(sky.uniforms.horizonColor.value);
    mixColor("sun", sun.color);
    sun.intensity = mixNum("sunIntensity");
    mixColor("hemiSky", hemi.color);
    mixColor("hemiGround", hemi.groundColor);
    hemi.intensity = mixNum("hemiIntensity");
    chapter.exposure = mixNum("exposure");
    mixColor("cloud", clouds.material.color);
    sun.position.copy(sunDirection).multiplyScalar(220);
  }
}

/* ------------------------------------------------------------------------ */
/* Terrain                                                                  */
/* ------------------------------------------------------------------------ */

function craterDistance(x, z) {
  const u = (x * craterCos + z * craterSin) / CRATER.a;
  const v = (-x * craterSin + z * craterCos) / CRATER.b;
  return Math.sqrt(u * u + v * v);
}

function wadiOffset(x, z) {
  const u = x * craterCos + z * craterSin;
  const v = -x * craterSin + z * craterCos;
  return Math.abs(v - Math.sin(u * 0.055) * 9 - 4);
}

function terrainHeight(x, z) {
  const e = craterDistance(x, z) + fbm(x * 0.035, z * 0.035) * 0.16;
  let floor = CRATER.floor + fbm(x * 0.05 + 3, z * 0.05 - 2) * 2.6;
  floor += Math.max(0, 1 - Math.hypot(x - 34, z + 6) / 11) ** 1.6 * 9;
  floor += Math.max(0, 1 - Math.hypot(x + 40, z - 14) / 8) ** 1.6 * 6;
  floor -= Math.max(0, 1 - wadiOffset(x, z) / 5) * 1.4;
  const plateau = CRATER.plateau + fbm(x * 0.02, z * 0.02) * 5 + ridged(x * 0.05, z * 0.05) * 2;
  const t = smoothstep(e, 0.84, 1.05);
  const steps = 4;
  const stepped = (Math.floor(t * steps) + smoothstep((t * steps) % 1, 0.55, 1)) / steps;
  let h = THREE.MathUtils.lerp(floor, plateau, THREE.MathUtils.lerp(t, stepped, 0.7));
  const d = Math.hypot(x, z);
  h += smoothstep(d, 150, 210) * (6 + ridged(x * 0.012, z * 0.012) * 16);
  return h;
}

function buildTerrain() {
  const indexed = new THREE.PlaneGeometry(WORLD.size, WORLD.size, WORLD.segments, WORLD.segments);
  indexed.rotateX(-Math.PI / 2);
  const ipos = indexed.attributes.position;
  for (let i = 0; i < ipos.count; i += 1) {
    ipos.setY(i, terrainHeight(ipos.getX(i), ipos.getZ(i)));
  }
  indexed.computeVertexNormals();
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  const pos = geo.attributes.position;

  const colors = new Float32Array(pos.count * 3);
  const strata = COLORS.strata.map((c) => new THREE.Color(c));
  const sand = new THREE.Color(COLORS.sand);
  const sandPale = new THREE.Color(COLORS.sandPale);
  const wadi = new THREE.Color(COLORS.wadi);
  const limestone = new THREE.Color(COLORS.limestone);
  const mountain = new THREE.Color(COLORS.mountain);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const n = new THREE.Vector3();
  const color = new THREE.Color();

  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i);
    b.fromBufferAttribute(pos, i + 1);
    c.fromBufferAttribute(pos, i + 2);
    const cx = (a.x + b.x + c.x) / 3;
    const cy = (a.y + b.y + c.y) / 3;
    const cz = (a.z + b.z + c.z) / 3;
    n.subVectors(c, b).cross(tmpV.subVectors(a, b)).normalize();
    const slope = 1 - Math.abs(n.y);
    const jitter = hash2(cx * 0.7, cz * 0.7) * 0.04;

    if (slope > 0.3 && cy > 1.5 && cy < CRATER.plateau + 6) {
      const band = Math.floor(cy / 2.4 + fbm(cx * 0.015, cz * 0.015) * 0.6);
      color.copy(strata[((band % strata.length) + strata.length) % strata.length]);
      color.lerp(sand, THREE.MathUtils.clamp(0.5 - slope, 0, 0.35));
    } else if (cy > CRATER.plateau - 2 && Math.hypot(cx, cz) < 135) {
      color.copy(limestone).lerp(sandPale, 0.35 + hash2(cx, cz) * 0.25);
    } else if (Math.hypot(cx, cz) >= 130) {
      color.copy(mountain).lerp(limestone, THREE.MathUtils.clamp(slope * 1.2, 0, 0.5));
    } else {
      color.copy(sand).lerp(sandPale, THREE.MathUtils.clamp(0.5 + fbm(cx * 0.08, cz * 0.08), 0, 1));
      if (wadiOffset(cx, cz) < 3.2 && craterDistance(cx, cz) < 0.9) {
        color.lerp(wadi, 0.75);
      }
    }
    color.offsetHSL(0, 0, jitter);
    const cliff = slope > 0.3 && cy > 1.5 && cy < CRATER.plateau + 6;
    [a, b, c].forEach((v, k) => {
      // Cliffs colour per vertex so strata blend into smooth sedimentary bands.
      const vc = cliff ? strataAt(v.x, v.y, v.z, slope, tmpColor) : color;
      colors[(i + k) * 3] = vc.r;
      colors[(i + k) * 3 + 1] = vc.g;
      colors[(i + k) * 3 + 2] = vc.b;
    });
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }));

  function strataAt(x, y, z, slope, out) {
    const t = y / 2.4 + fbm(x * 0.015, z * 0.015) * 0.6;
    const i0 = Math.floor(t);
    const f = smoothstep(t - i0, 0.35, 0.65);
    const n = strata.length;
    out.copy(strata[((i0 % n) + n) % n]).lerp(strata[(((i0 + 1) % n) + n) % n], f);
    return out.lerp(sand, THREE.MathUtils.clamp(0.5 - slope, 0, 0.35));
  }
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  return mesh;
}

function buildDistantRanges() {
  const group = new THREE.Group();
  [{ radius: 300, height: 24, color: 0xc0927a }, { radius: 400, height: 34, color: 0xa88a9a }].forEach((layer, li) => {
    const segs = 96;
    const positions = [];
    for (let i = 0; i < segs; i += 1) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const h0 = layer.height * (0.45 + ridged(Math.cos(a0) * 3 + li * 10, Math.sin(a0) * 3) * 0.6);
      const h1 = layer.height * (0.45 + ridged(Math.cos(a1) * 3 + li * 10, Math.sin(a1) * 3) * 0.6);
      const p0 = [Math.sin(a0) * layer.radius, -10, Math.cos(a0) * layer.radius];
      const p1 = [Math.sin(a1) * layer.radius, -10, Math.cos(a1) * layer.radius];
      positions.push(...p0, p0[0], h0, p0[2], ...p1, ...p1, p0[0], h0, p0[2], p1[0], h1, p1[2]);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.computeVertexNormals();
    group.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: layer.color, flatShading: true, side: THREE.DoubleSide })));
  });
  return group;
}

function clampToCrater(x, z, maxE) {
  const e = craterDistance(x, z);
  const s = e > maxE ? maxE / e : 1;
  return new THREE.Vector2(x * s, z * s);
}

function randomThermalSpot(current) {
  for (let i = 0; i < 30; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * 0.58;
    const u = Math.cos(angle) * r * CRATER.a;
    const v = Math.sin(angle) * r * CRATER.b;
    const x = u * craterCos - v * craterSin;
    const z = u * craterSin + v * craterCos;
    if (Math.hypot(x - current.x, z - current.y) > 30) {
      return new THREE.Vector2(x, z);
    }
  }
  return new THREE.Vector2(-current.x * 0.6, -current.y * 0.6);
}

/* ------------------------------------------------------------------------ */
/* Scatter                                                                  */
/* ------------------------------------------------------------------------ */

function buildScatter() {
  const group = new THREE.Group();
  const dummy = new THREE.Object3D();
  const rand = seeded(7);

  const trunkGeo = new THREE.CylinderGeometry(0.12, 0.2, 1.8, 5);
  trunkGeo.translate(0, 0.9, 0);
  const canopyGeo = new THREE.IcosahedronGeometry(1, 0);
  canopyGeo.scale(1.9, 0.42, 1.9);
  canopyGeo.translate(0, 2.0, 0);
  const treeCount = 70;
  const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: COLORS.trunk, flatShading: true, roughness: 1 }), treeCount);
  const canopies = new THREE.InstancedMesh(canopyGeo, new THREE.MeshStandardMaterial({ color: COLORS.acacia, flatShading: true, roughness: 0.9 }), treeCount);
  trunks.castShadow = canopies.castShadow = true;

  let placed = 0;
  for (let guard = 0; placed < treeCount && guard < 4000; guard += 1) {
    const u = (rand() * 2 - 1) * CRATER.a * 0.85;
    const v = Math.sin(u * 0.055) * 9 + 4 + (rand() * 2 - 1) * 7;
    const x = u * craterCos - v * craterSin;
    const z = u * craterSin + v * craterCos;
    if (craterDistance(x, z) > 0.82 || rand() > 1 - wadiOffset(x, z) / 9) {
      continue;
    }
    dummy.position.set(x, terrainHeight(x, z) - 0.15, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(0.8 + rand() * 0.9);
    dummy.updateMatrix();
    trunks.setMatrixAt(placed, dummy.matrix);
    canopies.setMatrixAt(placed, dummy.matrix);
    canopies.setColorAt(placed, tmpColor.set(COLORS.acacia).offsetHSL((rand() - 0.5) * 0.04, 0, (rand() - 0.5) * 0.08));
    placed += 1;
  }
  trunks.count = canopies.count = placed;
  group.add(trunks, canopies);

  const rockCount = 160;
  const rocks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ flatShading: true, roughness: 1 }), rockCount);
  rocks.castShadow = rocks.receiveShadow = true;
  const sand = new THREE.Color(COLORS.sand);
  for (let i = 0; i < rockCount; i += 1) {
    const angle = rand() * Math.PI * 2;
    const r = 0.72 + rand() * 0.2;
    const u = Math.cos(angle) * r * CRATER.a;
    const v = Math.sin(angle) * r * CRATER.b;
    const x = u * craterCos - v * craterSin;
    const z = u * craterSin + v * craterCos;
    const s = 0.5 + rand() ** 2 * 2.2;
    dummy.position.set(x, terrainHeight(x, z) + s * 0.25, z);
    dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    dummy.scale.set(s, s * (0.6 + rand() * 0.4), s);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
    rocks.setColorAt(i, tmpColor.set(COLORS.strata[Math.floor(rand() * COLORS.strata.length)]).lerp(sand, 0.35));
  }
  group.add(rocks);
  return group;
}

/* ------------------------------------------------------------------------ */
/* Clouds                                                                   */
/* ------------------------------------------------------------------------ */

function buildClouds() {
  const group = new THREE.Group();
  const material = new THREE.SpriteMaterial({ map: textures.cloud(), transparent: true, depthWrite: false, opacity: 0.95, fog: false });
  const rand = seeded(21);
  const makeCloud = (scale) => {
    const cloud = new THREE.Group();
    const puffs = 5 + Math.floor(rand() * 4);
    for (let i = 0; i < puffs; i += 1) {
      const sprite = new THREE.Sprite(material);
      const s = scale * (0.55 + rand() * 0.6);
      sprite.scale.set(s * 1.5, s, 1);
      sprite.position.set((rand() - 0.5) * scale * 1.8, (rand() - 0.3) * scale * 0.35, (rand() - 0.5) * scale * 0.9);
      cloud.add(sprite);
    }
    return cloud;
  };
  const drifting = [];
  for (let i = 0; i < 14; i += 1) {
    const cloud = makeCloud(22 + rand() * 26);
    const angle = rand() * Math.PI * 2;
    const r = 120 + rand() * 260;
    cloud.position.set(Math.sin(angle) * r, 70 + rand() * 40, Math.cos(angle) * r);
    group.add(cloud);
    drifting.push(cloud);
  }
  const thermalCloud = makeCloud(26);
  thermalCloud.position.set(0, 62, 0);
  group.add(thermalCloud);
  return {
    group,
    material,
    update(dt, center) {
      drifting.forEach((cloud, i) => {
        cloud.position.x += dt * (1.2 + (i % 4) * 0.3);
        if (cloud.position.x > 420) {
          cloud.position.x = -420;
        }
      });
      thermalCloud.position.x = dt ? damp(thermalCloud.position.x, center.x + 6, 0.5, dt) : center.x + 6;
      thermalCloud.position.z = dt ? damp(thermalCloud.position.z, center.y, 0.5, dt) : center.y;
    }
  };
}

/* ------------------------------------------------------------------------ */
/* Glider                                                                   */
/* ------------------------------------------------------------------------ */

function buildGlider() {
  const group = new THREE.Group();
  const gelcoat = new THREE.MeshStandardMaterial({ color: 0xf7f4ee, roughness: 0.32, metalness: 0.05 });
  const accent = new THREE.MeshStandardMaterial({ color: BRAND.accent, roughness: 0.4 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x1d2a3a, roughness: 0.08, metalness: 0.6 });
  const wingMat = gelcoat.clone();
  wingMat.side = THREE.DoubleSide;

  const profile = [
    [0, 4.1], [0.2, 3.95], [0.36, 3.6], [0.46, 3.0], [0.48, 2.2], [0.42, 1.3],
    [0.28, 0.4], [0.18, -0.8], [0.13, -2.2], [0.1, -3.2], [0.05, -3.45], [0, -3.5]
  ].map(([r, y]) => new THREE.Vector2(r, y)).reverse();
  const fuseGeo = new THREE.LatheGeometry(profile, 18);
  fuseGeo.rotateX(Math.PI / 2);
  const fuselage = new THREE.Mesh(fuseGeo, gelcoat);
  fuselage.scale.set(1, 0.92, 1);
  group.add(fuselage);

  const noseCap = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), accent);
  noseCap.position.z = 3.98;
  group.add(noseCap);

  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.4, 18, 12), glass);
  canopy.scale.set(0.95, 0.75, 2.6);
  canopy.position.set(0, 0.3, 2.45);
  group.add(canopy);

  const half = 7.2;
  const wingShape = new THREE.Shape();
  const chord = (x) => (x < 3 ? 1.05 - x * 0.06 : 0.87 - (x - 3) * 0.12);
  const samples = [0, 1.5, 3, 4.5, 6, half];
  wingShape.moveTo(0, -chord(0) * 0.35);
  samples.forEach((x) => wingShape.lineTo(x, -chord(x) * 0.35 + x * 0.015));
  [...samples].reverse().forEach((x) => wingShape.lineTo(x, chord(x) * 0.65 + x * 0.015));
  const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.07, bevelEnabled: false });
  wingGeo.rotateX(-Math.PI / 2);
  const wingRoot = new THREE.Vector3(0, 0.32, 1.25);

  const tipGeo = new THREE.BoxGeometry(0.9, 0.08, 0.42);
  const wingletGeo = new THREE.BoxGeometry(0.05, 0.55, 0.32);
  const anchors = [1, -1].map((side) => {
    const pivot = new THREE.Group();
    pivot.position.copy(wingRoot);
    pivot.rotation.z = side * 0.055;
    const wing = new THREE.Mesh(wingGeo, wingMat);
    wing.scale.x = side;
    pivot.add(wing);
    const tip = new THREE.Mesh(tipGeo, accent);
    tip.position.set(side * (half - 0.45), 0.05, -0.12);
    pivot.add(tip);
    const winglet = new THREE.Mesh(wingletGeo, accent);
    winglet.position.set(side * (half - 0.02), 0.3, -0.2);
    pivot.add(winglet);
    group.add(pivot);
    const anchor = new THREE.Object3D();
    anchor.position.set(side * half, 0.06, -0.15);
    pivot.add(anchor);
    return anchor;
  });

  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.lineTo(-0.9, 0);
  finShape.lineTo(-1.05, 1.35);
  finShape.lineTo(-0.5, 1.35);
  finShape.lineTo(0, 0);
  const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.06, bevelEnabled: false });
  finGeo.rotateY(-Math.PI / 2);
  const fin = new THREE.Mesh(finGeo, gelcoat);
  fin.position.set(0.03, 0.05, -2.45);
  group.add(fin);
  const stab = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.05, 0.45), gelcoat);
  stab.position.set(0, 1.42, -3.25);
  group.add(stab);
  const rudderStripe = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.36), accent);
  rudderStripe.position.set(0, 1.05, -3.33);
  group.add(rudderStripe);

  group.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
    }
  });
  group.scale.setScalar(0.85);

  const tailAnchor = new THREE.Object3D();
  tailAnchor.position.set(0, 0.2, -3.2);
  group.add(tailAnchor);

  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const d = new THREE.Vector3();
  const e = new THREE.Vector3();
  return {
    group,
    tipL: () => anchors[1].getWorldPosition(a),
    tipR: () => anchors[0].getWorldPosition(b),
    tail: () => tailAnchor.getWorldPosition(c),
    up: () => d.set(0, 1, 0).applyQuaternion(group.quaternion),
    span: () => e.set(1, 0, 0).applyQuaternion(group.quaternion)
  };
}

/* ------------------------------------------------------------------------ */
/* Marker & birds                                                           */
/* ------------------------------------------------------------------------ */

function buildMarker() {
  const mesh = new THREE.Mesh(
    new THREE.RingGeometry(0.8, 1.1, 48),
    new THREE.MeshBasicMaterial({ color: BRAND.accent, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 3;
  mesh.visible = false;
  let age = Infinity;
  return {
    mesh,
    show(x, y, z) {
      mesh.position.set(x, y + 0.4, z);
      age = 0;
      mesh.visible = true;
      mesh.scale.setScalar(4);
      mesh.material.opacity = 0.8;
    },
    update(dt) {
      age += dt;
      const t = age / 2.2;
      mesh.visible = t < 1;
      if (mesh.visible && dt) {
        mesh.scale.setScalar(1 + t * 9);
        mesh.material.opacity = 0.9 * (1 - t);
      }
    }
  };
}

function buildBirds(count) {
  const group = new THREE.Group();
  const material = new THREE.MeshLambertMaterial({ color: COLORS.bird, side: THREE.DoubleSide });
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0.25, 1.1, 0, -0.1, 0, 0, -0.25], 3));
  wingGeo.computeVertexNormals();
  const bodyGeo = new THREE.ConeGeometry(0.1, 0.8, 5);
  bodyGeo.rotateX(Math.PI / 2);
  const rand = seeded(5);
  const birds = [];
  for (let i = 0; i < count; i += 1) {
    const bird = new THREE.Group();
    bird.add(new THREE.Mesh(bodyGeo, material));
    const left = new THREE.Mesh(wingGeo, material);
    const right = new THREE.Mesh(wingGeo, material);
    right.scale.x = -1;
    bird.add(left, right);
    bird.scale.setScalar(0.65 + rand() * 0.3);
    group.add(bird);
    birds.push({ bird, left, right, phase: rand() * Math.PI * 2, radius: 7 + rand() * 12, height: -6 + rand() * 14, speed: 0.45 + rand() * 0.25, flap: rand() * 10 });
  }
  return {
    group,
    update(dt, time, center, altitude) {
      birds.forEach((b) => {
        b.phase += dt * b.speed;
        b.bird.position.set(center.x + Math.sin(b.phase) * b.radius, altitude + b.height + Math.sin(time * 0.3 + b.radius) * 1.5, center.y + Math.cos(b.phase) * b.radius);
        b.bird.rotation.set(0, b.phase + Math.PI / 2, -0.45, "YXZ");
        const flapping = Math.sin(time * 0.35 + b.flap) > 0.75;
        const beat = flapping ? Math.sin(time * 14 + b.flap) * 0.55 : 0.12;
        b.left.rotation.z = beat;
        b.right.rotation.z = -beat;
      });
    }
  };
}
