/**
 * Chapter: Snowboard carve — a bluebird day on an alpine piste.
 * The rider carves endless S-turns down a chunked slope lined with snowy
 * pines and piste markers. Edge angle comes from the turn rate; the board
 * leaves a carved trench and throws powder spray on hard edges. Action: ollie.
 */

import {
  THREE, BRAND, damp, clamp, wrapAngle, fbm, hash2, seeded, smoothstep, makeSky, createRider, mat,
  ChunkTrack, buildGroundChunk, instances, makeSun, Particles, Ribbon, pineGeometry, mergeColored, mtx
} from "./common.js";

const CHUNK = 40;
const SPEED = 12.5;
const GRADE = 0.3;

const pathX = (z) => Math.sin(z * 0.012) * 12 + Math.sin(z * 0.005 + 1) * 8;
const slopeY = (z) => -z * GRADE + Math.sin(z * 0.02) * 2.2;

function groundHeight(x, z) {
  const dx = Math.abs(x - pathX(z));
  const bumps = fbm(x * 0.07, z * 0.07) * 0.35;
  const walls = Math.max(0, dx - 15) ** 1.25 * 0.32 + fbm(x * 0.03, z * 0.03) * 4 * smoothstep(dx, 15, 45);
  return slopeY(z) + bumps + walls;
}

