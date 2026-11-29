/**
 * Shared building blocks for the hero chapters: math/noise helpers, procedural
 * textures, a sky shader, ribbon trails, a fog-aware particle system, an
 * articulated rider rig, and an endless chunked track for the riding chapters.
 */

import * as THREE from "../vendor/three.module.min.js";

export { THREE };

export const BRAND = {
  accent: 0xff7a45,
  teal: 0x1c8b73,
  gold: 0xf2c66d,
  sand: 0xe9dcc5,
  deep: 0x0c1727
};

/* ------------------------------------------------------------------------ */
/* Math                                                                     */
/* ------------------------------------------------------------------------ */

export const smoothstep = (x, a, b) => THREE.MathUtils.smoothstep(x, a, b);
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;

export function damp(current, target, lambda, dt) {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

export function wrapAngle(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

/** theta = 0 places the point on +Z of the centre (matches heading = atan2(dx, dz)). */
export function spherical(out, center, radius, phi, theta) {
  const s = Math.sin(phi);
  return out.set(
    center.x + radius * s * Math.sin(theta),
    center.y + radius * Math.cos(phi),
    center.z + radius * s * Math.cos(theta)
  );
}

export function hash2(x, z) {
  const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return (n - Math.floor(n)) * 2 - 1;
}

export function vnoise(x, z) {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = x - xi;
  const zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi);
  const b = hash2(xi + 1, zi);
  const c = hash2(xi, zi + 1);
  const d = hash2(xi + 1, zi + 1);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

export function fbm(x, z, octaves = 4) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i += 1) {
    sum += vnoise(x * freq + i * 17.3, z * freq - i * 9.1) * amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return sum;
}

export function ridged(x, z) {
  return 1 - Math.abs(fbm(x, z, 3) * 1.6);
}

export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/* ------------------------------------------------------------------------ */
/* Materials & textures                                                     */
/* ------------------------------------------------------------------------ */

export function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0, ...opts });
}

export function canvasTexture(width, height, draw) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  draw(c.getContext("2d"), width, height);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const textureCache = new Map();
function cached(key, make) {
  if (!textureCache.has(key)) {
    textureCache.set(key, make());
  }
  return textureCache.get(key);
}

