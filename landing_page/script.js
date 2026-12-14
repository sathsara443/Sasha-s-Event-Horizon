import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const CFG = {
  fov: 50,
  r: 14,
  el: 0.13,
  diskTemp: 5600,
  maxSteps: 280
};

function blackbodyLUT(n = 256, T0 = 1000, T1 = 40000) {
  const g = (x, mu, s1, s2) => {
    const t = (x - mu) / (x < mu ? s1 : s2);
    return Math.exp(-0.5 * t * t);
  };
  const xb = l => 1.056 * g(l, 599.8, 37.9, 31.0) + 0.362 * g(l, 442.0, 16.0, 26.7) - 0.065 * g(l, 501.1, 20.4, 26.2);
  const yb = l => 0.821 * g(l, 568.8, 46.9, 40.5) + 0.286 * g(l, 530.9, 16.3, 31.1);
  const zb = l => 1.217 * g(l, 437.0, 11.8, 36.0) + 0.681 * g(l, 459.0, 26.0, 13.8);

  const data = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const T = T0 * Math.pow(T1 / T0, i / (n - 1));
    let X = 0, Y = 0, Z = 0;
    for (let l = 380; l <= 780; l += 5) {
      const m = l * 1e-9;
      const B = 1 / (m ** 5 * (Math.exp(1.4388e-2 / (m * T)) - 1));
      X += B * xb(l);
      Y += B * yb(l);
      Z += B * zb(l);
    }
    const r = Math.max(0, 3.2406 * X - 1.5372 * Y - 0.4986 * Z);
    const gg = Math.max(0, -0.9689 * X + 1.8758 * Y + 0.0415 * Z);
    const b = Math.max(0, 0.0557 * X - 0.2040 * Y + 1.0570 * Z);
    const mx = Math.max(r, gg, b) || 1;
    data.set([(r / mx) * 255, (gg / mx) * 255, (b / mx) * 255, 255], i * 4);
  }

  const tex = new THREE.DataTexture(data, n, 1, THREE.RGBAFormat);
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