export function createSnowboard() {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xd6e6f5, 0.0075);

  const sunDir = new THREE.Vector3(0.5, 0.62, -0.6).normalize();
  const sky = makeSky({ top: 0x2a68c9, horizon: 0xd3e5f6, sun: 0xfff6e6, sunDirection: sunDir });
  scene.add(sky.mesh);
  scene.userData.sky = sky.mesh;
  scene.add(new THREE.HemisphereLight(0xbfd9ff, 0x8aa0c0, 1.25));
  const sun = makeSun(0xfff3e0, 3.2, 22);
  scene.add(sun.light, sun.light.target);

  const peaks = buildPeaks();
  scene.add(peaks);

  const shared = {
    groundMat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }),
    pine: pineGeometry({ foliage: 0x2c5145, trunk: 0x4d3a2c, snow: 0xf4f8fc }),
    pineMat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true }),
    pole: (() => {
      const g = mergeColored([
        { geometry: new THREE.CylinderGeometry(0.05, 0.05, 1.6, 6), color: BRAND.accent, matrix: mtx(0, 0.8, 0) },
        { geometry: new THREE.CylinderGeometry(0.055, 0.055, 0.25, 6), color: 0x1a1d24, matrix: mtx(0, 1.25, 0) }
      ]);
      return g;
    })(),
    poleMat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }),
    rock: new THREE.IcosahedronGeometry(1, 0),
    rockMat: new THREE.MeshStandardMaterial({ color: 0x6f7580, roughness: 1, flatShading: true })
  };
  const world = new THREE.Group();
  scene.add(world);
  const track = new ChunkTrack(world, CHUNK, (i, z0, z1) => buildChunk(i, z0, z1, shared), { ahead: 4, behind: 1 });

  const board = buildBoard();
  scene.add(board.group);
  const rider = createRider({ shirt: BRAND.accent, pants: 0x2b3a55, shoes: 0x1e2229, helmet: 0xf4f1ea, goggles: true });
  rider.group.rotation.y = Math.PI / 2;
  board.deck.add(rider.group);

  const trench = new Ribbon(220, 0.13, { taper: 0.1, fade: 0.9 });
  scene.add(trench.mesh);
  const trenchColor = new THREE.Color(0xa9bdd6);
  const spray = new Particles({ count: 1400, color: 0xf4f9ff, size: 0.14, opacity: 0.95, fadeIn: 0.03 });
  const mist = new Particles({ count: 220, color: 0xffffff, size: 0.6, opacity: 0.22, fadeIn: 0.1 });
  scene.add(mist.points);
  const snow = new Particles({ count: 700, color: 0xffffff, size: 0.12, opacity: 0.9, fadeIn: 0.4 });
  scene.add(spray.points, snow.points);

  const sim = {
    time: 0, z: 0, phase: 0, heading: 0, turnRate: 0, roll: 0,
    jumpY: 0, jumpV: 0, airborne: false, sampleClock: 0, sprayClock: 0, snowClock: 0
  };
  const pos = new THREE.Vector3();
  const prev = new THREE.Vector3();
  const fwd = new THREE.Vector3();
  const side = new THREE.Vector3();
  const tmp = new THREE.Vector3();

  const chapter = {
    scene,
    exposure: 0.92,
    camera: { fov: 48, near: 0.1, far: 1400 },
    views: [
      { name: "Follow", theta: -0.35, phi: 1.22, radius: 6.4, follow: true, clearance: 0.8 },
      { name: "Side", theta: -1.5, phi: 1.43, radius: 5.2, follow: true, clearance: 0.6 },
      { name: "Low front", theta: Math.PI - 0.3, phi: 1.48, radius: 7.5, follow: true, clearance: 0.4 }
    ],
    limits: { phi: [0.6, 1.5] },
    focus: new THREE.Vector3(),
    look: new THREE.Vector3(),
    heading: 0,
    hint: "Click to ollie",
    action: {
      label: "Ollie",
      icon: "fa-snowflake",
      run: () => {
        if (!sim.airborne) {
          sim.airborne = true;
          sim.jumpV = 4.6;
        }
      }
    },
    groundHeight,
    update,
    hud() {
      return {
        state: sim.airborne ? "Airborne" : Math.abs(sim.roll) > 0.45 ? (sim.roll < 0 ? "Toeside carve" : "Heelside carve") : "Edge change",
        stats: [
          ["Speed", `${Math.round(SPEED * 3.6 * 1.05)} km/h`],
          ["Edge", `${Math.round(Math.abs(sim.roll) * 57)}°`],
          ["Vert", `${Math.round(sim.z * GRADE * 0.9)} m`]
        ]
      };
    }
  };

  update(0, chapter.views[0]);
  return chapter;

  function update(dt, view) {
    sim.time += dt;
    sim.z += SPEED * dt;
    sim.phase += dt * 0.95;

    prev.copy(pos);
    const x = pathX(sim.z) + Math.sin(sim.phase) * 4.2;
    pos.set(x, groundHeight(x, sim.z), sim.z);
    const heading = dt > 0 ? Math.atan2(pos.x - prev.x, pos.z - prev.z) : Math.atan2(Math.cos(sim.phase) * 4.2 * 0.95 / SPEED, 1);
    if (dt > 0) {
      sim.turnRate = damp(sim.turnRate, wrapAngle(heading - sim.heading) / dt, 6, dt);
    }
    sim.heading = heading;
    sim.roll = damp(sim.roll, clamp(-sim.turnRate * 1.3, -0.75, 0.75), 6, dt || 1);

    if (sim.airborne) {
      sim.jumpV -= 13 * dt;
      sim.jumpY += sim.jumpV * dt;
      if (sim.jumpY <= 0 && sim.jumpV < 0) {
        sim.jumpY = 0;
        sim.jumpV = 0;
        sim.airborne = false;
        burst(28);
      }
    }
    const air = sim.airborne ? clamp(sim.jumpY / 1.2, 0, 1) : 0;

    // Slope pitch from the ground under the board.
    const pitch = -Math.atan2(groundHeight(pos.x, pos.z + 0.8) - groundHeight(pos.x, pos.z - 0.8), 1.6);
    board.group.position.set(pos.x, pos.y + sim.jumpY + 0.02, pos.z);
    board.group.rotation.set(pitch - (sim.airborne ? sim.jumpV * 0.04 : 0), heading, 0, "YXZ");
    board.deck.rotation.z = sim.airborne ? 0 : sim.roll;

    // Rider: deep athletic stance, counter-rotated shoulders, arms out.
    const compress = Math.abs(sim.roll) * 0.35 + air * 0.5;
    const flex = 0.5 + compress;
    rider.group.position.set(0, 0.07, 0);
    rider.apply({
      spine: [0.2 + compress * 0.3, -0.35, sim.roll * 0.35],
      neck: [-0.1, -0.5, 0],
      head: [-0.1, -0.55, 0],
      hipL: [-flex, 0, 0.3],
      kneeL: [flex * 1.9, 0, 0],
      ankleL: [-flex * 0.9, 0, -0.3],
      hipR: [-flex, 0, -0.3],
      kneeR: [flex * 1.9, 0, 0],
      ankleR: [-flex * 0.9, 0, 0.3],
      shoulderL: [0.2 + sim.roll * 0.6, 0, 0.55 + air * 0.4],
      elbowL: [-0.5, 0, 0],
      shoulderR: [-0.3 + sim.roll * 0.6, 0, -0.75 - air * 0.4],
      elbowR: [-0.6, 0, 0]
    });
    const thigh = 0.42 * Math.cos(flex);
    const shin = 0.42 * Math.cos(flex * 0.9);
    rider.joints.root.position.set(0, (thigh + shin + 0.09) * Math.cos(0.3), 0);

    fwd.set(Math.sin(heading), 0, Math.cos(heading));
    side.set(fwd.z, 0, -fwd.x);

    // Carved trench and powder spray on hard edges.
    sim.sampleClock += dt;
    const record = sim.sampleClock > 0.03;
    if (record) {
      sim.sampleClock = 0;
    }
    tmp.copy(pos).addScaledVector(fwd, -0.6);
    tmp.y = groundHeight(tmp.x, tmp.z) + 0.03;
    trench.track(tmp, side, trenchColor, sim.airborne ? 0 : 0.75, record);

    sim.sprayClock += dt;
    // Flecks fly off the outside of the edge; a faint mist hangs behind.
    const edge = Math.abs(sim.roll);
    const rate = 0.006 / (0.15 + edge * 2.2);
    let emitted = 0;
    while (!sim.airborne && sim.sprayClock > rate) {
      sim.sprayClock -= rate;
      const out = -Math.sign(sim.roll || 1);
      const power = 1.5 + edge * 5;
      spray.emit(
        tmp.x + (Math.random() - 0.5) * 0.5, tmp.y + 0.05, tmp.z + (Math.random() - 0.5) * 0.5,
        side.x * out * power * (0.6 + Math.random()) - fwd.x * 2.5 + (Math.random() - 0.5),
        0.8 + Math.random() * (1.5 + edge * 3),
        side.z * out * power * (0.6 + Math.random()) - fwd.z * 2.5 + (Math.random() - 0.5),
        0.5 + Math.random() * 0.5, 0.06 + Math.random() * 0.1
      );
      if ((emitted += 1) % 6 === 0) {
        mist.emit(tmp.x, tmp.y + 0.2, tmp.z, side.x * out * 1.2, 0.5, side.z * out * 1.2, 1.4, 0.5 + Math.random() * 0.4);
      }
    }
    if (sim.airborne) {
      sim.sprayClock = 0;
    }
    spray.update(dt, { gravity: -7, drag: 1.6, grow: 0.6 });
    mist.update(dt, { drag: 1.5, grow: 2 });

    // Light snowfall around the rider.
    sim.snowClock += dt;
    while (sim.snowClock > 0.01) {
      sim.snowClock -= 0.01;
      snow.emit(pos.x + (Math.random() - 0.5) * 40, pos.y + 4 + Math.random() * 12, pos.z + Math.random() * 40 - 8,
        0.4, -1.4 - Math.random(), -0.2, 6, 0.1 + Math.random() * 0.08);
    }
    snow.update(dt, {});

    track.update(sim.z);
    sun.follow(pos, sunDir, 80);
    peaks.position.set(pos.x, pos.y - 25, pos.z);

    chapter.heading = heading;
    chapter.focus.set(pos.x, pos.y + 1.1 + sim.jumpY * 0.6, pos.z);
    chapter.look.copy(chapter.focus);
    if (view.name === "Follow") {
      chapter.look.addScaledVector(fwd, 5);
      chapter.look.y -= 1.2;
    } else {
      chapter.look.y -= 0.25;
    }
  }

  function burst(n) {
    n *= 3;
    for (let i = 0; i < n; i += 1) {
      const a = Math.random() * Math.PI * 2;
      spray.emit(pos.x, pos.y + 0.1, pos.z, Math.cos(a) * 3, 1 + Math.random() * 2, Math.sin(a) * 3, 0.7, 0.1 + Math.random() * 0.1);
      if (i % 4 === 0) {
        mist.emit(pos.x, pos.y + 0.2, pos.z, Math.cos(a), 0.4, Math.sin(a), 1.2, 0.7);
      }
    }
  }
}

