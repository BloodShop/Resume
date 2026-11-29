/**
 * Chapter: Surron run — afternoon single-track through a pine forest.
 * An electric dirt bike rides an endless trail with rolling hills and whoop
 * sections. Suspension is a spring-damper over the real terrain, pitch comes
 * from the ground under each wheel, and the rear tyre kicks up a dust wake.
 * Action: wheelie.
 */

import {
  THREE, BRAND, damp, clamp, wrapAngle, fbm, hash2, seeded, smoothstep, makeSky, createRider, mat,
  ChunkTrack, buildGroundChunk, instances, makeSun, Particles, Ribbon, pineGeometry, mergeColored, mtx
} from "./common.js";

const CHUNK = 40;
const SPEED = 11;
const WHEELBASE = 1.25;
const WHEEL_R = 0.33;

const pathX = (z) => Math.sin(z * 0.025) * 9 + Math.sin(z * 0.011 + 2) * 14;

function trailY(z) {
  const hills = Math.sin(z * 0.021) * 3.2 + Math.sin(z * 0.047 + 1) * 1.4;
  const whoopZone = smoothstep(Math.sin(z * 0.017 + 0.6), 0.35, 0.75);
  return hills + Math.sin(z * 0.95) * 0.32 * whoopZone;
}

function groundHeight(x, z) {
  const dx = x - pathX(z);
  const t = trailY(z) - 0.45; // well under the trail strip, which carries the whoops
  const land = Math.sin(z * 0.021) * 3.2 + Math.sin(z * 0.047 + 1) * 1.4 + fbm(x * 0.035, z * 0.035) * 7 + Math.max(0, Math.abs(dx) - 6) * 0.12;
  return THREE.MathUtils.lerp(t, land, smoothstep(Math.abs(dx), 2.2, 7.5));
}

const COLORS = {
  dirt: 0x8a6446,
  dirtLight: 0xa77f5a,
  rut: 0x6a4a35,
  grassDry: 0xb6a064,
  grass: 0x6f7d45,
  needles: 0x5b4a36
};