export const textures = {
  dot: () => cached("dot", () => canvasTexture(64, 64, (ctx) => {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.4, "rgba(255,255,255,0.55)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  })),
  glow: () => cached("glow", () => canvasTexture(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,255,255,0.9)");
    g.addColorStop(0.3, "rgba(255,255,255,0.35)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  })),
  cloud: () => cached("cloud", () => canvasTexture(256, 256, (ctx, size) => {
    const rand = seeded(3);
    const blobs = [[128, 150, 70], [88, 160, 48], [170, 158, 52], [118, 110, 56], [150, 120, 44], [60, 172, 32], [200, 172, 34]];
    blobs.forEach(([x, y, r]) => {
      const g = ctx.createRadialGradient(x, y, r * 0.35, x, y, r);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.7, "rgba(255,255,255,0.85)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x + (rand() - 0.5) * 6, y, r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalCompositeOperation = "destination-out";
    const base = ctx.createLinearGradient(0, 178, 0, 200);
    base.addColorStop(0, "rgba(0,0,0,0)");
    base.addColorStop(1, "rgba(0,0,0,1)");
    ctx.fillStyle = base;
    ctx.fillRect(0, 178, size, size - 178);
    ctx.globalCompositeOperation = "source-atop";
    const shade = ctx.createLinearGradient(0, 70, 0, 190);
    shade.addColorStop(0, "rgba(255,255,255,0)");
    shade.addColorStop(1, "rgba(150,150,170,0.55)");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, size, size);
  }))
};

/** Pale band between horizon and zenith: the zenith colour lifted toward white. */
export function skyMid(top, out) {
  return out.copy(top).lerp(new THREE.Color(0xeef4fb), 0.4);
}

/* ------------------------------------------------------------------------ */
/* Sky dome                                                                 */
/* ------------------------------------------------------------------------ */

export function makeSky({ top, horizon, mid = null, sun = 0xffffff, sunDirection = new THREE.Vector3(0, 0.3, -1), stars = 0, sunSize = 1 }) {
  const uniforms = {
    topColor: { value: new THREE.Color(top) },
    midColor: { value: mid !== null ? new THREE.Color(mid) : skyMid(new THREE.Color(top), new THREE.Color()) },
    horizonColor: { value: new THREE.Color(horizon) },
    sunColor: { value: new THREE.Color(sun) },
    sunDirection: { value: sunDirection.clone().normalize() },
    stars: { value: stars },
    sunSize: { value: sunSize }
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 sunColor;
      uniform vec3 sunDirection;
      uniform float stars;
      uniform float sunSize;
      varying vec3 vDir;
      float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      void main() {
        vec3 dir = normalize(vDir);
        float h = clamp(dir.y, -0.2, 1.0);
        // Three stops: warm horizon -> pale band -> zenith (avoids the grey
        // you get mixing complementary horizon/zenith colours directly).
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.12, h));
        col = mix(col, topColor, smoothstep(0.05, 0.5, h));
        col = mix(col, horizonColor * 0.9, smoothstep(0.0, -0.2, h));

        float s = max(dot(dir, normalize(sunDirection)), 0.0);
        col += sunColor * (pow(s, 10.0) * 0.2 + pow(s, 120.0) * 0.55);
        float disc = smoothstep(1.0 - 0.0007 * sunSize, 1.0 - 0.00035 * sunSize, s);
        col = mix(col, sunColor * 2.4 + vec3(0.6), disc);

        if (stars > 0.0) {
          vec3 d = dir * 260.0;
          vec3 id = floor(d);
          float r = hash(id);
          float star = step(0.9965, r) * smoothstep(0.42, 0.0, length(fract(d) - 0.5));
          col += vec3(star) * stars * smoothstep(0.02, 0.25, h) * (0.5 + 0.5 * hash(id + 3.1));
        }
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return { mesh, uniforms };
}

/* ------------------------------------------------------------------------ */
/* Ribbon trail: tapered, fading triangle strip                             */
/* ------------------------------------------------------------------------ */

export class Ribbon {
  constructor(length, width, { taper = 0.75, fade = 1.6, blending = THREE.NormalBlending } = {}) {
    this.length = length;
    this.width = width;
    this.taper = taper;
    this.fade = fade;
    this.samples = [];
    const verts = length * 2;
    this.positions = new Float32Array(verts * 3);
    this.colors = new Float32Array(verts * 4);
    const index = [];
    for (let i = 0; i < length - 1; i += 1) {
      const a = i * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute("position", new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute("color", new THREE.BufferAttribute(this.colors, 4).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setIndex(index);
    this.mesh = new THREE.Mesh(this.geometry, new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }

  reset() {
    this.samples.length = 0;
  }

  track(point, side, color, alpha, record) {
    const head = { p: point.clone(), s: side.clone(), c: color.clone(), a: alpha };
    if (record || this.samples.length === 0) {
      this.samples.unshift(head);
      if (this.samples.length > this.length) {
        this.samples.pop();
      }
    } else {
      this.samples[0] = head;
    }

    const n = this.samples.length;
    for (let i = 0; i < this.length; i += 1) {
      const sample = this.samples[Math.min(i, n - 1)];
      const f = i / (this.length - 1);
      const w = this.width * (1 - f * this.taper) * Math.min(1, i / 3 + 0.35);
      const a = i >= n ? 0 : sample.a * (1 - f) ** this.fade;
      const o = i * 6;
      this.positions[o] = sample.p.x + sample.s.x * w;
      this.positions[o + 1] = sample.p.y + sample.s.y * w;
      this.positions[o + 2] = sample.p.z + sample.s.z * w;
      this.positions[o + 3] = sample.p.x - sample.s.x * w;
      this.positions[o + 4] = sample.p.y - sample.s.y * w;
      this.positions[o + 5] = sample.p.z - sample.s.z * w;
      const co = i * 8;
      this.colors[co] = this.colors[co + 4] = sample.c.r;
      this.colors[co + 1] = this.colors[co + 5] = sample.c.g;
      this.colors[co + 2] = this.colors[co + 6] = sample.c.b;
      this.colors[co + 3] = this.colors[co + 7] = a;
    }
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.color.needsUpdate = true;
  }
}

/* ------------------------------------------------------------------------ */
/* Particles: fog-aware, per-particle alpha & size                          */
/* ------------------------------------------------------------------------ */

/** Shared by every particle material; the engine keeps it in sync with the viewport. */
export const pointScale = { value: 500 };

export class Particles {
  constructor({ count, color = 0xffffff, size = 0.5, opacity = 1, blending = THREE.NormalBlending, map = textures.dot(), fog = true, fadeIn = 0.12 }) {
    this.count = count;
    this.size = size;
    this.fadeIn = fadeIn;
    this.cursor = 0;
    this.pos = new Float32Array(count * 3);
    this.vel = new Float32Array(count * 3);
    this.life = new Float32Array(count);
    this.maxLife = new Float32Array(count).fill(1);
    this.alpha = new Float32Array(count);
    this.sizes = new Float32Array(count);
    this.baseSize = new Float32Array(count);

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute("position", new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute("alpha", new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute("psize", new THREE.BufferAttribute(this.sizes, 1).setUsage(THREE.DynamicDrawUsage));

    this.material = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        { map: { value: map }, color: { value: new THREE.Color(color) }, opacity: { value: opacity } }
      ]),
      vertexShader: /* glsl */ `
        attribute float alpha;
        attribute float psize;
        uniform float scale;
        varying float vAlpha;
        #include <fog_pars_vertex>
        void main() {
          vAlpha = alpha;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = psize * scale / max(0.001, -mvPosition.z);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D map;
        uniform vec3 color;
        uniform float opacity;
        varying float vAlpha;
        #include <fog_pars_fragment>
        void main() {
          vec4 t = texture2D(map, gl_PointCoord);
          float a = t.a * vAlpha * opacity;
          if (a < 0.004) discard;
          gl_FragColor = vec4(color * t.rgb, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }
      `,
      transparent: true,
      depthWrite: false,
      blending,
      fog
    });
    this.material.uniforms.scale = pointScale;
    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 3;
  }

  emit(x, y, z, vx, vy, vz, life, size = this.size) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.count;
    this.pos[i * 3] = x;
    this.pos[i * 3 + 1] = y;
    this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx;
    this.vel[i * 3 + 1] = vy;
    this.vel[i * 3 + 2] = vz;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.baseSize[i] = size;
  }

  update(dt, { gravity = 0, drag = 0, grow = 0, swirl = 0 } = {}) {
    const k = Math.max(0, 1 - drag * dt);
    for (let i = 0; i < this.count; i += 1) {
      if (this.life[i] <= 0) {
        this.alpha[i] = 0;
        continue;
      }
      this.life[i] -= dt;
      const o = i * 3;
      this.vel[o + 1] += gravity * dt;
      if (swirl) {
        const vx = this.vel[o];
        this.vel[o] += -this.vel[o + 2] * swirl * dt;
        this.vel[o + 2] += vx * swirl * dt;
      }
      this.vel[o] *= k;
      this.vel[o + 1] *= k;
      this.vel[o + 2] *= k;
      this.pos[o] += this.vel[o] * dt;
      this.pos[o + 1] += this.vel[o + 1] * dt;
      this.pos[o + 2] += this.vel[o + 2] * dt;
      const remaining = Math.max(0, this.life[i] / this.maxLife[i]);
      const age = this.maxLife[i] - this.life[i];
      this.alpha[i] = Math.min(1, age / this.fadeIn) * remaining;
      this.sizes[i] = this.baseSize[i] * (1 + grow * (1 - remaining));
    }
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.alpha.needsUpdate = true;
    this.geometry.attributes.psize.needsUpdate = true;
  }
}

/* ------------------------------------------------------------------------ */
/* Rider rig                                                                */
/* ------------------------------------------------------------------------ */

/**
 * A stylised, articulated figure (~1.8 units tall) facing +Z. Every joint is a
 * Group at its pivot, so poses are plain Euler angles:
 *   hip/shoulder .x < 0 swings the limb forward, knee .x > 0 bends back,
 *   elbow .x < 0 bends forward, spine .x > 0 leans forward,
 *   shoulder/hip .z swings the limb out to its own side (sign per side).
 */
export function createRider({
  shirt = BRAND.teal,
  pants = 0x2a3140,
  shoes = 0xf3efe6,
  skin = 0xd9a27e,
  hair = 0x2b1d14,
  helmet = null,
  goggles = false,
  backpack = false,
  eyes = "open"
} = {}) {
  const m = {
    shirt: mat(shirt, { roughness: 0.85 }),
    pants: mat(pants, { roughness: 0.9 }),
    shoes: mat(shoes, { roughness: 0.6 }),
    skin: mat(skin, { roughness: 0.6 }),
    hair: mat(hair, { roughness: 0.9 }),
    helmet: helmet !== null ? mat(helmet, { roughness: 0.35, metalness: 0.1 }) : null,
    visor: mat(0x1a2230, { roughness: 0.1, metalness: 0.6 })
  };

  const capsule = (r, len, material, offsetY) => {
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 10), material);
    mesh.position.y = offsetY;
    mesh.castShadow = true;
    return mesh;
  };
  const joint = (parent, x, y, z) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };

  const group = new THREE.Group();
  const root = joint(group, 0, 0.95, 0); // hips

  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 10), m.pants);
  pelvis.scale.set(1.15, 0.75, 0.85);
  pelvis.castShadow = true;
  root.add(pelvis);

  const spine = joint(root, 0, 0.05, 0);
  const torso = capsule(0.16, 0.3, m.shirt, 0.27);
  torso.scale.set(1.15, 1, 0.78);
  spine.add(torso);
  if (backpack) {
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.14), mat(0x24303f));
    pack.position.set(0, 0.3, -0.18);
    pack.castShadow = true;
    spine.add(pack);
  }

  const neck = joint(spine, 0, 0.53, 0);
  neck.add(capsule(0.05, 0.06, m.skin, 0.04));
  const head = joint(neck, 0, 0.12, 0);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.115, 18, 14), m.skin);
  skull.scale.set(0.92, 1.05, 1);
  skull.position.y = 0.08;
  skull.castShadow = true;
  head.add(skull);
  // Face: eyes (open or closed), brows and a nose so figures read as people.
  const faceMat = mat(0x1c1714, { roughness: 0.5 });
  const browMat = m.hair;
  [-1, 1].forEach((s) => {
    const eye = eyes === "closed"
      ? new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.006, 0.01), faceMat)
      : new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), faceMat);
    eye.position.set(s * 0.042, 0.092, 0.104);
    head.add(eye);
    if (!m.helmet) {
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.009, 0.012), browMat);
      brow.position.set(s * 0.044, 0.125, 0.104);
      brow.rotation.z = s * -0.12;
      head.add(brow);
    }
  });
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.019, 10, 8), mat(new THREE.Color(skin).multiplyScalar(0.88), { roughness: 0.6 }));
  nose.scale.set(0.8, 1, 1.1);
  nose.position.set(0, 0.066, 0.114);
  head.add(nose);

  if (m.helmet) {
    // Open-face shell: full coverage at the back and sides, the face left clear.
    const back = new THREE.Mesh(new THREE.SphereGeometry(0.14, 18, 12, Math.PI / 2 + 0.95, Math.PI * 2 - 1.9, 0, Math.PI * 0.6), m.helmet);
    back.position.y = 0.09;
    back.castShadow = true;
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.142, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.34), m.helmet);
    crown.position.y = 0.09;
    crown.castShadow = true;
    head.add(back, crown);
    if (goggles) {
      const g = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.06), m.visor);
      g.position.set(0, 0.1, 0.1);
      head.add(g);
    }
  } else {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.122, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), m.hair);
    cap.position.y = 0.1;
    cap.rotation.x = -0.25;
    head.add(cap);
  }

  const limbs = {};
  [["L", 1], ["R", -1]].forEach(([side, s]) => {
    const shoulder = joint(spine, s * 0.21, 0.46, 0);
    shoulder.add(capsule(0.068, 0.19, m.shirt, -0.13));
    const elbow = joint(shoulder, 0, -0.29, 0);
    elbow.add(capsule(0.056, 0.18, m.skin, -0.12));
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), m.skin);
    hand.position.y = -0.27;
    elbow.add(hand);

    const hip = joint(root, s * 0.1, -0.04, 0);
    hip.add(capsule(0.092, 0.25, m.pants, -0.2));
    const knee = joint(hip, 0, -0.42, 0);
    knee.add(capsule(0.072, 0.27, m.pants, -0.2));
    const ankle = joint(knee, 0, -0.42, 0);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 0.28), m.shoes);
    foot.position.set(0, -0.04, 0.06);
    foot.castShadow = true;
    ankle.add(foot);

    limbs[`shoulder${side}`] = shoulder;
    limbs[`elbow${side}`] = elbow;
    limbs[`hip${side}`] = hip;
    limbs[`knee${side}`] = knee;
    limbs[`ankle${side}`] = ankle;
  });

  const joints = { root, spine, neck, head, ...limbs };

  return {
    group,
    joints,
    materials: m,
    /** pose: { jointName: [x, y, z] } — missing joints keep their rotation. */
    apply(pose) {
      Object.keys(pose).forEach((name) => {
        const j = joints[name];
        const r = pose[name];
        if (j && r) {
          j.rotation.set(r[0] || 0, r[1] || 0, r[2] || 0);
        }
      });
    }
  };
}

