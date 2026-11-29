/**
 * Interactive hero: "Ride, fly, build, snowboard, lift, code, sleep, repeat."
 *
 * One renderer, seven chapters (scripts/hero/*). Each chapter owns its scene,
 * simulation, camera views, telemetry and a hands-on action; this engine owns
 * the camera rig, chapter switching (fade + dolly-in), autoplay, the UI chrome,
 * input, adaptive quality and power management (paused when off-screen or in a
 * background tab; static frames only under prefers-reduced-motion).
 *
 * Chapters are built lazily on first visit, and the next one is pre-built in
 * idle time so switching stays smooth. Three.js r160 is vendored locally.
 */

import { THREE, damp, wrapAngle, spherical, pointScale } from "./hero/common.js";
import { createOnewheel } from "./hero/onewheel.js";
import { createSoar } from "./hero/soar.js";
import { createSurron } from "./hero/surron.js";
import { createSnowboard } from "./hero/snowboard.js";
import { createLifting } from "./hero/lifting.js";
import { createDesk } from "./hero/desk.js";
import { createSleep } from "./hero/sleep.js";

const CHAPTERS = [
  { key: "onewheel", title: "Onewheel commute", eyebrow: "Ride · Seafront at dusk", caption: "Float the promenade home. One wheel, zero traffic.", create: createOnewheel },
  { key: "glider", title: "Glider flight", eyebrow: "Fly · Makhtesh Ramon", caption: "Trim, read the air, stay in control.", create: createSoar },
  { key: "surron", title: "Surron run", eyebrow: "Ride · Forest single-track", caption: "Electric torque, dirt, and a lot of dust.", create: createSurron },
  { key: "snowboard", title: "Snowboard carve", eyebrow: "Carve · Alpine piste", caption: "Edge to edge, lay it over, leave a trench.", create: createSnowboard },
  { key: "exercise", title: "Lifting session", eyebrow: "Train · Late-night gym", caption: "Load the bar, brace, drive up. Repeat.", create: createLifting },
  { key: "coding", title: "Standing desk coding", eyebrow: "Build · Home office", caption: "Backend systems by trade: ship, test, ship again.", create: createDesk },
  { key: "sleep", title: "Sleep reset", eyebrow: "Recover · 02:14", caption: "Recovery is part of the system. Then repeat.", create: createSleep }
];

const CHAPTER_SECONDS = 16;
const INTERACTION_HOLD_MS = 25000;

const tmpV = new THREE.Vector3();
const camRight = new THREE.Vector3();

boot();

/**
 * Start WebGL only when the stage is about to scroll into view, so the hero
 * costs nothing on first paint. Chapter requests that arrive before then
 * (e.g. a "Watch in 3D" click) are queued and honoured on start.
 */
function boot() {
  const canvas = document.getElementById("hero-canvas");
  const stage = document.getElementById("motion-stage");
  if (!canvas || !stage) {
    return;
  }

  let api = null;
  let pendingChapter = null;
  window.addEventListener("hero:chapter", (e) => {
    if (api) {
      api.goTo(e.detail);
    } else {
      pendingChapter = e.detail;
    }
  });

  const gate = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) {
      gate.disconnect();
      api = start(canvas, stage, pendingChapter);
    }
  }, { rootMargin: "600px 0px" });
  gate.observe(stage);
}

