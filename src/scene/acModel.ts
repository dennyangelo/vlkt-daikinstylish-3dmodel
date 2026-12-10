import * as THREE from 'three';
import {
  AC_DIMS,
  computeAcFinishPalette,
  computeFrontPanelDecalPlacement,
  computeVinylStickerPbr,
  DEFAULT_LOGO_TRANSFORM,
  DEFAULT_STICKER_STYLE,
  DEFAULT_STICKER_TRANSFORM,
  LogoTransform,
  PanelPose,
  StickerBounds,
  StickerStyle,
} from '../simulation/acKinematics';
import { VinylStickerTextureSet } from './stickerTexture';
import { ProceduralTextureSet } from './textures';

export interface AcModelHandle {
  root: THREE.Group;
  applyPose: (pose: PanelPose, fanAngleRad: number) => void;
  setSticker: (maps: VinylStickerTextureSet | null) => void;
  setStickerTransform: (transform: LogoTransform) => void;
  setStickerStyle: (style: StickerStyle) => void;
  setLogo: (texture: THREE.Texture | null, bounds?: StickerBounds) => void;
  setLogoTransform: (transform: LogoTransform) => void;
  setFinishColor: (hexColor: string) => void;
  getFocalPointLocal: () => { x: number; y: number; z: number; hasSticker: boolean };
  dispose: () => void;
}

/** Creates a 2D rounded rectangle Shape centered at (0, 0). */
function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const w = width / 2;
  const h = height / 2;
  const r = Math.min(radius, w, h);
  const shape = new THREE.Shape();

  shape.moveTo(-w + r, -h);
  shape.lineTo(w - r, -h);
  shape.quadraticCurveTo(w, -h, w, -h + r);
  shape.lineTo(w, h - r);
  shape.quadraticCurveTo(w, h, w - r, h);
  shape.lineTo(-w + r, h);
  shape.quadraticCurveTo(-w, h, -w, h - r);
  shape.lineTo(-w, -h + r);
  shape.quadraticCurveTo(-w, -h, -w + r, -h);

  return shape;
}

/**
 * Generates a single 2D horizontal wrap-around U-profile (in XZ plane) matching the
 * exact continuous curved-corner front shell of the real Daikin Stylish FTXA:
 *   - Smooth, generous quarter-circle corner arcs on left and right sides
 *   - Ultra-subtle architectural front crown (0.006) across the broad flat front face
 *   - Side flanges wrapping cleanly back into the recessed dark vertical perimeter channel
 */
function buildHorizontalWrapProfile(
  halfW: number,
  frontZ: number,
  cornerRadius: number,
  flangeDepth: number,
  crownDepth = 0.006,
): { x: number; z: number; nx: number; nz: number }[] {
  const pts: { x: number; z: number; nx: number; nz: number }[] = [];
  const flatHalf = halfW - cornerRadius;
  const arcSegs = 14;
  const frontSegs = 22;

  // 1. Left rear flange going forward toward left arc start
  pts.push({ x: -halfW, z: frontZ - cornerRadius - flangeDepth, nx: -1, nz: 0 });
  pts.push({ x: -halfW, z: frontZ - cornerRadius, nx: -1, nz: 0 });

  // 2. Left quarter-circle wrap arc (angle PI -> PI/2)
  for (let i = 1; i <= arcSegs; i++) {
    const a = Math.PI - (i / arcSegs) * (Math.PI / 2);
    const x = -flatHalf + Math.cos(a) * cornerRadius;
    const z = frontZ - cornerRadius + Math.sin(a) * cornerRadius;
    pts.push({ x, z, nx: Math.cos(a), nz: Math.sin(a) });
  }

  // 3. Broad front face with ultra-subtle sculptural crown
  for (let i = 1; i < frontSegs; i++) {
    const u = (i / frontSegs) * 2 - 1; // -1 .. +1
    const x = u * flatHalf;
    const z = frontZ + (1 - u * u) * crownDepth;
    const dzdx = (-2 * u * crownDepth) / flatHalf;
    const len = Math.hypot(dzdx, 1);
    pts.push({ x, z, nx: -dzdx / len, nz: 1 / len });
  }

  // 4. Right quarter-circle wrap arc (angle PI/2 -> 0)
  for (let i = 0; i <= arcSegs; i++) {
    const a = (Math.PI / 2) * (1 - i / arcSegs);
    const x = flatHalf + Math.cos(a) * cornerRadius;
    const z = frontZ - cornerRadius + Math.sin(a) * cornerRadius;
    pts.push({ x, z, nx: Math.cos(a), nz: Math.sin(a) });
  }

  // 5. Right rear flange going back toward vertical perimeter channel
  pts.push({ x: halfW, z: frontZ - cornerRadius - flangeDepth, nx: 1, nz: 0 });

  return pts;
}

/**
 * Builds ONE continuous, monolithic Daikin Stylish wrap-around front shell mesh
 * with ZERO vertical corner pinch at the seam, smooth top/bottom horizontal edge fillets,
 * and an authentic razor-crisp hairline horizontal groove wrapping continuously around
 * both rounded corners — matching the exact industrial design of the real Daikin Stylish.
 */