/** Linear blend of two poses (joint-wise Euler lerp — fine for these ranges). */
export function mixPose(a, b, t, out = {}) {
  Object.keys(a).forEach((k) => {
    const pa = a[k];
    const pb = b[k] || pa;
    out[k] = [lerp(pa[0] || 0, pb[0] || 0, t), lerp(pa[1] || 0, pb[1] || 0, t), lerp(pa[2] || 0, pb[2] || 0, t)];
  });
  return out;
}

/* ------------------------------------------------------------------------ */
/* Endless track: chunks spawned ahead of the rider, retired behind          */
/* ------------------------------------------------------------------------ */

export class ChunkTrack {
  constructor(parent, length, build, { ahead = 5, behind = 1 } = {}) {
    this.parent = parent;
    this.length = length;
    this.build = build;
    this.ahead = ahead;
    this.behind = behind;
    this.chunks = new Map();
  }

  update(z) {
    const current = Math.floor(z / this.length);
    for (let i = current - this.behind; i <= current + this.ahead; i += 1) {
      if (!this.chunks.has(i)) {
        const obj = this.build(i, i * this.length, (i + 1) * this.length);
        this.parent.add(obj);
        this.chunks.set(i, obj);
      }
    }
    this.chunks.forEach((obj, i) => {
      if (i < current - this.behind || i > current + this.ahead) {
        this.parent.remove(obj);
        (obj.userData.disposables || []).forEach((d) => d.dispose());
        this.chunks.delete(i);
      }
    });
  }
}