/* ------------------------------------------------------------------------ */

function buildBoard() {
  const group = new THREE.Group();
  const deck = new THREE.Group();
  group.add(deck);
  // Twin-tip board: flat middle with kicked nose and tail.
  const shape = new THREE.Shape();
  shape.absellipse(0, 0, 0.14, 0.78, 0, Math.PI * 2, false, 0);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.025, bevelEnabled: false, curveSegments: 32 });
  geo.rotateX(Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const z = p.getZ(i);
    const kick = Math.max(0, Math.abs(z) - 0.55);
    p.setY(i, p.getY(i) + kick * kick * 1.6);
    p.setX(i, p.getX(i) * (1 + Math.abs(z) * 0.08));
  }
  geo.computeVertexNormals();
  const board = new THREE.Mesh(geo, mat(0x15181f, { roughness: 0.4 }));
  board.position.y = 0.045;
  board.castShadow = true;
  deck.add(board);
  const graphic = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.006, 0.5), mat(BRAND.accent, { roughness: 0.5 }));
  graphic.position.set(0, 0.05, 0);
  deck.add(graphic);
  [0.26, -0.26].forEach((z) => {
    const binding = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.16), mat(0x2b2f38));
    binding.position.set(0, 0.09, z);
    binding.castShadow = true;
    deck.add(binding);
  });
  return { group, deck };
}

