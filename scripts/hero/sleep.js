/**
 * Chapter: Sleep reset — a moonlit bedroom at 02:14.
 * Moonlight falls through a real window opening (the frame casts shadows on
 * the bed), the blanket rises and falls with slow breathing, dream motes drift
 * up, the phone pulses while charging and the clock runs on. Action: toggle
 * the bedside lamp.
 */

import { THREE, damp, lerp, seeded, createRider, mat, Particles, textures, canvasTexture } from "./common.js";

export function createSleep() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070c16);
  scene.fog = new THREE.Fog(0x070c16, 12, 26);

  scene.add(new THREE.HemisphereLight(0x3a4d80, 0x120e16, 0.75));
  const moon = new THREE.DirectionalLight(0xa9c1ff, 2.4);
  // Moonlight enters through the window in the left wall.
  moon.position.set(-7.5, 4.6, -1.6);
  moon.target.position.set(0.2, 0.5, -0.4);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  Object.assign(moon.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 16 });
  moon.shadow.bias = -0.0006;
  moon.shadow.normalBias = 0.02;
  scene.add(moon, moon.target);

  const lampLight = new THREE.PointLight(0xffb36b, 0, 5, 1.6);
  lampLight.position.set(1.35, 1.0, -1.45);
  lampLight.castShadow = true;
  lampLight.shadow.mapSize.set(512, 512);
  scene.add(lampLight);
  const phoneGlow = new THREE.PointLight(0x7fd6c2, 0.4, 1.2, 2);
  phoneGlow.position.set(1.2, 0.68, -1.2);
  scene.add(phoneGlow);

  const room = buildRoom(scene);
  const bed = buildBed(scene);

  const rider = createRider({ shirt: 0x9aa8c7, pants: 0x9aa8c7, skin: 0xd59b77, eyes: "closed" });
  rider.group.rotation.x = -Math.PI / 2; // lying on the back, head toward the headboard
  rider.group.position.set(0, 0.82, 0.18); // head on the pillow, feet toward the foot of the bed
  // Only head and shoulders show above the covers.
  ["hipL", "hipR", "shoulderL", "shoulderR"].forEach((j) => { rider.joints[j].visible = false; });
  rider.apply({
    shoulderL: [0, 0, 0.12], shoulderR: [0, 0, -0.12],
    elbowL: [-0.2, 0, 0], elbowR: [-0.2, 0, 0],
    head: [0.15, 0.35, 0]
  });
  scene.add(rider.group);

  const motes = new Particles({ count: 160, color: 0xb9a8ff, size: 0.05, opacity: 0.9, fadeIn: 0.8, blending: THREE.AdditiveBlending });
  const motesTeal = new Particles({ count: 120, color: 0x6ff0d0, size: 0.04, opacity: 0.9, fadeIn: 0.8, blending: THREE.AdditiveBlending });
  scene.add(motes.points, motesTeal.points);

  const zTex = canvasTexture(128, 128, (ctx) => {
    ctx.font = "800 96px 'Space Grotesk', 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#e9e2ff";
    ctx.fillText("z", 64, 64);
  });
  const zs = [0, 1, 2].map((i) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: zTex, transparent: true, opacity: 0, depthWrite: false }));
    scene.add(sprite);
    return { sprite, offset: i / 3 };
  });

  const sim = { time: 0, minutes: 2 * 60 + 14, lamp: false, lampLevel: 0, moteClock: 0, breath: 0, bpm: 52 };

  const chapter = {
    scene,
    exposure: 1.45,
    camera: { fov: 40, near: 0.05, far: 60 },
    views: [
      { name: "Bedside", theta: 0.62, phi: 1.18, radius: 4.6, sway: 0.18 },
      { name: "Moon", theta: 1.28, phi: 1.32, radius: 4.2, sway: 0.1 },
      { name: "Top-down", theta: 0.25, phi: 0.62, radius: 5.2, sway: 0.08 }
    ],
    limits: { phi: [0.5, 1.5], theta: [-0.35, 1.4] },
    focus: new THREE.Vector3(0.2, 0.8, -0.6),
    look: new THREE.Vector3(0.1, 0.7, -0.9),
    heading: 0,
    hint: "Click to switch the lamp",
    action: { label: "Lamp", icon: "fa-lightbulb", run: () => { sim.lamp = !sim.lamp; } },
    update,
    hud() {
      const cycle = (sim.time / 18) % 1;
      const phase = cycle < 0.45 ? "Deep sleep" : cycle < 0.75 ? "REM" : "Light sleep";
      const h = Math.floor(sim.minutes / 60) % 24;
      const m = Math.floor(sim.minutes % 60);
      return {
        state: sim.lamp ? "Reading light on" : phase,
        stats: [
          ["Time", `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`],
          ["Heart", `${Math.round(sim.bpm)} bpm`],
          ["HRV", `${Math.round(68 + Math.sin(sim.time * 0.2) * 6)} ms`]
        ]
      };
    }
  };

  update(0, chapter.views[0]);
  return chapter;

  function update(dt) {
    sim.time += dt;
    sim.minutes += dt * 0.5;
    sim.breath = Math.sin(sim.time * 1.35); // ~13 breaths per minute
    sim.bpm = 51 + Math.sin(sim.time * 0.35) * 2 + (sim.lamp ? 3 : 0);

    bed.breathe(sim.breath);
    rider.joints.spine.scale.set(1, 1, 1 + sim.breath * 0.03);

    sim.lampLevel = damp(sim.lampLevel, sim.lamp ? 1 : 0, 6, dt || 1);
    lampLight.intensity = sim.lampLevel * 5;
    room.lampShade.material.emissiveIntensity = 0.15 + sim.lampLevel * 2.2;
    room.phoneLed.material.emissiveIntensity = 0.6 + (Math.sin(sim.time * 2) * 0.5 + 0.5) * 2;
    room.clock.update(sim.minutes);

    // Dream motes rise from the pillow and drift toward the window.
    sim.moteClock += dt;
    while (sim.moteClock > 0.09) {
      sim.moteClock -= 0.09;
      const sys = Math.random() > 0.45 ? motes : motesTeal;
      sys.emit(0.05 + (Math.random() - 0.5) * 0.5, 1.0, -1.25 + (Math.random() - 0.5) * 0.4,
        (Math.random() - 0.5) * 0.08 - 0.03, 0.12 + Math.random() * 0.1, -0.06, 7 + Math.random() * 4, 0.03 + Math.random() * 0.04);
    }
    motes.update(dt, { swirl: 0.25 });
    motesTeal.update(dt, { swirl: -0.25 });

    zs.forEach((z) => {
      const t = ((sim.time / 4.5 + z.offset) % 1);
      z.sprite.position.set(0.25 + t * 0.4 + Math.sin(t * 6) * 0.05, 1.05 + t * 0.9, -1.25 - t * 0.2);
      z.sprite.scale.setScalar(lerp(0.12, 0.32, t));
      z.sprite.material.opacity = Math.sin(t * Math.PI) * 0.75 * (1 - sim.lampLevel * 0.6);
    });
  }
}

