// Calm Studio 3D Architectural Indoor Air Quality Twin (Zero Wireframe Grid, Interactive Raycasting)

const CAMERA_PRESETS = {
  room: { pos: [7.8, 5.6, 8.0], target: [0.0, 0.95, 0.0] },
  desk: { pos: [2.5, 2.25, 2.5], target: [-0.75, 1.05, -0.78] },
  top: { pos: [0.15, 9.6, 2.1], target: [0.0, 0.4, 0.0] },
  mcu: { pos: [1.95, 2.0, 1.55], target: [-0.85, 1.08, -0.85] },
  mq: { pos: [1.45, 1.85, 1.5], target: [-0.37, 1.02, -0.8] },
  dht: { pos: [1.55, 1.85, 2.15], target: [-1.2, 1.02, -0.5] },
  led: { pos: [1.7, 1.88, 1.95], target: [-0.72, 1.02, -0.6] },
  window: { pos: [2.7, 2.7, 4.1], target: [-2.55, 1.8, 0.0] },
};

const COMPONENT_LABELS = {
  mcu: 'NodeMCU V3 & LCD TFT 1,44"',
  mq: 'Sensor Gas MQ-135',
  dht: 'Sensor Suhu DHT11',
  led: 'LED Indikator D1 & D8',
  window: 'Ventilasi Ruangan',
};

const HALO_POSITIONS = {
  mcu: { pos: [-0.86, 0.96, -0.89], radius: 0.34, rotX: -Math.PI / 2 },
  mq: { pos: [-0.37, 0.96, -0.82], radius: 0.22, rotX: -Math.PI / 2 },
  dht: { pos: [-1.21, 0.96, -0.52], radius: 0.2, rotX: -Math.PI / 2 },
  led: { pos: [-0.72, 0.96, -0.61], radius: 0.18, rotX: -Math.PI / 2 },
  window: { pos: [-2.56, 1.7, 0.0], radius: 0.95, rotX: 0, rotY: Math.PI / 2 },
};

// Pure neutral studio palettes — NO grid lines, NO muddy swamp-green tint!
const STUDIO_PALETTES = {
  light: {
    bg: 0xfaf9f7,
    plinth: 0xe9e6df,
    wall: 0xf5f3ee,
    wallTrim: 0xe2dfd7,
    floorBase: '#decab1',
    floorGrain: '#d2bc9f',
    desk: 0xc5a27b,
    deskLegs: 0x3b3a37,
    rug: 0xeae6de,
    windowGlass: 0xdce8ee,
    ambientSky: 0xffffff,
    ambientGround: 0xe6e2da,
    ambientIntensity: 0.98,
    keyColor: 0xfff8ee,
    keyIntensity: 1.08,
    fillIntensity: 0.32,
    rimIntensity: 0.14,
    shadowOpacity: 0.14,
    haloColor: 0x1d7a5f,
  },
  dark: {
    bg: 0x111113,
    plinth: 0x262830,
    wall: 0x343640,
    wallTrim: 0x4b4e5c,
    floorBase: '#514338',
    floorGrain: '#43372e',
    desk: 0x917359,
    deskLegs: 0x23242a,
    rug: 0x3f424d,
    windowGlass: 0x678394,
    ambientSky: 0xf4f4f6,
    ambientGround: 0x2e3038,
    ambientIntensity: 1.12,
    keyColor: 0xfff8ee,
    keyIntensity: 1.28,
    fillIntensity: 0.56,
    rimIntensity: 0.48,
    shadowOpacity: 0.32,
    haloColor: 0x3fb68b,
  },
};

const STATE_COLOR = {
  light: {
    normal: 0x1d7a5f,
    elevated: 0xc5483d,
    calibrating: 0x2d6d96,
    warming: 0xb47818,
    conditioning: 0xb47818,
    baseline_required: 0xb47818,
    sensor_error: 0xc5483d,
  },
  dark: {
    normal: 0x3fb68b,
    elevated: 0xe06d64,
    calibrating: 0x62a4cf,
    warming: 0xe0a74d,
    conditioning: 0xe0a74d,
    baseline_required: 0xe0a74d,
    sensor_error: 0xe06d64,
  },
};