const fragmentShader = /* glsl */`
  precision highp float;

  uniform vec2 uRes;
  uniform float uTime;
  uniform vec3 uCam, uRight, uUp, uFwd;
  uniform float uTanHalf, uRcam, uMaxSteps;
  uniform float uDisk, uAccretion, uTmax;
  uniform sampler2D uBB;

  vec4 permute4(vec4 x) {
    return mod(((x * 34.0) + 1.0) * x, 289.0);
  }

  float snoise(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod(i, 289.0);
    vec4 p = permute4(
      permute4(permute4(i.z + vec4(0.0, i1.z, i2.z, 1.0))
      + i.y + vec4(0.0, i1.y, i2.y, 1.0))
      + i.x + vec4(0.0, i1.x, i2.x, 1.0)
    );
    vec3 ns = (1.0 / 7.0) * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 nr = 1.79284291400159 - 0.85373472095314 * vec4(
      dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)
    );
    p0 *= nr.x; p1 *= nr.y; p2 *= nr.z; p3 *= nr.w;
    vec4 m = max(0.6 - vec4(
      dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)
    ), 0.0);
    m = m * m;
    return 42.0 * dot(m * m, vec4(
      dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)
    ));
  }

  float fbm(vec3 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * snoise(p);
      p = p * 2.03 + 11.7;
      a *= 0.5;
    }
    return v;
  }

  float hash13(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.zyx + 31.32);
    return fract((p.x + p.y) * p.z);
  }

  vec3 hash33(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.xxy + p.yxx) * p.zyx);
  }

  vec3 blackbody(float T) {
    float u = (log(clamp(T, 1000.0, 40000.0)) - 6.9078) / 3.6889;
    return texture2D(uBB, vec2(u, 0.5)).rgb;
  }

  vec3 sky(vec3 d) {
    vec3 c = vec3(0.0);
    for (int L = 0; L < 3; L++) {
      float sc = 64.0 * pow(2.0, float(L));
      vec3 p = d * sc;
      vec3 id = floor(p);
      vec3 f = fract(p) - 0.5;
      float hh = hash13(id + float(L) * 17.0);
      if (hh > 0.9) {
        vec3 o = (hash33(id) - 0.5) * 0.5;
        float dd = length(f - o);
        float mag = pow(hash13(id * 1.7 + 3.1), 7.0) * 9.0 + 0.35;
        c += blackbody(mix(3000.0, 14000.0, pow(hash13(id + 9.1), 1.5)))
          * mag * exp(-dd * dd * 90.0) / (1.0 + float(L) * 1.3);
      }
    }
    vec3 bn = normalize(vec3(0.25, 0.9, -0.35));
    float b = dot(d, bn);
    float band = exp(-b * b * 12.0);
    float n1 = fbm(d * 2.4 + 3.0);
    float n2 = fbm(d * 5.5 - 5.0);
    float dust = smoothstep(0.05, 0.45, fbm(d * 4.0 + 1.3));
    c += band * (
      vec3(0.28, 0.32, 0.6) * max(n1 + 0.45, 0.0) * 0.07 +
      vec3(0.6, 0.3, 0.22) * max(n2, 0.0) * 0.06
    ) * (1.0 - 0.75 * dust);
    return c;
  }

  vec4 diskShade(vec3 hp, vec3 rayDir) {
    float r = length(hp.xz);
    float x = r / 3.0;
    float prof = x > 1.0 ? pow(x, -0.75) * pow(1.0 - inversesqrt(x), 0.25) / 0.488 : 0.0;
    float inner = smoothstep(2.35, 3.05, r);
    float pr = max(prof, 0.3 * inner * (1.0 - step(3.0, r)));
    float edge = smoothstep(14.0, 8.5, r);
    float phi = atan(hp.z, hp.x);
    float om = sqrt(0.5 / (r * r * r));
    float lr = log(r);

    const float P = 24.0;
    float ta = mod(uTime, P);
    float tb = mod(uTime + 0.5 * P, P);
    float wa = 1.0 - abs(2.0 * ta / P - 1.0);
    float sa = phi - om * ta * 3.0;
    float sb = phi - om * tb * 3.0 + 2.1;

    float n = mix(
      fbm(vec3(cos(sb) * 2.2, sin(sb) * 2.2, lr * 7.0 + 13.0)),
      fbm(vec3(cos(sa) * 2.2, sin(sa) * 2.2, lr * 7.0)),
      wa
    );
    float dens = clamp(0.55 + 0.85 * n, 0.0, 1.0);
    float beta = min(sqrt(0.5 / max(r - 1.0, 0.02)), 0.95);
    float gam = inversesqrt(1.0 - beta * beta);
    vec3 ephi = normalize(vec3(-hp.z, 0.0, hp.x));
    float g = sqrt(max(1.0 - 1.0 / r, 0.001) / (1.0 - 1.0 / uRcam)) / (gam * (1.0 - beta * dot(ephi, -rayDir)));
    vec3 bb = blackbody(uTmax * pr * g);
    float L = pow(g, 3.0) * pow(pr, 3.2) * (0.5 + 0.9 * dens) * uAccretion * 0.9;
    float alpha = (0.25 + 0.75 * dens) * inner * edge * 0.92 * uDisk;
    return vec4(bb * L, clamp(alpha, 0.0, 0.95));
  }

  void main() {
    vec2 p = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
    vec3 vel = normalize(uFwd + uTanHalf * (p.x * uRight + p.y * uUp));
    vec3 pos = uCam;
    vec3 Lm = cross(pos, vel);
    float h2 = dot(Lm, Lm);

    vec3 col = vec3(0.0);
    float T = 1.0;
    int state = 0;

    for (int i = 0; i < 400; i++) {
      if (float(i) >= uMaxSteps) break;
      float r2 = dot(pos, pos);
      float r = sqrt(r2);
      float dt = clamp(0.045 * r * sqrt(r), 0.012, 0.16 * r);
      vec3 prev = pos;
      vec3 vh = vel - 0.75 * dt * h2 * pos / (r2 * r2 * r);
      pos += dt * vh;
      float q2 = dot(pos, pos);
      float q = sqrt(q2);
      vel = vh - 0.75 * dt * h2 * pos / (q2 * q2 * q);

      if (q < 1.0) {
        state = 2;
        break;
      }

      if (uDisk > 0.001 && prev.y * pos.y < 0.0) {
        vec3 hp = mix(prev, pos, prev.y / (prev.y - pos.y));
        float rd = length(hp.xz);
        if (rd > 2.3 && rd < 14.5) {
          vec4 d = diskShade(hp, normalize(vel));
          col += T * d.rgb * d.a;
          T *= 1.0 - d.a;
          if (T < 0.02) {
            state = 3;
            break;
          }
        }
      }

      if (q > 48.0 && dot(pos, vel) > 0.0) {
        state = 1;
        break;
      }
    }

    if (state == 1 || (state == 0 && length(pos) > 4.0)) {
      col += T * sky(normalize(vel));
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uRes: { value: new THREE.Vector2(1, 1) }
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec2 uRes;
    varying vec2 vUv;
    float h(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
    }
    void main() {
      vec2 d = vUv - 0.5;
      float l = length(d);
      float ca = 0.0032 * l;
      vec3 c = vec3(
        texture2D(tDiffuse, vUv + d * ca).r,
        texture2D(tDiffuse, vUv).g,
        texture2D(tDiffuse, vUv - d * ca).b
      );
      c *= mix(1.0, smoothstep(0.95, 0.25, l), 0.5);
      c += (h(vUv * uRes + fract(uTime) * 100.0) - 0.5) * 0.03;
      gl_FragColor = vec4(c, 1.0);
    }
  `
};

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.9;
renderer.domElement.className = 'eh-canvas';
document.body.prepend(renderer.domElement);


