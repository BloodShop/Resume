/**
 * Chapter: Standing desk coding — an evening home office diorama.
 * Two monitors run live canvas textures: an editor that types and scrolls
 * real-looking backend code, and a terminal tailing a test run. The developer
 * types at a standing desk (hands animate per keystroke), coffee steams, the
 * city glows through the window. Action: ship it — the build goes green and
 * the terminal deploys, with a confetti burst.
 */

import { THREE, BRAND, seeded, createRider, mat, Particles, textures, canvasTexture, mergeColored, mtx } from "./common.js";

const CODE = [
  "// Telemetry ingest: batch, insert, ack",
  "public sealed class Ingest",
  "    : BackgroundService",
  "{",
  "  protected override async Task",
  "    ExecuteAsync(CancellationToken ct)",
  "  {",
  "    await foreach (var batch in",
  "        _queue.ReadBatches(256, ct))",
  "    {",
  "      using var tx = await _db.Begin(ct);",
  "      await _db.Readings.Insert(batch);",
  "      await tx.CommitAsync(ct);",
  "      _metrics.Ingested.Add(batch.Count);",
  "    }",
  "  }",
  "}",
  "",
  "app.MapPost(\"/v1/telemetry\",",
  "  async (Reading r, Queue q) =>",
  "  {",
  "    if (!r.IsValid()) return BadRequest();",
  "    await q.WriteAsync(r);",
  "    return Accepted();",
  "  });"
]

const KEYWORDS = /\b(public|sealed|class|private|readonly|protected|override|async|await|var|using|return|if|foreach|in|new)\b/g;