export async function createAirScene(containerEl, overlayEl, fallbackCanvas, callbacks = {}) {
  const { onSelectComponent = () => {}, onHoverComponent = () => {} } = callbacks;

  let THREE;
  let OrbitControls;
  try {
    THREE = await import('three');
    const mod = await import('three/addons/controls/OrbitControls.js');
    OrbitControls = mod.OrbitControls;
  } catch {
    return createFallback2DScene(containerEl, fallbackCanvas, callbacks);
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  } catch {
    return createFallback2DScene(containerEl, fallbackCanvas, callbacks);
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(containerEl.clientWidth || 800, containerEl.clientHeight || 600);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  containerEl.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(STUDIO_PALETTES.light.bg);

  const camera = new THREE.PerspectiveCamera(
    34,
    (containerEl.clientWidth || 800) / (containerEl.clientHeight || 600),
    0.1,
    80
  );
  camera.position.set(...CAMERA_PRESETS.room.pos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.minDistance = 2.1;
  controls.maxDistance = 15.0;
  controls.maxPolarAngle = Math.PI / 2 - 0.09;
  controls.autoRotate = false;
  controls.target.set(...CAMERA_PRESETS.room.target);

  let autoSwayEnabled = true;
  let userDragging = false;
  let swayDir = 1;
  controls.addEventListener('start', () => { userDragging = true; });
  controls.addEventListener('end', () => { userDragging = false; });

  // Soft Architectural Studio Lighting (Zero harsh neon)
  const hemiLight = new THREE.HemisphereLight(STUDIO_PALETTES.light.ambientSky, STUDIO_PALETTES.light.ambientGround, STUDIO_PALETTES.light.ambientIntensity);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(STUDIO_PALETTES.light.keyColor, STUDIO_PALETTES.light.keyIntensity);
  keyLight.position.set(6.5, 10.5, 5.5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 26;
  const d = 6;
  keyLight.shadow.camera.left = -d;
  keyLight.shadow.camera.right = d;
  keyLight.shadow.camera.top = d;
  keyLight.shadow.camera.bottom = -d;
  keyLight.shadow.bias = -0.0005;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xeef2f6, STUDIO_PALETTES.light.fillIntensity);
  fillLight.position.set(-6, 5, -4);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xdce2ec, STUDIO_PALETTES.light.rimIntensity);
  rimLight.position.set(-4.5, 6.5, 7.5);
  scene.add(rimLight);

  function makeWoodTexture(baseHex, grainHex) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = grainHex;
    ctx.lineWidth = 1.5;
    for (let y = 0; y < 512; y += 36) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.25;
    for (let i = 0; i < 36; i++) {
      ctx.fillStyle = i % 2 === 0 ? grainHex : baseHex;
      ctx.fillRect((i * 83) % 512, (i * 36) % 512, 128, 34);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    return tex;
  }

  const matPlinth = new THREE.MeshStandardMaterial({ color: STUDIO_PALETTES.light.plinth, roughness: 0.88, metalness: 0.02 });
  const matWall = new THREE.MeshStandardMaterial({ color: STUDIO_PALETTES.light.wall, roughness: 0.92, metalness: 0.0 });
  const matTrim = new THREE.MeshStandardMaterial({ color: STUDIO_PALETTES.light.wallTrim, roughness: 0.8 });
  const matFloor = new THREE.MeshStandardMaterial({ map: makeWoodTexture(STUDIO_PALETTES.light.floorBase, STUDIO_PALETTES.light.floorGrain), roughness: 0.84 });
  const matDesk = new THREE.MeshStandardMaterial({ color: STUDIO_PALETTES.light.desk, roughness: 0.72 });
  const matLeg = new THREE.MeshStandardMaterial({ color: STUDIO_PALETTES.light.deskLegs, roughness: 0.65, metalness: 0.15 });
  const matRug = new THREE.MeshStandardMaterial({ color: STUDIO_PALETTES.light.rug, roughness: 0.96 });
  const matGlass = new THREE.MeshStandardMaterial({ color: STUDIO_PALETTES.light.windowGlass, transparent: true, opacity: 0.45, roughness: 0.12 });

  // Seamless Studio Shadow Catcher Plane (Zero Wireframe Grid!)
  const shadowMat = new THREE.ShadowMaterial({ opacity: STUDIO_PALETTES.light.shadowOpacity });
  const studioGround = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), shadowMat);
  studioGround.rotation.x = -Math.PI / 2;
  studioGround.position.y = -0.35;
  studioGround.receiveShadow = true;
  scene.add(studioGround);

  const roomGroup = new THREE.Group();
  scene.add(roomGroup);

  const interactiveTargets = [];
  const hitboxMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  function registerClickable(mesh, componentKey) {
    mesh.userData.componentKey = componentKey;
    interactiveTargets.push(mesh);
    return mesh;
  }

  // Floating Architectural Plinth & Floor
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.34, 5.8), matPlinth);
  plinth.position.y = -0.17;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  roomGroup.add(plinth);

  const floor = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.08, 5.4), matFloor);
  floor.position.y = 0.04;
  floor.receiveShadow = true;
  roomGroup.add(floor);

  // Clean Minimalist Cutaway Walls
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(5.56, 3.0, 0.16), matWall);
  backWall.position.set(0, 1.5, -2.7);
  backWall.receiveShadow = true;
  backWall.castShadow = true;
  roomGroup.add(backWall);

  const leftTop = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.55, 5.56), matWall);
  leftTop.position.set(-2.7, 2.725, 0);
  const leftBot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.95, 5.56), matWall);
  leftBot.position.set(-2.7, 0.475, 0);
  const leftBack = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.5, 1.65), matWall);
  leftBack.position.set(-2.7, 1.7, -1.95);
  const leftFront = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.5, 1.65), matWall);
  leftFront.position.set(-2.7, 1.7, 1.95);
  [leftTop, leftBot, leftBack, leftFront].forEach((m) => {
    m.receiveShadow = true;
    m.castShadow = true;
    roomGroup.add(m);
  });

  // Recessed Window (Clickable -> 'window')
  const winPane = registerClickable(new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.44, 2.2), matGlass), 'window');
  winPane.position.set(-2.7, 1.7, 0);
  const winMullionV = registerClickable(new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.46, 0.07), matTrim), 'window');
  winMullionV.position.set(-2.68, 1.7, 0);
  const winSill = registerClickable(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 2.36), matTrim), 'window');
  winSill.position.set(-2.64, 0.96, 0);
  const winHit = registerClickable(new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.58, 2.38), hitboxMat), 'window');
  winHit.position.set(-2.62, 1.7, 0);
  roomGroup.add(winPane, winMullionV, winSill, winHit);

  // Subtle wall shelf & neutral books
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.07, 0.32), matDesk);
  shelf.position.set(1.15, 2.05, -2.46);
  shelf.castShadow = true;
  roomGroup.add(shelf);
  [0x8f8a82, 0x6b7f76, 0xc3b49b].forEach((col, i) => {
    const b = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.34 + i * 0.03, 0.22),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.85 })
    );
    b.position.set(0.58 + i * 0.14, 2.25 + i * 0.015, -2.45);
    b.castShadow = true;
    roomGroup.add(b);
  });

  // Study Desk holding the UdaraKita Node
  const deskGroup = new THREE.Group();
  deskGroup.position.set(-0.75, 0, -0.8);
  roomGroup.add(deskGroup);

  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.09, 1.25), matDesk);
  deskTop.position.y = 0.88;
  deskTop.castShadow = true;
  deskTop.receiveShadow = true;
  deskGroup.add(deskTop);

  [[-1.02, -0.52], [1.02, -0.52], [-1.02, 0.52], [1.02, 0.52]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.84, 0.07), matLeg);
    leg.position.set(lx, 0.44, lz);
    leg.castShadow = true;
    deskGroup.add(leg);
  });

  // Calm ceramic pot & botanical plant
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.21, 0.42, 18), new THREE.MeshStandardMaterial({ color: 0xc8bdb0, roughness: 0.88 }));
  pot.position.set(1.82, 0.29, -1.72);
  pot.castShadow = true;
  roomGroup.add(pot);
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x5c8572, roughness: 0.88 });
  [[0, 0.44, 0, 0.33], [-0.17, 0.61, 0.11, 0.23], [0.15, 0.65, -0.08, 0.24], [0.04, 0.77, 0.11, 0.19]].forEach(([fx, fy, fz, fr]) => {
    const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(fr, 1), foliageMat);
    leaf.position.set(1.82 + fx, 0.25 + fy, -1.72 + fz);
    leaf.castShadow = true;
    roomGroup.add(leaf);
  });

  // Clean Lounge Rug
  const rug = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.02, 1.8), matRug);
  rug.position.set(1.05, 0.09, 1.05);
  rug.receiveShadow = true;
  roomGroup.add(rug);

  // Subtle Air Status Ring on floor under the desk
  const ringMat = new THREE.MeshBasicMaterial({ color: STATE_COLOR.light.conditioning, transparent: true, opacity: 0.24, side: THREE.DoubleSide });
  const auraRing = new THREE.Mesh(new THREE.RingGeometry(1.42, 1.5, 64), ringMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.set(-0.75, 0.092, -0.8);
  roomGroup.add(auraRing);

  // Subtle Interactive Hover/Selection Halo Ring
  const selectHaloMat = new THREE.MeshBasicMaterial({ color: STUDIO_PALETTES.light.haloColor, transparent: true, opacity: 0.0, side: THREE.DoubleSide });
  const selectHalo = new THREE.Mesh(new THREE.RingGeometry(0.84, 1.0, 48), selectHaloMat);
  selectHalo.visible = false;
  roomGroup.add(selectHalo);

  // ---- Detailed 3D UdaraKita IoT Node (Every Component Directly Clickable!) ----
  const iot = new THREE.Group();
  iot.position.set(0, 0.93, 0);
  deskGroup.add(iot);

  const breadboard = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 0.05, 0.46),
    new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: 0.65 })
  );
  breadboard.position.set(0, 0.025, 0.05);
  breadboard.castShadow = true;
  breadboard.receiveShadow = true;
  iot.add(breadboard);

  // NodeMCU + LCD TFT ('mcu')
  const mcu = registerClickable(new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.04, 0.22),
    new THREE.MeshStandardMaterial({ color: 0x26353a, roughness: 0.55 })
  ), 'mcu');
  mcu.position.set(-0.24, 0.07, -0.02);
  mcu.castShadow = true;
  iot.add(mcu);

  const rfShield = registerClickable(new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.025, 0.13),
    new THREE.MeshStandardMaterial({ color: 0xcacfd1, metalness: 0.55, roughness: 0.35 })
  ), 'mcu');
  rfShield.position.set(-0.34, 0.1, -0.02);
  iot.add(rfShield);

  // Sensor MQ-135 ('mq')
  const mqPcb = registerClickable(new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.03, 0.26),
    new THREE.MeshStandardMaterial({ color: 0x354d59, roughness: 0.5 })
  ), 'mq');
  mqPcb.position.set(0.38, 0.065, -0.02);
  iot.add(mqPcb);

  const mqDome = registerClickable(new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.075, 0.11, 20),
    new THREE.MeshStandardMaterial({ color: 0xbcc4c7, metalness: 0.55, roughness: 0.35 })
  ), 'mq');
  mqDome.position.set(0.38, 0.135, -0.02);
  mqDome.castShadow = true;
  iot.add(mqDome);

  const mqHit = registerClickable(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.32, 0.38), hitboxMat), 'mq');
  mqHit.position.set(0.38, 0.16, -0.02);
  iot.add(mqHit);

  // Sensor DHT11 ('dht')
  const dhtCube = registerClickable(new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.14, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x6ea0b5, roughness: 0.55 })
  ), 'dht');
  dhtCube.position.set(-0.46, 0.12, 0.28);
  dhtCube.castShadow = true;
  iot.add(dhtCube);

  const dhtHit = registerClickable(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.28), hitboxMat), 'dht');
  dhtHit.position.set(-0.46, 0.15, 0.28);
  iot.add(dhtHit);

  // Live 3D LCD TFT 1.44" SPI (MCUDEV_TFT1.44 Green PCB -> 'mcu')
  const tftCanvas = document.createElement('canvas');
  tftCanvas.width = 160;
  tftCanvas.height = 160;
  const tftCtx = tftCanvas.getContext('2d');
  const tftTex = new THREE.CanvasTexture(tftCanvas);

  const tftFrame = registerClickable(new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.34, 0.03),
    new THREE.MeshStandardMaterial({ color: 0x2a6950, roughness: 0.6 })
  ), 'mcu');
  tftFrame.position.set(0.05, 0.22, -0.18);
  tftFrame.rotation.x = -0.18;
  tftFrame.castShadow = true;
  iot.add(tftFrame);

  const tftScreen = registerClickable(new THREE.Mesh(
    new THREE.PlaneGeometry(0.25, 0.25),
    new THREE.MeshBasicMaterial({ map: tftTex })
  ), 'mcu');
  tftScreen.position.set(0.05, 0.22, -0.163);
  tftScreen.rotation.x = -0.18;
  iot.add(tftScreen);

  const mcuHit = registerClickable(new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.44, 0.42), hitboxMat), 'mcu');
  mcuHit.position.set(-0.1, 0.22, -0.1);
  iot.add(mcuHit);

  // LED Indicators D1 & D8 ('led')
  const greenLedMat = new THREE.MeshStandardMaterial({ color: 0x4b7765, emissive: 0x3fb68b, emissiveIntensity: 0.08, roughness: 0.3 });
  const redLedMat = new THREE.MeshStandardMaterial({ color: 0x7c4c45, emissive: 0xe06d64, emissiveIntensity: 0.08, roughness: 0.3 });
  const greenBulb = registerClickable(new THREE.Mesh(new THREE.SphereGeometry(0.032, 14, 14), greenLedMat), 'led');
  greenBulb.position.set(-0.02, 0.095, 0.19);
  const redBulb = registerClickable(new THREE.Mesh(new THREE.SphereGeometry(0.032, 14, 14), redLedMat), 'led');
  redBulb.position.set(0.08, 0.095, 0.19);
  const ledHit = registerClickable(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.24), hitboxMat), 'led');
  ledHit.position.set(0.03, 0.12, 0.19);
  iot.add(greenBulb, redBulb, ledHit);

  const ledGlowLight = new THREE.PointLight(0x3fb68b, 0.0, 2.0);
  ledGlowLight.position.set(0.03, 0.18, 0.18);
  iot.add(ledGlowLight);

  // Subtle Drifting Air Particles
  const PARTICLE_COUNT = 140;
  const pPos = new Float32Array(PARTICLE_COUNT * 3);
  const pSpeed = new Float32Array(PARTICLE_COUNT);
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 4.6;
    pPos[i * 3 + 1] = 0.28 + Math.random() * 2.4;
    pPos[i * 3 + 2] = (Math.random() - 0.5) * 4.6;
    pSpeed[i] = 0.16 + Math.random() * 0.28;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({
    color: STATE_COLOR.light.conditioning,
    size: 0.072,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });
  const particles = new THREE.Points(pGeo, pMat);
  roomGroup.add(particles);

  // Optional 3D Labels (Off by default for maximum visual calm; staggered to avoid overlap)
  const hotspotSpecs = [
    { key: 'mcu', label: 'NodeMCU + TFT', world: new THREE.Vector3(-0.82, 1.74, -1.06) },
    { key: 'mq', label: 'MQ-135', world: new THREE.Vector3(-0.05, 1.44, -0.84) },
    { key: 'dht', label: 'DHT11', world: new THREE.Vector3(-1.48, 1.32, -0.22) },
    { key: 'led', label: 'LED D1/D8', world: new THREE.Vector3(-0.62, 0.84, -0.22) },
    { key: 'window', label: 'Ventilasi', world: new THREE.Vector3(-2.45, 2.08, 0.2) },
  ];
  const hotspotNodes = hotspotSpecs.map((spec) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'hotspot-tag';
    el.dataset.comp = spec.key;
    el.style.opacity = '0';
    el.style.pointerEvents = 'none';
    el.innerHTML = `${spec.label}<b>—</b>`;
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      highlightComponent(spec.key, true);
      onSelectComponent(spec.key);
    });
    overlayEl.appendChild(el);
    return { ...spec, el, valEl: el.querySelector('b') };
  });

  // ---- Raycaster Click & Hover Interaction ----
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  let hoveredKey = null;
  let selectedKey = null;
  let downPos = null;

  function highlightComponent(key, lockSelection = false) {
    if (lockSelection) selectedKey = key;
    const activeKey = selectedKey || key;
    if (!activeKey || !HALO_POSITIONS[activeKey]) {
      selectHalo.visible = false;
      selectHaloMat.opacity = 0;
      return;
    }
    const cfg = HALO_POSITIONS[activeKey];
    selectHalo.visible = true;
    selectHalo.position.set(...cfg.pos);
    selectHalo.rotation.set(cfg.rotX || 0, cfg.rotY || 0, 0);
    selectHalo.scale.set(cfg.radius, cfg.radius, 1);
    selectHaloMat.opacity = selectedKey ? 0.8 : 0.48;
  }

  function pickComponentAt(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(interactiveTargets, false);
    if (!hits.length) return null;
    return hits[0].object.userData.componentKey || null;
  }

  renderer.domElement.addEventListener('pointermove', (e) => {
    if (userDragging) return;
    const key = pickComponentAt(e.clientX, e.clientY);
    if (key !== hoveredKey) {
      hoveredKey = key;
      renderer.domElement.style.cursor = key ? 'pointer' : 'grab';
      highlightComponent(key, false);
      onHoverComponent(key ? { key, label: COMPONENT_LABELS[key] || key } : null);
    }
  });

  renderer.domElement.addEventListener('pointerleave', () => {
    if (hoveredKey !== null) {
      hoveredKey = null;
      renderer.domElement.style.cursor = 'grab';
      highlightComponent(null, false);
      onHoverComponent(null);
    }
  });

  renderer.domElement.addEventListener('pointerdown', (e) => {
    downPos = { x: e.clientX, y: e.clientY, t: performance.now() };
  });

  renderer.domElement.addEventListener('pointerup', (e) => {
    if (!downPos) return;
    const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
    const elapsed = performance.now() - downPos.t;
    downPos = null;
    if (dist < 6 && elapsed < 450) {
      const key = pickComponentAt(e.clientX, e.clientY);
      if (key) {
        highlightComponent(key, true);
        onSelectComponent(key);
      }
    }
  });

  let camTransition = null;
  let currentTheme = 'light';
  let currentSnap = { state: 'conditioning', temperature: 27, humidity: 60, adc: 310, ratio: null, dhtValid: true, mqValid: true, tftStateText: 'CONDITIONING', cloudLive: false };
  let showLabels = false;
  let currentElevated = false;
  let particleDriftMult = 1.0;

  function draw3DTftTexture(snap) {
    const ctx = tftCtx;
    ctx.fillStyle = '#141518';
    ctx.fillRect(0, 0, 160, 160);
    const barCol = snap.state === 'normal' ? '#258a68' : snap.state === 'elevated' || snap.state === 'sensor_error' ? '#c5483d' : snap.state === 'calibrating' ? '#3b7ea3' : '#b8832a';
    ctx.fillStyle = barCol;
    ctx.fillRect(0, 0, 160, 28);
    ctx.fillStyle = '#f4f4f5';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('UDARAKITA', 8, 19);
    ctx.font = 'bold 11px monospace';
    ctx.fillText(snap.cloudLive ? 'CLOUD' : 'DEMO', 112, 19);

    ctx.fillStyle = '#202126';
    ctx.fillRect(8, 36, 144, 24);
    ctx.fillStyle = '#f4f4f5';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(snap.tftStateText, 14, 52);

    ctx.fillStyle = '#202126';
    ctx.fillRect(8, 68, 68, 44);
    ctx.fillRect(84, 68, 68, 44);
    ctx.fillStyle = '#a1a1aa';
    ctx.font = '10px sans-serif';
    ctx.fillText('SUHU', 15, 82);
    ctx.fillText('LEMBAP', 91, 82);
    ctx.fillStyle = '#f4f4f5';
    ctx.font = 'bold 16px monospace';
    ctx.fillText(snap.dhtValid ? `${snap.temperature.toFixed(1)}C` : '--.-', 13, 104);
    ctx.fillText(snap.dhtValid ? `${Math.round(snap.humidity)}%` : '--%', 91, 104);

    ctx.fillStyle = '#202126';
    ctx.fillRect(8, 118, 144, 34);
    ctx.fillStyle = '#e4e4e7';
    ctx.font = '11px monospace';
    ctx.fillText(snap.mqValid ? `ADC: ${Math.round(snap.adc)}` : 'ADC: ---', 14, 132);
    ctx.fillText(snap.ratio !== null ? `RASIO: ${snap.ratio.toFixed(2)}x` : 'RASIO: --', 14, 147);
    tftTex.needsUpdate = true;
  }

  function applyStateColors() {
    const map = STATE_COLOR[currentTheme];
    const colHex = map[currentSnap.state] || map.conditioning;
    ringMat.color.setHex(colHex);
    pMat.color.setHex(colHex);
    currentElevated = currentSnap.state === 'elevated';
    pMat.opacity = currentElevated ? 0.62 : (currentTheme === 'light' ? 0.36 : 0.42);
    particleDriftMult = currentElevated ? 1.8 : 1.0;

    const greenOn = currentSnap.state === 'normal';
    const redOn = currentSnap.state === 'elevated';
    greenLedMat.emissiveIntensity = greenOn ? 1.9 : 0.06;
    redLedMat.emissiveIntensity = redOn ? 2.0 : 0.06;
    if (greenOn) {
      ledGlowLight.color.setHex(0x3fb68b);
      ledGlowLight.intensity = 0.6;
    } else if (redOn) {
      ledGlowLight.color.setHex(0xe06d64);
      ledGlowLight.intensity = 0.75;
    } else {
      ledGlowLight.intensity = 0.0;
    }
  }

  function updateTelemetry(snap) {
    currentSnap = snap;
    applyStateColors();
    draw3DTftTexture(snap);
    hotspotNodes[0].valEl.textContent = snap.tftStateText;
    hotspotNodes[1].valEl.textContent = snap.mqValid ? `${Math.round(snap.adc)} ADC` : 'ERR';
    hotspotNodes[2].valEl.textContent = snap.dhtValid ? `${snap.temperature.toFixed(1)}°C` : 'ERR';
    hotspotNodes[3].valEl.textContent = snap.state === 'normal' ? 'Hijau' : snap.state === 'elevated' ? 'Merah' : 'Mati';
    hotspotNodes[4].valEl.textContent = currentElevated ? 'Buka' : 'Tenang';
  }

  function setTheme(themeName) {
    currentTheme = themeName === 'calm-dark' ? 'dark' : 'light';
    const pal = STUDIO_PALETTES[currentTheme];
    scene.background.setHex(pal.bg);
    matPlinth.color.setHex(pal.plinth);
    matWall.color.setHex(pal.wall);
    matTrim.color.setHex(pal.wallTrim);
    matDesk.color.setHex(pal.desk);
    matLeg.color.setHex(pal.deskLegs);
    matRug.color.setHex(pal.rug);
    matGlass.color.setHex(pal.windowGlass);
    matFloor.map = makeWoodTexture(pal.floorBase, pal.floorGrain);
    matFloor.needsUpdate = true;
    hemiLight.color.setHex(pal.ambientSky);
    hemiLight.groundColor.setHex(pal.ambientGround);
    hemiLight.intensity = pal.ambientIntensity;
    keyLight.color.setHex(pal.keyColor);
    keyLight.intensity = pal.keyIntensity;
    fillLight.intensity = pal.fillIntensity;
    rimLight.intensity = pal.rimIntensity;
    shadowMat.opacity = pal.shadowOpacity;
    selectHaloMat.color.setHex(pal.haloColor);
    applyStateColors();
  }

  function setCameraPreset(name) {
    const preset = CAMERA_PRESETS[name] || CAMERA_PRESETS.room;
    camTransition = {
      startPos: camera.position.clone(),
      endPos: new THREE.Vector3(...preset.pos),
      startTarget: controls.target.clone(),
      endTarget: new THREE.Vector3(...preset.target),
      progress: 0,
    };
  }

  function setAutoRotate(enabled) {
    autoSwayEnabled = Boolean(enabled);
  }

  function setShowLabels(enabled) {
    showLabels = Boolean(enabled);
    if (!showLabels) {
      for (const hs of hotspotNodes) {
        hs.el.style.opacity = '0';
        hs.el.style.pointerEvents = 'none';
      }
    }
  }

  function selectComponent(key) {
    highlightComponent(key, true);
    if (key && CAMERA_PRESETS[key]) setCameraPreset(key);
  }

  function clearSelection() {
    selectedKey = null;
    highlightComponent(hoveredKey, false);
  }

  function getProjectedScreenPoint(key) {
    const cfg = HALO_POSITIONS[key];
    if (!cfg) return null;
    const v = new THREE.Vector3(...cfg.pos).project(camera);
    const rect = renderer.domElement.getBoundingClientRect();
    return {
      x: rect.left + (v.x * 0.5 + 0.5) * rect.width,
      y: rect.top + (-v.y * 0.5 + 0.5) * rect.height,
    };
  }

  function onResize() {
    const w = containerEl.clientWidth || 800;
    const h = containerEl.clientHeight || 600;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  window.addEventListener('resize', onResize);

  const projVec = new THREE.Vector3();
  const clock = new THREE.Clock();
  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;

    if (camTransition) {
      camTransition.progress = Math.min(1, camTransition.progress + dt * 2.2);
      const ease = 1 - Math.pow(1 - camTransition.progress, 3);
      camera.position.lerpVectors(camTransition.startPos, camTransition.endPos, ease);
      controls.target.lerpVectors(camTransition.startTarget, camTransition.endTarget, ease);
      if (camTransition.progress >= 1) camTransition = null;
    } else if (autoSwayEnabled && !userDragging) {
      // Gentle front-cutaway sway so camera never spins behind opaque back walls
      const offset = camera.position.clone().sub(controls.target);
      const radiusXZ = Math.hypot(offset.x, offset.z);
      if (radiusXZ > 1.2) {
        let az = Math.atan2(offset.x, offset.z);
        az += swayDir * dt * 0.085;
        if (az > 1.2) { az = 1.2; swayDir = -1; }
        if (az < 0.34) { az = 0.34; swayDir = 1; }
        offset.x = Math.sin(az) * radiusXZ;
        offset.z = Math.cos(az) * radiusXZ;
        camera.position.copy(controls.target).add(offset);
      }
    }

    const arr = pGeo.attributes.position.array;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const idx = i * 3;
      arr[idx] += dt * pSpeed[i] * 0.42 * particleDriftMult;
      arr[idx + 1] += Math.sin(elapsed * 0.75 + i) * dt * 0.08;
      arr[idx + 2] += Math.cos(elapsed * 0.55 + i * 0.7) * dt * 0.07;
      if (arr[idx] > 2.35) {
        arr[idx] = -2.35;
        arr[idx + 1] = 0.32 + Math.random() * 2.2;
        arr[idx + 2] = (Math.random() - 0.5) * 4.3;
      }
    }
    pGeo.attributes.position.needsUpdate = true;

    const pulse = 1 + Math.sin(elapsed * (currentElevated ? 2.8 : 1.1)) * 0.03;
    auraRing.scale.set(pulse, pulse, 1);

    if (selectHalo.visible) {
      const hPulse = 1 + Math.sin(elapsed * 3.2) * 0.05;
      const activeKey = selectedKey || hoveredKey;
      const baseR = (activeKey && HALO_POSITIONS[activeKey]?.radius) || 0.3;
      selectHalo.scale.set(baseR * hPulse, baseR * hPulse, 1);
    }

    controls.update();
    renderer.render(scene, camera);

    if (showLabels) {
      const w = containerEl.clientWidth || 800;
      const h = containerEl.clientHeight || 600;
      for (const hs of hotspotNodes) {
        projVec.copy(hs.world).project(camera);
        const sx = (projVec.x * 0.5 + 0.5) * w;
        const sy = (-projVec.y * 0.5 + 0.5) * h;
        const visible = projVec.z < 1 && sx > 72 && sx < (w - 72) && sy > 76 && sy < (h - 82);
        hs.el.style.opacity = visible ? '0.96' : '0';
        hs.el.style.pointerEvents = visible ? 'auto' : 'none';
        if (visible) {
          hs.el.style.left = `${sx}px`;
          hs.el.style.top = `${sy}px`;
        }
      }
    }
  }
  animate();

  return {
    isWebGL: true,
    updateTelemetry,
    setTheme,
    setCameraPreset,
    setAutoRotate,
    setShowLabels,
    selectComponent,
    clearSelection,
    getProjectedScreenPoint,
    resize: onResize,
  };
}

