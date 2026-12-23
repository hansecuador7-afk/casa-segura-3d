import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import {
  ZONES,
  SCENARIO_BY_ID,
  HOUSE_HEIGHT as H,
  CUT_HEIGHT,
} from './config.js';

const STATE_COLORS = {
  normal: '#22c55e',
  alerta: '#f59e0b',
  alarma: '#ef4444',
  fallo: '#708090',
};

const easeInOutCubic = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

// ---------------------------------------------------------------- utilidades
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shade(hex, pct) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v + 255 * pct)));
  return `rgb(${f((n >> 16) & 255)}, ${f((n >> 8) & 255)}, ${f(n & 255)})`;
}

function makeWoodCanvas() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d');
  const rnd = mulberry32(11);
  const rows = 6;
  const rh = 512 / rows;
  const tones = ['#bd8d5f', '#b48457', '#c29366', '#ae7e51', '#b98a5e', '#c19063'];
  for (let r = 0; r < rows; r++) {
    const y = r * rh;
    g.fillStyle = tones[r % tones.length];
    g.fillRect(0, y, 512, rh);
    // variación suave dentro de la tabla
    const grad = g.createLinearGradient(0, y, 0, y + rh);
    grad.addColorStop(0, 'rgba(255,240,220,0.10)');
    grad.addColorStop(0.45, 'rgba(255,255,255,0)');
    grad.addColorStop(1, 'rgba(40,20,5,0.12)');
    g.fillStyle = grad;
    g.fillRect(0, y, 512, rh);
    // veta
    for (let k = 0; k < 26; k++) {
      g.strokeStyle = `rgba(70, 40, 18, ${0.04 + rnd() * 0.07})`;
      g.lineWidth = 0.7 + rnd() * 1.4;
      const yy = y + 6 + rnd() * (rh - 12);
      const x0 = rnd() * 512;
      const len = 60 + rnd() * 220;
      g.beginPath();
      g.moveTo(x0, yy);
      g.bezierCurveTo(x0 + len * 0.3, yy + (rnd() - 0.5) * 5, x0 + len * 0.7, yy + (rnd() - 0.5) * 5, x0 + len, yy);
      g.stroke();
    }
    // juntas verticales
    g.fillStyle = 'rgba(62, 38, 20, 0.5)';
    const j1 = 40 + rnd() * 420;
    g.fillRect(j1, y, 2.2, rh);
    if (rnd() > 0.35) g.fillRect((j1 + 256) % 512, y, 2.2, rh);
    // separación entre tablas
    g.fillStyle = 'rgba(50, 30, 14, 0.55)';
    g.fillRect(0, y, 512, 2.2);
    g.fillStyle = 'rgba(255, 240, 220, 0.14)';
    g.fillRect(0, y + 2.2, 512, 1.4);
  }
  return c;
}