export function createSurron() {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xdcc9a6, 0.012);

  const sunDir = new THREE.Vector3(-0.45, 0.52, 0.72).normalize();
  const sky = makeSky({ top: 0x4a86c8, horizon: 0xf0d6ae, sun: 0xffe2b0, sunDirection: sunDir });
  scene.add(sky.mesh);
  scene.userData.sky = sky.mesh;
  scene.add(new THREE.HemisphereLight(0xc8dcf0, 0x6b5a3c, 1.0));
  const sun = makeSun(0xffe0b0, 3.4, 22);
  scene.add(sun.light, sun.light.target);

  const shared = {
    groundMat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
    pine: pineGeometry({ foliage: 0x2f5a3a, trunk: 0x5a3f2b }),
    pineMat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true }),
    rock: new THREE.IcosahedronGeometry(1, 0),
    rockMat: new THREE.MeshStandardMaterial({ color: 0x9a8f80, roughness: 1, flatShading: true }),
    bush: new THREE.IcosahedronGeometry(1, 0),
    bushMat: new THREE.MeshStandardMaterial({ color: 0x5c6b35, roughness: 1, flatShading: true })
  };
  const world = new THREE.Group();
  scene.add(world);
  const track = new ChunkTrack(world, CHUNK, (i, z0, z1) => buildChunk(i, z0, z1, shared), { ahead: 4, behind: 1 });

  const bike = buildBike();
  scene.add(bike.group);
  const rider = createRider({ shirt: 0x1f2a36, pants: 0x34404e, shoes: 0x22262c, helmet: BRAND.accent, goggles: true });
  bike.body.add(rider.group);

  const dust = new Particles({ count: 420, color: 0xd2b48a, size: 0.9, opacity: 0.45, fadeIn: 0.08 });
  scene.add(dust.points);
  const rut = new Ribbon(140, 0.09, { taper: 0.3, fade: 1 });
  scene.add(rut.mesh);
  const rutColor = new THREE.Color(0x4f3726);

  const sim = {
    time: 0, z: 0, heading: 0, turnRate: 0, roll: 0,
    suspY: 0, suspV: 0, pitch: 0, wheelie: 0, wheelieT: 0,
    battery: 76, power: 4, sampleClock: 0, dustClock: 0
  };
  const rear = new THREE.Vector3();
  const prevRear = new THREE.Vector3();
  const fwd = new THREE.Vector3();
  const side = new THREE.Vector3();
  const tmp = new THREE.Vector3();

  const chapter = {
    scene,
    exposure: 1.0,
    camera: { fov: 46, near: 0.1, far: 1200 },
    views: [
      { name: "Follow", theta: -0.5, phi: 1.33, radius: 6.2, follow: true, clearance: 0.8 },
      { name: "Side", theta: -1.57, phi: 1.45, radius: 5.4, follow: true, clearance: 0.6 },
      { name: "Head-on", theta: Math.PI - 0.38, phi: 1.42, radius: 7, follow: true, clearance: 0.6 }
    ],
    limits: { phi: [0.6, 1.5] },
    focus: new THREE.Vector3(),
    look: new THREE.Vector3(),
    heading: 0,
    hint: "Click for a wheelie",
    action: { label: "Wheelie", icon: "fa-motorcycle", run: () => { sim.wheelieT = Math.max(sim.wheelieT, 1.9); } },
    groundHeight,
    update,
    hud() {
      return {
        state: sim.wheelie > 0.15 ? "Wheelie!" : smoothstep(Math.sin(sim.z * 0.017 + 0.6), 0.35, 0.75) > 0.4 ? "Whoops section" : "Flowing the single-track",
        stats: [
          ["Speed", `${Math.round(SPEED * 3.6 * (1 - sim.wheelie * 0.1))} km/h`],
          ["Power", `${sim.power.toFixed(1)} kW`, sim.power > 7 ? "up" : ""],
          ["Battery", `${sim.battery.toFixed(0)}%`]
        ]
      };
    }
  };

  update(0, chapter.views[0]);
  return chapter;

  function update(dt, view) {
    sim.time += dt;
    sim.z += SPEED * dt;
    sim.battery = Math.max(15, sim.battery - dt * 0.03);

    // Line choice: follow the trail with a gentle weave.
    prevRear.copy(rear);
    rear.set(pathX(sim.z) + Math.sin(sim.time * 0.7) * 0.35, 0, sim.z);
    const ahead = sim.z + WHEELBASE;
    const front = tmp.set(pathX(ahead) + Math.sin(sim.time * 0.7 + 0.08) * 0.35, 0, ahead);
    const heading = Math.atan2(front.x - rear.x, front.z - rear.z);
    if (dt > 0) {
      sim.turnRate = damp(sim.turnRate, wrapAngle(heading - sim.heading) / dt, 5, dt);
    }
    sim.heading = heading;
    sim.roll = damp(sim.roll, clamp(-sim.turnRate * 0.45, -0.5, 0.5), 4, dt || 1);

    // Terrain contact and suspension.
    const yr = trailY(rear.z);
    const yf = trailY(front.z);
    const terrainPitch = -Math.atan2(yf - yr, WHEELBASE);
    const target = 0;
    const accel = (target - sim.suspY) * 120 - sim.suspV * 11 - (trailY(rear.z + SPEED * 0.05) - yr) * (dt ? 40 : 0);
    sim.suspV += accel * dt;
    sim.suspY = clamp(sim.suspY + sim.suspV * dt, -0.12, 0.1);

    sim.wheelieT = Math.max(0, sim.wheelieT - dt);
    sim.wheelie = damp(sim.wheelie, sim.wheelieT > 0.35 ? 1 : 0, sim.wheelieT > 0.35 ? 5 : 3, dt || 1);
    sim.power = damp(sim.power, 4.5 + sim.wheelie * 7 + Math.max(0, yf - yr) * 3, 3, dt || 1);
    sim.pitch = terrainPitch - sim.wheelie * 0.62;

    bike.group.position.set(rear.x, yr, rear.z);
    bike.group.rotation.set(sim.pitch, heading, sim.roll, "YXZ");
    bike.body.position.y = sim.suspY;
    bike.front.rotation.x += (SPEED / WHEEL_R) * dt;
    bike.rearWheel.rotation.x += (SPEED / WHEEL_R) * dt;
    bike.steer.rotation.y = clamp(sim.turnRate * 0.25, -0.3, 0.3);

    // Rider: attack position, soaking bumps; leans back for wheelies.
    const soak = -sim.suspY * 2.2 + Math.sin(sim.time * 9) * 0.015;
    const w = sim.wheelie;
    rider.group.position.set(0, 0.42, 0.5);
    rider.apply({
      spine: [0.62 - w * 0.55 + soak * 0.4, 0, -sim.roll * 0.3],
      neck: [-0.35 + w * 0.3, 0, 0],
      head: [-0.3 + w * 0.25, 0, 0],
      hipL: [-0.95 + w * 0.1 - soak, 0, 0.12],
      kneeL: [1.35 + soak * 2, 0, 0],
      ankleL: [-0.4 - soak, 0, -0.12],
      hipR: [-0.95 + w * 0.1 - soak, 0, -0.12],
      kneeR: [1.35 + soak * 2, 0, 0],
      ankleR: [-0.4 - soak, 0, 0.12],
      shoulderL: [-1.05 + w * 0.65, 0, 0.32],
      elbowL: [-0.55 + w * 0.3, 0, 0],
      shoulderR: [-1.05 + w * 0.65, 0, -0.32],
      elbowR: [-0.55 + w * 0.3, 0, 0]
    });
    rider.joints.root.position.set(0, 0.75 - soak * 0.25, -0.12 - w * 0.12);

    // Dust from the rear tyre; much more when the front is up.
    fwd.set(Math.sin(heading), 0, Math.cos(heading));
    side.set(fwd.z, 0, -fwd.x);
    sim.dustClock += dt;
    const rate = 0.012 / (1 + w * 2.5);
    while (sim.dustClock > rate) {
      sim.dustClock -= rate;
      const spread = (Math.random() - 0.5) * 0.4;
      dust.emit(
        rear.x + side.x * spread, yr + 0.15, rear.z + side.z * spread,
        -fwd.x * (2 + Math.random() * 3) + (Math.random() - 0.5) * 1.5,
        0.6 + Math.random() * 1.4 + w * 1.5,
        -fwd.z * (2 + Math.random() * 3) + (Math.random() - 0.5) * 1.5,
        1.3 + Math.random() * 1.2,
        0.5 + Math.random() * 0.6
      );
    }
    dust.update(dt, { gravity: -0.6, drag: 1.4, grow: 3.2 });

    sim.sampleClock += dt;
    const record = sim.sampleClock > 0.035;
    if (record) {
      sim.sampleClock = 0;
    }
    rut.track(tmp.set(rear.x, yr + 0.02, rear.z), side, rutColor, 0.5, record);

    track.update(sim.z);
    sun.follow(rear, sunDir, 70);

    chapter.heading = heading;
    chapter.focus.set(rear.x + fwd.x * 0.6, yr + 1.1, rear.z + fwd.z * 0.6);
    chapter.look.set(rear.x + fwd.x * 2.4, yr + 0.95, rear.z + fwd.z * 2.4);
  }
}