export function createDesk() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0e1522);
  scene.fog = new THREE.Fog(0x0e1522, 12, 26);

  scene.add(new THREE.HemisphereLight(0x5d6e94, 0x2a1d16, 0.7));
  const lamp = new THREE.SpotLight(0xffc98a, 26, 6, 0.75, 0.6, 1.5);
  lamp.position.set(-0.47, 1.86, -0.2);
  lamp.target.position.set(-0.1, 1.05, 0.1);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  lamp.shadow.bias = -0.0005;
  scene.add(lamp, lamp.target);
  const screenGlow = new THREE.PointLight(0x7fb2ff, 5, 4, 1.6);
  screenGlow.position.set(0, 1.45, 0.1);
  scene.add(screenGlow);
  const fill = new THREE.PointLight(0xffd9b8, 4, 6, 1.5);
  fill.position.set(1.4, 2.1, 1.8);
  scene.add(fill);
  const moon = new THREE.DirectionalLight(0x9fb6ff, 0.6);
  moon.position.set(2, 4, -6);
  scene.add(moon);

  const editor = makeEditor();
  const terminal = makeTerminal();
  buildRoom(scene);
  const deskParts = buildDesk(scene, editor.texture, terminal.texture);

  const rider = createRider({ shirt: 0x2b4c7e, pants: 0x2a2f38, shoes: 0xe8e2d8, skin: 0xd59b77 });
  rider.group.position.set(-0.05, 0, 0.56);
  rider.group.rotation.y = Math.PI;
  scene.add(rider.group);

  const steam = new Particles({ count: 120, color: 0xffffff, size: 0.06, opacity: 0.28, fadeIn: 0.4 });
  const confettiA = new Particles({ count: 160, color: BRAND.accent, size: 0.05, opacity: 1, fadeIn: 0.02 });
  const confettiB = new Particles({ count: 160, color: 0x2ee6c0, size: 0.05, opacity: 1, fadeIn: 0.02 });
  scene.add(steam.points, confettiA.points, confettiB.points);

  const sim = { time: 0, commits: 6, tests: 1248, coffee: 68, shipT: 0, steamClock: 0, keyT: 0, handL: 0, handR: 0 };

  const chapter = {
    scene,
    exposure: 1.15,
    camera: { fov: 40, near: 0.05, far: 60 },
    views: [
      { name: "Over-shoulder", theta: 0.78, phi: 1.3, radius: 2.9, sway: 0.14 },
      { name: "Screen", theta: 0.68, phi: 1.44, radius: 1.45, sway: 0.05, parallax: 0.4 },
      { name: "Room", theta: 0.72, phi: 1.16, radius: 5.8, sway: 0.2 }
    ],
    limits: { phi: [0.9, 1.52], theta: [-1.2, 1.35] },
    focus: new THREE.Vector3(0.05, 1.4, 0.3),
    look: new THREE.Vector3(0.0, 1.38, -0.15),
    heading: 0,
    hint: "Click to ship it",
    action: {
      label: "Ship it",
      icon: "fa-rocket",
      run: () => {
        if (sim.shipT > 0) {
          return;
        }
        sim.shipT = 3.2;
        sim.commits += 1;
        sim.tests += Math.floor(3 + Math.random() * 9);
        terminal.ship();
        for (let i = 0; i < 70; i += 1) {
          const sys = i % 2 ? confettiA : confettiB;
          const a = Math.random() * Math.PI * 2;
          sys.emit(0, 1.55, -0.2, Math.cos(a) * (0.6 + Math.random()), 1.4 + Math.random() * 1.6, Math.sin(a) * 0.6 + 0.6, 2.2, 0.04 + Math.random() * 0.03);
        }
      }
    },
    update,
    hud() {
      return {
        state: sim.shipT > 1.8 ? "Deploying…" : sim.shipT > 0 ? "Deployed · all green" : "Deep work",
        stats: [
          ["Commits", `${sim.commits}`],
          ["Tests", `${sim.tests.toLocaleString("en-US")} ✓`],
          ["Coffee", `${Math.round(sim.coffee)}%`, sim.coffee < 30 ? "down" : ""]
        ]
      };
    }
  };

  update(0, chapter.views[0]);
  return chapter;

  function update(dt, view) {
    // The close-up frames the monitors; the other views frame the developer.
    if (view && view.name === "Screen") {
      chapter.focus.set(0.2, 1.55, -0.05);
      chapter.look.set(0.1, 1.5, -0.22);
    } else {
      chapter.focus.set(0.05, 1.4, 0.3);
      chapter.look.set(0.0, 1.38, -0.15);
    }
    sim.time += dt;
    sim.coffee = Math.max(8, sim.coffee - dt * 0.35);
    sim.shipT = Math.max(0, sim.shipT - dt);

    // Typing rhythm: bursts of keystrokes with short thinking pauses.
    const thinking = Math.sin(sim.time * 0.45) > 0.72;
    sim.keyT += dt;
    if (!thinking && sim.keyT > 0.07 + Math.random() * 0.06) {
      sim.keyT = 0;
      editor.type();
      if (Math.random() > 0.5) {
        sim.handL = 1;
      } else {
        sim.handR = 1;
      }
    }
    sim.handL = Math.max(0, sim.handL - dt * 9);
    sim.handR = Math.max(0, sim.handR - dt * 9);
    editor.update(dt, sim.time);
    terminal.update(dt, sim.time);

    const sway = Math.sin(sim.time * 0.6) * 0.03;
    const look = thinking ? 0.12 : 0;
    rider.apply({
      spine: [0.06, sway, 0],
      neck: [0.12 - look * 0.5, thinking ? 0.25 : 0, 0],
      head: [0.1, 0, thinking ? 0.06 : 0],
      hipL: [0, 0, 0.06], kneeL: [0.05, 0, 0], ankleL: [-0.05, 0, -0.06],
      hipR: [0, 0, -0.06], kneeR: [0.05, 0, 0], ankleR: [-0.05, 0, 0.06],
      // Upper arm forward, forearm angled down to the keys; a keystroke dips the hand.
      shoulderL: [-0.5, 0, 0.12],
      elbowL: [-0.8 + sim.handL * 0.12, 0, -0.1],
      shoulderR: [-0.5, 0, -0.12],
      elbowR: [-0.8 + sim.handR * 0.12, 0, 0.1]
    });
    rider.joints.root.position.y = 0.97;

    sim.steamClock += dt;
    while (sim.steamClock > 0.08) {
      sim.steamClock -= 0.08;
      steam.emit(0.55 + (Math.random() - 0.5) * 0.04, 1.2, 0.05 + (Math.random() - 0.5) * 0.04, (Math.random() - 0.5) * 0.03, 0.12 + Math.random() * 0.06, (Math.random() - 0.5) * 0.03, 2.2, 0.05 + Math.random() * 0.03);
    }
    steam.update(dt, { grow: 2.5, swirl: 0.6 });
    confettiA.update(dt, { gravity: -3.2, drag: 1.4 });
    confettiB.update(dt, { gravity: -3.2, drag: 1.4 });

    deskParts.led.material.emissiveIntensity = 1.6 + Math.sin(sim.time * 1.3) * 0.2;
    if (deskParts.duck) {
      deskParts.duck.rotation.y = Math.sin(sim.time * 0.8) * 0.2 + 0.4;
    }
  }
}