/** Builds a vertex-coloured ground strip for a chunk from height/colour callbacks. */
export function buildGroundChunk({ z0, z1, xMin, xMax, segX, segZ, height, color, material }) {
  const geo = new THREE.PlaneGeometry(xMax - xMin, z1 - z0, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  geo.translate((xMin + xMax) / 2, 0, (z0 + z1) / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    pos.setY(i, height(pos.getX(i), pos.getZ(i)));
  }
  geo.computeVertexNormals();
  const flat = geo.toNonIndexed();
  geo.dispose();
  const p = flat.attributes.position;
  const colors = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i += 3) {
    const cx = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3;
    const cy = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
    const cz = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
    color(cx, cy, cz, c);
    for (let v = 0; v < 3; v += 1) {
      colors[(i + v) * 3] = c.r;
      colors[(i + v) * 3 + 1] = c.g;
      colors[(i + v) * 3 + 2] = c.b;
    }
  }
  flat.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(flat, material);
  mesh.receiveShadow = true;
  return mesh;
}

/** Places instances of a shared geometry; returns the InstancedMesh. */
export function instances(geometry, material, transforms, { castShadow = true, receiveShadow = false } = {}) {
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, transforms.length));
  const dummy = new THREE.Object3D();
  transforms.forEach((t, i) => {
    dummy.position.copy(t.position);
    dummy.rotation.copy(t.rotation || new THREE.Euler());
    if (typeof t.scale === "number") {
      dummy.scale.setScalar(t.scale);
    } else {
      dummy.scale.copy(t.scale || new THREE.Vector3(1, 1, 1));
    }
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    if (t.color !== undefined) {
      mesh.setColorAt(i, t.color instanceof THREE.Color ? t.color : new THREE.Color(t.color));
    }
  });
  mesh.count = transforms.length;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  return mesh;
}

