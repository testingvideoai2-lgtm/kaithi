import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export type CameraMode = 'chase' | 'cabin' | 'fps';

export interface CharacterRig {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  head: THREE.Mesh;
  torchCone?: THREE.Mesh;
  lanternLight?: THREE.PointLight;
  setWalk: (phase: number, crouch: boolean) => void;
  setGesture: (gesture: string, time: number) => void;
}

export interface LorryRig {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  body: THREE.Group;
  cabAnchor: THREE.Vector3; // local eye position inside cabin for Cabin FPS mode
  steeringWheel: THREE.Object3D | null;
  wipers: THREE.Object3D[];
  speedNeedle: THREE.Object3D | null;
  headlightLeft: THREE.SpotLight | null;
  headlightRight: THREE.SpotLight | null;
  beamLeft: THREE.Mesh;
  beamRight: THREE.Mesh;
  tailGlow: THREE.MeshStandardMaterial;
  cratesOnBed: THREE.Mesh[];
  hornFlash: THREE.Mesh;
  isGlb: boolean;
  setWheelSpin: (spin: number, steer: number) => void;
  updateCabinDetails: (speedRatio: number, steer: number, elapsed: number) => void;
}

/**
 * Checks safely whether /models/lorry.glb exists as a real binary GLB (not an
 * SPA HTML fallback). Returns null cleanly if missing so zero parse errors occur.
 */
async function tryLoadCustomLorryGlb(): Promise<THREE.Group | null> {
  try {
    const res = await fetch('/models/lorry.glb', { method: 'HEAD' });
    if (!res.ok) return null;
    const ctype = (res.headers.get('content-type') || '').toLowerCase();
    if (ctype.includes('text/html') || ctype.includes('text/plain')) return null;

    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync('/models/lorry.glb');
    return gltf.scene;
  } catch {
    return null;
  }
}

export function createWetRoadTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#151f2d';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const shade = 20 + Math.floor(Math.random() * 26);
    ctx.fillStyle = `rgb(${shade}, ${shade + 8}, ${shade + 18})`;
    ctx.fillRect(x, y, 2, 2 + Math.random() * 4);
  }

  const grad = ctx.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, 'rgba(9,16,28,0.6)');
  grad.addColorStop(0.24, 'rgba(56,92,135,0.18)');
  grad.addColorStop(0.5, 'rgba(20,30,45,0)');
  grad.addColorStop(0.76, 'rgba(56,92,135,0.18)');
  grad.addColorStop(1, 'rgba(9,16,28,0.6)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  ctx.fillStyle = '#94a3b8';
  ctx.globalAlpha = 0.42;
  ctx.fillRect(18, 0, 10, 512);
  ctx.fillRect(484, 0, 10, 512);

  ctx.globalAlpha = 0.82;
  ctx.fillStyle = '#f59e0b';
  for (let y = 20; y < 512; y += 128) {
    ctx.fillRect(248, y, 16, 68);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

export function createLorryBannerTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  // Classic 1990s South Indian wooden goods-carrier painted sideboards
  ctx.fillStyle = '#6c2710';
  ctx.fillRect(0, 0, 512, 192);

  ctx.fillStyle = '#b45309';
  ctx.fillRect(8, 10, 496, 172);

  // Folk trim bands
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(8, 14, 496, 20);
  ctx.fillRect(8, 158, 496, 20);

  // Red ornamental panel
  ctx.fillStyle = '#8b1a1a';
  ctx.fillRect(8, 42, 496, 108);

  // White pinstripe border
  ctx.strokeStyle = '#fef3c7';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 48, 476, 96);

  // Corner lotus diamonds
  ctx.fillStyle = '#fde68a';
  [58, 454].forEach((cx) => {
    ctx.beginPath();
    ctx.moveTo(cx, 62);
    ctx.lineTo(cx + 28, 96);
    ctx.lineTo(cx, 130);
    ctx.lineTo(cx - 28, 96);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8b1a1a';
    ctx.beginPath();
    ctx.arc(cx, 96, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde68a';
  });

  // Medical relief badge center
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.arc(256, 96, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(246, 70, 20, 52);
  ctx.fillRect(230, 86, 52, 20);

  // Subtle horizontal teak plank grooves
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 3;
  for (let y = 30; y < 192; y += 30) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Painted vertical rib dividers
  ctx.fillStyle = 'rgba(28, 18, 12, 0.35)';
  [112, 184, 328, 400].forEach((rx) => {
    ctx.fillRect(rx - 3, 10, 6, 172);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

function createTarpaulinTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#2d3b4c';
  ctx.fillRect(0, 0, 256, 256);

  // Woven canvas cross-hatch
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let i = 0; i < 256; i += 4) {
    ctx.fillRect(i, 0, 1, 256);
    ctx.fillRect(0, i, 256, 1);
  }
  // Rain darkening bands along folds
  const foldGrad = ctx.createLinearGradient(0, 0, 0, 256);
  for (let s = 0; s <= 4; s++) {
    foldGrad.addColorStop(s / 4, s % 2 === 0 ? 'rgba(0,0,0,0.22)' : 'rgba(130,170,220,0.12)');
  }
  ctx.fillStyle = foldGrad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  return tex;
}

function createDashboardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#101820';
  ctx.fillRect(0, 0, 256, 96);

  // Two round backlit 1990s analog dials
  [76, 180].forEach((cx, idx) => {
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(cx, 48, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 2;
    for (let a = -2.2; a <= 0.65; a += 0.45) {
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 20, 48 + Math.sin(a) * 20);
      ctx.lineTo(cx + Math.cos(a) * 27, 48 + Math.sin(a) * 27);
      ctx.stroke();
    }
    ctx.fillStyle = idx === 0 ? '#fde68a' : '#f87171';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(idx === 0 ? 'KM/H' : 'FUEL', cx, 66);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createGroundTexture(colorHex: string, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = colorHex;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.16)' : 'rgba(180,210,255,0.06)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3 + Math.random() * 5, 3 + Math.random() * 5);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 10, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.75)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.34)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Soft volumetric headlight beam using custom Fresnel + axial falloff GLSL
 * so beams dissolve smoothly into the monsoon fog instead of hard cone edges.
 */
function createSoftHeadlightBeamMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0xffe19c) },
      uIntensity: { value: 0.28 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vec3 viewDir = normalize(vViewPos);
        // Edge softness (fades smoothly to zero along silhouette rim)
        float fresnel = pow(abs(dot(normalize(vNormalView), viewDir)), 1.9);
        // vUv.y = 1 near lamp apex, 0 at far cone opening
        float axial = smoothstep(0.0, 0.78, vUv.y) * smoothstep(1.0, 0.88, vUv.y);
        float alpha = fresnel * axial * uIntensity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

function createRoadLightPoolTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 128, 8, 128, 128, 122);
  g.addColorStop(0, 'rgba(255, 232, 165, 0.42)');
  g.addColorStop(0.45, 'rgba(251, 191, 36, 0.16)');
  g.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSculptedWheel(tireMat: THREE.Material, rimMat: THREE.Material, hubMat: THREE.Material): THREE.Group {
  const pivot = new THREE.Group();
  const spinGroup = new THREE.Group();

  // Tire profile via LatheGeometry for rounded sidewalls
  const pts = [
    new THREE.Vector2(0.28, -0.19),
    new THREE.Vector2(0.46, -0.19),
    new THREE.Vector2(0.54, -0.13),
    new THREE.Vector2(0.55, 0),
    new THREE.Vector2(0.54, 0.13),
    new THREE.Vector2(0.46, 0.19),
    new THREE.Vector2(0.28, 0.19),
  ];
  const tireGeo = new THREE.LatheGeometry(pts, 18);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  spinGroup.add(tire);

  // Dish steel rim
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.27, 0.34, 14), rimMat);
  rim.rotation.z = Math.PI / 2;
  spinGroup.add(rim);

  // Inner dark hubcap
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.4, 10), hubMat);
  hub.rotation.z = Math.PI / 2;
  spinGroup.add(hub);

  // 6 lug nuts for crisp close-up silhouette
  const lugGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.42, 6);
  lugGeo.rotateZ(Math.PI / 2);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const lug = new THREE.Mesh(lugGeo, hubMat);
    lug.position.set(0, Math.sin(a) * 0.2, Math.cos(a) * 0.2);
    spinGroup.add(lug);
  }

  pivot.add(spinGroup);
  pivot.userData.spinGroup = spinGroup;
  return pivot;
}