function createFallback2DScene(containerEl, canvas, callbacks = {}) {
  const { onSelectComponent = () => {} } = callbacks;
  canvas.hidden = false;
  const ctx = canvas.getContext('2d');
  let snap = { state: 'conditioning', temperature: 27, humidity: 60, adc: 310, ratio: null, tftStateText: 'CONDITIONING' };
  let theme = 'calm-light';

  canvas.style.cursor = 'pointer';
  canvas.addEventListener('click', () => onSelectComponent('mcu'));

  function draw() {
    const w = containerEl.clientWidth || 800;
    const h = containerEl.clientHeight || 600;
    canvas.width = w;
    canvas.height = h;
    const isDark = theme === 'calm-dark';
    ctx.fillStyle = isDark ? '#111113' : '#faf9f7';
    ctx.fillRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h * 0.48;
    const accent = snap.state === 'normal' ? (isDark ? '#3fb68b' : '#1d7a5f') : snap.state === 'elevated' ? '#c5483d' : '#b47818';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 100);
    ctx.lineTo(cx + 165, cy - 18);
    ctx.lineTo(cx, cy + 64);
    ctx.lineTo(cx - 165, cy - 18);
    ctx.closePath();
    ctx.fillStyle = isDark ? '#18181b' : '#ffffff';
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isDark ? '#f2f2f3' : '#1c1b19';
    ctx.font = '600 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`UdaraKita 3D · ${snap.tftStateText}`, cx, cy - 10);
    ctx.font = '13px monospace';
    ctx.fillText(`${snap.temperature.toFixed(1)}°C  |  ${Math.round(snap.humidity)}%  |  ${Math.round(snap.adc)} ADC`, cx, cy + 16);
  }
  window.addEventListener('resize', draw);
  draw();

  return {
    isWebGL: false,
    updateTelemetry(next) { snap = next; draw(); },
    setTheme(next) { theme = next; draw(); },
    setCameraPreset() {},
    setAutoRotate() {},
    setShowLabels() {},
    selectComponent() {},
    clearSelection() {},
    getProjectedScreenPoint() { return null; },
    resize: draw,
  };
}