/** A directional "sun" with a shadow frustum that can be re-centred on a target. */
export function makeSun(color, intensity, extent = 30, mapSize = 2048) {
  const sun = new THREE.DirectionalLight(color, intensity);
  sun.castShadow = true;
  sun.shadow.mapSize.set(mapSize, mapSize);
  Object.assign(sun.shadow.camera, { near: 1, far: 260, left: -extent, right: extent, top: extent, bottom: -extent });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  return {
    light: sun,
    /** Keep the light at a fixed direction relative to a moving focus point. */
    follow(target, direction, distance = 120) {
      sun.target.position.copy(target);
      sun.position.copy(target).addScaledVector(direction, distance);
      sun.target.updateMatrixWorld();
    }
  };
}

/**
 * Merge several geometries into one non-indexed geometry with baked vertex
 * colours, so a multi-coloured prop can be drawn as a single instanced mesh.
 * parts: [{ geometry, color, matrix? }]
 */
export function mergeColored(parts) {
  const positions = [];
  const normals = [];
  const colors = [];
  const c = new THREE.Color();
  parts.forEach(({ geometry, color, matrix }) => {
    let g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    if (matrix) {
      g.applyMatrix4(matrix);
    }
    if (!g.attributes.normal) {
      g.computeVertexNormals();
    }
    c.set(color);
    const p = g.attributes.position;
    const n = g.attributes.normal;
    for (let i = 0; i < p.count; i += 1) {
      positions.push(p.getX(i), p.getY(i), p.getZ(i));
      normals.push(n.getX(i), n.getY(i), n.getZ(i));
      colors.push(c.r, c.g, c.b);
    }
    g.dispose();
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  out.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  return out;
}

/** Compose a transform matrix from position / euler / scale shorthands. */
export function mtx(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz)
  );
}

/** A low-poly pine: trunk + three stacked cones (optionally snow-capped). */
export function pineGeometry({ foliage = 0x2f5a3a, trunk = 0x5a3f2b, snow = null } = {}) {
  const parts = [{ geometry: new THREE.CylinderGeometry(0.12, 0.18, 1.4, 6), color: trunk, matrix: mtx(0, 0.7, 0) }];
  [[1.5, 2.2, 1.9], [1.15, 1.9, 3.0], [0.75, 1.6, 4.0]].forEach(([r, h, y], i) => {
    parts.push({ geometry: new THREE.ConeGeometry(r, h, 7), color: foliage, matrix: mtx(0, y, 0, 0, i * 0.4, 0) });
    if (snow !== null) {
      parts.push({ geometry: new THREE.ConeGeometry(r * 0.62, h * 0.42, 7), color: snow, matrix: mtx(0, y + h * 0.3, 0, 0, i * 0.4, 0) });
    }
  });
  return mergeColored(parts);
}