export function createLorry(
  bannerTex: THREE.CanvasTexture,
  shadowTex: THREE.CanvasTexture,
  enableSpotLights: boolean,
): LorryRig {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  // Soft ground contact shadow
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.0, 8.6),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.78,
    }),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.03;
  group.add(contactShadow);

  // Soft projected headlight ground pool decal (works even on Low tier without real shadows/spots)
  const poolTex = createRoadLightPoolTexture();
  const lightPool = new THREE.Mesh(
    new THREE.PlaneGeometry(11.5, 22),
    new THREE.MeshBasicMaterial({
      map: poolTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  lightPool.rotation.x = -Math.PI / 2;
  lightPool.position.set(0, 0.055, -13.5);
  group.add(lightPool);

  // Materials with clear roughness/metalness contrast
  const chassisMat = new THREE.MeshStandardMaterial({ color: 0x181f29, roughness: 0.78, metalness: 0.42 });
  const cabMat = new THREE.MeshStandardMaterial({ color: 0x1f4959, roughness: 0.36, metalness: 0.38 });
  const cabRoofMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.42, metalness: 0.16 });
  const fenderMat = new THREE.MeshStandardMaterial({ color: 0x162130, roughness: 0.56, metalness: 0.25 });
  const trimYellow = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.46, metalness: 0.18 });
  const rustRed = new THREE.MeshStandardMaterial({ color: 0x8b1a1a, roughness: 0.62, metalness: 0.22 });
  const woodCargoMat = new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.7, metalness: 0.04 });
  const tarpTex = createTarpaulinTexture(4);
  const tarpMat = new THREE.MeshStandardMaterial({
    map: tarpTex,
    roughness: 0.88,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x67a8d9,
    roughness: 0.08,
    metalness: 0.05,
    transparent: true,
    opacity: 0.42,
    clearcoat: 1.0,
    depthWrite: false,
  });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdbe4ee, roughness: 0.2, metalness: 0.92 });
  const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.82, metalness: 0.18 });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff7d6,
    emissive: 0xfde047,
    emissiveIntensity: 3.2,
    roughness: 0.1,
  });
  const fogLampMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 2.2,
    roughness: 0.15,
  });
  const tailGlow = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.8,
    roughness: 0.28,
  });

  // ---- LADDER CHASSIS & UNDERBODY ----
  const railGeo = new THREE.BoxGeometry(0.2, 0.28, 6.45);
  const leftRail = new THREE.Mesh(railGeo, chassisMat);
  leftRail.position.set(-0.68, 0.82, -0.15);
  leftRail.castShadow = true;
  body.add(leftRail);
  const rightRail = leftRail.clone();
  rightRail.position.x = 0.68;
  body.add(rightRail);

  const deckCross = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.14, 6.25), chassisMat);
  deckCross.position.set(0, 0.92, -0.1);
  body.add(deckCross);

  // Cylindrical diesel fuel tank on left side with straps
  const fuelTank = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.38, 14), chromeMat);
  fuelTank.rotation.x = Math.PI / 2;
  fuelTank.position.set(-1.08, 0.72, -0.05);
  body.add(fuelTank);

  // Spare wheel hung underneath rear cargo bed
  const spareTire = new THREE.Mesh(
    new THREE.TorusGeometry(0.38, 0.14, 8, 16),
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 }),
  );
  spareTire.rotation.x = Math.PI / 2;
  spareTire.position.set(0, 0.62, 2.2);
  body.add(spareTire);

  // Vertical chrome exhaust stack behind cab right flank
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 2.38, 10), chromeMat);
  exhaust.position.set(1.24, 2.15, -0.82);
  body.add(exhaust);
  const exTip = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.068, 0.28, 10), chromeMat);
  exTip.position.set(1.24, 3.38, -0.78);
  exTip.rotation.x = 0.42;
  body.add(exTip);

  // ---- WOODEN CARGO BED & STEEL STAKE RIBS ----
  const cargoBed = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.2, 3.92), chassisMat);
  cargoBed.position.set(0, 1.06, 1.08);
  cargoBed.castShadow = true;
  body.add(cargoBed);

  const sideGeo = new THREE.BoxGeometry(0.14, 1.56, 3.88);
  const leftSide = new THREE.Mesh(sideGeo, woodCargoMat);
  leftSide.position.set(-1.22, 1.92, 1.08);
  leftSide.castShadow = true;
  body.add(leftSide);

  const rightSide = new THREE.Mesh(sideGeo, woodCargoMat);
  rightSide.position.set(1.22, 1.92, 1.08);
  rightSide.castShadow = true;
  body.add(rightSide);

  // Steel vertical stake ribs & rope hooks along flanks
  const ribGeo = new THREE.BoxGeometry(0.08, 1.62, 0.09);
  [-1.29, 1.29].forEach((rx) => {
    for (let z = -0.6; z <= 2.8; z += 0.85) {
      const rib = new THREE.Mesh(ribGeo, fenderMat);
      rib.position.set(rx, 1.92, z);
      body.add(rib);
    }
  });

  // Painted rear drop tailgate with latches
  const backTail = new THREE.Mesh(new THREE.BoxGeometry(2.54, 1.08, 0.14), woodCargoMat);
  backTail.position.set(0, 1.68, 2.98);
  backTail.castShadow = true;
  body.add(backTail);

  const frontBulkhead = new THREE.Mesh(new THREE.BoxGeometry(2.54, 1.9, 0.14), rustRed);
  frontBulkhead.position.set(0, 2.08, -0.82);
  body.add(frontBulkhead);

  // ---- SCULPTED ARCADED TARPAULIN & HOOP BOWS ----
  const tarpShape = new THREE.Shape();
  tarpShape.absarc(0, 0, 1.32, 0, Math.PI, false);
  const tarpGeo = new THREE.ExtrudeGeometry(tarpShape, {
    depth: 3.82,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.04,
    bevelSegments: 2,
    curveSegments: 16,
  });
  tarpGeo.translate(0, 0, -1.91);
  // Subtle organic cloth drape ripple
  const tPos = tarpGeo.attributes.position;
  for (let i = 0; i < tPos.count; i++) {
    const pz = tPos.getZ(i);
    const py = tPos.getY(i);
    if (py > 0.1) {
      tPos.setY(i, py + Math.sin(pz * 3.8) * 0.032);
    }
  }
  tarpGeo.computeVertexNormals();
  const tarpArch = new THREE.Mesh(tarpGeo, tarpMat);
  tarpArch.scale.set(1.0, 0.56, 1.0);
  tarpArch.position.set(0, 2.66, 1.08);
  tarpArch.castShadow = true;
  body.add(tarpArch);

  // Tie-down rope straps across tarpaulin skirt
  const strapGeo = new THREE.BoxGeometry(0.05, 0.34, 0.06);
  [-1.31, 1.31].forEach((sx) => {
    for (let z = -0.5; z <= 2.6; z += 0.78) {
      const strap = new THREE.Mesh(strapGeo, trimYellow);
      strap.position.set(sx, 2.55, z);
      body.add(strap);
    }
  });

  // Rear mudflaps
  const flapGeo = new THREE.BoxGeometry(0.46, 0.54, 0.05);
  [-1.08, 1.08].forEach((fx) => {
    const flap = new THREE.Mesh(flapGeo, darkTrimMat);
    flap.position.set(fx, 0.52, 2.94);
    body.add(flap);
  });

  // Medicine crates inside rear cargo bed
  const cratesOnBed: THREE.Mesh[] = [];
  const crateMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 });
  for (let i = 0; i < 3; i++) {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.62, 0.76), crateMat);
    crate.position.set(-0.65 + i * 0.65, 1.48, 1.85 - (i % 2) * 0.8);
    const cross = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.1, 0.79),
      new THREE.MeshBasicMaterial({ color: 0xfef3c7 }),
    );
    crate.add(cross);
    const crossV = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.42, 0.79),
      new THREE.MeshBasicMaterial({ color: 0xfef3c7 }),
    );
    crate.add(crossV);
    body.add(crate);
    cratesOnBed.push(crate);
  }

  // ---- ROUNDED 1990s INDIAN GOODS LORRY CAB ----
  // Built from curved beveled hood, slender pillars, and rounded roof dome
  // so Cabin First-Person mode has an unobstructed view through the windshield.
  // 1) Rounded nose hood via beveled ExtrudeGeometry
  const hoodShape = new THREE.Shape();
  hoodShape.moveTo(-2.62, 1.04);
  hoodShape.lineTo(-2.62, 2.04);
  hoodShape.lineTo(-3.28, 1.94);
  hoodShape.quadraticCurveTo(-3.56, 1.88, -3.56, 1.54);
  hoodShape.lineTo(-3.52, 1.04);
  hoodShape.closePath();
  const hoodGeo = new THREE.ExtrudeGeometry(hoodShape, {
    depth: 1.92,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.08,
    bevelSegments: 3,
  });
  hoodGeo.rotateY(Math.PI / 2);
  hoodGeo.translate(-0.96, 0, 0);
  const hood = new THREE.Mesh(hoodGeo, cabMat);
  hood.castShadow = true;
  body.add(hood);

  // 2) Rounded cab floor, rear wall, and curved lower doors (leaving cabin open for FPS!)
  const cabFloor = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.18, 1.85), darkTrimMat);
  cabFloor.position.set(0, 1.08, -1.78);
  body.add(cabFloor);

  const cabRear = new THREE.Mesh(new THREE.BoxGeometry(2.34, 2.08, 0.18), cabMat);
  cabRear.position.set(0, 2.1, -0.94);
  cabRear.castShadow = true;
  body.add(cabRear);

  [-1.12, 1.12].forEach((dx) => {
    const lowerDoor = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.92, 1.76), cabMat);
    lowerDoor.position.set(dx, 1.54, -1.8);
    lowerDoor.castShadow = true;
    body.add(lowerDoor);

    const doorStripe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 1.78), trimYellow);
    doorStripe.position.set(dx, 1.76, -1.8);
    body.add(doorStripe);

    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.06, 0.2), chromeMat);
    handle.position.set(dx, 1.62, -1.32);
    body.add(handle);

    // Side window pane (transparent physical glass)
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.72, 1.12), glassMat);
    sideGlass.position.set(dx, 2.38, -1.66);
    body.add(sideGlass);
  });

  // 3) Slender A-pillars, B-pillars, and rounded roof dome
  [
    [-1.08, -2.56, 0.16],
    [1.08, -2.56, 0.16],
    [0, -2.6, 0], // center divider for classic split windshield
  ].forEach(([px, pz, tiltZ]) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.96, 0.1), cabMat);
    pillar.position.set(px, 2.48, pz);
    pillar.rotation.x = 0.2;
    pillar.rotation.z = tiltZ * 0.2;
    body.add(pillar);
  });

  // Rounded front mudguard wheel-arch fenders
  const fenderGeo = new THREE.CylinderGeometry(0.68, 0.68, 0.48, 16, 1, false, 0, Math.PI);
  fenderGeo.rotateZ(Math.PI / 2);
  [-1.12, 1.12].forEach((fx) => {
    const fender = new THREE.Mesh(fenderGeo, fenderMat);
    fender.position.set(fx, 0.92, -2.42);
    fender.scale.set(1, 0.78, 1.18);
    fender.castShadow = true;
    body.add(fender);
  });

  // Curved cab roof crown (smooth rounded top)
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-1.14, 0);
  roofShape.quadraticCurveTo(-1.14, 0.28, -0.78, 0.34);
  roofShape.lineTo(0.78, 0.34);
  roofShape.quadraticCurveTo(1.14, 0.28, 1.14, 0);
  roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 1.78,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 3,
  });
  roofGeo.translate(0, 0, -0.89);
  const cabRoof = new THREE.Mesh(roofGeo, cabRoofMat);
  cabRoof.position.set(0, 2.9, -1.78);
  cabRoof.castShadow = true;
  body.add(cabRoof);

  // Classic South Indian curved painted sun-visor brow above split windshield
  const visor = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.2, 0.48), rustRed);
  visor.position.set(0, 2.98, -2.66);
  visor.rotation.x = 0.26;
  body.add(visor);
  const visorTrim = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.07, 0.5), trimYellow);
  visorTrim.position.set(0, 2.9, -2.8);
  visorTrim.rotation.x = 0.26;
  body.add(visorTrim);

  // Carrier roof rack & amber clearance lamps
  const markerGeo = new THREE.SphereGeometry(0.085, 8, 6);
  [-0.75, 0, 0.75].forEach((mx) => {
    const m = new THREE.Mesh(markerGeo, headlightMat);
    m.position.set(mx, 3.31, -2.26);
    body.add(m);
  });

  // ---- SPLIT WINDSHIELD & ANIMATED WIPER BLADES ----
  const winGlassL = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.76), glassMat);
  winGlassL.position.set(-0.52, 2.46, -2.58);
  winGlassL.rotation.x = -0.2;
  body.add(winGlassL);
  const winGlassR = winGlassL.clone();
  winGlassR.position.x = 0.52;
  body.add(winGlassR);

  const wipers: THREE.Object3D[] = [];
  [-0.48, 0.52].forEach((wx) => {
    const wpPivot = new THREE.Group();
    wpPivot.position.set(wx, 2.1, -2.64);
    wpPivot.rotation.x = -0.2;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.52, 0.032), darkTrimMat);
    arm.position.set(0, 0.25, -0.02);
    wpPivot.add(arm);
    body.add(wpPivot);
    wipers.push(wpPivot);
  });

  // ---- SIDE MIRRORS (TUBULAR BRACKETS + REFLECTIVE GLASS) ----
  const mirrorMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.06, metalness: 0.98 });
  [-1, 1].forEach((side) => {
    const armTop = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.44, 6), chromeMat);
    armTop.rotation.z = Math.PI / 2;
    armTop.position.set(side * 1.28, 2.66, -2.24);
    body.add(armTop);
    const armBot = armTop.clone();
    armBot.position.y = 2.12;
    body.add(armBot);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.58, 6), chromeMat);
    bar.position.set(side * 1.48, 2.39, -2.24);
    body.add(bar);

    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.42, 0.2), fenderMat);
    housing.position.set(side * 1.5, 2.39, -2.24);
    body.add(housing);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.38), mirrorMat);
    glass.rotation.y = side * -Math.PI * 0.08;
    glass.position.set(side * 1.5, 2.39, -2.13);
    body.add(glass);
  });

  // ---- CHROME GRILLE, HEADLAMP BEZELS & PAINTED BUMPER ----
  const grilleRecess = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.54, 0.1), darkTrimMat);
  grilleRecess.position.set(0, 1.44, -3.59);
  body.add(grilleRecess);

  for (let s = 0; s < 4; s++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.045, 0.06), chromeMat);
    slat.position.set(0, 1.26 + s * 0.12, -3.64);
    body.add(slat);
  }
  const badgePlate = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.16, 0.05), trimYellow);
  badgePlate.position.set(0, 1.04, -3.63);
  body.add(badgePlate);

  // Heavy painted bumper with end-cap reflectors
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.56, 0.28, 0.3), trimYellow);
  bumper.position.set(0, 0.88, -3.56);
  bumper.castShadow = true;
  body.add(bumper);
  const bumperBand = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.09, 0.32), rustRed);
  bumperBand.position.set(0, 0.88, -3.56);
  body.add(bumperBand);

  // Round headlights inside chrome bezels + lower amber fog lamps
  const lampGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.1, 14);
  const bezelGeo = new THREE.TorusGeometry(0.2, 0.032, 8, 16);
  [-0.88, 0.88].forEach((hx) => {
    const lamp = new THREE.Mesh(lampGeo, headlightMat);
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set(hx, 1.32, -3.6);
    body.add(lamp);
    const bezel = new THREE.Mesh(bezelGeo, chromeMat);
    bezel.position.set(hx, 1.32, -3.64);
    body.add(bezel);

    const fog = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.08), fogLampMat);
    fog.position.set(hx * 0.72, 0.88, -3.72);
    body.add(fog);
  });

  // Rear bumper & twin tail/indicator lamps
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.52, 0.24, 0.22), trimYellow);
  rearBumper.position.set(0, 0.84, 3.08);
  body.add(rearBumper);
  [-0.92, 0.92].forEach((tx) => {
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.18, 0.1), tailGlow);
    tail.position.set(tx, 1.0, 3.06);
    body.add(tail);
  });

  // ---- CABIN INTERIOR (For Cabin First-Person Camera!) ----
  const dashBody = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.42, 0.56), darkTrimMat);
  dashBody.position.set(0, 1.9, -2.38);
  body.add(dashBody);

  const gaugePanel = new THREE.Mesh(
    new THREE.PlaneGeometry(0.76, 0.28),
    new THREE.MeshBasicMaterial({ map: createDashboardTexture() }),
  );
  gaugePanel.position.set(0.5, 2.02, -2.09);
  gaugePanel.rotation.x = -0.18;
  body.add(gaugePanel);

  // Speedometer needle animated with speed
  const speedNeedle = new THREE.Group();
  speedNeedle.position.set(0.32, 2.02, -2.08);
  const needleBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.015, 0.11, 0.01),
    new THREE.MeshBasicMaterial({ color: 0xf97316 }),
  );
  needleBar.position.y = 0.045;
  speedNeedle.add(needleBar);
  body.add(speedNeedle);

  // Right-hand-drive Indian lorry steering column & wheel (driver sits on RIGHT side: +X!)
  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(0.52, 2.1, -1.94);
  steeringWheel.rotation.x = 0.48;
  const swRim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.024, 8, 20), darkTrimMat);
  steeringWheel.add(swRim);
  const swHub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 10), trimYellow);
  swHub.rotation.x = Math.PI / 2;
  steeringWheel.add(swHub);
  for (let s = 0; s < 3; s++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.22, 0.02), chromeMat);
    spoke.rotation.z = (s * Math.PI * 2) / 3;
    spoke.position.set(Math.sin((s * Math.PI * 2) / 3) * -0.11, Math.cos((s * Math.PI * 2) / 3) * 0.11, 0);
    steeringWheel.add(spoke);
  }
  body.add(steeringWheel);

  // Gear lever & vinyl bench seat
  const gearStick = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.56, 6), chromeMat);
  gearStick.position.set(0.08, 1.48, -1.92);
  gearStick.rotation.x = -0.14;
  body.add(gearStick);
  const gearKnob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), rustRed);
  gearKnob.position.set(0.08, 1.77, -1.96);
  body.add(gearKnob);

  const seat = new THREE.Mesh(
    new THREE.BoxGeometry(2.04, 0.34, 0.62),
    new THREE.MeshStandardMaterial({ color: 0x3b2a22, roughness: 0.85 }),
  );
  seat.position.set(0, 1.38, -1.32);
  body.add(seat);

  // Subtle amber dash light inside cab
  const cabGlow = new THREE.PointLight(0xffb74d, 1.4, 3.2, 2);
  cabGlow.position.set(0.45, 2.22, -2.02);
  body.add(cabGlow);

  // ---- SOFT VOLUMETRIC HEADLIGHT BEAMS ----
  const softBeamMat = createSoftHeadlightBeamMaterial();
  const beamGeo = new THREE.ConeGeometry(4.4, 24, 20, 1, true);
  beamGeo.translate(0, -12, 0);
  beamGeo.rotateX(Math.PI / 2);

  const beamLeft = new THREE.Mesh(beamGeo, softBeamMat);
  beamLeft.position.set(-0.88, 1.32, -3.65);
  beamLeft.renderOrder = 4;
  body.add(beamLeft);

  const beamRight = new THREE.Mesh(beamGeo, softBeamMat);
  beamRight.position.set(0.88, 1.32, -3.65);
  beamRight.renderOrder = 4;
  body.add(beamRight);

  // Horn pulse ring
  const hornFlash = new THREE.Mesh(
    new THREE.RingGeometry(0.35, 0.55, 20),
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  hornFlash.position.set(0, 1.32, -3.76);
  body.add(hornFlash);

  let headlightLeft: THREE.SpotLight | null = null;
  let headlightRight: THREE.SpotLight | null = null;
  if (enableSpotLights) {
    headlightLeft = new THREE.SpotLight(0xffe7a8, 34, 58, Math.PI / 5.0, 0.65, 1.25);
    headlightLeft.position.set(-0.88, 1.35, -3.55);
    headlightLeft.target.position.set(-1.15, 0.15, -28);
    body.add(headlightLeft);
    body.add(headlightLeft.target);

    headlightRight = new THREE.SpotLight(0xffe7a8, 34, 58, Math.PI / 5.0, 0.65, 1.25);
    headlightRight.position.set(0.88, 1.35, -3.55);
    headlightRight.target.position.set(1.15, 0.15, -28);
    body.add(headlightRight);
    body.add(headlightRight.target);
  }

  // ---- SIX GROUNDED WHEELS (2 steerable front + 4 rear tandem) ----
  const wheels: THREE.Object3D[] = [];
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0f1621, roughness: 0.92, metalness: 0.04 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.36, metalness: 0.68 });
  const hubMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.6 });

  const wheelCoords: [number, number][] = [
    [-1.18, -2.42],
    [1.18, -2.42],
    [-1.18, 0.72],
    [1.18, 0.72],
    [-1.18, 2.04],
    [1.18, 2.04],
  ];

  wheelCoords.forEach(([wx, wz], idx) => {
    const w = createSculptedWheel(tireMat, rimMat, hubMat);
    w.position.set(wx, 0.55, wz);
    w.userData.isFront = idx < 2;
    group.add(w);
    wheels.push(w);
  });

  const rig: LorryRig = {
    group,
    wheels,
    body,
    // Right-hand-drive eye position inside cab looking forward through split windshield
    cabAnchor: new THREE.Vector3(0.52, 2.48, -1.52),
    steeringWheel,
    wipers,
    speedNeedle,
    headlightLeft,
    headlightRight,
    beamLeft,
    beamRight,
    tailGlow,
    cratesOnBed,
    hornFlash,
    isGlb: false,
    setWheelSpin(spin: number, steer: number) {
      for (const w of wheels) {
        if (w.userData.isFront) {
          w.rotation.y = steer * 0.44;
        }
        (w.userData.spinGroup as THREE.Group).rotation.x = spin;
      }
    },
    updateCabinDetails(speedRatio: number, steer: number, elapsed: number) {
      if (steeringWheel) {
        steeringWheel.rotation.z = steer * 1.45;
      }
      if (speedNeedle) {
        speedNeedle.rotation.z = THREE.MathUtils.lerp(1.15, -1.45, THREE.MathUtils.clamp(speedRatio, 0, 1));
      }
      // Dual synchronized rain wipers sweeping across windshield
      const sweep = Math.sin(elapsed * 4.4) * 0.68;
      wipers.forEach((w) => {
        w.rotation.z = sweep;
      });
    },
  };

  // Attempt seamless upgrade to /public/models/lorry.glb if user places a custom model there
  void tryLoadCustomLorryGlb().then((glb) => {
    if (!glb) return;
    body.visible = false;
    wheels.forEach((w) => {
      w.visible = false;
    });
    const box = new THREE.Box3().setFromObject(glb);
    const size = box.getSize(new THREE.Vector3());
    const targetLen = 6.8;
    const scale = targetLen / Math.max(0.1, Math.max(size.x, size.z));
    glb.scale.setScalar(scale);
    const b2 = new THREE.Box3().setFromObject(glb);
    glb.position.y -= b2.min.y;
    group.add(glb);
    rig.isGlb = true;
  });

  return rig;
}