function buildPeaks() {
  // A ring of big snow-capped peaks; unaffected by fog so they stay crisp.
  const parts = [];
  const rand = seeded(77);
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2 + rand() * 0.2;
    const r = 640 + rand() * 140;
    const h = 70 + rand() * 90;
    const w = 110 + rand() * 90;
    const m = mtx(Math.sin(a) * r, h / 2, Math.cos(a) * r, 0, rand() * 3, 0, w / h, 1, w / h);
    parts.push({ geometry: new THREE.ConeGeometry(h, h, 5, 1), color: 0xa9b8cf, matrix: m });
    const cap = mtx(Math.sin(a) * r, h * 0.82, Math.cos(a) * r, 0, rand() * 3, 0, (w / h) * 0.38, 0.36, (w / h) * 0.38);
    parts.push({ geometry: new THREE.ConeGeometry(h, h, 5, 1), color: 0xf4f8fd, matrix: cap });
  }
  const mesh = new THREE.Mesh(mergeColored(parts), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, fog: false }));
  return mesh;
}

function buildChunk(index, z0, z1, a) {
  const group = new THREE.Group();
  const disposables = [];
  const rand = seeded(9000 + index * 6151);
  const snowA = new THREE.Color(0xf6f9fd);
  const snowB = new THREE.Color(0xdbe6f3);
  const rockC = new THREE.Color(0x7d8591);

  const ground = buildGroundChunk({
    z0, z1, xMin: -95, xMax: 95, segX: 95, segZ: 20,
    height: groundHeight,
    material: a.groundMat,
    color(x, y, z, out) {
      const dx = Math.abs(x - pathX(z));
      out.copy(snowA).lerp(snowB, clamp(0.5 + fbm(x * 0.12, z * 0.12) * 1.6, 0, 1));
      // Groomed corduroy on the piste.
      if (dx < 14 && (Math.floor(x * 1.2) & 1)) {
        out.multiplyScalar(0.985);
      }
      if (dx > 30 && hash2(Math.floor(x / 4), Math.floor(z / 4)) > 0.75) {
        out.lerp(rockC, 0.6);
      }
    }
  });
  group.add(ground);
  disposables.push(ground.geometry);

  const pines = [];
  for (let k = 0; k < 60; k += 1) {
    const z = z0 + rand() * (z1 - z0);
    const x = pathX(z) + (rand() > 0.5 ? 1 : -1) * (16.5 + rand() ** 0.9 * 60);
    const s = 1.3 + rand() * 1.5;
    pines.push({ position: new THREE.Vector3(x, groundHeight(x, z) - 0.3, z), rotation: new THREE.Euler(0, rand() * 6, 0), scale: new THREE.Vector3(s, s * (0.9 + rand() * 0.6), s) });
  }
  const poles = [];
  for (let z = Math.ceil(z0 / 18) * 18; z < z1; z += 18) {
    [-1, 1].forEach((s) => {
      const x = pathX(z) + s * 14.5;
      poles.push({ position: new THREE.Vector3(x, groundHeight(x, z) - 0.1, z) });
    });
  }
  const rocks = [];
  for (let k = 0; k < 10; k += 1) {
    const z = z0 + rand() * (z1 - z0);
    const x = pathX(z) + (rand() > 0.5 ? 1 : -1) * (15 + rand() * 20);
    const s = 0.6 + rand() * 1.6;
    rocks.push({ position: new THREE.Vector3(x, groundHeight(x, z), z), rotation: new THREE.Euler(rand(), rand() * 6, rand()), scale: new THREE.Vector3(s, s * 0.6, s) });
  }
  [
    instances(a.pine, a.pineMat, pines),
    instances(a.pole, a.poleMat, poles),
    instances(a.rock, a.rockMat, rocks, { receiveShadow: true })
  ].forEach((m) => {
    group.add(m);
    disposables.push(m);
  });
  group.userData.disposables = disposables;
  return group;
}
