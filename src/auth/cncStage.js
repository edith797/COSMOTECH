import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  DoubleSide,
  ExtrudeGeometry,
  Fog,
  Group,
  LatheGeometry,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PCFSoftShadowMap,
  Path,
  PerspectiveCamera,
  PMREMGenerator,
  PointLight,
  RepeatWrapping,
  Scene,
  Shape,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector2,
  WebGLRenderer,
} from "three";

const RADIUS = 0.5;
const FLUTE_LENGTH = 3.1;
const FLUTES = 4;
const HELIX = 1.5; // radians of twist per unit of length

const mix = (a, b, t) => a + (b - a) * t;
const smooth = (from, to, x) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

// Radius around one flute: rake face, cutting edge, relief, heel, gullet
function fluteRadius(u) {
  const core = 0.56;
  if (u < 0.05) return mix(core, 1, smooth(-0.02, 0.05, u));
  if (u < 0.12) return 1;
  if (u < 0.4) return mix(0.985, 0.93, (u - 0.12) / 0.28);
  if (u < 0.66) return mix(0.93, core, smooth(0.4, 0.66, u));
  return core - 0.03 * Math.sin(((u - 0.66) / 0.34) * Math.PI);
}

function createFluteGeometry() {
  const perFlute = 56;
  const around = FLUTES * perFlute;
  const along = 260;
  const positions = [];
  const indices = [];

  for (let j = 0; j <= along; j += 1) {
    const y = (j / along) * FLUTE_LENGTH;
    const depth = 1 - smooth(FLUTE_LENGTH - 0.75, FLUTE_LENGTH, y);
    for (let i = 0; i <= around; i += 1) {
      const u = (i % perFlute) / perFlute;
      const r = RADIUS * (1 - (1 - fluteRadius(u)) * depth);
      const a = (i / around) * Math.PI * 2 + y * HELIX;
      positions.push(Math.sin(a) * r, y, Math.cos(a) * r);
    }
  }
  const row = around + 1;
  for (let j = 0; j < along; j += 1) {
    for (let i = 0; i < around; i += 1) {
      const p = j * row + i;
      indices.push(p, p + 1, p + row, p + 1, p + row + 1, p + row);
    }
  }
  const center = positions.length / 3;
  positions.push(0, 0.08, 0);
  for (let i = 0; i < around; i += 1) indices.push(center, i + 1, i);

  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(positions), 3),
  );
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const lathe = (points) =>
  new LatheGeometry(
    points.map(([r, y]) => new Vector2(r, y)),
    96,
  );

export function createEndMill() {
  const tool = new Group();
  const coating = new MeshStandardMaterial({
    color: 0xf4b23c,
    metalness: 1,
    roughness: 0.24,
    side: DoubleSide,
  });
  const carbide = new MeshStandardMaterial({
    color: 0xb9c0c9,
    metalness: 1,
    roughness: 0.2,
  });

  tool.add(new Mesh(createFluteGeometry(), coating));
  tool.add(
    new Mesh(
      lathe([
        [RADIUS, FLUTE_LENGTH],
        [RADIUS, FLUTE_LENGTH + 0.22],
      ]),
      coating,
    ),
  );
  tool.add(
    new Mesh(
      lathe([
        [RADIUS, FLUTE_LENGTH + 0.22],
        [RADIUS, 5.95],
        [RADIUS - 0.05, 6],
        [0, 6],
      ]),
      carbide,
    ),
  );
  return tool;
}

function createHolder() {
  const holder = new Group();
  const black = new MeshStandardMaterial({
    color: 0x2a3038,
    metalness: 0.9,
    roughness: 0.38,
  });
  const steel = new MeshStandardMaterial({
    color: 0x9aa4b0,
    metalness: 1,
    roughness: 0.26,
  });
  const slot = new MeshStandardMaterial({ color: 0x0b0d10, roughness: 0.8 });

  holder.add(
    new Mesh(
      lathe([
        [0.5, 4.32],
        [0.72, 4.32],
        [0.98, 4.56],
        [1, 4.6],
        [1, 5.5],
        [0.96, 5.55],
      ]),
      black,
    ),
  );
  holder.add(
    new Mesh(
      lathe([
        [0.96, 5.55],
        [0.9, 5.58],
        [0.9, 5.7],
        [1.08, 5.74],
        [1.5, 8],
        [1.5, 12],
      ]),
      steel,
    ),
  );
  for (let i = 0; i < 8; i += 1) {
    const notch = new Mesh(new BoxGeometry(0.2, 0.62, 0.12), slot);
    const a = (i / 8) * Math.PI * 2;
    notch.position.set(Math.sin(a) * 0.96, 5.08, Math.cos(a) * 0.96);
    notch.rotation.y = a;
    holder.add(notch);
  }
  return holder;
}