export function createJeep(shadowTex: THREE.CanvasTexture): THREE.Group {
  const group = new THREE.Group();
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.8, 4.8),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.7 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  group.add(shadow);

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.45, metalness: 0.35 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const sirenMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.78, 3.85), bodyMat);
  base.position.set(0, 0.88, 0);
  base.castShadow = true;
  group.add(base);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.72, 1.95), darkMat);
  cabin.position.set(0, 1.56, 0.32);
  group.add(cabin);

  const lampL = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), lampMat);
  lampL.position.set(-0.68, 0.94, -1.94);
  group.add(lampL);
  const lampR = lampL.clone();
  lampR.position.x = 0.68;
  group.add(lampR);

  const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.16, 0.2), sirenMat);
  beacon.position.set(0, 2.02, 0.25);
  beacon.name = 'beacon';
  group.add(beacon);

  const beamGeo = new THREE.ConeGeometry(2.8, 16, 14, 1, true);
  beamGeo.translate(0, -8, 0);
  beamGeo.rotateX(Math.PI / 2);
  const beamMat = createSoftHeadlightBeamMaterial();
  beamMat.uniforms.uColor.value.setHex(0xfca5a5);
  beamMat.uniforms.uIntensity.value = 0.24;
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.position.set(0, 1.0, -2.0);
  group.add(beam);

  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.3, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  [
    [-0.96, -1.2],
    [0.96, -1.2],
    [-0.96, 1.2],
    [0.96, 1.2],
  ].forEach(([x, z]) => {
    const w = new THREE.Mesh(wheelGeo, darkMat);
    w.position.set(x, 0.42, z);
    group.add(w);
  });

  return group;
}

