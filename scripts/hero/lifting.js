/**
 * Chapter: Lifting session — a late-night garage gym diorama.
 * The athlete squats inside a rack under a warm spotlight, LED strips washing
 * the walls. The squat is solved so the feet stay planted (ankle angle keeps
 * the foot flat, hips travel back to stay balanced). Action: add plates —
 * heavier loads slow the ascent. Chalk puffs between reps.
 */

import { THREE, BRAND, damp, clamp, lerp, createRider, mat, Particles, textures, canvasTexture, mergeColored, mtx, instances } from "./common.js";

const BAR_KG = 20;
const PLATE_KG = 20;
const MAX_PLATES = 4;

export function createLifting() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b1018);
  scene.fog = new THREE.Fog(0x0b1018, 14, 30);

  scene.add(new THREE.HemisphereLight(0x5a6c8c, 0x1a1410, 0.55));
  const spot = new THREE.SpotLight(0xffd6a8, 70, 14, 0.62, 0.55, 1.4);
  spot.position.set(0.6, 4.4, 1.6);
  spot.target.position.set(0, 0.8, 0);
  spot.castShadow = true;
  spot.shadow.mapSize.set(2048, 2048);
  spot.shadow.bias = -0.0004;
  spot.shadow.normalBias = 0.03;
  scene.add(spot, spot.target);
  const tealWash = new THREE.PointLight(0x2ee6c0, 6, 7, 1.6);
  tealWash.position.set(-3.4, 2.4, -1.2);
  const orangeWash = new THREE.PointLight(BRAND.accent, 7, 7, 1.6);
  orangeWash.position.set(1.4, 2.6, -3.4);
  scene.add(tealWash, orangeWash);

  buildRoom(scene);

  const rack = buildRack();
  scene.add(rack);

  const rider = createRider({ shirt: 0x1a1d24, pants: 0x262b34, shoes: 0xe9e4da, skin: 0xd59b77 });
  scene.add(rider.group);

  const bar = buildBarbell();
  rider.joints.spine.add(bar.group);
  bar.group.position.set(0, 0.47, -0.13);

  const chalk = new Particles({ count: 260, color: 0xffffff, size: 0.35, opacity: 0.55, fadeIn: 0.05 });
  const dust = new Particles({ count: 140, color: 0xffe2c0, size: 0.03, opacity: 0.45, fadeIn: 1, blending: THREE.AdditiveBlending });
  scene.add(chalk.points, dust.points);

  const sim = { time: 0, phase: "top", t: 0, depth: 0, reps: 0, set: 1, plates: 1, hr: 112, dustClock: 0 };
  bar.setPlates(sim.plates);

  const chapter = {
    scene,
    exposure: 1.1,
    camera: { fov: 40, near: 0.05, far: 60 },
    views: [
      { name: "Three-quarter", theta: 0.62, phi: 1.36, radius: 4.8, sway: 0.28 },
      { name: "Side", theta: 1.45, phi: 1.45, radius: 4.2, sway: 0.1 },
      { name: "Wide", theta: 0.78, phi: 1.12, radius: 8.2, sway: 0.25 }
    ],
    limits: { phi: [0.85, 1.52], theta: [-0.15, 1.62] },
    focus: new THREE.Vector3(0, 1.0, 0),
    look: new THREE.Vector3(0, 0.95, 0),
    heading: 0,
    hint: "Click to load another plate",
    action: {
      label: "Add plates",
      icon: "fa-dumbbell",
      run: () => {
        sim.plates = sim.plates >= MAX_PLATES ? 1 : sim.plates + 1;
        bar.setPlates(sim.plates);
        puff(0.5, 1.6, 0.2, 14);
      }
    },
    update,
    hud() {
      const kg = BAR_KG + sim.plates * PLATE_KG * 2;
      return {
        state: sim.phase === "down" ? "Descending · brace" : sim.phase === "up" ? "Drive!" : "Set " + sim.set,
        stats: [
          ["Load", `${kg} kg`],
          ["Reps", `${sim.reps} / 5`],
          ["Heart", `${Math.round(sim.hr)} bpm`, sim.hr > 140 ? "up" : ""]
        ]
      };
    }
  };

  update(0, chapter.views[0]);
  return chapter;

  function update(dt) {
    sim.time += dt;
    sim.t += dt;
    const load = sim.plates;
    const durations = { top: 1.1, down: 1.25, bottom: 0.18, up: 0.8 + load * 0.22 };
    if (sim.t >= durations[sim.phase]) {
      sim.t = 0;
      sim.phase = { top: "down", down: "bottom", bottom: "up", up: "top" }[sim.phase];
      if (sim.phase === "top") {
        sim.reps += 1;
        if (sim.reps > 5) {
          sim.reps = 1;
          sim.set = sim.set % 5 + 1;
          puff(0.55, 1.7, 0.1, 20);
        }
      }
    }
    const p = clamp(sim.t / durations[sim.phase], 0, 1);
    const ease = (x) => x * x * (3 - 2 * x);
    sim.depth = { top: 0, down: ease(p), bottom: 1, up: 1 - ease(p) }[sim.phase];
    sim.hr = damp(sim.hr, 110 + load * 12 + (sim.phase === "up" ? 18 : 0), 0.8, dt || 1);

    applySquat(sim.depth, sim.phase === "up" ? Math.sin(p * Math.PI) : 0);

    // Dust motes drifting through the spotlight cone.
    sim.dustClock += dt;
    while (sim.dustClock > 0.06) {
      sim.dustClock -= 0.06;
      dust.emit((Math.random() - 0.5) * 2.4, 0.3 + Math.random() * 3, (Math.random() - 0.5) * 2.4 + 0.4,
        (Math.random() - 0.5) * 0.08, 0.04, (Math.random() - 0.5) * 0.08, 7, 0.015 + Math.random() * 0.02);
    }
    dust.update(dt, {});
    chalk.update(dt, { gravity: -0.25, drag: 1.6, grow: 2.2 });
  }

  function applySquat(d, strain) {
    const a = lerp(0.1, 1.38, d); // hip flexion
    const b = lerp(0.18, 2.18, d); // knee flexion
    const lean = lerp(0.1, 0.66, d) + strain * 0.06;
    rider.apply({
      spine: [lean, 0, 0],
      neck: [-lean * 0.55, 0, 0],
      head: [-lean * 0.35 + 0.05, 0, 0],
      hipL: [-a, -0.28, 0.2],
      kneeL: [b, 0, 0],
      ankleL: [a - b, 0.1, -0.2],
      hipR: [-a, 0.28, -0.2],
      kneeR: [b, 0, 0],
      ankleR: [a - b, -0.1, 0.2],
      // Solved so the hands land on the bar (spine space): upper arm out and
      // back, forearm folding up to the grip.
      shoulderL: [0.51, 0, 0.8],
      elbowL: [1.92, 0, 0.91],
      shoulderR: [0.51, 0, -0.8],
      elbowR: [1.92, 0, -0.91]
    });
    const L = 0.42;
    const hipToAnkleY = L * Math.cos(a) + L * Math.cos(b - a);
    const ankleZ = L * Math.sin(a) - L * Math.sin(b - a);
    rider.joints.root.position.set(0, 0.04 + hipToAnkleY * Math.cos(0.2) + 0.085 + 0.1, -ankleZ);
  }

  function puff(x, y, z, n) {
    for (let i = 0; i < n; i += 1) {
      chalk.emit(x + (Math.random() - 0.5) * 0.2, y, z, (Math.random() - 0.5) * 0.8, Math.random() * 0.6, (Math.random() - 0.5) * 0.8, 1.6 + Math.random(), 0.18 + Math.random() * 0.2);
    }
  }
}