// 80 degree rhombic turning insert
export function createInsert() {
  const outline = [
    [0.78, 0],
    [0, 0.93],
    [-0.78, 0],
    [0, -0.93],
  ];
  const shape = new Shape();
  outline.forEach(([x, y], i) => {
    const [px, py] = outline[(i + 3) % 4];
    const [nx, ny] = outline[(i + 1) % 4];
    const t = 0.1;
    const sx = mix(x, px, t);
    const sy = mix(y, py, t);
    if (i === 0) shape.moveTo(sx, sy);
    else shape.lineTo(sx, sy);
    shape.quadraticCurveTo(x, y, mix(x, nx, t), mix(y, ny, t));
  });
  shape.closePath();
  const hole = new Path();
  hole.absarc(0, 0, 0.24, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const insert = new Group();
  insert.add(
    new Mesh(
      new ExtrudeGeometry(shape, {
        depth: 0.26,
        bevelEnabled: true,
        bevelSize: 0.05,
        bevelThickness: 0.05,
        bevelSegments: 5,
        curveSegments: 40,
      }).translate(0, 0, -0.13),
      new MeshStandardMaterial({
        color: 0xf4b23c,
        metalness: 1,
        roughness: 0.3,
      }),
    ),
  );
  return insert;
}

// Fine arcs left by a cutter, used as a bump map on the machined faces
function createToolMarks() {
  const size = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  context.fillStyle = "#808080";
  context.fillRect(0, 0, size, size);
  for (let lane = -1; lane < 3; lane += 1) {
    for (let x = -size; x < size * 2; x += 9) {
      const shade = 96 + ((x * 37 + lane * 53) % 60);
      context.strokeStyle = `rgba(${shade},${shade},${shade},.55)`;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(x, lane * 512 + 256, 290, -1.05, 1.05);
      context.stroke();
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

function createWorkpiece() {
  const group = new Group();
  const marks = createToolMarks();
  marks.repeat.set(0.5, 0.5);
  const metal = new MeshStandardMaterial({
    color: 0x87909c,
    metalness: 1,
    roughness: 0.34,
    bumpMap: marks,
    bumpScale: 0.7,
  });
  const wall = new MeshStandardMaterial({
    color: 0x87909c,
    metalness: 1,
    roughness: 0.3,
  });

  // Uncut stock, with the cutter's own radius taken out of it
  const reach = 14;
  const shape = new Shape();
  shape.moveTo(-reach, 0.5);
  shape.lineTo(0, 0.5);
  shape.absarc(0, 0, 0.515, Math.PI / 2, -Math.PI / 2, true);
  shape.lineTo(0, -0.95);
  shape.lineTo(reach, -0.95);
  shape.lineTo(reach, reach);
  shape.lineTo(-reach, reach);
  shape.closePath();
  const stock = new Mesh(
    new ExtrudeGeometry(shape, {
      depth: 0.78,
      bevelEnabled: true,
      bevelSize: 0.018,
      bevelThickness: 0.018,
      bevelSegments: 2,
      curveSegments: 48,
    }).rotateX(-Math.PI / 2),
    [metal, wall],
  );
  stock.receiveShadow = true;
  stock.castShadow = true;
  group.add(stock);

  const floor = new Mesh(new BoxGeometry(28, 1.4, 5.4), metal);
  floor.position.set(0, -0.7, -0.2);
  floor.receiveShadow = true;
  group.add(floor);
  return group;
}

// Studio softboxes that the metal reflects
export function createStudio(renderer) {
  const studio = new Scene();
  studio.background = new Color(0x1b222c);
  const panel = (color, power, w, h, x, y, z) => {
    const light = new Mesh(
      new BoxGeometry(w, h, 0.1),
      new MeshBasicMaterial({
        color: new Color(color).multiplyScalar(power),
      }),
    );
    light.position.set(x, y, z);
    light.lookAt(0, 0, 0);
    studio.add(light);
  };
  panel(0xeaf2ff, 9, 2.2, 11, -8, 3, 5);
  panel(0xffffff, 14, 0.7, 11, 5.5, 3, 7);
  panel(0xffb347, 11, 2.6, 9, 9, 1, -4);
  panel(0xdfe9f7, 3.5, 12, 3, 0, 9, 0);
  panel(0x6f8199, 1.6, 14, 5, 0, 2, -10);

  const generator = new PMREMGenerator(renderer);
  const target = generator.fromScene(studio, 0.02);
  generator.dispose();
  disposeScene(studio);
  return target;
}

function createGlow() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext("2d");
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, "rgba(255,236,190,1)");
  gradient.addColorStop(0.18, "rgba(255,176,60,.6)");
  gradient.addColorStop(0.5, "rgba(245,158,11,.14)");
  gradient.addColorStop(1, "rgba(245,158,11,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return new Sprite(
    new SpriteMaterial({
      map: texture,
      blending: AdditiveBlending,
      depthWrite: false,
      transparent: true,
    }),
  );
}

function createSparks(count) {
  const positions = new Float32Array(count * 6);
  const colors = new Float32Array(count * 6);
  const sparks = Array.from({ length: count }, () => ({ life: 0, max: 0 }));
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("color", new BufferAttribute(colors, 3));
  const lines = new LineSegments(
    geometry,
    new LineBasicMaterial({
      vertexColors: true,
      blending: AdditiveBlending,
      depthWrite: false,
      transparent: true,
    }),
  );
  lines.frustumCulled = false;

  const launch = (s) => {
    const spread = Math.random();
    const speed = 2.4 + Math.random() * 5.2;
    const angle = 2.5 + Math.random() * 1.25;
    s.x = 0.28 + Math.random() * 0.14;
    s.y = 0.1 + Math.random() * 0.55;
    s.z = 0.44;
    s.vx = Math.cos(angle) * speed;
    s.vz = 0.5 + Math.sin(angle) * speed * 0.35 + spread * 1.6;
    s.vy = 0.6 + Math.random() * 3.2;
    s.max = 0.35 + Math.random() * 0.75;
    s.life = s.max;
  };

  const update = (dt) => {
    sparks.forEach((s, i) => {
      s.life -= dt;
      if (s.life <= 0) {
        launch(s);
        s.life *= Math.random();
      }
      s.vy -= 7.5 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      if (s.y < 0.02) {
        s.y = 0.02;
        s.vy *= -0.35;
      }
      const heat = Math.max(0, s.life / s.max);
      const tail = 0.042;
      positions.set(
        [
          s.x,
          s.y,
          s.z,
          s.x - s.vx * tail,
          s.y - s.vy * tail,
          s.z - s.vz * tail,
        ],
        i * 6,
      );
      colors.set(
        [3 * heat, 1.9 * heat * heat, 0.7 * heat ** 3, 0.5 * heat, 0.12 * heat, 0],
        i * 6,
      );
    });
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.color.needsUpdate = true;
  };
  return { lines, update };
}

export function disposeScene(scene) {
  scene.traverse((object) => {
    object.geometry?.dispose();
    [object.material].flat().forEach((material) => {
      material?.map?.dispose();
      material?.bumpMap?.dispose();
      material?.dispose();
    });
  });
}

/**
 * Draws the machining scene into `canvas` and returns a clean-up function.
 * `getInset` gives the width covered by the sign-in panel, so the tool can be
 * placed in the space that is left. Throws when WebGL is not available.
 */
export function startCncStage(canvas, { getInset, still, onReady }) {
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;

  const scene = new Scene();
  scene.background = new Color(0x0c0f13);
  scene.fog = new Fog(0x0c0f13, 9, 19);
  const studio = createStudio(renderer);
  scene.environment = studio.texture;

  const key = new DirectionalLight(0xffffff, 1.6);
  key.position.set(-4, 7, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -4;
  key.shadow.camera.right = 4;
  key.shadow.camera.top = 6;
  key.shadow.camera.bottom = -4;
  key.shadow.radius = 6;
  key.shadow.bias = -0.0005;
  scene.add(key);

  const heat = new PointLight(0xffa030, 8, 5, 2);
  heat.position.set(0.35, 0.5, 0.85);
  scene.add(heat);

  const spindle = new Group();
  spindle.add(createEndMill(), createHolder());
  spindle.traverse((object) => {
    object.castShadow = true;
  });
  scene.add(spindle, createWorkpiece());

  const glow = createGlow();
  glow.position.set(0.36, 0.34, 0.56);
  scene.add(glow);
  const sparks = createSparks(340);
  scene.add(sparks.lines);

  const camera = new PerspectiveCamera(30, 1, 0.1, 60);

  function resize() {
    const width = canvas.clientWidth || 1;
    const height = canvas.clientHeight || 1;
    const inset = getInset();
    const narrow = (width - inset) / height < 0.8;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.position.set(-3.8, 2.9, narrow ? 12 : 10.6);
    camera.lookAt(0, narrow ? 1.9 : 2.05, 0);
    // Beside the panel, sit right of centre to leave room for the headline
    const shift = inset ? inset / 2 - (width - inset) * 0.19 : 0;
    camera.setViewOffset(width, height, shift, 0, width, height);
    camera.updateProjectionMatrix();
  }

  let frame = 0;
  let last = performance.now();
  function render(now) {
    const dt = Math.min(0.04, Math.max(0, (now - last) / 1000));
    last = now;
    spindle.rotation.y -= dt * 7;
    glow.scale.setScalar(1.25 + Math.random() * 0.22);
    heat.intensity = 7 + Math.random() * 3;
    sparks.update(dt);
    renderer.render(scene, camera);
  }
  function loop(now) {
    render(now);
    frame = requestAnimationFrame(loop);
  }

  resize();
  for (let i = 0; i < 50; i += 1) sparks.update(0.02);
  render(last);
  onReady();
  if (!still) frame = requestAnimationFrame(loop);

  const observer = new ResizeObserver(() => {
    resize();
    renderer.render(scene, camera);
  });
  observer.observe(canvas);

  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    disposeScene(scene);
    studio.dispose();
    renderer.dispose();
  };
}
