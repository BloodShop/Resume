/**
 * Chapter: Onewheel commute — blue hour on a seafront promenade.
 * The rider floats an endless, gently curving promenade (chunked world):
 * streetlamps with real light pools, palms, a railing, the sea on one side and
 * lit towers on the other. Carving is simulated, so board roll, rider lean and
 * the telemetry follow the line. Action: carve harder.
 */

import {
  THREE, BRAND, damp, clamp, wrapAngle, hash2, fbm, seeded, makeSky, createRider, mat,
  ChunkTrack, buildGroundChunk, instances, makeSun, textures, canvasTexture, Ribbon
} from "./common.js";

const CHUNK = 40;
const LAMP_SPACING = 14;
const SPEED = 6.2;

const pathX = (z) => Math.sin(z * 0.018) * 7 + Math.sin(z * 0.0063 + 1) * 10;

function groundHeight(x, z) {
  const dx = x - pathX(z);
  if (dx > 3.2) {
    // Beach dropping to the waterline.
    return -0.15 - Math.min(1, (dx - 3.2) / 22) * 0.9 + fbm(x * 0.2, z * 0.2) * 0.08;
  }
  if (dx < -3.2) {
    return 0.06 + Math.max(0, -dx - 12) * 0.004;
  }
  return 0;
}

const COLORS = {
  paving: 0x8a8088,
  pavingAlt: 0x9a8e92,
  curb: 0xb9aea4,
  sand: 0xd8b494,
  sandWet: 0x9a8078,
  grass: 0x2f4a3c,
  lawn: 0x3a5644,
  plaza: 0x5b5560
};