function start(canvas, stage, initialChapter) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  } catch (error) {
    stage.classList.add("motion-stage--fallback");
    return;
  }

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let pixelRatio = Math.min(window.devicePixelRatio || 1, 1.75);
  renderer.setPixelRatio(pixelRatio);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 1400);
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  const ui = {
    pause: document.getElementById("hero-pause"),
    prev: document.getElementById("hero-prev"),
    next: document.getElementById("hero-next"),
    view: document.getElementById("hero-view"),
    reset: document.getElementById("hero-reset"),
    action: document.getElementById("hero-action"),
    sun: document.getElementById("hero-sun"),
    sunWrap: document.querySelector(".hero-sun"),
    hudState: document.getElementById("hud-state"),
    hudStats: document.getElementById("hud-stats"),
    eyebrow: document.getElementById("scene-eyebrow"),
    title: document.getElementById("scene-label"),
    caption: document.getElementById("scene-caption"),
    index: document.getElementById("scene-index"),
    hint: document.getElementById("scene-hint"),
    fade: stage.querySelector(".motion-stage__fade"),
    chips: Array.from(document.querySelectorAll("[data-chapter]"))
  };

  const built = new Map();
  let current = null;
  let currentIndex = -1;
  let running = !reducedMotion;
  let visible = true;
  let rafId = 0;
  let hudClock = 0;
  let chapterClock = 0;
  let holdUntil = 0;
  let switching = false;
  const clock = new THREE.Clock(false);
  const perf = { frames: 0, time: 0 };

  const rig = {
    view: 0,
    theta: 0, phi: 1.3, radius: 10,
    thetaT: 0, phiT: 1.3, radiusT: 10,
    yaw: 0,
    pointer: new THREE.Vector2(),
    pointerT: new THREE.Vector2(),
    interactedAt: -Infinity,
    snap: true,
    swayTime: 0
  };
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const desiredPos = new THREE.Vector3();

  resize();
  bindInput();
  const initialIndex = Math.max(0, CHAPTERS.findIndex((c) => c.key === initialChapter));
  if (initialChapter) {
    holdUntil = performance.now() + INTERACTION_HOLD_MS;
  }
  showChapter(initialIndex, { immediate: true });

  const io = new IntersectionObserver((entries) => {
    // Several entries can arrive in one batch during a fast/smooth scroll;
    // only the newest one reflects the current state.
    visible = entries[entries.length - 1].isIntersecting;
    schedule();
  }, { threshold: 0.02 });
  io.observe(stage);
  window.addEventListener("resize", () => {
    resize();
    renderOnce();
  });
  document.addEventListener("visibilitychange", schedule);


  /* ===================================================================== */
  /* Chapters                                                              */
  /* ===================================================================== */

  function getChapter(i) {
    if (!built.has(i)) {
      const def = CHAPTERS[i];
      const chapter = def.create({ renderer, reducedMotion });
      // Warm up so trails, particles and poses are populated on first view.
      const view = chapter.views[0];
      for (let s = 0; s < 90; s += 1) {
        chapter.update(1 / 30, view);
      }
      built.set(i, chapter);
    }
    return built.get(i);
  }

  function prebuild(i) {
    if (built.has(i)) {
      return;
    }
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 400));
    idle(() => {
      const chapter = getChapter(i);
      renderer.compile(chapter.scene, camera);
    });
  }

  function showChapter(i, { immediate = false } = {}) {
    i = (i + CHAPTERS.length) % CHAPTERS.length;
    if (i === currentIndex || switching) {
      return;
    }
    const swap = () => {
      currentIndex = i;
      current = getChapter(i);
      enterChapter();
      prebuild((i + 1) % CHAPTERS.length);
    };
    if (immediate || reducedMotion || !ui.fade) {
      swap();
      renderOnce();
      return;
    }
    switching = true;
    ui.fade.classList.add("is-visible");
    setTimeout(() => {
      swap();
      renderOnce();
      requestAnimationFrame(() => {
        ui.fade.classList.remove("is-visible");
        switching = false;
      });
    }, 280);
  }

  function enterChapter() {
    const def = CHAPTERS[currentIndex];
    chapterClock = 0;
    const cam = current.camera;
    camera.fov = cam.fov;
    camera.near = cam.near;
    camera.far = cam.far;
    resize();

    rig.view = 0;
    setViewTargets();
    // Arrive slightly wide and drift in.
    rig.theta = rig.thetaT + 0.25;
    rig.phi = rig.phiT;
    rig.radius = rig.radiusT * 1.3;
    rig.yaw = current.heading || 0;
    rig.snap = true;

    if (ui.title) {
      ui.title.textContent = def.title;
      ui.eyebrow.textContent = def.eyebrow;
      ui.caption.textContent = def.caption;
      ui.index.textContent = String(currentIndex + 1).padStart(2, "0");
    }
    if (ui.hint) {
      ui.hint.textContent = `${current.hint} · Drag to orbit`;
    }
    if (ui.action) {
      ui.action.querySelector(".hero-ctrl__label").textContent = current.action.label;
      ui.action.querySelector("i").className = `fas ${current.action.icon || "fa-hand-pointer"}`;
    }
    updateViewButton();
    if (ui.sunWrap) {
      ui.sunWrap.hidden = !current.timeOfDay;
      if (current.timeOfDay) {
        ui.sun.value = String(Math.round(current.timeOfDay.value * 100));
      }
    }
    ui.chips.forEach((chip, ci) => {
      const active = ci === currentIndex;
      chip.classList.toggle("is-active", active);
      chip.setAttribute("aria-selected", String(active));
      chip.style.setProperty("--progress", "0");
    });
    stage.dataset.chapter = def.key;
    updateHud();
  }

  function setViewTargets() {
    const view = current.views[rig.view];
    rig.thetaT = view.theta;
    rig.phiT = view.phi;
    rig.radiusT = view.radius;
    rig.swayTime = 0;
  }

  function updateViewButton() {
    if (!ui.view) {
      return;
    }
    const multiple = current.views.length > 1;
    ui.view.hidden = !multiple;
    if (multiple) {
      const next = current.views[(rig.view + 1) % current.views.length];
      ui.view.querySelector(".hero-ctrl__label").textContent = `${next.name} cam`;
    }
  }

  /* ===================================================================== */
  /* Loop                                                                  */
  /* ===================================================================== */

  function schedule() {
    const shouldRun = running && visible && !document.hidden;
    if (shouldRun && !rafId) {
      clock.start();
      rafId = requestAnimationFrame(frame);
    } else if (!shouldRun && rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
      clock.stop();
    }
  }

  function frame() {
    rafId = 0;
    const dt = Math.min(clock.getDelta(), 1 / 20);
    current.update(dt, current.views[rig.view]);
    tickAutoplay(dt);
    render(dt);
    adaptQuality(dt);
    hudClock += dt;
    if (hudClock > 0.15) {
      hudClock = 0;
      updateHud();
    }
    if (running && visible && !document.hidden) {
      rafId = requestAnimationFrame(frame);
    }
  }

  function renderOnce() {
    if (!rafId && current) {
      current.update(0, current.views[rig.view]);
      render(0);
      updateHud();
    }
  }

  function tickAutoplay(dt) {
    if (switching || performance.now() < holdUntil) {
      return;
    }
    chapterClock += dt;
    const progress = Math.min(1, chapterClock / CHAPTER_SECONDS);
    ui.chips[currentIndex]?.style.setProperty("--progress", progress.toFixed(3));
    if (chapterClock >= CHAPTER_SECONDS) {
      showChapter(currentIndex + 1);
    }
  }

  function render(dt) {
    const view = current.views[rig.view];
    const k = rig.snap ? 0 : dt;
    const idle = performance.now() - rig.interactedAt > 3500;

    if (idle && dt > 0) {
      if (view.autoOrbit) {
        rig.thetaT += dt * view.autoOrbit;
      } else if (view.sway) {
        rig.swayTime += dt;
        rig.thetaT = damp(rig.thetaT, view.theta + Math.sin(rig.swayTime * 0.18) * view.sway, 0.8, dt);
      }
    }
    rig.theta = k ? damp(rig.theta, rig.thetaT, 3.5, k) : rig.thetaT;
    rig.phi = k ? damp(rig.phi, rig.phiT, 3.5, k) : rig.phiT;
    rig.radius = k ? damp(rig.radius, rig.radiusT, 2.2, k) : rig.radiusT;
    rig.pointer.x = k ? damp(rig.pointer.x, rig.pointerT.x, 3, k) : rig.pointerT.x;
    rig.pointer.y = k ? damp(rig.pointer.y, rig.pointerT.y, 3, k) : rig.pointerT.y;

    let theta = rig.theta;
    if (view.follow) {
      rig.yaw = k ? rig.yaw + wrapAngle(current.heading - rig.yaw) * (1 - Math.exp(-k * 1.6)) : current.heading;
      theta += rig.yaw + Math.PI;
    }
    spherical(desiredPos, current.focus, rig.radius, rig.phi, theta);

    camRight.setFromMatrixColumn(camera.matrixWorld, 0);
    const parallax = view.parallax ?? 1;
    desiredPos.addScaledVector(camRight, rig.pointer.x * 0.05 * rig.radius * parallax);
    desiredPos.y -= rig.pointer.y * 0.035 * rig.radius * parallax;

    if (current.groundHeight) {
      const floor = current.groundHeight(desiredPos.x, desiredPos.z) + (view.clearance ?? 1.5);
      desiredPos.y = Math.max(desiredPos.y, floor);
    }

    if (k) {
      camPos.lerp(desiredPos, 1 - Math.exp(-k * 3.2));
      camLook.lerp(current.look, 1 - Math.exp(-k * 4.5));
    } else {
      camPos.copy(desiredPos);
      camLook.copy(current.look);
      rig.snap = false;
    }
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    camera.updateMatrixWorld();

    // The sky dome (if any) follows the camera so it is effectively infinite.
    current.scene.userData.sky?.position.copy(camera.position);
    renderer.toneMappingExposure = current.exposure ?? 1;
    renderer.render(current.scene, camera);
  }

  function adaptQuality(dt) {
    perf.frames += 1;
    perf.time += dt;
    if (perf.time < 2.5) {
      return;
    }
    const avg = perf.time / perf.frames;
    perf.frames = 0;
    perf.time = 0;
    if (avg > 1 / 40 && pixelRatio > 1) {
      pixelRatio = Math.max(1, pixelRatio - 0.25);
      renderer.setPixelRatio(pixelRatio);
      resize();
    }
  }

  function updateHud() {
    if (!ui.hudStats || !current) {
      return;
    }
    const hud = current.hud();
    ui.hudState.textContent = hud.state;
    const stats = hud.stats;
    if (ui.hudStats.children.length !== stats.length) {
      ui.hudStats.replaceChildren(...stats.map(() => {
        const row = document.createElement("div");
        row.append(document.createElement("dt"), document.createElement("dd"));
        return row;
      }));
    }
    stats.forEach(([label, value, trend], i) => {
      const row = ui.hudStats.children[i];
      row.firstChild.textContent = label;
      row.lastChild.textContent = value;
      row.lastChild.dataset.trend = trend || "";
    });
  }

  function resize() {
    const rect = stage.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const baseFov = current ? current.camera.fov : 42;
    camera.fov = w / h < 1 ? baseFov * 1.35 : baseFov;
    camera.updateProjectionMatrix();
    pointScale.value = (h * renderer.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
  }

  /* ===================================================================== */
  /* Input                                                                 */
  /* ===================================================================== */

  function interacted() {
    rig.interactedAt = performance.now();
    holdUntil = performance.now() + INTERACTION_HOLD_MS;
  }

  function bindInput() {
    const press = { active: false, x: 0, y: 0, startX: 0, startY: 0, time: 0, moved: false };

    stage.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button, input, label, .motion-stage__overlay")) {
        return;
      }
      Object.assign(press, { active: true, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, time: performance.now(), moved: false });
      stage.setPointerCapture(e.pointerId);
    });

    stage.addEventListener("pointermove", (e) => {
      const rect = stage.getBoundingClientRect();
      if (press.active) {
        const ddx = e.clientX - press.x;
        const ddy = e.clientY - press.y;
        press.x = e.clientX;
        press.y = e.clientY;
        if (Math.hypot(e.clientX - press.startX, e.clientY - press.startY) > 5) {
          press.moved = true;
          stage.classList.add("is-grabbing");
        }
        if (press.moved) {
          orbit(-ddx * 0.0055, -ddy * 0.004);
        }
      } else if (e.pointerType === "mouse") {
        rig.pointerT.set(((e.clientX - rect.left) / rect.width) * 2 - 1, ((e.clientY - rect.top) / rect.height) * 2 - 1);
      }
    });

    const release = (e) => {
      if (!press.active) {
        return;
      }
      press.active = false;
      stage.classList.remove("is-grabbing");
      if (!press.moved && e.type === "pointerup" && performance.now() - press.time < 500) {
        click(e.clientX, e.clientY);
      }
    };
    stage.addEventListener("pointerup", release);
    stage.addEventListener("pointercancel", release);
    stage.addEventListener("pointerleave", () => rig.pointerT.set(0, 0));

    stage.addEventListener("wheel", (e) => {
      if (!e.ctrlKey) {
        return; // the page scrolls normally unless zoom is intentional
      }
      e.preventDefault();
      const base = current.views[rig.view].radius;
      rig.radiusT = THREE.MathUtils.clamp(rig.radiusT * (1 + e.deltaY * 0.0012), base * 0.55, base * 1.6);
      interacted();
      renderOnce();
    }, { passive: false });

    stage.addEventListener("keydown", (e) => {
      if (e.target !== stage) {
        return;
      }
      const keys = {
        ArrowLeft: () => { interacted(); showChapter(currentIndex - 1); },
        ArrowRight: () => { interacted(); showChapter(currentIndex + 1); },
        " ": togglePause,
        Enter: runAction,
        c: cycleView,
        C: cycleView
      };
      if (keys[e.key]) {
        e.preventDefault();
        keys[e.key]();
      }
    });

    ui.pause?.addEventListener("click", togglePause);
    ui.prev?.addEventListener("click", () => { interacted(); showChapter(currentIndex - 1); });
    ui.next?.addEventListener("click", () => { interacted(); showChapter(currentIndex + 1); });
    ui.view?.addEventListener("click", cycleView);
    ui.reset?.addEventListener("click", () => {
      setViewTargets();
      rig.interactedAt = -Infinity;
      renderOnce();
    });
    ui.action?.addEventListener("click", runAction);
    ui.sun?.addEventListener("input", () => {
      if (current.timeOfDay) {
        current.timeOfDay.set(Number(ui.sun.value) / 100);
        interacted();
        renderOnce();
      }
    });
    ui.chips.forEach((chip, i) => chip.addEventListener("click", () => {
      interacted();
      showChapter(i);
    }));

    setPauseUi();
  }

  function orbit(dTheta, dPhi) {
    const limits = current.limits || {};
    const [phiMin, phiMax] = limits.phi || [0.6, 1.55];
    rig.thetaT += dTheta;
    if (limits.theta) {
      rig.thetaT = THREE.MathUtils.clamp(rig.thetaT, limits.theta[0], limits.theta[1]);
    }
    rig.phiT = THREE.MathUtils.clamp(rig.phiT + dPhi, phiMin, phiMax);
    interacted();
    renderOnce();
  }

  function click(clientX, clientY) {
    const rect = stage.getBoundingClientRect();
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const handled = current.onPointer ? current.onPointer(raycaster) : false;
    if (!handled) {
      current.action.run();
    }
    interacted();
    renderOnce();
  }

  function runAction() {
    current.action.run();
    interacted();
    renderOnce();
  }

  function cycleView() {
    if (current.views.length < 2) {
      return;
    }
    rig.view = (rig.view + 1) % current.views.length;
    setViewTargets();
    rig.theta = rig.thetaT;
    rig.yaw = current.heading || 0;
    updateViewButton();
    interacted();
    renderOnce();
  }

  function goTo(key) {
    const i = CHAPTERS.findIndex((c) => c.key === key);
    if (i >= 0) {
      holdUntil = performance.now() + INTERACTION_HOLD_MS;
      showChapter(i);
    }
  }

  function togglePause() {
    running = !running;
    setPauseUi();
    schedule();
    renderOnce();
  }

  function setPauseUi() {
    if (!ui.pause) {
      return;
    }
    ui.pause.setAttribute("aria-pressed", String(!running));
    ui.pause.querySelector(".hero-ctrl__label").textContent = running ? "Pause" : "Play";
    ui.pause.querySelector("i").className = running ? "fas fa-pause" : "fas fa-play";
    stage.classList.toggle("is-paused", !running);
  }

  return { goTo };
}