const tilt = 0.18; // ඇල වෙන්න ඕනේ ප්‍රමාණය (radians)
const UP = new THREE.Vector3(Math.sin(tilt), Math.cos(tilt), 0).normalize();
const pos = new THREE.Vector3();
const fwd = new THREE.Vector3();
const right = new THREE.Vector3();
const up = new THREE.Vector3();

const ce = Math.cos(CFG.el);
pos.set(CFG.r * ce * Math.sin(0), CFG.r * Math.sin(CFG.el), CFG.r * ce * Math.cos(0));
fwd.copy(pos).multiplyScalar(-1).normalize();
right.crossVectors(fwd, UP).normalize();
up.crossVectors(right, fwd);

const uniforms = {
  uRes: { value: new THREE.Vector2(1, 1) },
  uTime: { value: 0 },
  uCam: { value: pos },
  uRight: { value: right },
  uUp: { value: up },
  uFwd: { value: fwd },
  uTanHalf: { value: Math.tan(THREE.MathUtils.degToRad(CFG.fov / 2)) },
  uRcam: { value: CFG.r },
  uMaxSteps: { value: CFG.maxSteps },
  uDisk: { value: 1 },
  uAccretion: { value: 1 },
  uTmax: { value: CFG.diskTemp },
  uBB: { value: blackbodyLUT() }
};

const scene = new THREE.Scene();
const quad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader
  })
);
quad.frustumCulled = false;
scene.add(quad);

const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const composer = new EffectComposer(renderer);
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.6, 0, 1.0);
bloom.compositeMaterial.uniforms.bloomFactors.value = [1.0, 0.6, 0.28, 0.08, 0.0];
const grade = new ShaderPass(GradeShader);

composer.addPass(new RenderPass(scene, cam));
composer.addPass(bloom);
composer.addPass(new OutputPass());
composer.addPass(grade);

const bufSize = new THREE.Vector2();
function resize() {
  const pr = Math.min(window.devicePixelRatio || 1, 1.5);
  const w = innerWidth;
  const h = innerHeight;
  renderer.setPixelRatio(pr);
  renderer.setSize(w, h);
  composer.setPixelRatio(pr);
  composer.setSize(w, h);
  renderer.getDrawingBufferSize(bufSize);
  uniforms.uRes.value.copy(bufSize);
  grade.uniforms.uRes.value.copy(bufSize);
  uniforms.uTanHalf.value = Math.max(
    Math.tan(THREE.MathUtils.degToRad(CFG.fov / 2)),
    Math.tan(THREE.MathUtils.degToRad(28)) / (w / h)
  );
}