export function createOnewheel() {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xc98a86, 0.0095);

  const sunDir = new THREE.Vector3(0.92, 0.035, 0.38).normalize();
  const sky = makeSky({ top: 0x1f2c5c, horizon: 0xf09a72, sun: 0xff9a66, sunDirection: sunDir, stars: 0.5, sunSize: 1.1 });
  scene.add(sky.mesh);
  scene.userData.sky = sky.mesh;

  scene.add(new THREE.HemisphereLight(0x8a98d8, 0x4a3438, 1.6));
  const sun = makeSun(0xffa47a, 1.6, 16);
  scene.add(sun.light, sun.light.target);

  // Sea follows the rider; a warm glitter path points at the low sun.
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(900, 900),
    new THREE.MeshStandardMaterial({ color: 0x3a4f80, emissive: 0x3b3f6e, emissiveIntensity: 0.55, roughness: 0.28, metalness: 0.2 })
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -0.62;
  sea.receiveShadow = true;
  scene.add(sea);
  const glitter = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: textures.glow(), color: 0xff9a6a, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })
  );
  glitter.rotation.x = -Math.PI / 2;
  glitter.scale.set(26, 240, 1);
  scene.add(glitter);

  const shared = buildSharedAssets();
  const world = new THREE.Group();
  scene.add(world);
  const track = new ChunkTrack(world, CHUNK, (i, z0, z1) => buildChunk(i, z0, z1, shared), { ahead: 5, behind: 1 });

  // Two real point lights hop between the lamps nearest the rider.
  const lampLights = [0, 1].map(() => {
    const l = new THREE.PointLight(0xffc98a, 14, 13, 1.6);
    scene.add(l);
    return l;
  });

  /* --- Board + rider ---------------------------------------------------- */
  const board = buildOnewheel();
  scene.add(board.group);
  const rider = createRider({ shirt: 0x1c8b73, pants: 0x2b3242, shoes: 0xf1ece2, helmet: 0x20262f, backpack: true });
  rider.group.rotation.y = Math.PI / 2; // sideways stance, facing the sea
  board.deck.add(rider.group);

  const headlight = new THREE.SpotLight(0xfff1d6, 40, 24, 0.55, 0.6, 1.4);
  headlight.position.set(0, 0.2, 0.42);
  headlight.target.position.set(0, -0.6, 6);
  board.deck.add(headlight, headlight.target);

  const tread = new Ribbon(120, 0.07, { taper: 0.2, fade: 1.2 });
  scene.add(tread.mesh);

  const sim = {
    time: 0,
    z: 0,
    carvePhase: 0,
    carveBoost: 0,
    heading: 0,
    turnRate: 0,
    roll: 0,
    battery: 82,
    sampleClock: 0,
    pos: new THREE.Vector3()
  };
  const prev = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const side = new THREE.Vector3();
  const treadColor = new THREE.Color(BRAND.accent);

  const chapter = {
    scene,
    exposure: 1.2,
    camera: { fov: 46, near: 0.1, far: 1200 },
    views: [
      { name: "Follow", theta: -0.72, phi: 1.36, radius: 5.2, follow: true, clearance: 0.6 },
      { name: "Side", theta: -1.62, phi: 1.45, radius: 4.4, follow: true, clearance: 0.5 },
      { name: "Drone", theta: -0.4, phi: 0.95, radius: 13, follow: true }
    ],
    limits: { phi: [0.55, 1.5] },
    focus: new THREE.Vector3(),
    look: new THREE.Vector3(),
    heading: 0,
    hint: "Click to carve harder",
    action: { label: "Carve", icon: "fa-water", run: () => { sim.carveBoost = 3.2; } },
    groundHeight,
    update,
    hud() {
      const kmh = SPEED * 3.6 * (1 + Math.abs(sim.turnRate) * 0.05);
      return {
        state: sim.carveBoost > 0 ? "Carving" : "Floating the promenade",
        stats: [
          ["Speed", `${kmh.toFixed(0)} km/h`],
          ["Lean", `${Math.round(Math.abs(sim.roll) * 57)}°`],
          ["Battery", `${sim.battery.toFixed(0)}%`]
        ]
      };
    }
  };

  // Place the rider before the first frame.
  update(0, chapter.views[0]);
  return chapter;

  function update(dt, view) {
    sim.time += dt;
    sim.z += SPEED * dt;
    sim.carveBoost = Math.max(0, sim.carveBoost - dt);
    sim.battery = Math.max(18, sim.battery - dt * 0.02);

    const boost = sim.carveBoost > 0 ? 1 : 0;
    const amp = damp(sim.amp ?? 0.55, boost ? 1.5 : 0.55, 2, dt || 1);
    sim.amp = amp;
    sim.carvePhase += dt * (boost ? 1.35 : 0.9);

    prev.copy(sim.pos);
    sim.pos.set(pathX(sim.z) + Math.sin(sim.carvePhase) * amp, 0, sim.z);
    if (dt > 0) {
      const heading = Math.atan2(sim.pos.x - prev.x, sim.pos.z - prev.z);
      sim.turnRate = damp(sim.turnRate, wrapAngle(heading - sim.heading) / dt, 6, dt);
      sim.heading = heading;
    } else if (sim.time === 0) {
      sim.heading = Math.atan2(pathX(sim.z + 0.1) - pathX(sim.z), 0.1);
    }
    sim.roll = damp(sim.roll, clamp(-sim.turnRate * 0.55, -0.42, 0.42), 5, dt || 1);

    // Board: heading, carve roll, a little nose float.
    board.group.position.copy(sim.pos);
    board.group.rotation.set(0, sim.heading, 0);
    board.deck.rotation.set(Math.sin(sim.time * 2.1) * 0.015, 0, sim.roll);
    board.tire.rotation.x += (SPEED / 0.15) * dt;

    // Rider: knees soak up the pavement, arms out more when carving hard.
    const pump = Math.sin(sim.time * 2.6) * 0.06;
    const lean = sim.roll;
    const arms = 0.25 + Math.abs(lean) * 1.1;
    rider.group.position.set(0, 0.205, 0);
    rider.apply({
      root: [0, 0, 0],
      spine: [0.16 + pump * 0.5, -0.32, lean * 0.4],
      neck: [-0.05, -0.45, 0],
      head: [-0.05, -0.55, 0],
      hipL: [-0.4 - pump, 0, 0.3],
      kneeL: [0.78 + pump * 2, 0, 0],
      ankleL: [-0.38 - pump, 0, -0.3],
      hipR: [-0.4 - pump, 0, -0.3],
      kneeR: [0.78 + pump * 2, 0, 0],
      ankleR: [-0.38 - pump, 0, 0.3],
      shoulderL: [0.15, 0, arms],
      elbowL: [-0.45, 0, 0],
      shoulderR: [-0.15, 0, -arms],
      elbowR: [-0.55, 0, 0]
    });
    rider.joints.root.position.set(0, 0.885 - pump * 0.12, 0);

    // Tyre track on the paving.
    sim.sampleClock += dt;
    const record = sim.sampleClock > 0.04;
    if (record) {
      sim.sampleClock = 0;
    }
    side.set(Math.cos(sim.heading), 0, -Math.sin(sim.heading));
    tmp.copy(sim.pos).setY(0.012);
    tread.track(tmp, side, treadColor, 0.35, record);

    track.update(sim.z);

    // Hop the two real lamp lights to the nearest lamps.
    const base = Math.round(sim.z / LAMP_SPACING) * LAMP_SPACING;
    [base, base + LAMP_SPACING].forEach((lz, i) => {
      lampLights[i].position.set(pathX(lz) - 1.9, 4.0, lz);
    });

    sun.follow(sim.pos, sunDir, 60);
    sea.position.x = sim.pos.x;
    sea.position.z = sim.pos.z;
    glitter.position.set(sim.pos.x + 140, -0.6, sim.pos.z + 58);
    glitter.rotation.z = Math.atan2(sunDir.z, sunDir.x) - Math.PI / 2;

    chapter.heading = sim.heading;
    chapter.focus.copy(sim.pos).setY(1.15);
    chapter.look.set(sim.pos.x + Math.sin(sim.heading) * 1.6, view.name === "Drone" ? 0.6 : 1.0, sim.pos.z + Math.cos(sim.heading) * 1.6);
  }
}

