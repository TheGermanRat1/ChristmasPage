import * as THREE from './vendor/three.module.js';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const COLORS = {
  fir: 0x1f5a40,
  firDark: 0x174632,
  firLight: 0x2f6a50,
  trunk: 0x5a3a22,
  snow: 0xf2f5f3,
  candle: 0xf0b94d,
  berry: 0xb8243c,
  frost: 0x9ec4d3,
  plum: 0x5b2a4e,
  warm: 0xffd99a,
};

/* ============================================================
   3D-Weihnachtsbaum
   ============================================================ */

function initTree() {
  const host = document.getElementById('tree');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch (err) {
    host.innerHTML = '<div class="tree-fallback" aria-hidden="true">🎄</div>';
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  const lookAt = new THREE.Vector3(0, 3.0, 0);

  /* --- Licht --- */
  scene.add(new THREE.HemisphereLight(0x9ec4d3, 0x0c1d2a, 1.1));
  const moon = new THREE.DirectionalLight(0xcfe3ff, 1.6);
  moon.position.set(-4, 9, 6);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  moon.shadow.camera.left = -5;
  moon.shadow.camera.right = 5;
  moon.shadow.camera.top = 8;
  moon.shadow.camera.bottom = -2;
  moon.shadow.radius = 4;
  moon.shadow.bias = -0.0015;
  scene.add(moon);
  const warmInside = new THREE.PointLight(COLORS.warm, 18, 7, 1.6);
  warmInside.position.set(0, 2.4, 0.8);
  scene.add(warmInside);
  const fill = new THREE.PointLight(0xffc27a, 10, 9, 1.8);
  fill.position.set(2.5, 1.5, 4);
  scene.add(fill);

  /* --- Glow-Textur für Lichter und Stern --- */
  const glowTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,240,200,1)');
    grad.addColorStop(0.25, 'rgba(255,205,120,0.55)');
    grad.addColorStop(1, 'rgba(255,180,80,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();

  /* --- Boden aus Schnee, weich ausgeblendet --- */
  const groundTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.45, 'rgba(255,255,255,0.9)');
    grad.addColorStop(0.8, 'rgba(255,255,255,0.25)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(4.4, 64),
    new THREE.MeshStandardMaterial({ color: 0xe9f0f3, roughness: 1, map: groundTex, transparent: true, depthWrite: false })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  /* --- Baum --- */
  const tree = new THREE.Group();
  scene.add(tree);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.38, 1.1, 10),
    new THREE.MeshStandardMaterial({ color: COLORS.trunk, roughness: 0.9 })
  );
  trunk.position.y = 0.55;
  trunk.castShadow = true;
  tree.add(trunk);

  const tiers = [];
  const tierCount = 6;
  const hash = (x, y, z) => {
    const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
    return s - Math.floor(s);
  };
  for (let i = 0; i < tierCount; i++) {
    const R = 2.35 - i * 0.37;
    const h = 1.65 - i * 0.07;
    const y0 = 0.85 + i * 0.74;
    const geo = new THREE.ConeGeometry(R, h, 15, 3);
    const pos = geo.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const x = pos.getX(v), y = pos.getY(v), z = pos.getZ(v);
      const r = Math.hypot(x, z);
      if (r < 0.01) continue;
      const k = Math.round(x * 100), m = Math.round(y * 100), n = Math.round(z * 100);
      const jitter = (hash(k, m, n) - 0.5) * 0.22 * (r / R + 0.3);
      const droop = y < -h / 2 + 0.01 ? -(hash(n, k, m) * 0.16) : 0;
      pos.setXYZ(v, x * (1 + jitter), y + droop, z * (1 + jitter));
    }
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      color: i % 2 ? COLORS.fir : COLORS.firDark,
      roughness: 0.82,
      flatShading: true,
    });
    const cone = new THREE.Mesh(geo, mat);
    cone.position.y = y0 + h / 2;
    cone.castShadow = true;
    cone.receiveShadow = true;
    tree.add(cone);
    tiers.push({ mesh: cone, R, h, y0 });
  }
  const treeTop = tiers[tierCount - 1].y0 + tiers[tierCount - 1].h;

  // Radius der Baumoberfläche in einer bestimmten Höhe
  const surfaceRadius = (y) => {
    let r = 0;
    for (const t of tiers) {
      if (y >= t.y0 && y <= t.y0 + t.h) r = Math.max(r, t.R * (1 - (y - t.y0) / t.h));
    }
    return r;
  };

  /* --- Lichterkette --- */
  const lights = [];
  const bulbGeo = new THREE.SphereGeometry(0.05, 10, 8);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe2a8 });
  const lightCount = 150;
  const turns = 7.5;
  for (let i = 0; i < lightCount; i++) {
    const t = i / (lightCount - 1);
    const y = 1.0 + t * (treeTop - 1.35);
    const a = t * turns * Math.PI * 2;
    const r = surfaceRadius(y) * 0.93 + 0.06;
    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex,
      color: i % 9 === 0 ? 0xffb3a0 : 0xffd99a,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
    }));
    sprite.scale.setScalar(0.5);
    sprite.position.copy(bulb.position);
    tree.add(bulb, sprite);
    lights.push({ bulb, sprite, phase: Math.random() * Math.PI * 2, speed: 1.2 + Math.random() * 2.2, t });
  }

  /* --- Kugeln --- */
  const ornamentColors = [COLORS.berry, COLORS.candle, COLORS.frost, COLORS.berry, COLORS.snow];
  const ornaments = [];
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  for (let i = 0; i < 38; i++) {
    const tier = tiers[Math.floor(rand() * (tierCount - 0.6))];
    const y = tier.y0 + 0.08 + rand() * tier.h * 0.45;
    const a = rand() * Math.PI * 2;
    const r = surfaceRadius(y) * 0.95 + 0.05;
    const size = 0.1 + rand() * 0.07;
    const color = ornamentColors[i % ornamentColors.length];
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(size, 20, 14),
      new THREE.MeshStandardMaterial({
        color,
        metalness: color === COLORS.snow ? 0.1 : 0.55,
        roughness: color === COLORS.snow ? 0.5 : 0.22,
        emissive: color,
        emissiveIntensity: 0.12,
      })
    );
    ball.position.set(Math.cos(a) * r, y - size * 0.6, Math.sin(a) * r);
    ball.castShadow = true;
    tree.add(ball);
    ornaments.push(ball);
  }

  /* --- Stern --- */
  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? 0.19 : 0.45;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
    if (i === 0) starShape.moveTo(x, y); else starShape.lineTo(x, y);
  }
  starShape.closePath();
  const starGeo = new THREE.ExtrudeGeometry(starShape, {
    depth: 0.1, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 2,
  });
  starGeo.center();
  const star = new THREE.Mesh(starGeo, new THREE.MeshStandardMaterial({
    color: COLORS.candle, emissive: 0xf0a92d, emissiveIntensity: 0.9, metalness: 0.4, roughness: 0.3,
  }));
  const starPivot = new THREE.Group();
  starPivot.position.y = treeTop + 0.3;
  starPivot.add(star);
  const starGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: 0xffd27a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
  }));
  starGlow.scale.setScalar(2.4);
  starPivot.add(starGlow);
  const starLight = new THREE.PointLight(0xffd27a, 6, 4, 2);
  starPivot.add(starLight);
  tree.add(starPivot);

  /* --- Kleine Geschenke unter dem Baum, links und rechts geteilt --- */
  const presents = new THREE.Group();
  scene.add(presents);
  const presentSpecs = [
    // links
    { x: -1.75, z: 1.15, w: 0.75, h: 0.55, d: 0.7, c: COLORS.berry, r: COLORS.candle, rot: 0.35 },
    { x: -2.55, z: 0.25, w: 0.5, h: 0.42, d: 0.5, c: COLORS.frost, r: COLORS.berry, rot: -0.3 },
    { x: -1.25, z: 2.0, w: 0.42, h: 0.34, d: 0.42, c: COLORS.candle, r: COLORS.berry, rot: 0.8 },
    { x: -2.2, z: 1.55, w: 0.35, h: 0.6, d: 0.35, c: COLORS.plum, r: COLORS.snow, rot: 0.1 },
    // rechts
    { x: 1.8, z: 1.1, w: 0.8, h: 0.5, d: 0.65, c: COLORS.firLight, r: COLORS.snow, rot: -0.4 },
    { x: 2.6, z: 0.15, w: 0.48, h: 0.48, d: 0.48, c: COLORS.snow, r: COLORS.berry, rot: 0.25 },
    { x: 1.3, z: 2.0, w: 0.4, h: 0.3, d: 0.5, c: COLORS.berry, r: COLORS.snow, rot: -0.9 },
    { x: 2.3, z: 1.75, w: 0.36, h: 0.36, d: 0.36, c: COLORS.candle, r: COLORS.fir, rot: 0.5 },
  ];
  presentSpecs.forEach((p, i) => {
    const g = new THREE.Group();
    const boxMat = new THREE.MeshStandardMaterial({ color: p.c, roughness: 0.6 });
    const ribMat = new THREE.MeshStandardMaterial({ color: p.r, roughness: 0.35, metalness: 0.2 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(p.w, p.h, p.d), boxMat);
    box.castShadow = box.receiveShadow = true;
    const rib1 = new THREE.Mesh(new THREE.BoxGeometry(p.w + 0.012, p.h + 0.012, p.d * 0.16), ribMat);
    const rib2 = new THREE.Mesh(new THREE.BoxGeometry(p.w * 0.16, p.h + 0.012, p.d + 0.012), ribMat);
    g.add(box, rib1, rib2);
    const loopGeo = new THREE.TorusGeometry(Math.min(p.w, p.d) * 0.16, 0.025, 8, 20);
    [-1, 1].forEach((s) => {
      const loop = new THREE.Mesh(loopGeo, ribMat);
      loop.position.set(s * Math.min(p.w, p.d) * 0.13, p.h / 2 + 0.06, 0);
      loop.rotation.set(0, 0, s * 0.6);
      g.add(loop);
    });
    g.position.set(p.x, p.h / 2, p.z);
    g.rotation.y = p.rot;
    g.userData.delay = 1.1 + i * 0.07;
    presents.add(g);
  });

  /* --- Größe & Kamera --- */
  let lastW = 0, lastH = 0;
  const resize = () => {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h || (w === lastW && h === lastH)) return;
    lastW = w;
    lastH = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Kamera so weit zurück, dass der Baum samt Geschenken ins Bild passt
    const fitH = 8.3 / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    const fitW = 7.2 / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
    const dist = Math.max(fitH, fitW);
    camera.position.set(0, 3.4, dist);
    camera.lookAt(lookAt);
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(host);
  resize();

  /* --- Drehen per Ziehen --- */
  let rotY = 0.4;
  let vel = 0;
  let dragging = false;
  let lastX = 0;
  const autoSpeed = reduceMotion ? 0 : 0.18;
  const canvas = renderer.domElement;
  canvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    lastX = e.clientX;
    vel = 0;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    rotY += dx * 0.008;
    vel = dx * 0.008 * 60;
  });
  const endDrag = () => { dragging = false; };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  /* --- Einstiegsanimation --- */
  const easeOutBack = (x) => {
    const c1 = 1.5, c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  };
  const clamp01 = (x) => Math.min(1, Math.max(0, x));
  const start = performance.now();
  const introDur = reduceMotion ? 0 : 1;

  let lastFrame = performance.now();
  const tick = (now = performance.now()) => {
    const dt = Math.min((now - lastFrame) / 1000, 0.05);
    lastFrame = now;
    const time = (performance.now() - start) / 1000;
    const intro = introDur ? time : 99;

    // Baum wächst Etage für Etage
    tiers.forEach((t, i) => {
      const k = easeOutBack(clamp01((intro - i * 0.12) / 0.7));
      t.mesh.scale.set(k, clamp01((intro - i * 0.12) / 0.5) || 0.0001, k);
    });
    trunk.scale.y = clamp01(intro / 0.4) || 0.0001;

    // Stern fällt hinein und dreht sich
    const sk = clamp01((intro - 0.9) / 0.9);
    starPivot.position.y = treeTop + 0.3 + (1 - easeOutBack(sk)) * 2.5;
    starPivot.scale.setScalar(Math.max(0.0001, sk));
    star.rotation.y = time * 0.9 + (1 - sk) * 6;
    const pulse = 0.85 + Math.sin(time * 2.2) * 0.15;
    starGlow.material.opacity = pulse;
    starGlow.scale.setScalar(2.2 + Math.sin(time * 2.2) * 0.25);

    // Lichter gehen von unten nach oben an und funkeln
    lights.forEach((l) => {
      const on = clamp01((intro - 1.0 - l.t * 1.2) / 0.25);
      const tw = reduceMotion ? 0.85 : 0.55 + 0.45 * Math.sin(time * l.speed + l.phase);
      l.sprite.material.opacity = on * tw;
      l.sprite.scale.setScalar(0.32 + 0.22 * tw);
      l.bulb.visible = on > 0.05;
    });
    ornaments.forEach((o, i) => {
      o.scale.setScalar(Math.max(0.0001, easeOutBack(clamp01((intro - 0.5 - (i % 12) * 0.05) / 0.5))));
    });
    presents.children.forEach((g) => {
      g.scale.setScalar(Math.max(0.0001, easeOutBack(clamp01((intro - g.userData.delay) / 0.45))));
    });

    // Drehung mit Schwung
    if (!dragging) {
      vel *= Math.pow(0.04, dt);
      rotY += (vel + autoSpeed) * dt;
    }
    tree.rotation.y = rotY;

    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/* ============================================================
   Schneefall
   ============================================================ */

function initSnow() {
  const canvas = document.getElementById('snow');
  const ctx = canvas.getContext('2d');
  let w = 0, h = 0, flakes = [];
  const dpr = Math.min(window.devicePixelRatio, 2);

  const make = (randomY) => ({
    x: Math.random() * w,
    y: randomY ? Math.random() * h : -10,
    r: 0.6 + Math.pow(Math.random(), 2.2) * 2.6,
    vy: 18 + Math.random() * 38,
    sway: Math.random() * Math.PI * 2,
    swaySpeed: 0.4 + Math.random() * 0.9,
    alpha: 0.35 + Math.random() * 0.55,
  });

  const resize = () => {
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.round((w * h) / (reduceMotion ? 14000 : 7000));
    flakes = Array.from({ length: count }, () => make(true));
    if (reduceMotion) draw(0);
  };

  const draw = (dt) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#fff';
    for (const f of flakes) {
      if (dt) {
        f.sway += f.swaySpeed * dt;
        f.y += f.vy * dt * (0.6 + f.r / 4);
        f.x += Math.sin(f.sway) * 14 * dt;
        if (f.y > h + 10) Object.assign(f, make(false));
      }
      ctx.globalAlpha = f.alpha;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  window.addEventListener('resize', resize);
  resize();
  if (reduceMotion) return;

  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    draw(dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

/* ============================================================
   Konfetti beim Auspacken
   ============================================================ */

const confetti = (() => {
  const canvas = document.getElementById('confetti');
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio, 2);
  let parts = [];
  let running = false;

  const resize = () => {
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  window.addEventListener('resize', resize);
  resize();

  const starPath = (r) => {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 ? r * 0.45 : r;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
  };

  const loop = (now) => {
    const dt = 1 / 60;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    parts = parts.filter((p) => p.life > 0);
    for (const p of parts) {
      p.vy += 900 * dt;
      p.vx *= 0.985;
      p.vy *= 0.985;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      p.life -= dt;
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.life / 0.6);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.shape === 'star') {
        starPath(p.size);
        ctx.fill();
      } else {
        ctx.scale(1, Math.cos(p.rot * 3));
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      }
      ctx.restore();
    }
    if (parts.length) requestAnimationFrame(loop);
    else running = false;
  };

  return (x, y, palette) => {
    if (reduceMotion) return;
    for (let i = 0; i < 110; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 0.95;
      const speed = 380 + Math.random() * 620;
      parts.push({
        x, y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 14,
        size: 6 + Math.random() * 8,
        color: palette[i % palette.length],
        shape: Math.random() < 0.28 ? 'star' : 'paper',
        life: 2 + Math.random() * 1.4,
      });
    }
    if (!running) {
      running = true;
      requestAnimationFrame(loop);
    }
  };
})();

/* ============================================================
   Geschenke öffnen
   ============================================================ */

function initGifts() {
  const gifts = document.querySelectorAll('.gift');
  const lede = document.getElementById('lede');
  const opened = new Set();
  const palettes = {
    theater: ['#f0b94d', '#b8243c', '#f2f5f3', '#ffd99a'],
    kraftklub: ['#f2f5f3', '#b8243c', '#f0b94d', '#000000', '#9ec4d3'],
  };
  const names = { theater: 'Theatergutschein', kraftklub: 'Kraftklub-Konzertkarten' };

  const showDialog = (dlg) => {
    if (dlg.open) return;
    dlg.classList.remove('is-closing');
    dlg.showModal();
  };

  const closeDialog = (dlg) => {
    if (!dlg.open || dlg.classList.contains('is-closing')) return;
    if (reduceMotion) { dlg.close(); return; }
    dlg.classList.add('is-closing');
    dlg.addEventListener('animationend', () => {
      dlg.classList.remove('is-closing');
      dlg.close();
    }, { once: true });
  };

  document.querySelectorAll('dialog.reveal').forEach((dlg) => {
    dlg.querySelector('[data-close]').addEventListener('click', () => closeDialog(dlg));
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); closeDialog(dlg); });
    dlg.addEventListener('click', (e) => { if (e.target === dlg) closeDialog(dlg); });
    dlg.addEventListener('close', () => {
      if (opened.size === 2) {
        lede.textContent = 'Alles ausgepackt. Frohe Weihnachten und ganz viel Freude damit!';
        lede.classList.add('is-done');
      }
    });
  });

  gifts.forEach((btn) => {
    const id = btn.dataset.gift;
    const dlg = document.getElementById(`dlg-${id}`);
    const hint = btn.parentElement.querySelector('.gift-hint');
    const side = btn.closest('.gift-slot--left') ? 'Linkes' : 'Rechtes';

    btn.addEventListener('click', () => {
      if (btn.classList.contains('is-open')) { showDialog(dlg); return; }
      if (btn.classList.contains('is-shaking')) return;

      btn.classList.add('is-shaking');
      const shakeTime = reduceMotion ? 0 : 600;
      setTimeout(() => {
        btn.classList.remove('is-shaking');
        btn.classList.add('is-open');
        const r = btn.getBoundingClientRect();
        confetti(r.left + r.width / 2, r.top + r.height * 0.42, palettes[id]);
      }, shakeTime);
      setTimeout(() => showDialog(dlg), reduceMotion ? 0 : 1500);

      opened.add(id);
      btn.setAttribute('aria-label', `${side} Geschenk: ${names[id]} nochmal ansehen`);
      hint.textContent = 'Nochmal ansehen';
    });
  });
}

initSnow();
initTree();
initGifts();