/* ------------------------------------------------------------------------ */

function roundedSlab(w, h, d, r, segments = 4) {
  const shape = new THREE.Shape();
  const x = -w / 2 + r;
  const y = -d / 2 + r;
  shape.moveTo(x, -d / 2);
  shape.lineTo(w / 2 - r, -d / 2);
  shape.quadraticCurveTo(w / 2, -d / 2, w / 2, y);
  shape.lineTo(w / 2, d / 2 - r);
  shape.quadraticCurveTo(w / 2, d / 2, w / 2 - r, d / 2);
  shape.lineTo(-w / 2 + r, d / 2);
  shape.quadraticCurveTo(-w / 2, d / 2, -w / 2, d / 2 - r);
  shape.lineTo(-w / 2, y);
  shape.quadraticCurveTo(-w / 2, -d / 2, x, -d / 2);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: h - r * 2, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: segments, curveSegments: 6 });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -h / 2 + r, 0);
  geo.computeVertexNormals();
  return geo;
}

function buildBed(scene) {
  const group = new THREE.Group();
  const wood = mat(0x5a4030, { roughness: 0.7 });
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.3, 2.2), wood);
  frame.position.set(0, 0.25, -0.75);
  const head = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.0, 0.1), wood);
  head.position.set(0, 0.6, -1.87);
  const mattress = new THREE.Mesh(roundedSlab(1.6, 0.24, 2.05, 0.06), mat(0xe8e6f0, { roughness: 0.9 }));
  mattress.position.set(0, 0.52, -0.75);
  const pillow = new THREE.Mesh(roundedSlab(0.7, 0.14, 0.42, 0.06), mat(0xf4f1fa, { roughness: 0.95 }));
  pillow.position.set(0, 0.72, -1.55);
  group.add(frame, head, mattress, pillow);

  // Blanket: a draped plane whose middle rises with the sleeper's chest.
  const segX = 24;
  const segZ = 26;
  const blanketGeo = new THREE.PlaneGeometry(1.75, 1.6, segX, segZ);
  blanketGeo.rotateX(-Math.PI / 2);
  const base = blanketGeo.attributes.position.array.slice();
  const blanket = new THREE.Mesh(blanketGeo, mat(0x3f5a8a, { roughness: 0.95, side: THREE.DoubleSide }));
  blanket.position.set(0, 0, -0.45);
  group.add(blanket);

  group.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  scene.add(group);

  return {
    breathe(b) {
      const p = blanketGeo.attributes.position;
      for (let i = 0; i < p.count; i += 1) {
        const x = base[i * 3];
        const z = base[i * 3 + 2];
        const ax = Math.abs(x);
        // Body bump along the centreline (chest larger, legs lower).
        const along = (z + 0.8) / 1.6; // 0 at the top edge, 1 at the foot
        const bodyW = lerp(0.38, 0.26, along);
        const bodyH = lerp(0.38, 0.2, along) * (1 + (along < 0.35 ? b * 0.05 : 0));
        const bump = Math.exp(-((ax / bodyW) ** 2)) * bodyH;
        // Drape over the mattress edge.
        const drape = ax > 0.8 ? -(ax - 0.8) * 3.2 : 0;
        p.setY(i, 0.66 + bump + drape + Math.sin(x * 9 + z * 4) * 0.008);
      }
      p.needsUpdate = true;
      blanketGeo.computeVertexNormals();
    }
  };
}