export function createCharacter(
  role: 'vetri' | 'selvi' | 'murugesan' | 'durai' | 'guard',
  shadowTex: THREE.CanvasTexture,
  withTorchCone = false,
): CharacterRig {
  const palette: Record<typeof role, { shirt: number; lower: number; skin: number; accent: number }> = {
    vetri: { shirt: 0xd97706, lower: 0x334155, skin: 0x8d5524, accent: 0x92400e },
    selvi: { shirt: 0x0ea5e9, lower: 0xf1f5f9, skin: 0x9c6644, accent: 0x0284c7 },
    murugesan: { shirt: 0xf8fafc, lower: 0xfef3c7, skin: 0x8d5524, accent: 0xf59e0b },
    durai: { shirt: 0x1f2937, lower: 0x111827, skin: 0x7a4822, accent: 0xdc2626 },
    guard: { shirt: 0x3f2e2e, lower: 0x1e293b, skin: 0x82502c, accent: 0xef4444 },
  };
  const c = palette[role];
  const group = new THREE.Group();

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 1.1),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.65 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  group.add(shadow);

  const skinMat = new THREE.MeshStandardMaterial({ color: c.skin, roughness: 0.72 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: c.shirt, roughness: 0.85 });
  const lowerMat = new THREE.MeshStandardMaterial({ color: c.lower, roughness: 0.9 });
  const hairMat = new THREE.MeshStandardMaterial({ color: role === 'murugesan' ? 0xcbd5e1 : 0x111827, roughness: 0.9 });
  const accentMat = new THREE.MeshStandardMaterial({ color: c.accent, roughness: 0.7 });

  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.78, 0.24), lowerMat);
  leftLeg.position.set(-0.14, 0.39, 0);
  leftLeg.castShadow = true;
  group.add(leftLeg);

  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.78, 0.24), lowerMat);
  rightLeg.position.set(0.14, 0.39, 0);
  rightLeg.castShadow = true;
  group.add(rightLeg);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.32), shirtMat);
  torso.position.set(0, 1.12, 0);
  torso.castShadow = true;
  group.add(torso);

  const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.36), accentMat);
  scarf.position.set(0, 1.42, 0);
  group.add(scarf);

  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.62, 0.2), shirtMat);
  leftArm.position.set(-0.38, 1.12, 0);
  leftArm.castShadow = true;
  group.add(leftArm);

  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.62, 0.2), shirtMat);
  rightArm.position.set(0.38, 1.12, 0);
  rightArm.castShadow = true;
  group.add(rightArm);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.38, 0.36), skinMat);
  head.position.set(0, 1.72, 0);
  head.castShadow = true;
  group.add(head);

  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.16, 0.39), hairMat);
  hair.position.set(0, 0.16, 0.02);
  head.add(hair);

  let torchCone: THREE.Mesh | undefined;
  let lanternLight: THREE.PointLight | undefined;
  if (withTorchCone) {
    const torch = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.04, 0.26, 6),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.7 }),
    );
    torch.rotation.x = Math.PI / 2;
    torch.position.set(0, -0.24, -0.18);
    rightArm.add(torch);

    const coneGeo = new THREE.ConeGeometry(2.6, 8.8, 14, 1, true);
    coneGeo.translate(0, -4.4, 0);
    coneGeo.rotateX(Math.PI / 2);
    const coneMat = createSoftHeadlightBeamMaterial();
    coneMat.uniforms.uIntensity.value = 0.28;
    torchCone = new THREE.Mesh(coneGeo, coneMat);
    torchCone.position.set(0, 1.12, -0.45);
    group.add(torchCone);
  }

  return {
    group,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    head,
    torchCone,
    lanternLight,
    setWalk(phase: number, crouch: boolean) {
      const swing = Math.sin(phase) * (crouch ? 0.25 : 0.55);
      leftLeg.rotation.x = swing;
      rightLeg.rotation.x = -swing;
      leftArm.rotation.x = -swing * 0.7;
      rightArm.rotation.x = swing * 0.7;
      group.scale.y = crouch ? 0.74 : 1.0;
    },
    setGesture(gesture: string, time: number) {
      group.scale.y = 1.0;
      leftLeg.rotation.x = 0;
      rightLeg.rotation.x = 0;
      if (gesture === 'wave' || gesture === 'cheer') {
        rightArm.rotation.x = -2.4 + Math.sin(time * 8) * 0.3;
        leftArm.rotation.x = gesture === 'cheer' ? -2.2 + Math.cos(time * 7) * 0.2 : 0;
      } else if (gesture === 'point' || gesture === 'threaten') {
        rightArm.rotation.x = -1.45;
      } else if (gesture === 'talk' || gesture === 'plead') {
        leftArm.rotation.x = -0.6 + Math.sin(time * 5) * 0.2;
        rightArm.rotation.x = -0.7 + Math.cos(time * 4.2) * 0.25;
      } else {
        leftArm.rotation.x = Math.sin(time * 1.6) * 0.06;
        rightArm.rotation.x = -Math.sin(time * 1.6) * 0.06;
      }
      head.rotation.y = gesture === 'talk' ? Math.sin(time * 2.2) * 0.14 : 0;
    },
  };
}