resize();
addEventListener('resize', resize);

const startTime = performance.now();
function animate() {
  requestAnimationFrame(animate);
  const t = (performance.now() - startTime) / 1000;
  uniforms.uTime.value = t;
  grade.uniforms.uTime.value = t;
  composer.render();
}
animate();

const bizBtn = document.querySelector('.eh-biz-btn');
if (bizBtn) {
  bizBtn.addEventListener('click', () => {
    bizBtn.classList.remove('is-clicked');
    void bizBtn.offsetWidth; // animation reset
    bizBtn.classList.add('is-clicked');
  });
}

const heroEl = document.querySelector('.hero-typewriter');
  if (heroEl) {
    const fullText = heroEl.dataset.text || 'WELCOME TO MY EVENT HORIZON';
    const textSpan = document.createElement('span');
    const cursorSpan = document.createElement('span');
    cursorSpan.className = 'tw-cursor';

    heroEl.innerHTML = '';
    heroEl.appendChild(textSpan);
    heroEl.appendChild(cursorSpan);

    let idx = 0;
    setTimeout(() => {
      const timer = setInterval(() => {
        textSpan.textContent += fullText[idx];
        idx++;
        if (idx >= fullText.length) {
          clearInterval(timer);
        }
      }, 65);
    }, 600);
  }

class MultiTypewriter {
  constructor(el, { typeSpeed = 85, deleteSpeed = 55, holdDelay = 1200, nextDelay = 300 } = {}) {
    this.el = el;
    this.timerId = null;
    this.intervalId = null;
    this.typeSpeed = typeSpeed;
    this.deleteSpeed = deleteSpeed;
    this.holdDelay = holdDelay;
    this.nextDelay = nextDelay;

    try {
      this.plots = JSON.parse(el.dataset.text || '[]');
    } catch {
      this.plots = [];
    }

    if (!this.plots.length) return;
    this.plotIndex = 0;
    this.charIndex = 0;
    this.typeChar();
  }

  schedule(fn, delay) {
    clearTimeout(this.timerId);
    this.timerId = setTimeout(() => {
      this.timerId = null;
      fn();
    }, delay);
  }

  typeChar() {
    const currentPlot = this.plots[this.plotIndex];
    this.el.textContent = currentPlot.slice(0, this.charIndex + 1);
    this.charIndex++;

    if (this.charIndex < currentPlot.length) {
      this.schedule(() => this.typeChar(), this.typeSpeed);
    } else {
      this.schedule(() => this.deleteChar(), this.holdDelay);
    }
  }

  deleteChar() {
    const currentPlot = this.plots[this.plotIndex];
    this.charIndex--;
    this.el.textContent = currentPlot.slice(0, Math.max(0, this.charIndex));

    if (this.charIndex > 0) {
      this.schedule(() => this.deleteChar(), this.deleteSpeed);
    } else {
      this.plotIndex = (this.plotIndex + 1) % this.plots.length;
      this.schedule(() => this.typeChar(), this.nextDelay);
    }
  }

  reset() {
    clearTimeout(this.timerId);
    this.timerId = null;
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.plotIndex = 0;
    this.charIndex = 0;
    if (this.el) {
      this.el.textContent = '';
    }
  }

  destroy() {
    clearTimeout(this.timerId);
    this.timerId = null;
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }
}

document.querySelectorAll('.anim-type').forEach((el) => {
  new MultiTypewriter(el);
});

import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// --- 1. Endurance 3D Overlay Scene (Transparent over Black Hole) ---
const shipRenderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance'
});
shipRenderer.toneMapping = THREE.ACESFilmicToneMapping;
shipRenderer.toneMappingExposure = 1.08;
shipRenderer.domElement.className = 'ship-canvas';
document.body.appendChild(shipRenderer.domElement);

const shipScene = new THREE.Scene();
const shipCamera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 100);
shipCamera.position.set(0, 0.35, 7.5);

shipScene.add(new THREE.AmbientLight(0xdbe8ff, 0.95));