function createDaikinMonolithShellGeometry(
  width: number,
  topY: number,
  bottomY: number,
  seamY: number,
  frontZ: number,
  cornerRadius: number,
  flangeDepth: number,
): THREE.BufferGeometry {
  const halfW = width / 2;
  const baseProfile = buildHorizontalWrapProfile(halfW, frontZ, cornerRadius, flangeDepth, 0.006);
  const cols = baseProfile.length;

  // Vertical slices from top edge -> top fillet -> brow -> razor-thin hairline groove -> main face -> bottom fillet -> bottom edge
  interface VerticalSlice {
    y: number;
    inset: number; // inward offset along horizontal outward normal (creates fillets + hairline groove)
  }

  const slices: VerticalSlice[] = [];
  const topFilletR = 0.03;
  const botFilletR = 0.032;
  const filletSteps = 7;

  // Top back return (closes top lip cleanly)
  slices.push({ y: topY, inset: topFilletR + 0.06 });
  // Smooth top horizontal edge fillet
  for (let i = 0; i <= filletSteps; i++) {
    const a = (i / filletSteps) * (Math.PI / 2); // 0 = top, PI/2 = vertical face
    slices.push({
      y: topY - topFilletR * (1 - Math.cos(a)),
      inset: topFilletR * (1 - Math.sin(a)),
    });
  }

  // Upper brow flat section down to razor-thin hairline horizontal groove
  const grooveHalfH = 0.0042;
  const grooveDepth = 0.015;
  slices.push({ y: seamY + grooveHalfH + 0.004, inset: 0 });
  slices.push({ y: seamY + grooveHalfH, inset: 0.001 });
  slices.push({ y: seamY + grooveHalfH * 0.45, inset: grooveDepth });
  slices.push({ y: seamY - grooveHalfH * 0.45, inset: grooveDepth });
  slices.push({ y: seamY - grooveHalfH, inset: 0.001 });
  slices.push({ y: seamY - grooveHalfH - 0.004, inset: 0 });

  // Main front panel down to bottom circular fillet
  slices.push({ y: bottomY + botFilletR, inset: 0 });
  for (let i = 1; i <= filletSteps; i++) {
    const a = (i / filletSteps) * (Math.PI / 2);
    slices.push({
      y: bottomY + botFilletR * (1 - Math.sin(a)),
      inset: botFilletR * (1 - Math.cos(a)),
    });
  }
  // Bottom underside lip return
  slices.push({ y: bottomY, inset: botFilletR + 0.065 });

  const rows = slices.length;
  const positions = new Float32Array(rows * cols * 3);
  const uvs = new Float32Array(rows * cols * 2);
  const indices: number[] = [];

  for (let r = 0; r < rows; r++) {
    const { y, inset } = slices[r];
    const v = (y - bottomY) / Math.max(0.001, topY - bottomY);

    for (let c = 0; c < cols; c++) {
      const p = baseProfile[c];
      const u = c / (cols - 1);

      // Pull inward smoothly along outward horizontal normal (clamped safely on rear flange)
      const px = p.x - p.nx * inset;
      const pz = p.z - p.nz * inset;

      const idx = (r * cols + c) * 3;
      positions[idx + 0] = px;
      positions[idx + 1] = y;
      positions[idx + 2] = pz;

      const uvIdx = (r * cols + c) * 2;
      uvs[uvIdx + 0] = u;
      uvs[uvIdx + 1] = v;
    }

    if (r < rows - 1) {
      for (let c = 0; c < cols - 1; c++) {
        const a = r * cols + c;
        const b = a + 1;
        const d = (r + 1) * cols + c;
        const e = d + 1;
        // Outward-facing winding (+Z front, -X left, +X right)
        indices.push(a, d, b, b, d, e);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const uvAttr = new THREE.BufferAttribute(uvs, 2);
  geo.setAttribute('uv', uvAttr);
  geo.setAttribute('uv1', uvAttr);
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the razor-thin hairline horizontal shadow strip seated inside the groove
 * so the iconic Daikin Stylish brow line reads crisply on BOTH Matte Black and Pure White shells.
 */
function createHairlineGrooveStripGeometry(
  width: number,
  seamY: number,
  frontZ: number,
  cornerRadius: number,
  flangeDepth: number,
): THREE.BufferGeometry {
  const halfW = width / 2;
  const baseProfile = buildHorizontalWrapProfile(halfW, frontZ, cornerRadius, flangeDepth, 0.006);
  const cols = baseProfile.length;
  const inset = 0.0095;
  const halfH = 0.0036;

  const positions = new Float32Array(2 * cols * 3);
  const indices: number[] = [];

  for (let r = 0; r < 2; r++) {
    const y = seamY + (r === 0 ? halfH : -halfH);
    for (let c = 0; c < cols; c++) {
      const p = baseProfile[c];
      const idx = (r * cols + c) * 3;
      positions[idx + 0] = p.x - p.nx * inset;
      positions[idx + 1] = y;
      positions[idx + 2] = p.z - p.nz * inset;
    }
  }
  for (let c = 0; c < cols - 1; c++) {
    const a = c;
    const b = c + 1;
    const d = cols + c;
    const e = cols + c + 1;
    indices.push(a, d, b, b, d, e);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates the authentic Daikin Stylish side cross-section profile (in YZ plane, extruded along X)
 * for the rear wall-mounted chassis box behind the dark vertical perimeter groove.
 */
function createChassisSideProfile(height: number, rearDepth: number): THREE.Shape {
  const halfH = height / 2;
  const backZ = -rearDepth / 2;
  const frontZ = rearDepth / 2;

  const shape = new THREE.Shape();
  shape.moveTo(backZ, halfH - 0.036);
  shape.quadraticCurveTo(backZ, halfH, backZ + 0.036, halfH);
  shape.lineTo(frontZ - 0.025, halfH);
  shape.quadraticCurveTo(frontZ, halfH, frontZ, halfH - 0.025);
  shape.lineTo(frontZ, -halfH + 0.145);
  // Recessed dark discharge throat cavity tucked cleanly above the front shell's lower lip
  shape.lineTo(frontZ - 0.14, -halfH + 0.145);
  shape.lineTo(frontZ - 0.18, -halfH + 0.044);
  // Signature subtle upward taper along bottom rear edge toward the wall (never protrudes below front shell)
  shape.lineTo(backZ + 0.14, -halfH + 0.044);
  shape.quadraticCurveTo(backZ + 0.03, -halfH + 0.052, backZ, -halfH + 0.105);
  shape.closePath();

  return shape;
}

/**
 * Builds an authentic, industrial-design Daikin Stylish (FTXA) wall-mounted split AC:
 * - Single continuous monolithic wrap-around front shell with rounded left/right vertical corners
 *   and ONE crisp razor-thin horizontal hairline groove (zero double-slab corner pinch!)
 * - Supports Matte Black, Pure White, Silver, Graphite, and any user-selected custom color
 * - Fixed flush front panel during operation; ONLY the flush underside Coanda flap opens
 * - Automatic dark/light default Daikin emblem + custom user logo upload & live 3D positioning
 * - Rounded-corner custom vinyl sticker slot right above the Daikin logo
 */
export function buildDaikinAcModel(textures: ProceduralTextureSet): AcModelHandle {
  const root = new THREE.Group();
  root.name = 'DaikinStylishAC';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const initialPalette = computeAcFinishPalette('#101217');

  // 1. Primary monolithic wrap-around shell & Coanda louver material (dynamically recolorable)
  const shellMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(initialPalette.shellHex),
      roughness: initialPalette.roughness,
      roughnessMap: textures.matteRoughnessMap,
      aoMap: textures.shellAoMap,
      aoMapIntensity: initialPalette.isLight ? 0.56 : 0.12,
      metalness: initialPalette.metalness,
      sheen: initialPalette.sheen,
      sheenRoughness: 0.68,
      sheenColor: new THREE.Color(initialPalette.sheenHex),
      clearcoat: initialPalette.clearcoat,
      clearcoatRoughness: initialPalette.clearcoatRoughness,
      specularIntensity: initialPalette.specularIntensity,
      envMapIntensity: initialPalette.envMapIntensity,
      bumpMap: textures.matteNoiseBump,
      bumpScale: 0.001,
    }),
  );

  // 2. Rear wall-mounted chassis body (subtly deeper shade of selected color)
  const chassisMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(initialPalette.chassisHex),
      roughness: 0.56,
      metalness: initialPalette.metalness * 0.65,
      clearcoat: initialPalette.clearcoat * 0.4,
      clearcoatRoughness: 0.48,
      sheen: 0.08,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color(initialPalette.sheenHex),
      specularIntensity: initialPalette.specularIntensity,
      envMapIntensity: initialPalette.envMapIntensity * 1.1,
      bumpMap: textures.matteNoiseBump,
      bumpScale: 0.0008,
    }),
  );

  // 3. Razor-crisp hairline groove & recessed perimeter shadow channel
  const grooveMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(initialPalette.grooveHex),
      roughness: 0.92,
      metalness: 0.02,
      envMapIntensity: 0.06,
    }),
  );

  // 4. Deep dark recessed discharge nozzle & blower housing
  const darkNozzleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x07080a,
      roughness: 0.8,
      metalness: 0.08,
      envMapIntensity: 0.16,
    }),
  );

  // 5. Ultra-matte shadow recess for the 4-slot right-side sensor grille
  const ventSlotRecessMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x030406,
      roughness: 0.96,
      metalness: 0.0,
      envMapIntensity: 0.04,
    }),
  );

  // 6. Dark anodized metal for cross-flow fan drum
  const darkMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1a1c22,
      roughness: 0.42,
      metalness: 0.48,
      bumpMap: textures.brushedMetalBump,
      bumpScale: 0.0012,
    }),
  );

  // 7. Glossy dark Grid-Eye IR sensor lens tucked on bottom-right underside
  const sensorGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x06070a,
      roughness: 0.08,
      metalness: 0.12,
      clearcoat: 0.92,
      clearcoatRoughness: 0.06,
    }),
  );

  // 8. Soft diffused warm-orange inner discharge nozzle tint (active when flap opens)
  const nozzleWarmTintMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x120905,
      emissive: new THREE.Color(0xd94e0a),
      emissiveIntensity: 0,
      roughness: 0.88,
      metalness: 0.02,
      envMapIntensity: 0.08,
    }),
  );

  // 9. Discreet underside Daikin Eye operating indicator (tucked on lower rim, NOT on flat front!)
  const statusLedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e2026,
      emissive: new THREE.Color(0xff7a29),
      emissiveIntensity: 0,
      roughness: 0.25,
      metalness: 0.1,
    }),
  );

  // 10. Crisp brushed satin-chrome Daikin (or custom imported) logo decal
  const logoMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.daikinLogoMap,
      transparent: true,
      roughness: 0.24,
      metalness: 0.78,
      envMapIntensity: 1.5,
      emissive: new THREE.Color(0x283242),
      emissiveMap: textures.daikinLogoMap,
      emissiveIntensity: 0.34,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );

  // 11. User-uploaded high-craft cast vinyl sticker material (real 3D clearcoat, edge bump & roughness map)
  const initialStickerPbr = computeVinylStickerPbr(
    DEFAULT_STICKER_STYLE.finish,
    initialPalette.isLight,
  );
  const stickerMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      metalness: 0.0,
      roughness: initialStickerPbr.roughness,
      clearcoat: initialStickerPbr.clearcoat,
      clearcoatRoughness: initialStickerPbr.clearcoatRoughness,
      specularIntensity: initialStickerPbr.specularIntensity,
      envMapIntensity: initialStickerPbr.envMapIntensity,
      bumpScale: initialStickerPbr.bumpScale,
      sheen: initialStickerPbr.sheen,
      sheenRoughness: 0.45,
      sheenColor: new THREE.Color(initialPalette.isLight ? '#ffffff' : '#dce6f5'),
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
  );

  const { width: W, height: H, depth: D, browRatio } = AC_DIMS;
  const browH = H * browRatio; // ~0.195
  const topY = H / 2;
  const seamY = topY - browH;
  const frontBottomY = -H / 2 + 0.028; // Clean monolithic lower lip sitting seamlessly above the flush Coanda flap
  const panelHeight = seamY - frontBottomY; // Usable lower front panel height for logos & stickers
  const frontSurfaceZ = D / 2;
  const cornerRadius = 0.086;
  const flangeDepth = 0.075;
  const rearDepth = D - (cornerRadius + flangeDepth + 0.015);

  // --- PART 1: Slim Wall Mounting Plate ---
  const backplateGeo = trackGeo(new THREE.BoxGeometry(W - 0.2, H - 0.2, 0.02));
  const backplateMesh = new THREE.Mesh(backplateGeo, darkNozzleMat);
  backplateMesh.position.set(0, 0.02, -D / 2 + 0.01);
  root.add(backplateMesh);

  // --- PART 2: Rear Wall-Mounted Chassis Box (clean architectural side box tucked neatly behind front monolith) ---
  const sideProfile = createChassisSideProfile(H - 0.02, rearDepth);
  const chassisGeo = trackGeo(
    new THREE.ExtrudeGeometry(sideProfile, {
      depth: W - 0.095,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.014,
      bevelSegments: 8,
      curveSegments: 24,
    }),
  );
  chassisGeo.rotateY(-Math.PI / 2);
  chassisGeo.translate((W - 0.095) / 2, 0, -D / 2 + rearDepth / 2 + 0.012);
  const chassisMesh = new THREE.Mesh(chassisGeo, chassisMat);
  chassisMesh.castShadow = true;
  chassisMesh.receiveShadow = true;
  root.add(chassisMesh);

  // Crisp narrow vertical perimeter shadow groove separating front wrap shell from rear chassis
  const perimeterGrooveGeo = trackGeo(new THREE.BoxGeometry(W - 0.044, H - 0.056, 0.045));
  const perimeterGroove = new THREE.Mesh(perimeterGrooveGeo, grooveMat);
  perimeterGroove.position.set(0, 0.01, frontSurfaceZ - cornerRadius - flangeDepth - 0.008);
  root.add(perimeterGroove);

  // Recessed dark interior side cheeks framing the bottom discharge throat (tucked cleanly inside shell)
  const cheekGeo = trackGeo(new THREE.BoxGeometry(0.2, 0.14, 0.18));
  const leftCheek = new THREE.Mesh(cheekGeo, darkNozzleMat);
  leftCheek.position.set(-W / 2 + 0.22, -H / 2 + 0.125, D / 2 - 0.23);
  const rightCheek = new THREE.Mesh(cheekGeo, darkNozzleMat);
  rightCheek.position.set(W / 2 - 0.22, -H / 2 + 0.125, D / 2 - 0.23);
  root.add(leftCheek, rightCheek);

  // --- PART 3: Right-Side Micro 4-Slot Sensor Grille ---
  const sideVentGroup = new THREE.Group();
  sideVentGroup.position.set(W / 2 - 0.01, 0.24, -0.09);
  const slotGeo = trackGeo(new THREE.BoxGeometry(0.012, 0.011, 0.082));
  for (let i = 0; i < 4; i++) {
    const slot = new THREE.Mesh(slotGeo, ventSlotRecessMat);
    slot.position.set(0, (1.5 - i) * 0.023, 0);
    sideVentGroup.add(slot);
  }
  root.add(sideVentGroup);

  // --- PART 4: Sleek Top Intake Grille ---
  const topIntakeRecessGeo = trackGeo(new THREE.BoxGeometry(W - 0.36, 0.018, 0.26));
  const topIntakeRecess = new THREE.Mesh(topIntakeRecessGeo, darkNozzleMat);
  topIntakeRecess.position.set(0, H / 2 - 0.004, -0.08);
  root.add(topIntakeRecess);

  const slatGeo = trackGeo(new THREE.BoxGeometry(W - 0.4, 0.01, 0.015));
  const slatCount = 8;
  const topSlats = new THREE.InstancedMesh(slatGeo, shellMat, slatCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < slatCount; i++) {
    dummy.position.set(0, H / 2 + 0.002, -0.19 + i * 0.034);
    dummy.rotation.set(0.24, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    topSlats.setMatrixAt(i, dummy.matrix);
  }
  topSlats.instanceMatrix.needsUpdate = true;
  topSlats.computeBoundingSphere();
  root.add(topSlats);

  // --- PART 5: Single Monolithic Sculpted Daikin Stylish Wrap-Around Front Shell ---
  const monolithGeo = trackGeo(
    createDaikinMonolithShellGeometry(
      W,
      topY,
      frontBottomY,
      seamY,
      frontSurfaceZ,
      cornerRadius,
      flangeDepth,
    ),
  );
  const monolithMesh = new THREE.Mesh(monolithGeo, shellMat);
  monolithMesh.castShadow = true;
  monolithMesh.receiveShadow = true;
  root.add(monolithMesh);

  // Razor-thin dark shadow strip tucked inside the continuous horizontal hairline groove
  const grooveStripGeo = trackGeo(
    createHairlineGrooveStripGeometry(W, seamY, frontSurfaceZ, cornerRadius, flangeDepth),
  );
  const grooveStripMesh = new THREE.Mesh(grooveStripGeo, grooveMat);
  root.add(grooveStripMesh);

  // Front decal anchor aligned to seamY so computeFrontPanelDecalPlacement (0..-panelHeight) maps cleanly!
  const decalAnchor = new THREE.Group();
  decalAnchor.position.set(0, seamY, 0);
  root.add(decalAnchor);

  const defaultLogoBounds: StickerBounds = { width: 0.295, height: 0.064 };
  const logoPlaneGeo = trackGeo(new THREE.PlaneGeometry(1, 1));
  const logoMesh = new THREE.Mesh(logoPlaneGeo, logoMat);
  logoMesh.name = 'FrontLogoDecal';
  decalAnchor.add(logoMesh);

  const stickerPlaneGeo = trackGeo(new THREE.PlaneGeometry(1, 1, 16, 4));
  const stickerMesh = new THREE.Mesh(stickerPlaneGeo, stickerMat);
  stickerMesh.visible = false;
  stickerMesh.receiveShadow = true;
  stickerMesh.name = 'CustomFrontSticker';
  decalAnchor.add(stickerMesh);

  // --- PART 6: Recessed Bottom Discharge Throat, Dark Cross-Flow Blower & Guide Vanes ---
  const throatW = AC_DIMS.outletWidth;
  const throatBackGeo = trackGeo(new THREE.BoxGeometry(throatW, 0.145, 0.024));
  const throatBackMesh = new THREE.Mesh(throatBackGeo, nozzleWarmTintMat);
  throatBackMesh.position.set(0, -H / 2 + 0.12, D / 2 - 0.22);
  throatBackMesh.rotation.x = -0.35;
  root.add(throatBackMesh);

  const fanGroup = new THREE.Group();
  fanGroup.position.set(0, -H / 2 + 0.14, D / 2 - 0.19);
  root.add(fanGroup);

  const fanCoreGeo = trackGeo(new THREE.CylinderGeometry(0.042, 0.042, throatW - 0.04, 24));
  fanCoreGeo.rotateZ(Math.PI / 2);
  const fanCore = new THREE.Mesh(fanCoreGeo, darkNozzleMat);
  fanGroup.add(fanCore);

  const bladeCount = 22;
  const bladeGeo = trackGeo(new THREE.BoxGeometry(throatW - 0.06, 0.007, 0.022));
  const fanBlades = new THREE.InstancedMesh(bladeGeo, darkMetalMat, bladeCount);
  for (let i = 0; i < bladeCount; i++) {
    const angle = (i / bladeCount) * Math.PI * 2;
    const radius = 0.05;
    dummy.position.set(0, Math.sin(angle) * radius, Math.cos(angle) * radius);
    dummy.rotation.set(-angle + 0.4, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    fanBlades.setMatrixAt(i, dummy.matrix);
  }
  fanBlades.instanceMatrix.needsUpdate = true;
  fanBlades.computeBoundingSphere();
  fanGroup.add(fanBlades);

  const vaneCount = 14;
  const vaneGeo = trackGeo(new THREE.BoxGeometry(0.011, 0.09, 0.095));
  const vanes = new THREE.InstancedMesh(vaneGeo, darkNozzleMat, vaneCount);
  for (let i = 0; i < vaneCount; i++) {
    const u = (i / (vaneCount - 1)) * 2 - 1;
    dummy.position.set(u * (throatW * 0.45), -H / 2 + 0.095, D / 2 - 0.155);
    dummy.rotation.set(0, u * 0.15, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    vanes.setMatrixAt(i, dummy.matrix);
  }
  vanes.instanceMatrix.needsUpdate = true;
  vanes.computeBoundingSphere();
  root.add(vanes);

  // --- PART 7: Underside Grid-Eye Sensor Detail, Discreet Lower-Edge LED & Flush Bottom Coanda Flap ---
  const sensorWindowGeo = trackGeo(new THREE.BoxGeometry(0.2, 0.018, 0.05));
  const sensorWindow = new THREE.Mesh(sensorWindowGeo, sensorGlassMat);
  sensorWindow.position.set(W / 2 - 0.34, -H / 2 + 0.012, D / 2 - 0.14);
  root.add(sensorWindow);

  // Discreet Daikin Eye LED tucked underneath the lower right edge (clean front face!)
  const ledGeo = trackGeo(new THREE.BoxGeometry(0.055, 0.008, 0.012));
  const ledMesh = new THREE.Mesh(ledGeo, statusLedMat);
  ledMesh.position.set(W / 2 - 0.34, frontBottomY + 0.004, frontSurfaceZ - 0.075);
  root.add(ledMesh);

  // Primary Bottom Coanda Louver Flap — sits 100% flush when closed, swings out smoothly when active
  const louverPivot = new THREE.Group();
  louverPivot.position.set(0, AC_DIMS.louverHingeY, AC_DIMS.louverHingeZ);
  root.add(louverPivot);

  const louverShape = createRoundedRectShape(throatW + 0.06, 0.022, 0.009);
  const louverGeo = trackGeo(
    new THREE.ExtrudeGeometry(louverShape, {
      depth: AC_DIMS.louverChord,
      bevelEnabled: true,
      bevelThickness: 0.007,
      bevelSize: 0.006,
      bevelSegments: 6,
      curveSegments: 16,
    }),
  );
  const louverMesh = new THREE.Mesh(louverGeo, shellMat);
  louverMesh.position.set(0, -0.007, 0.0);
  louverMesh.castShadow = true;
  louverMesh.receiveShadow = true;
  louverPivot.add(louverMesh);

  // Secondary Inner Airflow Deflector Blade
  const innerDeflectorPivot = new THREE.Group();
  innerDeflectorPivot.position.set(0, -H / 2 + 0.072, D / 2 - 0.185);
  root.add(innerDeflectorPivot);

  const innerBladeGeo = trackGeo(new THREE.BoxGeometry(throatW - 0.04, 0.014, 0.1));
  const innerBlade = new THREE.Mesh(innerBladeGeo, darkNozzleMat);
  innerBlade.position.set(0, 0, 0.046);
  innerDeflectorPivot.add(innerBlade);

  // --- PART 8: Rich Architectural Wall Contact & Drop Shadow Plane ---
  const shadowPlaneGeo = trackGeo(new THREE.PlaneGeometry(W + 0.96, H + 0.78));
  const shadowPlaneMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: textures.wallContactShadowMap,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    }),
  );
  const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
  shadowPlane.position.set(-0.04, -0.07, -D / 2 + 0.006);
  root.add(shadowPlane);

  // --- Dynamic State for Custom Logo, Logo Position, Vinyl Sticker & AC Finish Color ---
  let activeStickerMaps: VinylStickerTextureSet | null = null;
  let activeCustomLogoTexture: THREE.Texture | null = null;
  let currentLogoBaseBounds: StickerBounds = { ...defaultLogoBounds };
  let currentLogoTransform: LogoTransform = { ...DEFAULT_LOGO_TRANSFORM };
  let currentStickerBaseBounds: StickerBounds | null = null;
  let currentStickerTransform: LogoTransform = { ...DEFAULT_STICKER_TRANSFORM };
  let currentStickerStyle: StickerStyle = { ...DEFAULT_STICKER_STYLE };
  let isCurrentShellLight = initialPalette.isLight;

  const flatHalfW = W / 2 - cornerRadius;
  const usableDecalW = W - cornerRadius * 1.45;

  const sampleFrontShellZ = (worldX: number): number => {
    const absX = Math.abs(worldX);
    if (absX <= flatHalfW) {
      const u = worldX / flatHalfW;
      return frontSurfaceZ + (1 - u * u) * 0.006;
    }
    const dx = Math.min(cornerRadius * 0.96, absX - flatHalfW);
    return frontSurfaceZ - cornerRadius + Math.sqrt(Math.max(0.0001, cornerRadius * cornerRadius - dx * dx));
  };

  const computeSurfaceZAndYaw = (x: number, extraZ = 0) => {
    const clampedX = Math.max(-flatHalfW, Math.min(flatHalfW, x));
    const u = clampedX / flatHalfW;
    const z = frontSurfaceZ + (1 - u * u) * 0.006 + 0.0025 + extraZ;
    const dzdx = (-2 * u * 0.006) / flatHalfW;
    return { z, rotY: -Math.atan(dzdx) };
  };

  const applyLogoPlacement = () => {
    const placement = computeFrontPanelDecalPlacement(
      currentLogoBaseBounds,
      currentLogoTransform,
      usableDecalW,
      panelHeight,
      frontSurfaceZ + 0.0085,
      0.006,
    );
    const { z, rotY } = computeSurfaceZAndYaw(placement.x, 0);
    logoMesh.scale.set(placement.width, placement.height, 1);
    logoMesh.position.set(placement.x, placement.y, z);
    logoMesh.rotation.y = rotY;
  };
  applyLogoPlacement();

  const applyStickerPlacement = () => {
    if (!currentStickerBaseBounds || !activeStickerMaps) {
      stickerMesh.visible = false;
      return;
    }
    const placement = computeFrontPanelDecalPlacement(
      currentStickerBaseBounds,
      currentStickerTransform,
      usableDecalW,
      panelHeight,
      frontSurfaceZ + 0.0085,
      0.006,
    );

    // Conform every vertex of the subdivided vinyl sheet cleanly to the curved AC front shell
    const filmClearance = 0.0042;
    const centerZ = sampleFrontShellZ(placement.x) + filmClearance;
    const posAttr = stickerPlaneGeo.getAttribute('position') as THREE.BufferAttribute;
    const uvAttr = stickerPlaneGeo.getAttribute('uv') as THREE.BufferAttribute;

    for (let i = 0; i < posAttr.count; i++) {
      const uTex = uvAttr.getX(i);
      const vTex = uvAttr.getY(i);
      const localX = (uTex - 0.5) * placement.width;
      const localY = (vTex - 0.5) * placement.height;
      const worldX = placement.x + localX;
      const localZ = sampleFrontShellZ(worldX) + filmClearance - centerZ;
      posAttr.setXYZ(i, localX, localY, localZ);
    }
    posAttr.needsUpdate = true;
    stickerPlaneGeo.computeVertexNormals();
    stickerPlaneGeo.computeBoundingSphere();

    stickerMesh.scale.set(1, 1, 1);
    stickerMesh.rotation.set(0, 0, 0);
    stickerMesh.position.set(placement.x, placement.y, centerZ);
    stickerMesh.visible = true;
  };

  const syncStickerPbr = () => {
    const pbr = computeVinylStickerPbr(currentStickerStyle.finish, isCurrentShellLight);
    stickerMat.roughness = pbr.roughness;
    stickerMat.clearcoat = pbr.clearcoat;
    stickerMat.clearcoatRoughness = pbr.clearcoatRoughness;
    stickerMat.envMapIntensity = pbr.envMapIntensity;
    stickerMat.specularIntensity = pbr.specularIntensity;
    stickerMat.bumpScale = pbr.bumpScale;
    stickerMat.sheen = pbr.sheen;
    stickerMat.sheenColor.set(isCurrentShellLight ? '#ffffff' : '#dce6f5');
    stickerMat.needsUpdate = true;
  };

  const syncDefaultLogoContrast = () => {
    if (activeCustomLogoTexture) return;
    logoMat.map = isCurrentShellLight ? textures.daikinLogoDarkMap : textures.daikinLogoMap;
    logoMat.emissiveMap = isCurrentShellLight ? null : textures.daikinLogoMap;
    logoMat.emissiveIntensity = isCurrentShellLight ? 0 : 0.34;
    logoMat.metalness = isCurrentShellLight ? 0.0 : 0.78;
    logoMat.roughness = isCurrentShellLight ? 0.64 : 0.24;
    logoMat.envMapIntensity = isCurrentShellLight ? 0.12 : 1.5;
    logoMat.needsUpdate = true;
  };

  const setFinishColor = (hexColor: string) => {
    const palette = computeAcFinishPalette(hexColor);
    isCurrentShellLight = palette.isLight;

    shellMat.color.set(palette.shellHex);
    shellMat.aoMapIntensity = palette.isLight ? 0.56 : 0.12;
    shellMat.metalness = palette.metalness;
    shellMat.roughness = palette.roughness;
    shellMat.clearcoat = palette.clearcoat;
    shellMat.clearcoatRoughness = palette.clearcoatRoughness;
    shellMat.sheen = palette.sheen;
    shellMat.sheenColor.set(palette.sheenHex);
    shellMat.envMapIntensity = palette.envMapIntensity;
    shellMat.specularIntensity = palette.specularIntensity;
    shellMat.bumpScale = palette.isLight ? 0.00045 : 0.0011;
    shellMat.needsUpdate = true;

    chassisMat.color.set(palette.chassisHex);
    chassisMat.metalness = palette.metalness * 0.65;
    chassisMat.roughness = palette.isLight ? 0.5 : 0.6;
    chassisMat.clearcoat = palette.clearcoat * 0.35;
    chassisMat.sheenColor.set(palette.sheenHex);
    chassisMat.envMapIntensity = palette.envMapIntensity * 0.95;
    chassisMat.specularIntensity = palette.specularIntensity;
    chassisMat.needsUpdate = true;

    grooveMat.color.set(palette.grooveHex);
    grooveMat.needsUpdate = true;

    syncDefaultLogoContrast();
    syncStickerPbr();
  };

  const setLogo = (texture: THREE.Texture | null, bounds?: StickerBounds) => {
    if (activeCustomLogoTexture && activeCustomLogoTexture !== texture) {
      activeCustomLogoTexture.dispose();
    }
    activeCustomLogoTexture = texture;

    if (!texture || !bounds) {
      currentLogoBaseBounds = { ...defaultLogoBounds };
      syncDefaultLogoContrast();
    } else {
      logoMat.map = texture;
      logoMat.emissiveMap = texture;
      logoMat.emissiveIntensity = 0.22;
      logoMat.metalness = 0.14;
      logoMat.roughness = 0.34;
      logoMat.envMapIntensity = 0.45;
      logoMat.needsUpdate = true;
      currentLogoBaseBounds = { ...bounds };
    }
    applyLogoPlacement();
  };

  const setLogoTransform = (transform: LogoTransform) => {
    currentLogoTransform = { ...transform };
    applyLogoPlacement();
  };

  const setSticker = (maps: VinylStickerTextureSet | null) => {
    if (activeStickerMaps && activeStickerMaps !== maps) {
      activeStickerMaps.dispose();
    }
    activeStickerMaps = maps;

    if (!maps) {
      stickerMat.map = null;
      stickerMat.bumpMap = null;
      stickerMat.roughnessMap = null;
      stickerMat.needsUpdate = true;
      currentStickerBaseBounds = null;
      stickerMesh.visible = false;
      return;
    }

    stickerMat.map = maps.colorMap;
    stickerMat.bumpMap = maps.bumpMap;
    stickerMat.roughnessMap = maps.roughnessMap;
    stickerMat.needsUpdate = true;
    currentStickerBaseBounds = { ...maps.bounds };
    syncStickerPbr();
    applyStickerPlacement();
  };

  const setStickerTransform = (transform: LogoTransform) => {
    currentStickerTransform = { ...transform };
    applyStickerPlacement();
  };

  const setStickerStyle = (style: StickerStyle) => {
    currentStickerStyle = { ...style };
    syncStickerPbr();
  };

  const applyPose = (pose: PanelPose, fanAngleRad: number) => {
    louverPivot.rotation.x = pose.louverAngleRad;
    innerDeflectorPivot.rotation.x = pose.innerDeflectorRad;
    fanGroup.rotation.x = fanAngleRad;

    nozzleWarmTintMat.emissiveIntensity = pose.interiorGlow * 1.1;
    statusLedMat.emissiveIntensity = pose.interiorGlow > 0.06 ? 1.35 : 0;
  };

  const getFocalPointLocal = () => {
    const hasSticker = Boolean(activeStickerMaps && stickerMesh.visible);
    if (hasSticker) {
      // Center smoothly on the sticker + logo cluster so the showcase highlights both cleanly
      return {
        x: stickerMesh.position.x * 0.78 + logoMesh.position.x * 0.22,
        y: seamY + (stickerMesh.position.y * 0.75 + logoMesh.position.y * 0.25),
        z: stickerMesh.position.z,
        hasSticker: true,
      };
    }
    return {
      x: logoMesh.position.x,
      y: seamY + logoMesh.position.y + 0.14,
      z: logoMesh.position.z,
      hasSticker: false,
    };
  };

  const dispose = () => {
    if (activeStickerMaps) {
      activeStickerMaps.dispose();
      activeStickerMaps = null;
    }
    if (activeCustomLogoTexture) {
      activeCustomLogoTexture.dispose();
      activeCustomLogoTexture = null;
    }
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
  };

  return {
    root,
    applyPose,
    setSticker,
    setStickerTransform,
    setStickerStyle,
    setLogo,
    setLogoTransform,
    setFinishColor,
    getFocalPointLocal,
    dispose,
  };
}