/* ------------------------------------------------------------------------ */
/* Bike                                                                     */
/* ------------------------------------------------------------------------ */

function buildBike() {
  // Local frame: origin at the rear-wheel contact patch, +Z forward.
  const group = new THREE.Group();
  const body = new THREE.Group(); // sprung mass (frame, rider)
  group.add(body);

  const frameMat = mat(0x9aa2ab, { roughness: 0.35, metalness: 0.8 });
  const black = mat(0x18191c, { roughness: 0.7 });
  const accent = mat(BRAND.accent, { roughness: 0.45 });
  const gold = mat(0xd9a441, { roughness: 0.3, metalness: 0.8 });
  const tyre = mat(0x141416, { roughness: 0.95, flatShading: true });

  const wheel = () => {
    const w = new THREE.Group();
    const t = new THREE.Mesh(new THREE.TorusGeometry(WHEEL_R - 0.06, 0.065, 6, 22), tyre);
    t.rotation.y = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(WHEEL_R - 0.11, 0.018, 6, 28), frameMat);
    rim.rotation.y = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.14, 12), frameMat);
    hub.rotation.z = Math.PI / 2;
    w.add(t, rim, hub);
    for (let i = 0; i < 6; i += 1) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.012, (WHEEL_R - 0.11) * 2, 0.012), frameMat);
      spoke.rotation.x = (i / 6) * Math.PI;
      w.add(spoke);
    }
    return w;
  };

  const rearWheel = wheel();
  rearWheel.position.set(0, WHEEL_R, 0);
  group.add(rearWheel);

  // Swingarm + shock.
  [-1, 1].forEach((s) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.62), frameMat);
    arm.position.set(s * 0.09, 0.4, 0.3);
    arm.rotation.x = -0.12;
    body.add(arm);
  });
  const shock = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.34, 10), accent);
  shock.position.set(0, 0.62, 0.42);
  shock.rotation.x = 0.7;
  body.add(shock);

  // Frame spine, battery, seat, tail.
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.78), frameMat);
  spine.position.set(0, 0.86, 0.86);
  spine.rotation.x = -0.42;
  body.add(spine);
  const battery = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.36, 0.46), black);
  battery.position.set(0, 0.62, 0.72);
  body.add(battery);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.205, 0.05, 0.3), accent);
  stripe.position.set(0, 0.7, 0.74);
  body.add(stripe);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.72), black);
  seat.position.set(0, 0.9, 0.36);
  seat.rotation.x = 0.05;
  body.add(seat);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.5), accent);
  tail.position.set(0, 0.86, -0.12);
  tail.rotation.x = -0.25;
  body.add(tail);
  const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.22), accent);
  shroud.position.set(0, 0.97, 0.86);
  shroud.rotation.x = -0.3;
  body.add(shroud);

  // Steering: head tube, fork, bars, headlight, front wheel.
  const steer = new THREE.Group();
  // Head tube placed so the front axle lands exactly one wheelbase ahead.
  steer.position.set(0, WHEEL_R + 0.84 * Math.cos(0.42), WHEELBASE - 0.84 * Math.sin(0.42));
  steer.rotation.x = -0.42; // rake: fork foot ahead of the head tube
  body.add(steer);
  const steerInner = new THREE.Group();
  steer.add(steerInner);
  [-1, 1].forEach((s) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.8, 10), gold);
    leg.position.set(s * 0.085, -0.4, 0);
    steerInner.add(leg);
  });
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.74, 8), black);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 0.14, -0.06);
  steerInner.add(bar);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.05), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2d6, emissiveIntensity: 2 }));
  lamp.position.set(0, -0.02, 0.1);
  steerInner.add(lamp);
  const fender = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.42), accent);
  fender.position.set(0, -0.62, 0.05);
  steerInner.add(fender);
  const front = wheel();
  front.position.set(0, -0.84, 0);
  front.rotation.x = 0;
  const frontHolder = new THREE.Group();
  frontHolder.rotation.x = 0.42; // undo rake so the wheel stays upright
  frontHolder.position.set(0, -0.84, 0);
  front.position.set(0, 0, 0);
  frontHolder.add(front);
  steerInner.add(frontHolder);

  [-1, 1].forEach((s) => {
    const peg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.05), frameMat);
    peg.position.set(s * 0.17, 0.42, 0.5);
    body.add(peg);
  });

  group.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
    }
  });
  return { group, body, steer: steerInner, front, rearWheel };
}