const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.5);
keyLight.position.set(5, 6, 6);
shipScene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x6ea8ff, 1.35);
rimLight.position.set(-6, -3, -4);
shipScene.add(rimLight);

const shipRoot = new THREE.Group();
shipScene.add(shipRoot);

let enduranceModel = null;
let baseShipScale = 1;

function loadEnduranceShip(url = './endurance_spaceship.glb') {
  const loader = new GLTFLoader();
  loader.load(
    url,
    (gltf) => {
      shipRoot.clear();
      enduranceModel = gltf.scene;

      // Model එකේ size එක auto-normalize කරලා මැදට ගන්නවා
      const box = new THREE.Box3().setFromObject(enduranceModel);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      enduranceModel.position.sub(center);

      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      baseShipScale = 2.5 / maxDim;
      shipRoot.scale.setScalar(baseShipScale);

      // Endurance එකට පොඩි angle එකක්
      enduranceModel.rotation.set(0.22, 0.35, 0);

      shipRoot.add(enduranceModel);
    },
    undefined,
    (err) => {
      console.error('Failed to load endurance_spaceship.glb:', err);
    }
  );
}

loadEnduranceShip('./endurance_spaceship.glb');

// --- 2. Desktop Mouse Sensitivity ---
const pointerNorm = { x: 0, y: 0 };
const isDesktopPointer = () =>
  window.innerWidth > 1024 && window.matchMedia('(pointer: fine)').matches;

addEventListener('pointermove', (e) => {
  if (!isDesktopPointer()) return;
  pointerNorm.x = (e.clientX / innerWidth) * 2 - 1;
  pointerNorm.y = -((e.clientY / innerHeight) * 2 - 1);
});

// --- 3. Black Hole Pull Transition ---
const warpState = {
  active: false,
  startTime: 0,
  duration: 1350,
  targetUrl: '',
  startScale: 1
};

function getBlackHolePullTarget() {
  const bhY = window.innerWidth <= 600 ? -2.75 : window.innerWidth <= 1024 ? -2.35 : -1.75;
  return new THREE.Vector3(0, bhY, -1.5);
}

// Tablet / Mobile වලදී යානාව පොඩි කරලා පහළට ගන්න helper values
function getResponsiveShipConfig() {
  if (window.innerWidth <= 600) {
    return {
      scaleFactor: 1, // Mobile: ටිකක් පොඩියි
      offsetY: -1.15    // Mobile: ටිකක් පහළට
    };
  }
  if (window.innerWidth <= 1024) {
    return {
      scaleFactor: 1.25, // Tablet: මධ්‍යස්ථව ටිකක් පොඩියි
      offsetY: -0.75     // Tablet: ටිකක් පහළට
    };
  }
  return {
    scaleFactor: 1.50,      // Desktop: original size
    offsetY: -0.75           // Desktop: original center Y
  };
}

function triggerBlackHoleWarp(targetUrl) {
  if (warpState.active || !targetUrl) return;
  warpState.active = true;
  warpState.startTime = performance.now();
  warpState.targetUrl = targetUrl;
  warpState.startScale = shipRoot.scale.x || baseShipScale;
}

document.querySelectorAll('.role-zone').forEach((btn) => {
  btn.addEventListener('click', () => {
    triggerBlackHoleWarp(btn.dataset.target);
  });
});

// --- 4. Resize Sync ---
function resizeShip() {
  const pr = Math.min(window.devicePixelRatio || 1, 1.5);
  shipRenderer.setPixelRatio(pr);
  shipRenderer.setSize(innerWidth, innerHeight);
  shipCamera.aspect = innerWidth / innerHeight;
  shipCamera.updateProjectionMatrix();
}
resizeShip();
addEventListener('resize', resizeShip);

// --- 5. Ship Animation Loop ---
const shipStart = performance.now();
let lastShipTime = shipStart;
const fadeEl = document.getElementById('ehWarpFade');
let fadeTriggered = false;