/* ------------------------------------------------------------------------ */

function buildRoom(scene) {
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), mat(0x23262c, { roughness: 0.95 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0.5, 0, 0.5);
  floor.receiveShadow = true;
  scene.add(floor);

  // Lifting platform: wood centre, black rubber sides.
  const platform = new THREE.Group();
  const wood = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.05, 2.4), mat(0xb98a5a, { roughness: 0.7 }));
  wood.position.y = 0.025;
  const rubberL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 2.4), mat(0x15171b, { roughness: 1 }));
  rubberL.position.set(-1.05, 0.025, 0);
  const rubberR = rubberL.clone();
  rubberR.position.x = 1.05;
  platform.add(wood, rubberL, rubberR);
  platform.traverse((o) => { o.receiveShadow = true; });
  platform.position.z = -0.35;
  scene.add(platform);

  const wallMat = mat(0x333842, { roughness: 0.92 });
  const back = new THREE.Mesh(new THREE.BoxGeometry(9, 4.6, 0.2), wallMat);
  back.position.set(0.5, 2.3, -4);
  const left = new THREE.Mesh(new THREE.BoxGeometry(0.2, 4.6, 9), wallMat);
  left.position.set(-4, 2.3, 0.5);
  back.receiveShadow = left.receiveShadow = true;
  scene.add(back, left);

  // LED strips.
  const ledTeal = new THREE.MeshStandardMaterial({ color: 0x2ee6c0, emissive: 0x2ee6c0, emissiveIntensity: 2.2 });
  const ledOrange = new THREE.MeshStandardMaterial({ color: BRAND.accent, emissive: BRAND.accent, emissiveIntensity: 2.2 });
  [-2.4, -0.4].forEach((z) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 3.6, 0.06), ledTeal);
    strip.position.set(-3.88, 2.2, z);
    scene.add(strip);
  });
  const top = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.05, 0.06), ledOrange);
  top.position.set(0.6, 4.1, -3.88);
  scene.add(top);

  // Neon sign.
  const sign = canvasTexture(512, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.font = "800 64px 'Space Grotesk', 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = "#ff7a45";
    ctx.shadowBlur = 18;
    ctx.fillStyle = "#ffd2b8";
    ctx.fillText("LIFT · CODE · SLEEP", w / 2, h / 2);
  });
  const neon = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.8), new THREE.MeshBasicMaterial({ map: sign, transparent: true, toneMapped: false }));
  neon.position.set(0.4, 3.2, -3.88);
  scene.add(neon);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(5, 2.2), new THREE.MeshBasicMaterial({ map: textures.glow(), color: BRAND.accent, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.position.set(0.4, 3.2, -3.87);
  scene.add(glow);

  // Dumbbell rack along the left wall + kettlebells + bench.
  const rackFrame = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 2.6), mat(0x1c1f25, { roughness: 0.6, metalness: 0.5 }));
  rackFrame.position.set(-3.55, 0.35, 0.6);
  rackFrame.castShadow = rackFrame.receiveShadow = true;
  scene.add(rackFrame);
  const bell = mergeColored([
    { geometry: new THREE.CylinderGeometry(0.07, 0.07, 0.11, 10), color: 0x2a2c31, matrix: mtx(0.11, 0, 0, 0, 0, Math.PI / 2) },
    { geometry: new THREE.CylinderGeometry(0.07, 0.07, 0.11, 10), color: 0x2a2c31, matrix: mtx(-0.11, 0, 0, 0, 0, Math.PI / 2) },
    { geometry: new THREE.CylinderGeometry(0.018, 0.018, 0.14, 8), color: 0xb7bcc4, matrix: mtx(0, 0, 0, 0, 0, Math.PI / 2) }
  ]);
  const dumbbells = [];
  for (let i = 0; i < 7; i += 1) {
    dumbbells.push({ position: new THREE.Vector3(-3.55, 0.78, -0.45 + i * 0.35), rotation: new THREE.Euler(0, Math.PI / 2, 0), scale: 0.9 + i * 0.06 });
  }
  scene.add(instances(bell, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.4 }), dumbbells));

  const kb = mergeColored([
    { geometry: new THREE.SphereGeometry(0.16, 14, 10), color: BRAND.accent, matrix: mtx(0, 0.16, 0) },
    { geometry: new THREE.TorusGeometry(0.09, 0.022, 6, 14, Math.PI), color: 0x1c1f25, matrix: mtx(0, 0.28, 0) }
  ]);
  scene.add(instances(kb, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }), [
    { position: new THREE.Vector3(-2.7, 0, -2.9) },
    { position: new THREE.Vector3(-2.2, 0, -3.1), scale: 0.85 },
    { position: new THREE.Vector3(-1.75, 0, -3.2), scale: 0.7 }
  ]));

  const bench = new THREE.Group();
  const pad = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 1.2), mat(0x15171b, { roughness: 0.6 }));
  pad.position.y = 0.45;
  const leg1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.4, 0.08), mat(0x9aa2ab, { metalness: 0.7, roughness: 0.35 }));
  leg1.position.set(0, 0.2, 0.45);
  const leg2 = leg1.clone();
  leg2.position.z = -0.45;
  bench.add(pad, leg1, leg2);
  bench.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  bench.position.set(2.3, 0, -1.6);
  bench.rotation.y = 0.5;
  scene.add(bench);
}