/* ------------------------------------------------------------------------ */
/* World chunks                                                             */
/* ------------------------------------------------------------------------ */

function buildChunk(index, z0, z1, a) {
  const group = new THREE.Group();
  const disposables = [];
  const rand = seeded(5000 + index * 104729);
  const c1 = new THREE.Color();
  const c2 = new THREE.Color();

  const ground = buildGroundChunk({
    z0, z1, xMin: -80, xMax: 80, segX: 106, segZ: 26,
    height: groundHeight,
    material: a.groundMat,
    color(x, y, z, out) {
      const dx = Math.abs(x - pathX(z));
      const n = fbm(x * 0.09, z * 0.09);
      if (dx < 3.2) {
        out.copy(c1.set(COLORS.dirtLight)).lerp(c2.set(COLORS.grassDry), smoothstep(dx, 2.2, 3.2));
      } else {
        out.copy(c1.set(COLORS.grassDry)).lerp(c2.set(COLORS.grass), clamp(0.45 + n * 1.4 + smoothstep(dx, 4, 14) * 0.4, 0, 1));
        if (hash2(Math.floor(x / 3), Math.floor(z / 3)) > 0.55 && dx > 6) {
          out.lerp(c2.set(COLORS.needles), 0.45);
        }
      }
      out.offsetHSL(0, 0, hash2(x * 2.1, z * 2.1) * 0.025);
    }
  });
  group.add(ground);
  disposables.push(ground.geometry);

  // Trail surface: a fine strip with two darker ruts.
  const across = [-2.7, -1.9, -0.75, -0.45, 0, 0.45, 0.75, 1.9, 2.7];
  const drop = [0.42, 0, 0, 0, 0, 0, 0, 0, 0.42];
  const shades = [COLORS.dirtLight, COLORS.dirtLight, COLORS.dirt, COLORS.rut, COLORS.dirt, COLORS.rut, COLORS.dirt, COLORS.dirtLight, COLORS.dirtLight];
  const rows = Math.ceil((z1 - z0) / 0.5) + 1;
  const pos = [];
  const col = [];
  const idx = [];
  const c = new THREE.Color();
  for (let r = 0; r < rows; r += 1) {
    const z = Math.min(z1, z0 + r * 0.5);
    const px = pathX(z);
    const y = trailY(z) + 0.015;
    across.forEach((o, k) => {
      pos.push(px + o, y - drop[k], z);
      c.set(shades[k]).offsetHSL(0, 0, hash2(r * 0.7, k) * 0.03);
      col.push(c.r, c.g, c.b);
    });
  }
  const W = across.length;
  for (let r = 0; r < rows - 1; r += 1) {
    for (let k = 0; k < W - 1; k += 1) {
      const i0 = r * W + k;
      idx.push(i0, i0 + 1, i0 + W, i0 + 1, i0 + W + 1, i0 + W);
    }
  }
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  trailGeo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  trailGeo.setIndex(idx);
  trailGeo.computeVertexNormals();
  const trail = new THREE.Mesh(trailGeo, a.groundMat);
  trail.receiveShadow = true;
  group.add(trail);
  disposables.push(trailGeo);

  // Forest: dense pines off the trail, bushes and rocks closer in.
  const pines = [];
  const bushes = [];
  const rocks = [];
  for (let k = 0; k < 70; k += 1) {
    const z = z0 + rand() * (z1 - z0);
    const sideSign = rand() > 0.5 ? 1 : -1;
    const dx = 5 + rand() ** 0.8 * 70;
    const x = pathX(z) + sideSign * dx;
    const s = 1.4 + rand() * 1.6;
    pines.push({ position: new THREE.Vector3(x, groundHeight(x, z) - 0.2, z), rotation: new THREE.Euler(0, rand() * 6, 0), scale: new THREE.Vector3(s, s * (0.9 + rand() * 0.5), s), color: new THREE.Color().setHSL(0.3 + rand() * 0.05, 0.4, 0.75 + rand() * 0.25) });
  }
  for (let k = 0; k < 26; k += 1) {
    const z = z0 + rand() * (z1 - z0);
    const x = pathX(z) + (rand() > 0.5 ? 1 : -1) * (2.6 + rand() * 6);
    const s = 0.3 + rand() * 0.6;
    (rand() > 0.4 ? bushes : rocks).push({ position: new THREE.Vector3(x, groundHeight(x, z) + s * 0.2, z), rotation: new THREE.Euler(rand(), rand() * 6, rand()), scale: new THREE.Vector3(s * 1.3, s * 0.8, s) });
  }
  [
    instances(a.pine, a.pineMat, pines),
    instances(a.bush, a.bushMat, bushes),
    instances(a.rock, a.rockMat, rocks, { receiveShadow: true })
  ].forEach((m) => {
    group.add(m);
    disposables.push(m);
  });

  group.userData.disposables = disposables;
  return group;
}