function buildRoom(scene) {
  const floorTex = canvasTexture(512, 512, (ctx) => {
    for (let i = 0; i < 8; i += 1) {
      ctx.fillStyle = ["#3b2c24", "#43322a", "#372a22", "#463529"][i % 4];
      ctx.fillRect(0, i * 64, 512, 64);
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      ctx.fillRect(0, i * 64, 512, 2);
    }
  });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(3, 3);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.75 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 0.5);
  floor.receiveShadow = true;
  scene.add(floor);
  const rug = new THREE.Mesh(new THREE.CircleGeometry(1.1, 40), mat(0x5a4a6e, { roughness: 1 }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(-1.2, 0.005, 0.8);
  rug.receiveShadow = true;
  scene.add(rug);

  // Back wall (behind the headboard) and a side wall with the window.
  const wallMat = mat(0x2b3042, { roughness: 0.95 });
  const back = new THREE.Mesh(new THREE.BoxGeometry(7, 3.6, 0.15), wallMat);
  back.position.set(0.2, 1.8, -2.0);
  back.receiveShadow = true;
  scene.add(back);

  // Left wall at x = -2.2 with a window opening (z -1.4..0.2, y 1.0..2.5).
  const wz0 = -1.4;
  const wz1 = 0.2;
  const wy0 = 1.0;
  const wy1 = 2.5;
  const wx = -2.2;
  const pieces = [
    [0, wy0, 0.3, wy0 / 2, 4.6],
    [0, 3.6 - wy1, 0.3, (wy1 + 3.6) / 2, 4.6]
  ];
  pieces.forEach(([, h, z, y, depth]) => {
    const part = new THREE.Mesh(new THREE.BoxGeometry(0.15, h, depth), wallMat);
    part.position.set(wx, y, z);
    part.castShadow = part.receiveShadow = true;
    scene.add(part);
  });
  const leftOf = new THREE.Mesh(new THREE.BoxGeometry(0.15, wy1 - wy0, wz0 + 2.0), wallMat);
  leftOf.position.set(wx, (wy0 + wy1) / 2, (-2.0 + wz0) / 2);
  const rightOf = new THREE.Mesh(new THREE.BoxGeometry(0.15, wy1 - wy0, 2.6 - wz1), wallMat);
  rightOf.position.set(wx, (wy0 + wy1) / 2, (wz1 + 2.6) / 2);
  [leftOf, rightOf].forEach((m) => { m.castShadow = m.receiveShadow = true; scene.add(m); });

  const frameMat = mat(0xd9d4e6, { roughness: 0.6 });
  [[wy0, 0.05, (wz0 + wz1) / 2, wz1 - wz0], [wy1, 0.05, (wz0 + wz1) / 2, wz1 - wz0], [(wy0 + wy1) / 2, wy1 - wy0, (wz0 + wz1) / 2, 0.05], [(wy0 + wy1) / 2, 0.05, (wz0 + wz1) / 2, wz1 - wz0]].forEach(([y, h, z, d]) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.1, h, d), frameMat);
    bar.position.set(wx + 0.02, y, z);
    bar.castShadow = true;
    scene.add(bar);
  });

  // The night outside: stars, a moon and its glow.
  const night = canvasTexture(256, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#081230");
    g.addColorStop(1, "#22305e");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    const rand = seeded(17);
    for (let i = 0; i < 90; i += 1) {
      ctx.fillStyle = `rgba(255,255,255,${0.4 + rand() * 0.6})`;
      ctx.fillRect(rand() * w, rand() * h * 0.85, 1.3, 1.3);
    }
    ctx.fillStyle = "#0a0f1d";
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 16) {
      ctx.lineTo(x, h - 20 - Math.abs(Math.sin(x * 0.05)) * 26 - rand() * 10);
    }
    ctx.lineTo(w, h);
    ctx.fill();
  });
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(6, 4), new THREE.MeshBasicMaterial({ map: night, toneMapped: false }));
  sky.position.set(wx - 2.5, 1.8, -0.6);
  sky.rotation.y = Math.PI / 2;
  scene.add(sky);
  const moonDisc = new THREE.Mesh(new THREE.CircleGeometry(0.16, 32), new THREE.MeshBasicMaterial({ color: 0xf4f1e2, toneMapped: false }));
  moonDisc.position.set(wx - 2.4, 2.25, -0.9);
  moonDisc.rotation.y = Math.PI / 2;
  const moonGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), new THREE.MeshBasicMaterial({ map: textures.glow(), color: 0xa9c1ff, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
  moonGlow.position.set(wx - 2.38, 2.25, -0.9);
  moonGlow.rotation.y = Math.PI / 2;
  scene.add(moonDisc, moonGlow);

  // Nightstand, lamp, phone, clock, glass, book.
  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.55, 0.42), mat(0x5a4030, { roughness: 0.7 }));
  stand.position.set(1.3, 0.275, -1.55);
  stand.castShadow = stand.receiveShadow = true;
  scene.add(stand);
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.25, 12), mat(0xd9cfc2, { roughness: 0.5 }));
  lampBase.position.set(1.4, 0.675, -1.62);
  const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.15, 0.18, 18, 1, true), new THREE.MeshStandardMaterial({ color: 0xf2e6d2, emissive: 0xffb36b, emissiveIntensity: 0.15, side: THREE.DoubleSide }));
  lampShade.position.set(1.4, 0.88, -1.62);
  scene.add(lampBase, lampShade);
  const phone = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.012, 0.16), mat(0x111318, { roughness: 0.3 }));
  phone.position.set(1.2, 0.556, -1.45);
  const phoneLed = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.004, 0.012), new THREE.MeshStandardMaterial({ color: 0x6ff0d0, emissive: 0x6ff0d0, emissiveIntensity: 1 }));
  phoneLed.position.set(1.2, 0.564, -1.39);
  scene.add(phone, phoneLed);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.026, 0.11, 14), new THREE.MeshStandardMaterial({ color: 0xbfd6ff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.45 }));
  glass.position.set(1.16, 0.605, -1.66);
  scene.add(glass);

  const clockCanvas = document.createElement("canvas");
  clockCanvas.width = 128;
  clockCanvas.height = 48;
  const clockCtx = clockCanvas.getContext("2d");
  const clockTex = new THREE.CanvasTexture(clockCanvas);
  clockTex.colorSpace = THREE.SRGBColorSpace;
  const clockBody = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.05), mat(0x15171c));
  clockBody.position.set(1.42, 0.59, -1.42);
  clockBody.rotation.y = 0.5;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.05), new THREE.MeshBasicMaterial({ map: clockTex, toneMapped: false }));
  face.position.set(0, 0, 0.026);
  clockBody.add(face);
  scene.add(clockBody);
  let lastMinute = -1;

  return {
    lampShade,
    phoneLed,
    clock: {
      update(minutes) {
        const m = Math.floor(minutes);
        if (m === lastMinute) {
          return;
        }
        lastMinute = m;
        clockCtx.fillStyle = "#07080b";
        clockCtx.fillRect(0, 0, 128, 48);
        clockCtx.fillStyle = "#ff7a45";
        clockCtx.font = "700 34px Consolas, 'Courier New', monospace";
        clockCtx.textAlign = "center";
        clockCtx.textBaseline = "middle";
        clockCtx.fillText(`${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`, 64, 26);
        clockTex.needsUpdate = true;
      }
    }
  };
}