/* ------------------------------------------------------------------------ */
/* Onewheel model                                                           */
/* ------------------------------------------------------------------------ */

function buildOnewheel() {
  const group = new THREE.Group();
  const deck = new THREE.Group();
  group.add(deck);

  const black = mat(0x1d1f24, { roughness: 0.55, metalness: 0.4 });
  const grip = mat(0x2a2c31, { roughness: 0.95 });
  const accent = mat(BRAND.accent, { roughness: 0.45 });

  const tire = new THREE.Group();
  const tyreMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.17, 28), mat(0x16171a, { roughness: 0.95 }));
  tyreMesh.rotation.z = Math.PI / 2;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.176, 20), mat(0xb9bec6, { roughness: 0.3, metalness: 0.8 }));
  hub.rotation.z = Math.PI / 2;
  // Tread blocks so the wheel visibly spins.
  for (let i = 0; i < 14; i += 1) {
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.03), mat(0x26272b));
    const a = (i / 14) * Math.PI * 2;
    block.position.set(0, Math.cos(a) * 0.15, Math.sin(a) * 0.15);
    block.rotation.x = -a;
    tire.add(block);
  }
  tire.add(tyreMesh, hub);
  tire.position.y = 0.15;
  deck.add(tire);

  [-1, 1].forEach((s) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.07, 0.8), black);
    rail.position.set(s * 0.12, 0.16, 0);
    deck.add(rail);
  });
  [0.26, -0.26].forEach((z) => {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.035, 0.29), grip);
    pad.position.set(0, 0.19, z);
    deck.add(pad);
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.05), black);
    bumper.position.set(0, 0.16, z > 0 ? 0.41 : -0.41);
    deck.add(bumper);
  });
  const fender = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.028, 6, 24, Math.PI), accent);
  fender.rotation.y = Math.PI / 2;
  fender.position.y = 0.15;
  fender.scale.set(1, 1, 3.2);
  deck.add(fender);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.025, 0.012), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4dc, emissiveIntensity: 4 }));
  head.position.set(0, 0.16, 0.437);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.025, 0.012), new THREE.MeshStandardMaterial({ color: 0xff3b2f, emissive: 0xff2a1f, emissiveIntensity: 3 }));
  tail.position.set(0, 0.16, -0.437);
  deck.add(head, tail);

  deck.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
    }
  });
  return { group, deck, tire };
}

/* ------------------------------------------------------------------------ */
/* World chunks                                                             */
/* ------------------------------------------------------------------------ */