/* ------------------------------------------------------------------------ */
/* Screens                                                                  */
/* ------------------------------------------------------------------------ */

function makeEditor() {
  const W = 1024;
  const H = 576;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  let line = 11; // start mid-file so the screen is never blank
  let col = 0;
  let dirty = true;
  let blink = 0;
  const lineH = 42;

  function draw(cursorOn) {
    ctx.fillStyle = "#0f1622";
    ctx.fillRect(0, 0, W, H);
    // Title bar + file tabs.
    ctx.fillStyle = "#172131";
    ctx.fillRect(0, 0, W, 48);
    ctx.fillStyle = "#223048";
    ctx.fillRect(10, 8, 250, 40);
    ctx.font = "600 24px Consolas, 'Courier New', monospace";
    ctx.fillStyle = "#e9dcc5";
    ctx.fillText("Ingest.cs", 26, 37);
    ctx.fillStyle = "#7f8ba0";
    ctx.fillText("Program.cs", 290, 37);
    // Gutter.
    ctx.fillStyle = "#121a27";
    ctx.fillRect(0, 48, 64, H);
    ctx.font = "30px Consolas, 'Courier New', monospace";
    const visible = Math.floor((H - 100) / lineH);
    const first = Math.max(0, line - visible + 2);
    for (let i = first; i <= line && i < CODE.length; i += 1) {
      const y = 88 + (i - first) * lineH;
      ctx.fillStyle = "#4b566a";
      ctx.fillText(String(i + 1).padStart(2, " "), 8, y);
      const text = i < line ? CODE[i] : CODE[i].slice(0, col);
      drawSyntax(text, 80, y);
      if (i === line && cursorOn) {
        ctx.fillStyle = "#ff7a45";
        ctx.fillRect(80 + ctx.measureText(text).width + 2, y - 26, 4, 32);
      }
    }
    // Status bar.
    ctx.fillStyle = "#1c8b73";
    ctx.fillRect(0, H - 36, W, 36);
    ctx.fillStyle = "#e9f7f2";
    ctx.font = "600 22px Consolas, monospace";
    ctx.fillText(`main  ✓ build ok   Ln ${line + 1}:${col + 1}   C#`, 14, H - 10);
    texture.needsUpdate = true;
  }

  function drawSyntax(text, x, y) {
    // Strings, keywords, types and the rest, drawn token by token.
    const parts = text.split(/("[^"]*")/g);
    let cx = x;
    parts.forEach((part) => {
      if (part.startsWith("\"")) {
        ctx.fillStyle = "#f2c66d";
        ctx.fillText(part, cx, y);
        cx += ctx.measureText(part).width;
        return;
      }
      part.split(/(\s+|[(){}<>.,;=!])/).forEach((tok) => {
        if (!tok) {
          return;
        }
        if (KEYWORDS.test(tok)) {
          ctx.fillStyle = "#ff8f66";
        } else if (/^[A-Z][A-Za-z]+$/.test(tok)) {
          ctx.fillStyle = "#6fd3bd";
        } else if (/^[(){}<>.,;=!]$/.test(tok)) {
          ctx.fillStyle = "#8b97ab";
        } else {
          ctx.fillStyle = "#dfe6f0";
        }
        KEYWORDS.lastIndex = 0;
        ctx.fillText(tok, cx, y);
        cx += ctx.measureText(tok).width;
      });
    });
  }

  draw(true);
  return {
    texture,
    type() {
      col += 1 + Math.floor(Math.random() * 2);
      if (col > CODE[line].length) {
        line += 1;
        col = 0;
        if (line >= CODE.length) {
          line = 0;
        }
      }
      dirty = true;
    },
    update(dt, time) {
      blink += dt;
      if (dirty || blink > 0.5) {
        draw(Math.floor(time * 2) % 2 === 0);
        dirty = false;
        blink = 0;
      }
    }
  };
}

function makeTerminal() {
  const W = 512;
  const H = 896;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const lines = [];
  const rand = seeded(42);
  const suites = ["Ingest", "Auth", "Billing", "Telemetry", "Scheduler", "Gateway", "Storage", "Search"];
  let clock = 0;
  let shipping = 0;
  let total = 1240;

  const push = (text, color = "#9fb0c6") => {
    lines.push({ text, color });
    if (lines.length > 21) {
      lines.shift();
    }
  };
  push("$ dotnet test --no-build", "#e9dcc5");

  function draw() {
    ctx.fillStyle = "#0b0f16";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#161d29";
    ctx.fillRect(0, 0, W, 30);
    ctx.fillStyle = "#ff5f57";
    ctx.beginPath(); ctx.arc(18, 15, 6, 0, 7); ctx.fill();
    ctx.fillStyle = "#febc2e";
    ctx.beginPath(); ctx.arc(38, 15, 6, 0, 7); ctx.fill();
    ctx.fillStyle = "#28c840";
    ctx.beginPath(); ctx.arc(58, 15, 6, 0, 7); ctx.fill();
    ctx.font = "24px Consolas, 'Courier New', monospace";
    lines.forEach((l, i) => {
      ctx.fillStyle = l.color;
      ctx.fillText(l.text, 14, 66 + i * 38);
    });
    if (shipping > 0) {
      ctx.fillStyle = "rgba(28,139,115,0.92)";
      ctx.fillRect(40, H / 2 - 90, W - 80, 180);
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 64px 'Space Grotesk', 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("✓ Shipped", W / 2, H / 2 + 6);
      ctx.font = "600 20px Consolas, monospace";
      ctx.fillText("prod · v4.2." + (total % 97), W / 2, H / 2 + 50);
      ctx.textAlign = "left";
    }
    texture.needsUpdate = true;
  }
  draw();

  return {
    texture,
    ship() {
      shipping = 3.2;
      push("$ git push origin main", "#e9dcc5");
      push("✓ CI green · deploying…", "#6fd3bd");
    },
    update(dt) {
      clock += dt;
      shipping = Math.max(0, shipping - dt);
      if (clock > 0.35) {
        clock = 0;
        total += 1;
        const suite = suites[Math.floor(rand() * suites.length)];
        const ms = Math.floor(2 + rand() * 40);
        push(`✓ ${suite}.${["Handles", "Rejects", "Retries", "Streams"][Math.floor(rand() * 4)]} ${ms}ms`, "#7fd68f");
        if (rand() > 0.9) {
          push(`Passed! ${total} tests`, "#f2c66d");
        }
        draw();
      } else if (shipping > 0) {
        draw();
      }
    }
  };
}

/* ------------------------------------------------------------------------ */
/* Room & desk                                                              */
/* ------------------------------------------------------------------------ */

function buildRoom(scene) {
  const floorTex = canvasTexture(512, 512, (ctx) => {
    for (let i = 0; i < 8; i += 1) {
      ctx.fillStyle = ["#6e4d36", "#77543b", "#684832", "#7c5a40"][i % 4];
      ctx.fillRect(0, i * 64, 512, 64);
      ctx.fillStyle = "rgba(0,0,0,0.25)";
      ctx.fillRect(0, i * 64, 512, 2);
      ctx.fillRect(((i * 197) % 512), i * 64, 2, 64);
    }
  });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(3, 3);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.7 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 1);
  floor.receiveShadow = true;
  scene.add(floor);

  const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.6), mat(0x2f4a5c, { roughness: 1 }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0, 0.005, 0.9);
  rug.receiveShadow = true;
  scene.add(rug);

  const wallMat = mat(0x3a3a44, { roughness: 0.95 });
  // Back wall with a window opening.
  const wallParts = [
    [8, 1.1, 0, 0.55], // below window
    [8, 1.3, 0, 3.55], // above window
    [3.2, 1.8, -3.0, 2.0], // left of window
    [3.2, 1.8, 3.0, 2.0] // right of window
  ];
  wallParts.forEach(([w, h, x, y]) => {
    const part = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.18), wallMat);
    part.position.set(x, y, -1.2);
    part.receiveShadow = true;
    scene.add(part);
  });
  const side = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.2, 6), wallMat);
  side.position.set(4, 2.1, 1.7);
  side.receiveShadow = true;
  scene.add(side);

  // City at night through the window.
  const city = canvasTexture(512, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#0c1430");
    g.addColorStop(0.7, "#2a2a55");
    g.addColorStop(1, "#7a4a5a");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    const rand = seeded(3);
    for (let i = 0; i < 60; i += 1) {
      ctx.fillStyle = "rgba(255,255,255,0.8)";
      ctx.fillRect(rand() * w, rand() * h * 0.5, 1.5, 1.5);
    }
    for (let x = 0; x < w;) {
      const bw = 18 + rand() * 40;
      const bh = 40 + rand() * 140;
      ctx.fillStyle = "#121726";
      ctx.fillRect(x, h - bh, bw, bh);
      for (let yy = h - bh + 6; yy < h - 4; yy += 9) {
        for (let xx = x + 4; xx < x + bw - 4; xx += 7) {
          if (rand() > 0.6) {
            ctx.fillStyle = rand() > 0.3 ? "#ffd59a" : "#9fd2ff";
            ctx.fillRect(xx, yy, 3, 4);
          }
        }
      }
      x += bw + 2;
    }
  });
  const view = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.8), new THREE.MeshBasicMaterial({ map: city, toneMapped: false }));
  view.position.set(0, 2.0, -1.35);
  scene.add(view);
  const frameMat = mat(0x1d2029, { roughness: 0.6 });
  [[1.7, 0.06, 0, 2.9], [1.7, 0.06, 0, 1.1], [0.06, 1.8, -0.82, 2.0], [0.06, 1.8, 0.82, 2.0], [0.04, 1.8, 0, 2.0]].forEach(([w, h, x, y]) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), frameMat);
    bar.position.set(x, y, -1.2);
    scene.add(bar);
  });

  // Shelf with books and a little glider model.
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 1.6), mat(0x7b5236));
  shelf.position.set(3.75, 1.9, 0.4);
  shelf.castShadow = shelf.receiveShadow = true;
  scene.add(shelf);
  const rand = seeded(9);
  for (let i = 0; i < 9; i += 1) {
    const h = 0.2 + rand() * 0.12;
    const book = new THREE.Mesh(new THREE.BoxGeometry(0.2, h, 0.05), mat([0xff7a45, 0x1c8b73, 0xe9dcc5, 0x2b4c7e, 0xf2c66d][i % 5], { roughness: 0.8 }));
    book.position.set(3.75, 1.92 + h / 2, -0.25 + i * 0.065);
    book.castShadow = true;
    scene.add(book);
  }
  const glider = new THREE.Mesh(mergeColored([
    { geometry: new THREE.CylinderGeometry(0.015, 0.03, 0.4, 8), color: 0xf7f4ee, matrix: mtx(0, 0, 0, Math.PI / 2) },
    { geometry: new THREE.BoxGeometry(0.7, 0.008, 0.05), color: 0xf7f4ee, matrix: mtx(0, 0.02, 0.06) },
    { geometry: new THREE.BoxGeometry(0.06, 0.012, 0.05), color: BRAND.accent, matrix: mtx(0.33, 0.02, 0.06) },
    { geometry: new THREE.BoxGeometry(0.06, 0.012, 0.05), color: BRAND.accent, matrix: mtx(-0.33, 0.02, 0.06) },
    { geometry: new THREE.BoxGeometry(0.16, 0.006, 0.04), color: 0xf7f4ee, matrix: mtx(0, 0.06, -0.19) },
    { geometry: new THREE.BoxGeometry(0.006, 0.07, 0.05), color: 0xf7f4ee, matrix: mtx(0, 0.03, -0.18) }
  ]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }));
  glider.position.set(3.72, 2.12, 0.75);
  glider.rotation.set(0, Math.PI / 2 + 0.3, -0.15);
  glider.castShadow = true;
  scene.add(glider);

  // Plant in the corner.
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.36, 12), mat(0xd9cfc2, { roughness: 0.8 }));
  pot.position.set(-1.45, 0.18, -0.6);
  pot.castShadow = true;
  scene.add(pot);
  for (let i = 0; i < 9; i += 1) {
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.8, 4), mat(0x3f7a4c, { flatShading: true }));
    const a = (i / 9) * Math.PI * 2;
    leaf.position.set(-1.45 + Math.cos(a) * 0.08, 0.7, -0.6 + Math.sin(a) * 0.08);
    leaf.rotation.set(Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4);
    leaf.castShadow = true;
    scene.add(leaf);
  }
}