export function createMedicineCrate(glowMarker = true): THREE.Group {
  const g = new THREE.Group();
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(0.92, 0.72, 0.92),
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.72 }),
  );
  box.position.y = 0.36;
  box.castShadow = true;
  g.add(box);

  const crossMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
  const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 0.96), crossMat);
  c1.position.y = 0.36;
  g.add(c1);
  const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.96), crossMat);
  c2.position.y = 0.36;
  g.add(c2);

  if (glowMarker) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.62, 0.78, 20),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    ring.name = 'marker';
    g.add(ring);
  }
  return g;
}

export function createFuelCan(): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.85, 0.42),
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xb45309,
      emissiveIntensity: 0.75,
      roughness: 0.4,
      metalness: 0.35,
    }),
  );
  body.position.y = 0.55;
  g.add(body);
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 0.18, 8),
    new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.4, metalness: 0.8 }),
  );
  cap.position.set(0.16, 1.05, 0);
  g.add(cap);
  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.7, 0.92, 18),
    new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide, transparent: true, opacity: 0.7 }),
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.06;
  g.add(halo);
  return g;
}

export function createCassettePickup(): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.42, 0.14),
    new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.9,
      roughness: 0.3,
    }),
  );
  body.position.y = 0.95;
  g.add(body);

  const reelMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const r1 = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.18, 10), reelMat);
  r1.rotation.x = Math.PI / 2;
  r1.position.set(-0.14, 0.95, 0);
  g.add(r1);
  const r2 = r1.clone();
  r2.position.x = 0.14;
  g.add(r2);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.48, 0.62, 18),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide, transparent: true, opacity: 0.75 }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  g.add(ring);
  return g;
}