function buildSharedAssets() {
  const groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });

  const pole = new THREE.CylinderGeometry(0.05, 0.07, 4.2, 8);
  pole.translate(0, 2.1, 0);
  const arm = new THREE.BoxGeometry(1.4, 0.06, 0.06);
  arm.translate(0.7, 4.15, 0);
  const lampHead = new THREE.BoxGeometry(0.42, 0.1, 0.24);
  lampHead.translate(1.35, 4.06, 0);

  // Curved palm trunk + drooping frond.
  const trunk = new THREE.CylinderGeometry(0.12, 0.2, 6, 7, 8);
  trunk.translate(0, 3, 0);
  const tp = trunk.attributes.position;
  for (let i = 0; i < tp.count; i += 1) {
    const y = tp.getY(i);
    tp.setX(i, tp.getX(i) + (y / 6) ** 2 * 0.9);
  }
  trunk.computeVertexNormals();
  const frond = new THREE.PlaneGeometry(0.55, 2.8, 1, 6);
  frond.translate(0, 1.4, 0);
  frond.rotateX(-Math.PI / 2);
  const fp = frond.attributes.position;
  for (let i = 0; i < fp.count; i += 1) {
    const z = fp.getZ(i);
    fp.setY(i, -0.16 * z * z);
    fp.setX(i, fp.getX(i) * (1 - z / 3.2));
  }
  frond.computeVertexNormals();

  const post = new THREE.CylinderGeometry(0.035, 0.035, 1.0, 6);
  post.translate(0, 0.5, 0);
  const rail = new THREE.BoxGeometry(0.05, 0.05, 1);

  const windows = canvasTexture(128, 128, (ctx) => {
    const rand = seeded(11);
    ctx.fillStyle = "#1c2232";
    ctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 8; y += 1) {
      for (let x = 0; x < 8; x += 1) {
        const lit = rand() > 0.55;
        ctx.fillStyle = lit ? (rand() > 0.3 ? "#ffd59a" : "#bfe3ff") : "#2a3246";
        ctx.fillRect(x * 16 + 4, y * 16 + 4, 8, 10);
      }
    }
  });
  windows.wrapS = windows.wrapT = THREE.RepeatWrapping;

  return {
    groundMat,
    pole, arm, lampHead, trunk, frond, post, rail,
    metal: mat(0x2a2f38, { roughness: 0.5, metalness: 0.6 }),
    lampMat: new THREE.MeshStandardMaterial({ color: 0xfff2dc, emissive: 0xffd79e, emissiveIntensity: 3.2 }),
    poolMat: new THREE.MeshBasicMaterial({ map: textures.glow(), color: 0xffb46a, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4 }),
    haloMat: new THREE.SpriteMaterial({ map: textures.glow(), color: 0xffcf8f, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }),
    pool: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    trunkMat: mat(0x7a6048, { roughness: 1, flatShading: true }),
    frondMat: mat(0x3f6b3e, { roughness: 0.9, side: THREE.DoubleSide, flatShading: true }),
    railMat: mat(0xdfe3e6, { roughness: 0.4, metalness: 0.6 }),
    buildingMat: new THREE.MeshStandardMaterial({ color: 0x8c93a6, map: windows, emissive: 0xffffff, emissiveMap: windows, emissiveIntensity: 0.9, roughness: 0.8 })
  };
}