function makeTileCanvas(base, grout, n, seed = 7) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d');
  const rnd = mulberry32(seed);
  g.fillStyle = grout;
  g.fillRect(0, 0, 512, 512);
  const s = 512 / n;
  const gap = Math.max(2, 5 - n * 0.4);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const v = (rnd() - 0.5) * 0.055;
      g.fillStyle = shade(base, v);
      g.fillRect(i * s + gap / 2, j * s + gap / 2, s - gap, s - gap);
      const grad = g.createLinearGradient(i * s, j * s, (i + 1) * s, (j + 1) * s);
      grad.addColorStop(0, 'rgba(255,255,255,0.10)');
      grad.addColorStop(0.5, 'rgba(255,255,255,0)');
      grad.addColorStop(1, 'rgba(0,0,0,0.07)');
      g.fillStyle = grad;
      g.fillRect(i * s + gap / 2, j * s + gap / 2, s - gap, s - gap);
      // motas muy suaves
      for (let k = 0; k < 8; k++) {
        g.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '60,50,40'}, ${0.02 + rnd() * 0.035})`;
        const r = 1 + rnd() * 3;
        g.beginPath();
        g.arc(i * s + gap + rnd() * (s - gap * 2), j * s + gap + rnd() * (s - gap * 2), r, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  return c;
}

function makeSoftDotTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.72)');
  grad.addColorStop(0.7, 'rgba(255,255,255,0.22)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------------------------------------------------------------- escena
export class HouseScene {
  constructor(host, { onSelectZone } = {}) {
    this.host = host;
    this.onSelectZone = onSelectZone;
    this.selectedZone = null;
    this.hoveredZone = null;
    this.cut = true;
    this.wallParts = [];
    this.cutHiddens = [];
    this.zoneRt = new Map();
    this.pickMeshes = [];
    this.camTween = null;
    this._labelT = -1;
    this._currentView = 'iso';
    this._compact = false;
    this._raycaster = new THREE.Raycaster();
    this._pointer = new THREE.Vector2();
    this._softTex = makeSoftDotTexture();

    this._initRenderer();
    this._initScene();
    this._initMaterials();
    this._buildHouse();
    this._initDevices();
    this._initInput();

    this._onResize();
    this._ro = new ResizeObserver(() => this._onResize());
    this._ro.observe(host);

    this.setWallMode('cut');
    this.setView('iso', true);
  }

  // ------------------------------------------------------------ render/base
  _initRenderer() {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer = renderer;
    this.host.appendChild(renderer.domElement);

    const labelRenderer = new CSS2DRenderer();
    labelRenderer.domElement.className = 'label-layer';
    this.host.appendChild(labelRenderer.domElement);
    this.labelRenderer = labelRenderer;
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(36, 1, 0.1, 220);
    this.camera.position.set(13.2, 14.2, 16.8);

    const controls = new OrbitControls(this.camera, this.renderer.domElement);
    controls.target.set(0, 0.35, 0.4);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.rotateSpeed = 0.72;
    controls.zoomSpeed = 0.85;
    controls.panSpeed = 0.7;
    controls.minDistance = 10;
    controls.maxDistance = 34;
    controls.minPolarAngle = 0.05;
    controls.maxPolarAngle = Math.PI * 0.47;
    controls.addEventListener('start', () => {
      this.camTween = null;
    });
    controls.update();
    this.controls = controls;

    this.scene.add(new THREE.HemisphereLight(0xd4e4ff, 0x3a2b1e, 0.95));

    const sun = new THREE.DirectionalLight(0xfff0dc, 2.45);
    sun.position.set(10, 18, 9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -11;
    sun.shadow.camera.right = 11;
    sun.shadow.camera.top = 11;
    sun.shadow.camera.bottom = -11;
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 48;
    sun.shadow.bias = -0.0003;
    sun.shadow.normalBias = 0.03;
    this.scene.add(sun);
    this.scene.add(sun.target);
    this.sun = sun;

    const fill = new THREE.DirectionalLight(0x9dc2ff, 0.55);
    fill.position.set(-12, 9, -8);
    this.scene.add(fill);

    this.house = new THREE.Group();
    this.scene.add(this.house);

    this.flameLight = new THREE.PointLight(0xff7b2e, 0, 8, 2);
    this.scene.add(this.flameLight);
  }

  _initMaterials() {
    const std = (color, roughness = 0.85, extra = {}) =>
      new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, ...extra });

    this.mats = {
      wallExt: std(0xe9e2d6, 0.93),
      wallInt: std(0xf4f0e8, 0.95),
      frame: std(0x6f4d36, 0.72),
      frameDark: std(0x353c46, 0.6),
      windowFrame: std(0x2f3742, 0.55, { metalness: 0.35 }),
      glass: new THREE.MeshStandardMaterial({
        color: 0x8fb8dc,
        roughness: 0.12,
        metalness: 0.35,
        emissive: 0x24486c,
        emissiveIntensity: 0.5,
      }),
      glassFrost: new THREE.MeshStandardMaterial({
        color: 0xb9d1de,
        roughness: 0.55,
        metalness: 0.05,
        emissive: 0x38566a,
        emissiveIntensity: 0.3,
      }),
      glassPanel: new THREE.MeshStandardMaterial({
        color: 0xcfe6f2,
        roughness: 0.06,
        metalness: 0.1,
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
      plinth: std(0x14233c, 0.72, { metalness: 0.18 }),
      step: std(0x1c3050, 0.8),
      door: std(0x2f4f4a, 0.55),
      brass: std(0xc9a35c, 0.35, { metalness: 0.8 }),
      white: std(0xf2f0ea, 0.7),
      plastic: std(0xeef1f4, 0.45),
      plasticDark: std(0xc3ccd6, 0.5),
      walnut: std(0x7c5638, 0.62),
      oak: std(0xa5764b, 0.62),
      woodDark: std(0x5f4330, 0.68),
      sofa: std(0x5d7d72, 0.95),
      sofaLight: std(0x6e9084, 0.95),
      cushionA: std(0xd9a05b, 0.95),
      cushionB: std(0xe8dcc9, 0.95),
      rugCream: std(0xe7ddcd, 1),
      rugTerracotta: std(0xb86443, 1),
      rugBlueBorder: std(0x33495c, 1),
      rugBlue: std(0x6f8a9d, 1),
      rugCircle: std(0xa9bcc4, 1),
      rugCircleInner: std(0xe2d8c9, 1),
      bedFrame: std(0x876246, 0.66),
      mattress: std(0xf1ede4, 0.95),
      duvetBlue: std(0x8aa4b6, 0.95),
      duvetGreen: std(0x8ba283, 0.95),
      throwAmber: std(0xd8a25c, 0.95),
      pillow: std(0xf7f4ee, 0.95),
      cabWhite: std(0xedf0ee, 0.6),
      counter: std(0xd7d2c7, 0.45),
      cooktop: std(0x0f141b, 0.22, { metalness: 0.4 }),
      burner: std(0x2b3440, 0.35, { metalness: 0.6 }),
      steel: std(0xb9c1c9, 0.28, { metalness: 0.85 }),
      darkSteel: std(0x3b444e, 0.3, { metalness: 0.7 }),
      fridge: std(0xcfd6dc, 0.34, { metalness: 0.55 }),
      tv: std(0x0b111b, 0.2, { metalness: 0.3, emissive: 0x12283f, emissiveIntensity: 0.55 }),
      ceramic: std(0xf4f4f0, 0.35),
      ceramicDark: std(0x2e3a42, 0.4),
      mirror: new THREE.MeshStandardMaterial({
        color: 0x7d9db5,
        roughness: 0.05,
        metalness: 0.9,
        emissive: 0x2a4a61,
        emissiveIntensity: 0.4,
      }),
      towel: std(0xd7e1e5, 0.98),
      lampWarm: new THREE.MeshStandardMaterial({
        color: 0xf6e2be,
        roughness: 0.8,
        emissive: 0xffbe70,
        emissiveIntensity: 0.9,
      }),
      plantGreen: std(0x4d7753, 0.9, { flatShading: true }),
      plantGreen2: std(0x628f66, 0.9, { flatShading: true }),
      pot: std(0xcabfae, 0.85),
      potTerracotta: std(0xb46a48, 0.85),
      artA: std(0xc9825a, 0.9),
      artB: std(0x7f9aa0, 0.9),
      artC: std(0xd9c3a3, 0.9),
      paper: std(0xe9e2d3, 0.95),
      bookA: std(0x2f4858, 0.85),
      bookB: std(0xa9563f, 0.85),
      bookC: std(0x3f6b5e, 0.85),
      bookD: std(0xd4b06a, 0.85),
      bush: std(0x2f5a45, 0.95, { flatShading: true }),
      fruitOrange: std(0xe08b3c, 0.7),
      fruitGreen: std(0x93b25f, 0.7),
      fruitRed: std(0xc94f45, 0.7),
    };
  }

  // ------------------------------------------------------------ helpers
  addBox(parent, w, h, d, x, yBase, z, mat, opts = {}) {
    const { rotY = 0, rotX = 0, rotZ = 0, cast = true, receive = true } = opts;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, yBase + h / 2, z);
    mesh.rotation.set(rotX, rotY, rotZ);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    parent.add(mesh);
    return mesh;
  }

  addCyl(parent, rTop, rBottom, h, x, yBase, z, mat, opts = {}) {
    const { segments = 24, rotX = 0, rotZ = 0, rotY = 0, cast = true, receive = true, open = false } = opts;
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, segments, 1, open), mat);
    mesh.position.set(x, yBase + h / 2, z);
    mesh.rotation.set(rotX, rotY, rotZ);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    parent.add(mesh);
    return mesh;
  }

  addPoly(parent, radius, detail, x, yCenter, z, mat, rot = [0, 0, 0]) {
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(radius, detail), mat);
    mesh.position.set(x, yCenter, z);
    mesh.rotation.set(rot[0], rot[1], rot[2]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  addFloorPlane(w, d, x, z, y, mat) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    this.house.add(mesh);
    return mesh;
  }

  registerCut(mesh, y0, y1) {
    this.wallParts.push({ mesh, y0, y1 });
  }

  // ------------------------------------------------------------ muros
  addWall({ axis, fixed, from, to, thickness, height = H, mat, gaps = [] }) {
    const pieces = [];
    let cursor = from;
    const sorted = [...gaps].sort((a, b) => a.a - b.a);
    for (const g of sorted) {
      if (g.a > cursor) pieces.push([cursor, g.a, 0, height]);
      if (g.top < height) pieces.push([g.a, g.b, g.top, height]);
      cursor = g.b;
    }
    if (cursor < to) pieces.push([cursor, to, 0, height]);

    for (const [a, b, py0, y1] of pieces) {
      if (b - a < 0.004 || y1 - py0 < 0.004) continue;
      // Los tramos que nacen del suelo se prolongan 2 cm para embutirse en el zócalo.
      const y0 = py0 === 0 ? -0.02 : py0;
      const len = b - a;
      const h = y1 - y0;
      const mid = (a + b) / 2;
      const geo = axis === 'x' ? new THREE.BoxGeometry(len, h, thickness) : new THREE.BoxGeometry(thickness, h, len);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(axis === 'x' ? mid : fixed, (y0 + y1) / 2, axis === 'x' ? fixed : mid);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.house.add(mesh);
      this.registerCut(mesh, y0, y1);
    }
  }

  addDoorFrame(axis, fixed, a, b, top, wallT, mat = this.mats.frame) {
    const depth = wallT + 0.035;
    const jw = 0.06;
    const mkJamb = (pos) => {
      const m =
        axis === 'x'
          ? new THREE.Mesh(new THREE.BoxGeometry(jw, top + 0.02, depth), mat)
          : new THREE.Mesh(new THREE.BoxGeometry(depth, top + 0.02, jw), mat);
      m.position.set(axis === 'x' ? pos : fixed, top / 2 - 0.01, axis === 'x' ? fixed : pos);
      m.castShadow = true;
      m.receiveShadow = true;
      this.house.add(m);
      this.registerCut(m, -0.02, top);
    };
    mkJamb(a + jw / 2);
    mkJamb(b - jw / 2);
    const head =
      axis === 'x'
        ? new THREE.Mesh(new THREE.BoxGeometry(b - a, 0.085, depth + 0.02), mat)
        : new THREE.Mesh(new THREE.BoxGeometry(depth + 0.02, 0.085, b - a), mat);
    head.position.set(axis === 'x' ? (a + b) / 2 : fixed, top + 0.0425, axis === 'x' ? fixed : (a + b) / 2);
    head.castShadow = true;
    this.house.add(head);
    this.registerCut(head, top, top + 0.085);
  }

  addWindow(face, along, width, opts = {}) {
    const { bottom = 1.07, height = 1.25, frosted = false } = opts;
    const yc = bottom + height / 2;
    const g = new THREE.Group();
    const frameMat = this.mats.windowFrame;
    const glassMat = frosted ? this.mats.glassFrost : this.mats.glass;

    this.addBox(g, width + 0.14, height + 0.14, 0.09, 0, -height / 2 - 0.07, 0, frameMat, { cast: false });
    this.addBox(g, width, height, 0.035, 0, -height / 2, 0.045, glassMat, { cast: false });
    this.addBox(g, 0.05, height, 0.055, 0, -height / 2, 0.06, frameMat, { cast: false });
    this.addBox(g, width, 0.045, 0.055, 0, -0.0225, 0.06, frameMat, { cast: false });
    this.addBox(g, width + 0.24, 0.07, 0.2, 0, -height / 2 - 0.14, 0.05, frameMat, { cast: false });

    g.position.set(along, yc, 0);
    let px = 0;
    let pz = 0;
    let ry = 0;
    if (face === 'front') {
      px = along;
      pz = 4.5 + 0.105;
    } else if (face === 'back') {
      px = along;
      pz = -4.5 - 0.105;
      ry = Math.PI;
    } else if (face === 'right') {
      px = 6 + 0.105;
      pz = along;
      ry = Math.PI / 2;
    } else if (face === 'left') {
      px = -6 - 0.105;
      pz = along;
      ry = -Math.PI / 2;
    }
    g.position.set(px, yc, pz);
    g.rotation.y = ry;
    this.house.add(g);
    this.cutHiddens.push(g);
  }

  // ------------------------------------------------------------ casa
  _buildHouse() {
    const M = this.mats;
    const aniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());

    // Suelo de estudio: sombra + rejilla sutil sobre fondo degradado (CSS)
    const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: 0.34 }));
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -0.262;
    shadowPlane.receiveShadow = true;
    this.scene.add(shadowPlane);

    const grid = new THREE.GridHelper(60, 60, 0x2a4266, 0x182a45);
    grid.position.y = -0.258;
    grid.material.transparent = true;
    grid.material.opacity = 0.42;
    grid.material.depthWrite = false;
    this.scene.add(grid);

    // Zócalo / plataforma de exhibición (su cara superior queda 1,5 cm por debajo de los pisos)
    this.addBox(this.scene, 13.0, 0.245, 10.0, 0, -0.26, 0, M.plinth, { receive: true });
    const trim = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(13.0, 0.245, 10.0)),
      new THREE.LineBasicMaterial({ color: 0x3d5a85, transparent: true, opacity: 0.55 })
    );
    trim.position.set(0, -0.1375, 0);
    this.scene.add(trim);

    // ---------------- pisos con textura
    const woodCanvas = makeWoodCanvas();
    const tileKitchen = makeTileCanvas('#ddd6c9', '#b6ab99', 4, 3);
    const tileBath = makeTileCanvas('#cbdbe1', '#96abb4', 5, 9);

    const floorSpec = {
      sala: { canvas: woodCanvas, color: 0xffffff, tile: null, wood: true },
      cocina: { canvas: tileKitchen, color: 0xffffff, tile: 1.8 },
      pasillo: { canvas: woodCanvas, color: 0xf4ebe1, wood: true },
      dorm1: { canvas: woodCanvas, color: 0xf1e5d8, wood: true },
      dorm2: { canvas: woodCanvas, color: 0xf6e9db, wood: true },
      bano: { canvas: tileBath, color: 0xffffff, tile: 1.55 },
    };

    for (const z of ZONES) {
      const spec = floorSpec[z.id];
      const { x1, x2, z1, z2 } = z.bounds;
      const w = x2 - x1;
      const d = z2 - z1;
      const cx = (x1 + x2) / 2;
      const cz = (z1 + z2) / 2;
      const tex = new THREE.CanvasTexture(spec.canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = aniso;
      if (spec.wood) tex.repeat.set(w / 2.2, d / 0.9);
      else tex.repeat.set(w / spec.tile, d / spec.tile);
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        color: spec.color,
        roughness: spec.wood ? 0.72 : 0.5,
      });
      const floor = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), mat);
      floor.position.set(cx, -0.04, cz);
      floor.receiveShadow = true;
      floor.userData.zoneId = z.id;
      this.house.add(floor);
      this.pickMeshes.push(floor);
      z._floorMat = mat;
    }

    // ---------------- muros exteriores e interiores
    const EXT = 0.18;
    const INT = 0.1;
    const mainDoor = { a: -0.85, b: 0.25, top: 2.12 };
    const arch = { a: 1.5, b: 3.5, top: 2.34 };
    const galleryDoor = { a: -0.75, b: 0.25, top: 2.1 };
    const dorm1Door = { a: -2.65, b: -1.75, top: 2.08 };
    const dorm2Door = { a: -3.7, b: -2.8, top: 2.08 };
    const bathDoor = { a: -1.25, b: -0.45, top: 2.06 };

    this.addWall({ axis: 'x', fixed: 4.5, from: -6.09, to: 6.09, thickness: EXT, mat: M.wallExt, gaps: [mainDoor] });
    this.addWall({ axis: 'x', fixed: -4.5, from: -6.09, to: 6.09, thickness: EXT, mat: M.wallExt });
    this.addWall({ axis: 'z', fixed: -6, from: -4.5, to: 4.5, thickness: EXT, mat: M.wallExt });
    this.addWall({ axis: 'z', fixed: 6, from: -4.5, to: 4.5, thickness: EXT, mat: M.wallExt });

    this.addWall({ axis: 'z', fixed: 1, from: 0, to: 4.5, thickness: INT, mat: M.wallInt, gaps: [arch] });
    this.addWall({ axis: 'x', fixed: 0, from: -6, to: 6, thickness: INT, mat: M.wallInt, gaps: [galleryDoor] });
    this.addWall({ axis: 'z', fixed: -1, from: -4.5, to: 0, thickness: INT, mat: M.wallInt, gaps: [dorm1Door] });
    this.addWall({
      axis: 'z',
      fixed: 1.5,
      from: -4.5,
      to: 0,
      thickness: INT,
      mat: M.wallInt,
      gaps: [dorm2Door, bathDoor],
    });
    this.addWall({ axis: 'x', fixed: -2, from: 1.45, to: 6, thickness: INT, mat: M.wallInt });

    // marcos de puertas
    this.addDoorFrame('x', 4.5, mainDoor.a, mainDoor.b, mainDoor.top, EXT, M.frameDark);
    this.addDoorFrame('x', 0, galleryDoor.a, galleryDoor.b, galleryDoor.top, INT, M.frame);
    this.addDoorFrame('z', -1, dorm1Door.a, dorm1Door.b, dorm1Door.top, INT, M.frame);
    this.addDoorFrame('z', 1.5, dorm2Door.a, dorm2Door.b, dorm2Door.top, INT, M.frame);
    this.addDoorFrame('z', 1.5, bathDoor.a, bathDoor.b, bathDoor.top, INT, M.frame);

    // puerta principal cerrada (visible solo con paredes completas)
    const mainDoorGroup = new THREE.Group();
    this.addBox(mainDoorGroup, 0.96, 2.06, 0.07, -0.3, -0.02, 4.5, M.door);
    this.addBox(mainDoorGroup, 0.72, 0.76, 0.02, -0.3, 1.13, 4.54, M.door, { cast: false });
    this.addBox(mainDoorGroup, 0.72, 0.64, 0.02, -0.3, 0.3, 4.54, M.door, { cast: false });
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), M.brass);
    knob.position.set(-0.69, 1.05, 4.57);
    knob.castShadow = true;
    mainDoorGroup.add(knob);
    this.house.add(mainDoorGroup);
    this.cutHiddens.push(mainDoorGroup);

    // puerta cortafuego del dormitorio 2: se muestra cerrada en el escenario de confinamiento
    const doorCloseGroup = new THREE.Group();
    const closeLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.0, 0.78), M.door);
    closeLeaf.position.set(1.5, 0.98, -3.25);
    closeLeaf.castShadow = true;
    closeLeaf.receiveShadow = true;
    doorCloseGroup.add(closeLeaf);
    const dh1 = new THREE.Mesh(new THREE.SphereGeometry(0.032, 14, 10), M.brass);
    dh1.position.set(1.452, 1.0, -2.94);
    const dh2 = dh1.clone();
    dh2.position.x = 1.548;
    doorCloseGroup.add(dh1, dh2);
    doorCloseGroup.visible = false;
    this.house.add(doorCloseGroup);
    this.closeDoor = { group: doorCloseGroup, leaf: closeLeaf, handles: [dh1, dh2] };

    // ventanas
    this.addWindow('front', -4.75, 1.2);
    this.addWindow('front', -1.85, 1.2);
    this.addWindow('front', 3.9, 1.4);
    this.addWindow('back', -3.5, 1.6);
    this.addWindow('back', 2.7, 1.05);
    this.addWindow('right', 1.9, 1.2);
    this.addWindow('right', -0.35, 0.62, { bottom: 1.35, height: 0.8, frosted: true });
    this.addWindow('left', -0.9, 1.0);

    // ---------------- exterior: escalón, sendero y arbustos
    this.addBox(this.house, 1.5, 0.14, 0.72, -0.3, -0.26, 5.36, M.step);
    for (const zz of [6.08, 6.78, 7.48]) {
      this.addBox(this.house, 1.25, 0.04, 0.56, -0.3, -0.26, zz, M.step, { cast: false });
    }
    for (const [bx, bz, r] of [
      [-5.65, 5.42, 0.4],
      [5.65, 5.42, 0.36],
      [-5.65, -5.4, 0.36],
      [5.65, -5.4, 0.4],
      [5.0, 5.46, 0.24],
    ]) {
      this.addPoly(this.house, r, 1, bx, -0.26 + r * 0.78, bz, M.bush, [0.2, bx, 0.1]);
    }

    this._furnitureSala();
    this._furnitureCocina();
    this._furniturePasillo();
    this._furnitureDorm1();
    this._furnitureDorm2();
    this._furnitureBano();
  }

  // ------------------------------------------------------------ mobiliario
  _furnitureSala() {
    const M = this.mats;
    const h = this.house;

    // alfombra
    this.addFloorPlane(2.86, 3.5, -4.0, 2.3, 0.011, M.rugCream);
    this.addFloorPlane(2.66, 3.3, -4.0, 2.3, 0.013, M.rugTerracotta);
    this.addFloorPlane(2.1, 2.74, -4.0, 2.3, 0.015, M.rugTerracotta);

    // sofá (mira hacia la pared izquierda)
    const sofa = new THREE.Group();
    sofa.position.set(-3.2, 0, 2.3);
    sofa.rotation.y = -Math.PI / 2;
    this.addBox(sofa, 2.3, 0.26, 0.94, 0, 0.08, 0.02, M.sofa);
    this.addBox(sofa, 2.3, 0.56, 0.2, 0, 0.34, -0.38, M.sofa);
    for (const cx of [-0.73, 0, 0.73]) {
      this.addBox(sofa, 0.68, 0.16, 0.64, cx, 0.34, 0.13, M.sofaLight);
      this.addBox(sofa, 0.68, 0.4, 0.13, cx, 0.56, -0.25, M.sofaLight);
    }
    for (const cx of [-1.12, 1.12]) {
      this.addBox(sofa, 0.2, 0.44, 0.94, cx, 0.08, 0.02, M.sofa);
    }
    this.addBox(sofa, 0.36, 0.36, 0.12, -0.66, 0.58, -0.07, M.cushionA, { rotX: -0.14, rotZ: 0.12 });
    this.addBox(sofa, 0.36, 0.36, 0.12, 0.68, 0.58, -0.07, M.cushionB, { rotX: -0.14, rotZ: -0.12 });
    h.add(sofa);

    // mesa de centro
    this.addBox(h, 0.62, 0.055, 1.08, -4.5, 0.36, 2.3, M.walnut);
    for (const lx of [-4.78, -4.22]) {
      for (const lz of [1.82, 2.78]) this.addBox(h, 0.045, 0.36, 0.045, lx, 0, lz, M.woodDark);
    }
    this.addBox(h, 0.24, 0.035, 0.32, -4.52, 0.415, 2.12, M.bookA, { rotY: 0.25 });
    this.addBox(h, 0.2, 0.03, 0.27, -4.52, 0.45, 2.14, M.bookB, { rotY: 0.12 });
    this.addCyl(h, 0.055, 0.075, 0.2, -4.5, 0.415, 2.62, M.pot);
    this.addPoly(h, 0.1, 0, -4.5, 0.68, 2.62, M.plantGreen2, [0.4, 0.2, 0.1]);

    // mueble de TV y televisor
    this.addBox(h, 0.42, 0.42, 1.8, -5.67, 0.03, 2.3, M.walnut);
    for (const lz of [1.56, 3.04]) this.addBox(h, 0.05, 0.03, 0.05, -5.45, 0, lz, M.woodDark);
    this.addBox(h, 0.055, 0.84, 1.5, -5.84, 0.94, 2.3, M.tv);
    this.addCyl(h, 0.055, 0.075, 0.24, -5.62, 0.45, 1.62, M.pot);
    this.addBox(h, 0.2, 0.035, 0.28, -5.62, 0.45, 2.98, M.bookC, { rotY: -0.1 });
    this.addBox(h, 0.2, 0.03, 0.28, -5.62, 0.485, 2.98, M.bookD, { rotY: 0.06 });

    // planta de interior
    this.addCyl(h, 0.2, 0.155, 0.44, -5.56, 0, 0.5, M.pot, { segments: 20 });
    this.addCyl(h, 0.028, 0.035, 0.62, -5.56, 0.44, 0.5, M.woodDark, { segments: 8 });
    this.addPoly(h, 0.32, 1, -5.56, 1.34, 0.5, M.plantGreen, [0.2, 0.5, 0.1]);
    this.addPoly(h, 0.25, 1, -5.36, 1.14, 0.36, M.plantGreen2, [0.7, 0.2, 0.4]);
    this.addPoly(h, 0.22, 1, -5.74, 1.08, 0.68, M.plantGreen, [0.1, 1.1, 0.2]);
    this.addPoly(h, 0.2, 1, -5.5, 1.62, 0.58, M.plantGreen2, [0.5, 0.1, 0.8]);

    // comedor
    this.addBox(h, 1.42, 0.06, 0.84, -1.55, 0.72, 2.95, M.oak);
    for (const [lx, lz] of [
      [-2.18, 2.6],
      [-2.18, 3.3],
      [-0.92, 2.6],
      [-0.92, 3.3],
    ]) {
      this.addBox(h, 0.06, 0.72, 0.06, lx, 0, lz, M.woodDark);
    }
    // centro de mesa
    this.addCyl(h, 0.15, 0.11, 0.06, -1.55, 0.78, 2.95, M.ceramic, { segments: 24 });
    this.addPoly(h, 0.055, 1, -1.61, 0.885, 2.93, M.fruitOrange);
    this.addPoly(h, 0.05, 1, -1.51, 0.88, 2.99, M.fruitGreen);
    this.addPoly(h, 0.05, 1, -1.47, 0.88, 2.89, M.fruitOrange);

    const chair = (cx, cz, ry) => {
      const g = new THREE.Group();
      g.position.set(cx, 0, cz);
      g.rotation.y = ry;
      this.addBox(g, 0.42, 0.05, 0.42, 0, 0.44, 0, M.oak);
      this.addBox(g, 0.38, 0.035, 0.38, 0, 0.49, 0, M.cushionB);
      this.addBox(g, 0.42, 0.42, 0.045, 0, 0.49, -0.19, M.oak);
      for (const [lx, lz] of [
        [-0.17, -0.17],
        [0.17, -0.17],
        [-0.17, 0.17],
        [0.17, 0.17],
      ]) {
        this.addBox(g, 0.035, 0.44, 0.035, lx, 0, lz, M.woodDark);
      }
      h.add(g);
    };
    chair(-2.0, 2.27, 0);
    chair(-1.1, 2.27, 0);
    chair(-2.0, 3.63, Math.PI);
    chair(-1.1, 3.63, Math.PI);
  }

  _furnitureCocina() {
    const M = this.mats;
    const h = this.house;

    // muebles bajos en L
    this.addBox(h, 4.36, 0.82, 0.58, 3.52, 0.04, 0.39, M.cabWhite);
    this.addBox(h, 4.42, 0.06, 0.64, 3.52, 0.86, 0.4, M.counter);
    this.addBox(h, 0.57, 0.82, 2.1, 5.615, 0.04, 1.75, M.cabWhite);
    this.addBox(h, 0.61, 0.06, 2.14, 5.6, 0.86, 1.75, M.counter);
    this.addBox(h, 4.36, 0.04, 0.05, 3.52, 0, 0.12, M.plasticDark, { cast: false });

    // tiradores
    for (const hx of [1.9, 2.75, 4.35, 5.25]) {
      this.addBox(h, 0.26, 0.025, 0.03, hx, 0.77, 0.69, M.steel, { cast: false });
    }
    for (const hz of [1.05, 1.78, 2.45]) {
      this.addBox(h, 0.03, 0.025, 0.26, 5.32, 0.77, hz, M.steel, { cast: false });
    }

    // horno y vitrocerámica
    this.addBox(h, 0.6, 0.5, 0.02, 3.2, 0.16, 0.685, M.tv, { cast: false });
    this.addBox(h, 0.46, 0.025, 0.03, 3.2, 0.7, 0.705, M.steel, { cast: false });
    this.addBox(h, 0.64, 0.025, 0.48, 3.2, 0.92, 0.42, M.cooktop, { cast: false });
    for (const bx of [3.065, 3.335]) {
      for (const bz of [0.315, 0.525]) {
        this.addCyl(h, 0.078, 0.078, 0.012, bx, 0.945, bz, M.burner, { segments: 22, cast: false });
      }
    }

    // fregadero y grifería
    this.addBox(h, 0.44, 0.02, 0.62, 5.61, 0.92, 1.62, M.steel, { cast: false });
    this.addBox(h, 0.34, 0.022, 0.5, 5.61, 0.925, 1.62, M.darkSteel, { cast: false });
    this.addCyl(h, 0.022, 0.026, 0.3, 5.84, 0.94, 1.5, M.steel, { segments: 14 });
    this.addCyl(h, 0.02, 0.02, 0.24, 5.73, 1.2, 1.5, M.steel, { segments: 14, rotZ: Math.PI / 2 });
    this.addCyl(h, 0.018, 0.018, 0.09, 5.62, 1.12, 1.5, M.steel, { segments: 14 });

    // accesorios de encimera
    this.addCyl(h, 0.13, 0.095, 0.07, 2.35, 0.92, 0.4, M.ceramic, { segments: 24 });
    this.addPoly(h, 0.055, 1, 2.3, 1.02, 0.38, M.fruitOrange);
    this.addPoly(h, 0.052, 1, 2.4, 1.015, 0.42, M.fruitGreen);
    this.addPoly(h, 0.05, 1, 2.36, 1.01, 0.33, M.fruitRed);
    this.addCyl(h, 0.1, 0.115, 0.17, 4.75, 0.92, 0.42, M.steel, { segments: 22 });
    this.addCyl(h, 0.02, 0.02, 0.17, 4.75, 1.09, 0.42, M.darkSteel, { segments: 10 });
    this.addBox(h, 0.3, 0.025, 0.4, 1.62, 0.92, 1.72, M.oak, { rotY: 0.2 });

    // frigorífico
    this.addBox(h, 0.72, 1.92, 0.68, 1.58, 0, 4.03, M.fridge);
    this.addBox(h, 0.02, 0.04, 0.66, 1.95, 1.12, 4.03, M.darkSteel, { cast: false });
    this.addBox(h, 0.035, 0.44, 0.045, 1.955, 1.32, 4.22, M.steel, { cast: false });
    this.addBox(h, 0.035, 0.36, 0.045, 1.955, 0.66, 4.22, M.steel, { cast: false });

    // muebles altos y campana (solo con paredes completas)
    const upper = new THREE.Group();
    this.addBox(upper, 1.25, 0.7, 0.34, 1.98, 1.52, 0.27, M.cabWhite);
    this.addBox(upper, 1.45, 0.7, 0.34, 4.93, 1.52, 0.27, M.cabWhite);
    this.addBox(upper, 0.36, 0.025, 0.03, 1.72, 1.56, 0.455, M.steel, { cast: false });
    this.addBox(upper, 0.36, 0.025, 0.03, 2.24, 1.56, 0.455, M.steel, { cast: false });
    this.addBox(upper, 0.36, 0.025, 0.03, 4.55, 1.56, 0.455, M.steel, { cast: false });
    this.addBox(upper, 0.36, 0.025, 0.03, 5.3, 1.56, 0.455, M.steel, { cast: false });
    // campana extractora
    this.addBox(upper, 0.72, 0.1, 0.5, 3.2, 1.7, 0.32, M.steel);
    this.addBox(upper, 0.26, 0.64, 0.24, 3.2, 1.8, 0.2, M.steel);
    this.addBox(upper, 0.6, 0.02, 0.38, 3.2, 1.69, 0.34, M.darkSteel, { cast: false });
    this.house.add(upper);
    this.cutHiddens.push(upper);
  }

  _furniturePasillo() {
    const M = this.mats;
    const h = this.house;

    // alfombra corrida
    this.addFloorPlane(1.02, 2.75, 0.25, -2.25, 0.011, M.rugBlueBorder);
    this.addFloorPlane(0.76, 2.45, 0.25, -2.25, 0.013, M.rugBlue);

    // consola
    this.addBox(h, 0.26, 0.04, 0.96, -0.82, 0.72, -3.72, M.walnut);
    this.addBox(h, 0.22, 0.03, 0.86, -0.82, 0.22, -3.72, M.walnut);
    for (const [lx, lz] of [
      [-0.92, -4.15],
      [-0.72, -4.15],
      [-0.92, -3.29],
      [-0.72, -3.29],
    ]) {
      this.addBox(h, 0.04, 0.72, 0.04, lx, 0, lz, M.woodDark);
    }
    this.addCyl(h, 0.06, 0.085, 0.26, -0.82, 0.76, -3.98, M.pot, { segments: 20 });
    this.addPoly(h, 0.12, 0, -0.82, 1.08, -3.98, M.plantGreen2, [0.3, 0.4, 0.2]);
    this.addBox(h, 0.18, 0.035, 0.26, -0.82, 0.76, -3.55, M.bookD, { rotY: 0.1 });
    this.addBox(h, 0.18, 0.03, 0.26, -0.82, 0.795, -3.55, M.bookA, { rotY: -0.08 });

    // cuadros (solo con paredes completas)
    const art = new THREE.Group();
    this.addBox(art, 0.035, 0.62, 0.84, 1.435, 1.25, -1.95, M.frameDark, { cast: false });
    this.addBox(art, 0.014, 0.5, 0.72, 1.412, 1.31, -1.95, M.artA, { cast: false });
    this.addBox(art, 0.012, 0.18, 0.5, 1.404, 1.42, -1.95, M.artC, { cast: false });
    this.addBox(art, 0.035, 0.5, 0.66, -0.962, 1.32, -3.72, M.frameDark, { cast: false });
    this.addBox(art, 0.014, 0.4, 0.56, -0.935, 1.37, -3.72, M.artB, { cast: false });
    this.addBox(art, 0.012, 0.16, 0.38, -0.926, 1.49, -3.72, M.paper, { cast: false });
    this.house.add(art);
    this.cutHiddens.push(art);
  }

  _furnitureDorm1() {
    const M = this.mats;
    const h = this.house;

    // alfombra redonda
    const rugOuter = new THREE.Mesh(new THREE.CircleGeometry(1.0, 48), M.rugCircle);
    rugOuter.rotation.x = -Math.PI / 2;
    rugOuter.position.set(-2.45, 0.011, -2.4);
    rugOuter.receiveShadow = true;
    h.add(rugOuter);
    const rugInner = new THREE.Mesh(new THREE.CircleGeometry(0.78, 48), M.rugCircleInner);
    rugInner.rotation.x = -Math.PI / 2;
    rugInner.position.set(-2.45, 0.013, -2.4);
    rugInner.receiveShadow = true;
    h.add(rugInner);

    // cama
    this.addBox(h, 2.05, 0.26, 1.7, -4.72, 0.06, -2.85, M.bedFrame);
    this.addBox(h, 0.1, 0.98, 1.74, -5.71, 0, -2.85, M.woodDark);
    this.addBox(h, 1.95, 0.22, 1.62, -4.7, 0.32, -2.85, M.mattress);
    this.addBox(h, 0.5, 0.13, 0.6, -5.36, 0.53, -3.24, M.pillow, { rotY: 0.03 });
    this.addBox(h, 0.5, 0.13, 0.6, -5.36, 0.53, -2.46, M.pillow, { rotY: -0.04 });
    this.addBox(h, 1.28, 0.09, 1.68, -4.24, 0.52, -2.85, M.duvetBlue);
    this.addBox(h, 0.42, 0.1, 1.7, -3.8, 0.535, -2.85, M.throwAmber);

    // mesitas de noche y lámparas
    for (const nz of [-1.72, -3.98]) {
      this.addBox(h, 0.42, 0.46, 0.42, -5.67, 0, nz, M.walnut);
      this.addBox(h, 0.34, 0.1, 0.02, -5.67, 0.25, nz + (nz > -2.85 ? 0.215 : -0.215), M.woodDark, { cast: false });
      this.addCyl(h, 0.05, 0.065, 0.16, -5.67, 0.46, nz, M.woodDark, { segments: 16 });
      this.addCyl(h, 0.085, 0.125, 0.17, -5.67, 0.6, nz, M.lampWarm, { segments: 22, cast: false });
    }

    // armario
    this.addBox(h, 1.7, 2.05, 0.55, -4.42, 0, -0.39, M.oak);
    this.addBox(h, 0.8, 1.94, 0.025, -4.85, 0.06, -0.675, M.walnut, { cast: false });
    this.addBox(h, 0.8, 1.94, 0.025, -3.99, 0.06, -0.675, M.walnut, { cast: false });
    this.addBox(h, 0.03, 0.36, 0.035, -4.5, 0.92, -0.7, M.steel, { cast: false });
    this.addBox(h, 0.03, 0.36, 0.035, -4.34, 0.92, -0.7, M.steel, { cast: false });
  }

  _furnitureDorm2() {
    const M = this.mats;
    const h = this.house;

    const rug1 = new THREE.Mesh(new THREE.CircleGeometry(0.68, 44), M.rugCircle);
    rug1.rotation.x = -Math.PI / 2;
    rug1.position.set(2.78, 0.011, -3.0);
    rug1.receiveShadow = true;
    h.add(rug1);
    const rug2 = new THREE.Mesh(new THREE.CircleGeometry(0.5, 44), M.rugCircleInner);
    rug2.rotation.x = -Math.PI / 2;
    rug2.position.set(2.78, 0.013, -3.0);
    rug2.receiveShadow = true;
    h.add(rug2);

    // cama individual
    this.addBox(h, 1.27, 0.24, 1.95, 4.72, 0.06, -3.42, M.bedFrame);
    this.addBox(h, 1.27, 0.88, 0.09, 4.72, 0, -4.36, M.woodDark);
    this.addBox(h, 1.17, 0.2, 1.85, 4.72, 0.3, -3.4, M.mattress);
    this.addBox(h, 0.62, 0.12, 0.4, 4.72, 0.5, -3.96, M.pillow);
    this.addBox(h, 1.2, 0.09, 1.3, 4.72, 0.5, -3.04, M.duvetGreen);
    this.addBox(h, 1.22, 0.1, 0.34, 4.72, 0.505, -2.62, M.throwAmber);

    // mesita y lámpara
    this.addBox(h, 0.42, 0.46, 0.4, 3.66, 0, -4.1, M.walnut);
    this.addCyl(h, 0.045, 0.06, 0.15, 3.66, 0.46, -4.1, M.woodDark, { segments: 16 });
    this.addCyl(h, 0.075, 0.11, 0.15, 3.66, 0.59, -4.1, M.lampWarm, { segments: 22, cast: false });

    // cómoda
    this.addBox(h, 0.98, 0.82, 0.42, 2.56, 0, -2.3, M.oak);
    for (const dy of [0.08, 0.36]) {
      this.addBox(h, 0.86, 0.24, 0.025, 2.56, dy, -2.52, M.walnut, { cast: false });
      this.addCyl(h, 0.025, 0.025, 0.03, 2.56, dy + 0.12, -2.55, M.brass, { segments: 12, rotX: Math.PI / 2, cast: false });
    }
    this.addCyl(h, 0.07, 0.095, 0.2, 2.24, 0.82, -2.3, M.potTerracotta, { segments: 20 });
    this.addPoly(h, 0.15, 0, 2.24, 1.11, -2.3, M.plantGreen, [0.4, 0.2, 0.3]);
    this.addPoly(h, 0.11, 0, 2.33, 1.16, -2.26, M.plantGreen2, [0.1, 0.7, 0.2]);
  }

  _furnitureBano() {
    const M = this.mats;
    const h = this.house;

    // tapete
    this.addFloorPlane(0.62, 0.9, 3.4, -1.05, 0.012, M.rugCircle);

    // mueble de lavabo y espejo
    this.addBox(h, 0.95, 0.72, 0.48, 2.65, 0.12, -0.31, M.walnut);
    this.addBox(h, 1.0, 0.05, 0.52, 2.65, 0.84, -0.31, M.counter);
    this.addCyl(h, 0.19, 0.19, 0.07, 2.65, 0.89, -0.33, M.ceramic, { segments: 28 });
    this.addCyl(h, 0.1, 0.1, 0.022, 2.65, 0.955, -0.33, M.darkSteel, { segments: 20, cast: false });
    this.addCyl(h, 0.02, 0.026, 0.2, 2.65, 0.89, -0.13, M.steel, { segments: 14 });
    this.addCyl(h, 0.018, 0.018, 0.14, 2.65, 1.07, -0.2, M.steel, { segments: 12, rotX: Math.PI / 2 });
    this.addBox(h, 0.03, 0.14, 0.03, 2.4, 0.72, -0.56, M.steel, { cast: false });
    this.addBox(h, 0.03, 0.14, 0.03, 2.9, 0.72, -0.56, M.steel, { cast: false });

    // inodoro
    this.addBox(h, 0.46, 0.38, 0.16, 4.05, 0.44, -1.94, M.ceramic);
    this.addBox(h, 0.5, 0.04, 0.19, 4.05, 0.82, -1.94, M.ceramic);
    this.addCyl(h, 0.03, 0.03, 0.015, 4.05, 0.86, -1.94, M.steel, { segments: 14, cast: false });
    this.addCyl(h, 0.2, 0.165, 0.38, 4.05, 0, -1.6, M.ceramic, { segments: 24 });
    this.addCyl(h, 0.23, 0.23, 0.055, 4.05, 0.38, -1.62, M.ceramic, { segments: 28 });
    this.addCyl(h, 0.15, 0.15, 0.012, 4.05, 0.44, -1.62, M.plasticDark, { segments: 24, cast: false });

    // ducha (platina siempre visible; mampara y grifería solo con paredes completas)
    this.addBox(h, 1.24, 0.06, 1.24, 5.265, 0, -1.33, M.ceramic);
    this.addBox(h, 1.0, 0.012, 1.0, 5.265, 0.062, -1.33, M.rugCircle, { cast: false });
    this.addCyl(h, 0.045, 0.045, 0.008, 5.3, 0.075, -1.3, M.darkSteel, { segments: 16, cast: false });

    const shower = new THREE.Group();
    this.addBox(shower, 0.025, 1.95, 1.18, 4.67, 0.06, -1.33, M.glassPanel, { cast: false });
    this.addBox(shower, 0.86, 1.95, 0.025, 5.09, 0.06, -0.72, M.glassPanel, { cast: false });
    this.addBox(shower, 0.035, 0.035, 1.2, 4.67, 2.0, -1.33, M.steel);
    this.addBox(shower, 0.86, 0.035, 0.035, 5.09, 2.0, -0.72, M.steel);
    this.addBox(shower, 0.035, 1.95, 0.035, 4.665, 0.06, -0.72, M.steel);
    this.addCyl(shower, 0.022, 0.022, 1.86, 5.82, 0.06, -1.86, M.steel, { segments: 12 });
    this.addCyl(shower, 0.018, 0.018, 0.4, 5.63, 1.9, -1.86, M.steel, { segments: 12, rotZ: Math.PI / 2 });
    this.addCyl(shower, 0.11, 0.11, 0.03, 5.43, 1.875, -1.86, M.steel, { segments: 24 });
    this.addBox(shower, 0.05, 0.12, 0.22, 5.87, 0.98, -1.86, M.steel);
    // toallero
    this.addCyl(shower, 0.015, 0.015, 0.5, 1.6, 1.3, -1.62, M.steel, { segments: 10, rotX: Math.PI / 2 });
    this.addBox(shower, 0.055, 0.62, 0.34, 1.62, 0.72, -1.62, M.towel);
    this.house.add(shower);
    this.cutHiddens.push(shower);

    // espejo (solo con paredes completas)
    const mirror = new THREE.Group();
    this.addBox(mirror, 0.86, 0.94, 0.025, 2.65, 1.23, -0.062, M.frameDark, { cast: false });
    this.addBox(mirror, 0.78, 0.86, 0.03, 2.65, 1.27, -0.082, M.mirror, { cast: false });
    this.house.add(mirror);
    this.cutHiddens.push(mirror);
  }

  // ------------------------------------------------------------ dispositivos
  _initDevices() {
    for (const [index, def] of ZONES.entries()) {
      const { x1, x2, z1, z2 } = def.bounds;
      const cx = (x1 + x2) / 2;
      const cz = (z1 + z2) / 2;
      const w = x2 - x1;
      const d = z2 - z1;

      // --- grupo detector
      const g = new THREE.Group();
      g.position.set(def.detector[0], CUT_HEIGHT + 0.5, def.detector[1]);

      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.2, 0.07, 28), this.mats.plastic);
      body.castShadow = true;
      g.add(body);
      const topPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.02, 24), this.mats.plasticDark);
      topPlate.position.y = 0.042;
      g.add(topPlate);

      const ledMat = new THREE.MeshBasicMaterial({ color: STATE_COLORS.normal });
      const haloMat = new THREE.MeshBasicMaterial({
        color: STATE_COLORS.normal,
        transparent: true,
        opacity: 0.6,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const halo = new THREE.Mesh(new THREE.RingGeometry(0.15, 0.25, 40), haloMat);
      halo.rotation.x = -Math.PI / 2;
      halo.position.y = 0.056;
      g.add(halo);
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.026, 20), ledMat);
      core.position.y = 0.056;
      g.add(core);

      const hit = new THREE.Mesh(
        new THREE.SphereGeometry(0.5, 8, 8),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
      );
      hit.position.y = 0.08;
      hit.userData.zoneId = def.id;
      g.add(hit);
      this.pickMeshes.push(hit);

      // etiqueta HTML flotante
      const labelEl = document.createElement('div');
      labelEl.className = 'zone-label';
      labelEl.dataset.state = 'normal';
      const dot = document.createElement('span');
      dot.className = 'zl-dot';
      const nameEl = document.createElement('span');
      nameEl.className = 'zl-name';
      nameEl.textContent = def.name;
      const valEl = document.createElement('span');
      valEl.className = 'zl-val';
      valEl.textContent = `${def.baseTemp.toFixed(1)}°C · H 0`;
      labelEl.append(dot, nameEl, valEl);
      const labelObj = new CSS2DObject(labelEl);
      labelObj.position.set(0, 0.66, 0);
      g.add(labelObj);

      this.house.add(g);

      // --- luz de zona
      const zoneLight = new THREE.PointLight(0x22c55e, 0, 7, 2);
      zoneLight.position.set(def.detector[0], CUT_HEIGHT + 0.3, def.detector[1]);
      this.house.add(zoneLight);

      // --- resaltado de suelo (alerta / alarma) + contorno de selección
      const floorMat = new THREE.MeshBasicMaterial({
        color: STATE_COLORS.alarma,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.36, d - 0.36), floorMat);
      floorMesh.rotation.x = -Math.PI / 2;
      floorMesh.position.set(cx, 0.022, cz);
      floorMesh.renderOrder = 1;
      this.house.add(floorMesh);

      const inset = 0.14;
      const outlinePts = [
        new THREE.Vector3(x1 + inset, 0.036, z1 + inset),
        new THREE.Vector3(x2 - inset, 0.036, z1 + inset),
        new THREE.Vector3(x2 - inset, 0.036, z2 - inset),
        new THREE.Vector3(x1 + inset, 0.036, z2 - inset),
      ];
      const outline = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(outlinePts),
        new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.95 })
      );
      outline.visible = false;
      this.house.add(outline);

      // --- nube de humo dentro del recinto
      const cloudCount = 150;
      const cloudGeo = new THREE.BufferGeometry();
      cloudGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(cloudCount * 3), 3));
      const cloudMat = new THREE.PointsMaterial({
        map: this._softTex,
        size: 0.54,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        color: 0x8a919c,
        sizeAttenuation: true,
      });
      const cloud = new THREE.Points(cloudGeo, cloudMat);
      cloud.position.set(cx, 0, cz);
      cloud.frustumCulled = false;
      cloud.visible = false;
      cloud.renderOrder = 3;
      this.house.add(cloud);
      const cloudMeta = [];
      const rnd = mulberry32(100 + index * 17);
      const hx = Math.max(0.35, w / 2 - 0.48);
      const hz = Math.max(0.35, d / 2 - 0.48);
      for (let k = 0; k < cloudCount; k++) {
        cloudMeta.push({
          x: (rnd() * 2 - 1) * hx,
          z: (rnd() * 2 - 1) * hz,
          phase: rnd(),
          speed: 0.06 + rnd() * 0.075,
        });
      }

      // --- penacho en la fuente (fuego / vapor)
      const plumeCount = 64;
      const plumeGeo = new THREE.BufferGeometry();
      plumeGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(plumeCount * 3), 3));
      const plumeMat = new THREE.PointsMaterial({
        map: this._softTex,
        size: 0.36,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        color: 0x565e6b,
        sizeAttenuation: true,
      });
      const plume = new THREE.Points(plumeGeo, plumeMat);
      plume.frustumCulled = false;
      plume.visible = false;
      plume.renderOrder = 4;
      this.house.add(plume);
      const plumeMeta = [];
      const rnd2 = mulberry32(500 + index * 31);
      for (let k = 0; k < plumeCount; k++) {
        plumeMeta.push({ phase: rnd2(), speed: 0.3 + rnd2() * 0.3, off: rnd2() });
      }

      // --- llamas
      const flame = new THREE.Group();
      flame.visible = false;
      const flameMats = [
        new THREE.MeshBasicMaterial({ color: 0xff5a1f, transparent: true, opacity: 0.88, depthWrite: false }),
        new THREE.MeshBasicMaterial({ color: 0xff9d2e, transparent: true, opacity: 0.94, depthWrite: false }),
        new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }),
      ];
      const flameGeo = [
        new THREE.ConeGeometry(0.34, 1.0, 14, 1, true),
        new THREE.ConeGeometry(0.23, 0.76, 14, 1, true),
        new THREE.ConeGeometry(0.12, 0.5, 14, 1, true),
      ];
      const flameParts = flameGeo.map((geo, k) => {
        const m = new THREE.Mesh(geo, flameMats[k]);
        m.position.y = [0.5, 0.38, 0.25][k];
        flame.add(m);
        return m;
      });
      flame.renderOrder = 5;
      this.house.add(flame);

      this.zoneRt.set(def.id, {
        index,
        def,
        detectorGroup: g,
        ledMat,
        haloMat,
        halo,
        labelEl,
        valEl,
        zoneLight,
        floorMat,
        outline,
        cloud,
        cloudGeo,
        cloudMat,
        cloudMeta,
        cloudCount,
        plume,
        plumeGeo,
        plumeMat,
        plumeMeta,
        plumeCount,
        flame,
        flameParts,
      });
    }
  }

  setSelectedZone(id) {
    this.selectedZone = id;
    for (const [zoneId, rt] of this.zoneRt) rt.outline.visible = zoneId === id;
  }

  setWallMode(mode) {
    const cut = mode === 'cut';
    this.cut = cut;

    for (const p of this.wallParts) {
      const { mesh, y0, y1 } = p;
      if (cut) {
        const top = Math.min(y1, CUT_HEIGHT);
        const h = top - y0;
        if (h < 0.02) {
          mesh.visible = false;
          continue;
        }
        mesh.visible = true;
        mesh.scale.y = h / (y1 - y0);
        mesh.position.y = y0 + h / 2;
      } else {
        mesh.visible = true;
        mesh.scale.y = 1;
        mesh.position.y = (y0 + y1) / 2;
      }
    }
    for (const o of this.cutHiddens) o.visible = !cut;

    const detY = cut ? CUT_HEIGHT + 0.5 : 2.36;
    for (const rt of this.zoneRt.values()) {
      rt.detectorGroup.position.y = detY;
      rt.zoneLight.position.y = cut ? 1.45 : 2.0;
    }
  }

  setView(name, instant = false) {
    const views = {
      iso: { pos: new THREE.Vector3(13.2, 14.2, 16.8), target: new THREE.Vector3(0, 0.35, 0.4) },
      top: { pos: new THREE.Vector3(0.02, 25.8, 2.7), target: new THREE.Vector3(0, 0, 0.35) },
      front: { pos: new THREE.Vector3(0, 7.7, 26.2), target: new THREE.Vector3(0, 0.9, 0.4) },
    };
    const v = views[name];
    if (!v) return;
    this._currentView = name;

    // En pantallas estrechas (móvil) aleja la cámara para que la casa quepa a lo ancho.
    const k = this._compact ? Math.max(1, 0.88 / Math.max(0.3, this.camera.aspect)) : 1;
    const pos = v.target.clone().add(v.pos.clone().sub(v.target).multiplyScalar(k));

    if (instant) {
      this.camTween = null;
      this.camera.position.copy(pos);
      this.controls.target.copy(v.target);
      this.controls.update();
      return;
    }
    this.camTween = {
      t: 0,
      dur: 0.9,
      fromPos: this.camera.position.clone(),
      toPos: pos,
      fromTarget: this.controls.target.clone(),
      toTarget: v.target.clone(),
    };
  }

  // ------------------------------------------------------------ interacción
  _initInput() {
    const dom = this.renderer.domElement;
    let down = null;

    dom.addEventListener('pointerdown', (e) => {
      down = { x: e.clientX, y: e.clientY };
    });

    dom.addEventListener('pointerup', (e) => {
      if (!down) return;
      const dx = e.clientX - down.x;
      const dy = e.clientY - down.y;
      down = null;
      if (Math.hypot(dx, dy) > 6) return;
      const id = this._pick(e);
      this.onSelectZone?.(id);
    });

    dom.addEventListener('pointermove', (e) => {
      if (e.buttons !== 0) return;
      const id = this._pick(e);
      if (id !== this.hoveredZone) {
        this.hoveredZone = id;
        dom.style.cursor = id ? 'pointer' : 'grab';
      }
    });

    dom.addEventListener('pointerleave', () => {
      this.hoveredZone = null;
      dom.style.cursor = 'grab';
    });

    dom.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  _pick(e) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    this._pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this._pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this._raycaster.setFromCamera(this._pointer, this.camera);
    const hits = this._raycaster.intersectObjects(this.pickMeshes, false);
    return hits.length ? hits[0].object.userData.zoneId ?? null : null;
  }

  // ------------------------------------------------------------ frame
  update(dt, system, t) {
    if (this.camTween) {
      this.camTween.t += dt / this.camTween.dur;
      const k = easeInOutCubic(Math.min(1, this.camTween.t));
      this.camera.position.lerpVectors(this.camTween.fromPos, this.camTween.toPos, k);
      this.controls.target.lerpVectors(this.camTween.fromTarget, this.camTween.toTarget, k);
      if (this.camTween.t >= 1) this.camTween = null;
    }
    this.controls.update();

    const updateLabels = t - this._labelT > 0.1;
    if (updateLabels) this._labelT = t;

    let flameSet = false;

    for (const def of ZONES) {
      const rt = this.zoneRt.get(def.id);
      const zs = system.byId[def.id];
      const i = rt.index;

      // --- estado visual (el simulacro hace destellar en rojo las zonas sanas)
      let mode = zs.state;
      if (system.testActive && (zs.state === 'normal' || zs.state === 'alerta')) mode = 'alarma';
      const hex = mode === 'alarma' ? STATE_COLORS.alarma : STATE_COLORS[mode] || STATE_COLORS.normal;
      const wave = 0.5 + 0.5 * Math.sin(t * (mode === 'alarma' ? 11 + i * 0.7 : 3.4) + i * 1.3);

      rt.ledMat.color.set(hex);
      rt.haloMat.color.set(hex);
      rt.zoneLight.color.set(hex);
      rt.floorMat.color.set(hex);

      if (mode === 'alarma') {
        rt.haloMat.opacity = 0.35 + 0.65 * wave;
        rt.halo.scale.setScalar(0.92 + 0.4 * wave);
        rt.zoneLight.intensity = 5.5 + 9 * wave;
        rt.floorMat.opacity = 0.05 + 0.2 * wave;
      } else if (mode === 'alerta') {
        const slow = 0.5 + 0.5 * Math.sin(t * 3.4 + i);
        rt.haloMat.opacity = 0.35 + 0.5 * slow;
        rt.halo.scale.setScalar(0.95 + 0.12 * slow);
        rt.zoneLight.intensity = 1.2 + 1.4 * slow;
        rt.floorMat.opacity = 0.03 + 0.045 * slow;
      } else if (mode === 'fallo') {
        rt.haloMat.opacity = 0.25 + 0.2 * wave;
        rt.halo.scale.setScalar(0.9);
        rt.zoneLight.intensity = 0;
        rt.floorMat.opacity = 0;
      } else {
        rt.haloMat.opacity = 0.42;
        rt.halo.scale.setScalar(0.92);
        rt.zoneLight.intensity = 0;
        rt.floorMat.opacity = 0;
      }

      if (updateLabels) {
        rt.labelEl.dataset.state = mode;
        const pending =
          !zs.fault && !zs.latched && zs.candidate !== zs.state && zs.candidate !== 'normal' && zs.candidateTime > 0.12;
        rt.labelEl.dataset.pending = pending ? zs.candidate : '';
        rt.valEl.textContent = zs.fault
          ? 'sin señal'
          : `${zs.temp.toFixed(1)}°C · H ${Math.round(zs.smoke)}`;
      }

      // --- nube de humo del recinto
      const smoke = zs.fault ? 0 : zs.smoke;
      const cloudOp = Math.min(1, smoke / 66) * 0.5;
      rt.cloud.visible = cloudOp > 0.02;
      rt.cloudMat.opacity = cloudOp;
      if (rt.cloud.visible) {
        rt.cloudMat.color.set(zs.source?.type === 'steam' ? 0xe9eff6 : 0x8a919c);
        const pos = rt.cloudGeo.attributes.position;
        const maxY = this.cut ? 1.5 : 2.5;
        for (let k = 0; k < rt.cloudCount; k++) {
          const p = rt.cloudMeta[k];
          const prog = (t * p.speed + p.phase) % 1;
          const y = 0.28 + prog * (maxY - 0.28);
          pos.setXYZ(
            k,
            p.x + Math.sin(t * 0.45 + p.phase * 6.28) * 0.16,
            y,
            p.z + Math.cos(t * 0.38 + p.phase * 4.3) * 0.16
          );
        }
        pos.needsUpdate = true;
      }

      // --- penacho y llamas en la fuente activa
      const s = zs.source;
      const hasPlume = !!(s && s.type !== 'fault' && !zs.fault);
      rt.plume.visible = hasPlume;
      rt.flame.visible = false;

      if (hasPlume) {
        const fx = SCENARIO_BY_ID[s.scenarioId]?.fx;
        if (fx) {
          const steam = s.type === 'steam';
          rt.plume.position.set(fx[0], fx[1], fx[2]);
          rt.plumeMat.color.set(steam ? 0xf1f5fa : 0x515966);
          rt.plumeMat.size = steam ? 0.44 : 0.36;
          rt.plumeMat.opacity = steam ? 0.5 : Math.min(0.65, 0.26 + zs.smoke / 140);
          const pos = rt.plumeGeo.attributes.position;
          for (let k = 0; k < rt.plumeCount; k++) {
            const p = rt.plumeMeta[k];
            const prog = (t * p.speed + p.phase) % 1;
            const spread = 0.04 + prog * (steam ? 0.36 : 0.44);
            pos.setXYZ(
              k,
              Math.sin(p.phase * 20 + prog * 5 + t * 0.7) * spread,
              prog * (steam ? 2.0 : 2.35),
              Math.cos(p.phase * 13 + prog * 4 + t * 0.55) * spread
            );
          }
          pos.needsUpdate = true;

          if (s.type === 'fire') {
            const pw = s.powerNow ?? s.power ?? 1;
            rt.flame.visible = true;
            rt.flame.position.set(fx[0], fx[1], fx[2]);
            rt.flame.scale.setScalar(0.55 + 0.5 * pw);
            rt.flameParts.forEach((m, k) => {
              const wob = 0.5 + 0.5 * Math.sin(t * (11.5 + k * 2.3) + k * 1.7 + i);
              m.scale.set(1 - 0.07 * k, 0.82 + 0.5 * wob, 1 - 0.07 * k);
              m.rotation.y = t * (1.1 + k * 0.4);
              m.rotation.z = Math.sin(t * 6.5 + k) * 0.09;
            });
            if (!flameSet) {
              flameSet = true;
              this.flameLight.position.set(fx[0], fx[1] + 0.75, fx[2]);
              this.flameLight.intensity = (9 + 7 * (0.5 + 0.5 * Math.sin(t * 17 + i))) * (0.55 + 0.6 * pw);
            }
          }
        }
      }
    }

    if (!flameSet) this.flameLight.intensity = 0;

    // Puerta cortafuego del dormitorio 2: cerrada solo mientras el escenario de confinamiento está activo.
    if (this.closeDoor) {
      let closed = false;
      for (const z of system.zones) {
        const doors = z.source && z.source.doors;
        if (doors && doors['pasillo-dorm2'] != null) {
          closed = true;
          break;
        }
      }
      const cd = this.closeDoor;
      cd.group.visible = closed;
      if (closed) {
        if (this.cut) {
          const top = CUT_HEIGHT - 0.02;
          const h = top + 0.02;
          cd.leaf.scale.y = h / 2.0;
          cd.leaf.position.y = -0.02 + h / 2;
          cd.handles.forEach((hnd) => (hnd.visible = false));
        } else {
          cd.leaf.scale.y = 1;
          cd.leaf.position.y = 0.98;
          cd.handles.forEach((hnd) => (hnd.visible = true));
        }
      }
    }

    this.renderer.render(this.scene, this.camera);
    this.labelRenderer.render(this.scene, this.camera);
  }

  _onResize() {
    const w = this.host.clientWidth;
    const h = this.host.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.labelRenderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();

    const compact = this.camera.aspect < 0.88;
    if (compact !== this._compact) {
      this._compact = compact;
      this.controls.maxDistance = compact ? 46 : 34;
      this.controls.minDistance = compact ? 14 : 10;
      this.setView(this._currentView || 'iso', true);
    }
  }
}