export function createTeaStallBuilding(): THREE.Group {
  const g = new THREE.Group();
  const plasterMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x713f12, roughness: 0.8 });
  const tinRoofMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.55, metalness: 0.5 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.88 });
  const tubeMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });

  const floor = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.24, 4.8), plasterMat);
  floor.position.y = 0.12;
  floor.receiveShadow = true;
  g.add(floor);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(7.0, 3.2, 0.3), plasterMat);
  backWall.position.set(0, 1.72, -2.1);
  backWall.castShadow = true;
  g.add(backWall);

  [
    [-3.2, 2.0],
    [3.2, 2.0],
    [-3.2, -1.9],
    [3.2, -1.9],
  ].forEach(([px, pz]) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.3, 0.18), woodMat);
    post.position.set(px, 1.75, pz);
    g.add(post);
  });

  const roof = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.16, 5.8), tinRoofMat);
  roof.position.set(0, 3.45, 0.1);
  roof.rotation.x = 0.1;
  roof.castShadow = true;
  g.add(roof);

  const counter = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.05, 0.9), woodMat);
  counter.position.set(0, 0.72, -0.35);
  g.add(counter);

  const samovar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.85, 10), brassMat);
  samovar.position.set(-1.3, 1.66, -0.35);
  g.add(samovar);
  const lid = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.25, 10), brassMat);
  lid.position.set(-1.3, 2.18, -0.35);
  g.add(lid);

  const tube = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.1, 0.12), tubeMat);
  tube.position.set(0, 3.05, -0.6);
  g.add(tube);

  const warmLantern = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xfde68a }),
  );
  warmLantern.position.set(2.4, 2.45, 1.45);
  g.add(warmLantern);

  const light = new THREE.PointLight(0xffd27a, 18, 22, 1.6);
  light.position.set(0, 2.6, 0.6);
  g.add(light);

  const bench = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.56), woodMat);
  bench.position.set(0.6, 0.52, 2.6);
  g.add(bench);

  return g;
}