function buildDesk(scene, editorTex, terminalTex) {
  const walnut = mat(0x7b5236, { roughness: 0.55 });
  const black = mat(0x1b1d22, { roughness: 0.5, metalness: 0.5 });
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.04, 0.78), walnut);
  top.position.set(0, 1.04, 0);
  top.castShadow = top.receiveShadow = true;
  scene.add(top);
  [-0.7, 0.7].forEach((x) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.02, 0.07), black);
    leg.position.set(x, 0.51, 0);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.68), black);
    foot.position.set(x, 0.02, 0);
    leg.castShadow = foot.castShadow = true;
    scene.add(leg, foot);
  });
  const beam = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 0.05), black);
  beam.position.set(0, 0.8, -0.2);
  scene.add(beam);

  // Monitors.
  const screenMat = (tex) => new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  const main = new THREE.Group();
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.42, 0.03), black);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.69, 0.39), screenMat(editorTex));
  screen.position.z = 0.016;
  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.04), black);
  stand.position.set(0, -0.3, -0.04);
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.015, 0.18), black);
  base.position.set(0, -0.44, 0);
  main.add(bezel, screen, stand, base);
  main.position.set(-0.1, 1.5, -0.2);
  main.rotation.x = -0.05;
  main.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
  scene.add(main);

  const side = new THREE.Group();
  const bezel2 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.03), black);
  const screen2 = new THREE.Mesh(new THREE.PlaneGeometry(0.39, 0.69), screenMat(terminalTex));
  screen2.position.z = 0.016;
  const stand2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.04), black);
  stand2.position.set(0, -0.42, -0.04);
  side.add(bezel2, screen2, stand2);
  side.position.set(0.55, 1.5, -0.12);
  side.rotation.y = -0.5;
  side.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
  scene.add(side);

  // Bias light behind the monitors.
  const led = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.02, 0.02), new THREE.MeshStandardMaterial({ color: BRAND.accent, emissive: BRAND.accent, emissiveIntensity: 1.6 }));
  led.position.set(0.1, 1.72, -0.24);
  scene.add(led);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), new THREE.MeshBasicMaterial({ map: textures.glow(), color: BRAND.accent, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.position.set(0.1, 1.65, -1.1);
  scene.add(halo);

  // Keyboard, mouse, mug, lamp, rubber duck.
  const keyTex = canvasTexture(256, 80, (ctx) => {
    ctx.fillStyle = "#23262d";
    ctx.fillRect(0, 0, 256, 80);
    for (let r = 0; r < 4; r += 1) {
      for (let c = 0; c < 15; c += 1) {
        ctx.fillStyle = r === 3 && c > 4 && c < 10 ? "#3a3f48" : "#33373f";
        ctx.fillRect(4 + c * 16.6, 4 + r * 19, 14, 16);
      }
    }
  });
  const keyboard = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.02, 0.14), [black, black, new THREE.MeshStandardMaterial({ map: keyTex, roughness: 0.6 }), black, black, black]);
  keyboard.position.set(-0.08, 1.07, 0.18);
  keyboard.castShadow = true;
  scene.add(keyboard);
  const mouse = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), black);
  mouse.scale.set(1, 0.5, 1.5);
  mouse.position.set(0.28, 1.07, 0.2);
  scene.add(mouse);
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.11, 16), mat(0xe9dcc5, { roughness: 0.4 }));
  mug.position.set(0.55, 1.115, 0.05);
  mug.castShadow = true;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 6, 12), mat(0xe9dcc5));
  handle.position.set(0.6, 1.115, 0.05);
  scene.add(mug, handle);

  const lampMat = mat(0x1b1d22, { roughness: 0.4, metalness: 0.6 });
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.02, 14), lampMat);
  lampBase.position.set(-0.7, 1.07, -0.25);
  // Pole straight up, then an arm reaching over the desk to the shade.
  const arm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.78, 6), lampMat);
  arm1.position.set(-0.7, 1.46, -0.25);
  const arm2 = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.3, 6), lampMat);
  arm2.position.set(-0.6, 1.88, -0.22);
  arm2.rotation.set(0, 0, -1.2);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.13, 14, 1, true), new THREE.MeshStandardMaterial({ color: 0x1b1d22, emissive: 0xffc98a, emissiveIntensity: 0.5, side: THREE.DoubleSide }));
  shade.position.set(-0.47, 1.9, -0.2);
  shade.rotation.z = 0.55;
  scene.add(lampBase, arm1, arm2, shade);

  const duck = new THREE.Mesh(mergeColored([
    { geometry: new THREE.SphereGeometry(0.05, 12, 10), color: 0xf6c544, matrix: mtx(0, 0.04, 0, 0, 0, 0, 1.2, 0.85, 1) },
    { geometry: new THREE.SphereGeometry(0.032, 12, 10), color: 0xf6c544, matrix: mtx(0.03, 0.1, 0) },
    { geometry: new THREE.ConeGeometry(0.014, 0.035, 8), color: BRAND.accent, matrix: mtx(0.068, 0.1, 0, 0, 0, -Math.PI / 2) }
  ]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 }));
  duck.position.set(0.35, 1.06, -0.15);
  duck.castShadow = true;
  scene.add(duck);

  return { led, duck };
}