function buildChunk(index, z0, z1, a) {
  const group = new THREE.Group();
  const disposables = [];
  const rand = seeded(1000 + index * 7919);
  const c1 = new THREE.Color();
  const c2 = new THREE.Color();

  const ground = buildGroundChunk({
    z0, z1, xMin: -95, xMax: 65, segX: 80, segZ: 20,
    height: groundHeight,
    material: a.groundMat,
    color(x, y, z, out) {
      const dx = x - pathX(z);
      if (Math.abs(dx) < 2.6) {
        out.copy(c1.set(COLORS.paving)).lerp(c2.set(COLORS.pavingAlt), 0.5 + fbm(x * 0.15, z * 0.15));
      } else if (Math.abs(dx) < 3.2) {
        out.set(COLORS.curb);
      } else if (dx > 0) {
        out.copy(c1.set(COLORS.sand)).lerp(c2.set(COLORS.sandWet), clamp((dx - 14) / 10, 0, 1));
      } else if (dx > -10) {
        out.set(COLORS.grass);
      } else {
        out.set(COLORS.plaza);
      }
      out.offsetHSL(0, 0, hash2(x * 1.3, z * 1.3) * 0.02);
    }
  });
  group.add(ground);
  disposables.push(ground.geometry);

  // Streetlamps on the land side, arm reaching over the path.
  const lamps = [];
  for (let z = Math.ceil(z0 / LAMP_SPACING) * LAMP_SPACING; z < z1; z += LAMP_SPACING) {
    lamps.push(new THREE.Vector3(pathX(z) - 3.3, 0, z));
  }
  const lampT = lamps.map((p) => ({ position: p }));
  const lampMeshes = [
    instances(a.pole, a.metal, lampT),
    instances(a.arm, a.metal, lampT),
    instances(a.lampHead, a.lampMat, lampT, { castShadow: false }),
    instances(a.pool, a.poolMat, lamps.map((p) => ({ position: new THREE.Vector3(p.x + 1.4, 0.03, p.z), scale: new THREE.Vector3(8, 1, 8) })), { castShadow: false })
  ];
  lamps.forEach((p) => {
    const halo = new THREE.Sprite(a.haloMat);
    halo.position.set(p.x + 1.35, 4.0, p.z);
    halo.scale.setScalar(1.8);
    group.add(halo);
  });

  // Palms on the grass strip.
  const palms = [];
  for (let z = z0 + rand() * 6; z < z1; z += 7 + rand() * 6) {
    palms.push({ x: pathX(z) - 5.5 - rand() * 3, z, yaw: rand() * Math.PI * 2, s: 0.85 + rand() * 0.35 });
  }
  const trunkT = palms.map((p) => ({ position: new THREE.Vector3(p.x, 0, p.z), rotation: new THREE.Euler(0, p.yaw, 0), scale: p.s }));
  const frondT = [];
  palms.forEach((p) => {
    const top = new THREE.Vector3(0.9 * p.s, 6 * p.s, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), p.yaw).add(new THREE.Vector3(p.x, 0, p.z));
    for (let f = 0; f < 9; f += 1) {
      frondT.push({ position: top, rotation: new THREE.Euler(0.15 + rand() * 0.35, (f / 9) * Math.PI * 2 + rand() * 0.3, 0, "YXZ"), scale: p.s * (0.85 + rand() * 0.3) });
    }
  });

  // Railing along the beach side.
  const posts = [];
  const rails = [];
  for (let z = Math.ceil(z0 / 2.5) * 2.5; z < z1; z += 2.5) {
    const p = new THREE.Vector3(pathX(z) + 3.05, 0, z);
    posts.push({ position: p });
    const n = new THREE.Vector3(pathX(z + 2.5) + 3.05, 0, z + 2.5);
    const mid = p.clone().add(n).multiplyScalar(0.5);
    const yaw = Math.atan2(n.x - p.x, n.z - p.z);
    const len = p.distanceTo(n);
    [0.95, 0.55].forEach((h) => rails.push({ position: mid.clone().setY(h), rotation: new THREE.Euler(0, yaw, 0), scale: new THREE.Vector3(1, 1, len) }));
  }

  const meshes = [
    ...lampMeshes,
    instances(a.trunk, a.trunkMat, trunkT),
    instances(a.frond, a.frondMat, frondT),
    instances(a.post, a.railMat, posts),
    instances(a.rail, a.railMat, rails)
  ];

  // Lit towers inland.
  for (let k = 0; k < 4; k += 1) {
    const w = 7 + rand() * 9;
    const d = 7 + rand() * 9;
    const h = 10 + rand() ** 1.6 * 46;
    const z = z0 + (k + rand() * 0.6) * (CHUNK / 4);
    const x = pathX(z) - 22 - rand() * 34;
    const geo = new THREE.BoxGeometry(w, h, d);
    // World-scaled UVs so windows keep their size on every tower.
    const uv = geo.attributes.uv;
    const pos = geo.attributes.position;
    const nrm = geo.attributes.normal;
    const ox = rand() * 4;
    for (let i = 0; i < uv.count; i += 1) {
      const horizontal = Math.abs(nrm.getX(i)) > 0.5 ? pos.getZ(i) : pos.getX(i);
      uv.setXY(i, (horizontal + ox) / 8, (pos.getY(i) + h / 2) / 8);
    }
    geo.translate(x, h / 2, z);
    const tower = new THREE.Mesh(geo, a.buildingMat);
    tower.castShadow = tower.receiveShadow = true;
    group.add(tower);
    disposables.push(geo);
  }

  meshes.forEach((m) => {
    group.add(m);
    disposables.push(m);
  });
  group.userData.disposables = disposables;
  return group;
}