export function createInstancedTrees(count: number, placements: { x: number; y: number; z: number; s: number }[]): THREE.Group {
  const g = new THREE.Group();
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.38, 4.2, 6);
  trunkGeo.translate(0, 2.1, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b2f2f, roughness: 0.92 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);

  const crownGeo = new THREE.ConeGeometry(2.1, 4.4, 6);
  crownGeo.translate(0, 5.2, 0);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0x16322c, roughness: 0.88 });
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, count);

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const p = placements[i];
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(0, (i * 1.7) % Math.PI, ((i % 3) - 1) * 0.04);
    dummy.scale.set(p.s, p.s * (0.9 + (i % 5) * 0.08), p.s);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    crowns.setMatrixAt(i, dummy.matrix);

    const tint = 0.82 + (i % 4) * 0.09;
    color.setRGB(0.08 * tint, 0.22 * tint, 0.17 * tint);
    crowns.setColorAt(i, color);
  }
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();
  g.add(trunks, crowns);
  return g;
}

export function createRainSystem(count: number): {
  mesh: THREE.InstancedMesh;
  data: Float32Array;
  update: (dt: number, centerX: number, centerY: number, centerZ: number) => void;
} {
  const geo = new THREE.CylinderGeometry(0.012, 0.012, 1.35, 3);
  const mat = new THREE.MeshBasicMaterial({
    color: 0x93c5fd,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;

  const data = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    data[i * 4 + 0] = (Math.random() - 0.5) * 44;
    data[i * 4 + 1] = Math.random() * 24;
    data[i * 4 + 2] = (Math.random() - 0.5) * 44;
    data[i * 4 + 3] = 20 + Math.random() * 14;
  }

  const dummy = new THREE.Object3D();
  dummy.rotation.z = 0.14;

  return {
    mesh,
    data,
    update(dt: number, cx: number, cy: number, cz: number) {
      for (let i = 0; i < count; i++) {
        let x = data[i * 4 + 0];
        let y = data[i * 4 + 1] - data[i * 4 + 3] * dt;
        const z = data[i * 4 + 2];
        if (y < -1) {
          y = 20 + Math.random() * 4;
          x = (Math.random() - 0.5) * 44;
          data[i * 4 + 0] = x;
        }
        data[i * 4 + 1] = y;
        dummy.position.set(cx + x, cy + y, cz + z);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