function buildRack() {
  const group = new THREE.Group();
  const steel = mat(0x23262d, { roughness: 0.45, metalness: 0.6 });
  const accent = mat(BRAND.accent, { roughness: 0.5 });
  [[-0.72, -0.95], [0.72, -0.95], [-0.72, 0.25], [0.72, 0.25]].forEach(([x, z]) => {
    const upright = new THREE.Mesh(new THREE.BoxGeometry(0.075, 2.5, 0.075), steel);
    upright.position.set(x, 1.25, z);
    group.add(upright);
  });
  [[-0.95], [0.25]].forEach(([z]) => {
    const cross = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.075, 0.075), steel);
    cross.position.set(0, 2.48, z);
    group.add(cross);
  });
  [-0.72, 0.72].forEach((x) => {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 1.27), steel);
    side.position.set(x, 2.48, -0.35);
    group.add(side);
    const hook = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.14), accent);
    hook.position.set(x, 1.48, 0.3);
    group.add(hook);
    const safety = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 1.3), accent);
    safety.position.set(x, 0.7, -0.35);
    group.add(safety);
  });
  group.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  group.position.z = -0.1;
  return group;
}

function buildBarbell() {
  const group = new THREE.Group();
  const steel = mat(0xc9ced6, { roughness: 0.25, metalness: 0.9 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.32, 10), steel);
  shaft.rotation.z = Math.PI / 2;
  group.add(shaft);
  [-1, 1].forEach((s) => {
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 10), steel);
    sleeve.rotation.z = Math.PI / 2;
    sleeve.position.x = s * 0.87;
    group.add(sleeve);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 12), steel);
    collar.rotation.z = Math.PI / 2;
    collar.position.x = s * 0.665;
    group.add(collar);
  });
  const plateGeo = new THREE.CylinderGeometry(0.225, 0.225, 0.058, 28);
  plateGeo.rotateZ(Math.PI / 2);
  const plateMat = mat(0x17191d, { roughness: 0.85 });
  const rimGeo = new THREE.TorusGeometry(0.2, 0.012, 6, 28);
  rimGeo.rotateY(Math.PI / 2);
  const rimMat = mat(BRAND.accent, { roughness: 0.6 });
  const plates = [];
  for (let i = 0; i < MAX_PLATES; i += 1) {
    [-1, 1].forEach((s) => {
      const plate = new THREE.Group();
      const disc = new THREE.Mesh(plateGeo, plateMat);
      disc.castShadow = true;
      const rimA = new THREE.Mesh(rimGeo, rimMat);
      rimA.position.x = s * 0.03;
      plate.add(disc, rimA);
      plate.position.x = s * (0.71 + i * 0.062);
      group.add(plate);
      plates.push({ plate, i });
    });
  }
  group.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
  return {
    group,
    setPlates(n) {
      plates.forEach(({ plate, i }) => { plate.visible = i < n; });
    }
  };
}