function animateShip(now) {
  requestAnimationFrame(animateShip);
  const currentTime = typeof now === 'number' ? now : performance.now();
  const dt = Math.min((currentTime - lastShipTime) / 1000, 0.05);
  const frameFactor = dt * 60;
  lastShipTime = currentTime;

  const elapsed = (currentTime - shipStart) / 1000;

  // Endurance ring එකේ සියුම් spin එක
  if (enduranceModel && !warpState.active) {
    enduranceModel.rotation.z += 0.0025 * frameFactor;
  }

  if (!warpState.active) {
    const respCfg = getResponsiveShipConfig();
    const targetScale = baseShipScale * respCfg.scaleFactor;

    shipRoot.scale.x = THREE.MathUtils.lerp(shipRoot.scale.x, targetScale, 0.12);
    shipRoot.scale.y = THREE.MathUtils.lerp(shipRoot.scale.y, targetScale, 0.12);
    shipRoot.scale.z = THREE.MathUtils.lerp(shipRoot.scale.z, targetScale, 0.12);

    const baseY = Math.sin(elapsed * 1.6) * 0.14 + respCfg.offsetY;
    const baseX = Math.cos(elapsed * 1.1) * 0.1;

    if (isDesktopPointer()) {
      const targetYaw = pointerNorm.x * 0.65;
      const targetPitch = -pointerNorm.y * 0.45;
      const targetRoll = -pointerNorm.x * 0.25;

      shipRoot.position.x = THREE.MathUtils.lerp(shipRoot.position.x, baseX + pointerNorm.x * 0.45, 0.06);
      shipRoot.position.y = THREE.MathUtils.lerp(shipRoot.position.y, baseY + pointerNorm.y * 0.3, 0.06);
      shipRoot.rotation.y = THREE.MathUtils.lerp(shipRoot.rotation.y, targetYaw, 0.07);
      shipRoot.rotation.x = THREE.MathUtils.lerp(shipRoot.rotation.x, targetPitch, 0.07);
      shipRoot.rotation.z = THREE.MathUtils.lerp(shipRoot.rotation.z, targetRoll, 0.07);
    } else {
      shipRoot.position.x = THREE.MathUtils.lerp(shipRoot.position.x, baseX, 0.08);
      shipRoot.position.y = THREE.MathUtils.lerp(shipRoot.position.y, baseY, 0.08);
      shipRoot.rotation.y = THREE.MathUtils.lerp(shipRoot.rotation.y, Math.sin(elapsed * 0.8) * 0.2, 0.05);
      shipRoot.rotation.x = THREE.MathUtils.lerp(shipRoot.rotation.x, 0.05, 0.05);
      shipRoot.rotation.z = THREE.MathUtils.lerp(shipRoot.rotation.z, 0, 0.05);
    }
  } else {
    const progress = Math.min((currentTime - warpState.startTime) / warpState.duration, 1);
    const bhTarget = getBlackHolePullTarget();

    if (progress < 0.35) {
      // දෙදරීම (Shake) - 60Hz/120Hz වලදී එකම විදියට
      const shakeAmt = 0.09 * (progress / 0.35) * frameFactor;
      shipRoot.position.x += (Math.random() - 0.5) * shakeAmt;
      shipRoot.position.y += (Math.random() - 0.5) * shakeAmt;
      shipRoot.rotation.z += (Math.random() - 0.5) * shakeAmt * 1.4;
    } else {
      // Black hole එක ඇතුළට ඇදී යාම + Spin + Shrink
      const pullT = (progress - 0.35) / 0.65;
      const easeIn = pullT * pullT * pullT;

      const pullStep = Math.min((0.14 + easeIn * 0.35) * frameFactor, 0.75);
      shipRoot.position.lerp(bhTarget, pullStep);

      shipRoot.rotation.z += (0.12 + easeIn * 0.35) * frameFactor;
      shipRoot.rotation.x += 0.06 * frameFactor;

      const nextScale = Math.max(0.001, warpState.startScale * (1 - easeIn * 0.98));
      shipRoot.scale.setScalar(nextScale);

      if (pullT > 0.78 && !fadeTriggered) {
        fadeTriggered = true;
        if (fadeEl) fadeEl.classList.add('is-active');
      }
    }

    if (progress >= 1) {
      window.location.href = warpState.targetUrl;
      return;
    }
  }

  shipRenderer.render(shipScene, shipCamera);
}

requestAnimationFrame(animateShip);