import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import {
  AC_DIMS,
  AcControlTarget,
  CameraPreset,
  CinematicShotId,
  computeCinematicSequenceFrame,
  computeIdleShowcaseCamera,
  computePanelPose,
  computeStudioLightingForColor,
  createInitialSimState,
  LogoTransform,
  stepAcSimulation,
  StickerStyle,
} from '../simulation/acKinematics';
import { StickerMode } from '../utils/stickerPersistence';
import { AcModelHandle, buildDaikinAcModel } from './acModel';
import {
  createDefaultVinylStickerCanvas,
  createLogoTextureFromDataUrl,
  createRealisticVinylStickerTextures,
  loadImageFromDataUrl,
} from './stickerTexture';
import { createProceduralTextures } from './textures';
import { createOrangeWindSystem } from './windSystem';

export interface AcViewportProps {
  controlTarget: AcControlTarget;
  cameraPreset: CameraPreset;
  cameraPresetSeq: number;
  stickerMode: StickerMode;
  stickerDataUrl: string | null;
  stickerTransform: LogoTransform;
  stickerStyle: StickerStyle;
  logoDataUrl: string | null;
  logoTransform: LogoTransform;
  acColor: string;
  onLiveOpenChange?: (openPercent: number) => void;
  onStickerStatusChange?: (status: 'none' | 'loaded' | 'error') => void;
  onLogoStatusChange?: (status: 'default' | 'loaded' | 'error') => void;
  onCinemaShotChange?: (shotId: CinematicShotId | null) => void;
  onUserOrbitStart?: () => void;
}

interface CameraGoal {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

interface StudioRigHandles {
  renderer: THREE.WebGLRenderer;
  hemiLight: THREE.HemisphereLight;
  keyLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  topEdgeKicker: THREE.DirectionalLight;
  underFillLight: THREE.DirectionalLight;
  softboxLight: THREE.RectAreaLight | null;
  studioSpotLight: THREE.SpotLight;
  setWarmLightScale: (scale: number) => void;
}

function applyStudioLightingToRig(rig: StudioRigHandles, hexColor: string): void {
  const cfg = computeStudioLightingForColor(hexColor);
  rig.renderer.toneMappingExposure = cfg.exposure;
  rig.hemiLight.intensity = cfg.hemiIntensity;
  rig.hemiLight.color.set(cfg.hemiSkyHex);
  rig.hemiLight.groundColor.set(cfg.hemiGroundHex);
  rig.keyLight.intensity = cfg.keyIntensity;
  rig.keyLight.color.set(cfg.keyColorHex);
  rig.keyLight.position.set(...cfg.keyPos);
  rig.rimLight.intensity = cfg.rimIntensity;
  rig.rimLight.color.set(cfg.rimColorHex);
  rig.topEdgeKicker.intensity = cfg.kickerIntensity;
  rig.topEdgeKicker.color.set(cfg.kickerColorHex);
  rig.underFillLight.intensity = cfg.underFillIntensity;
  rig.underFillLight.color.set(cfg.underFillColorHex);
  rig.studioSpotLight.intensity = cfg.studioSpotIntensity;
  rig.studioSpotLight.position.set(...cfg.studioSpotPos);
  rig.studioSpotLight.color.set(cfg.keyColorHex);
  rig.setWarmLightScale(cfg.warmGlowScale);
  if (rig.softboxLight) {
    rig.softboxLight.intensity = cfg.softboxIntensity;
    rig.softboxLight.color.set(cfg.keyColorHex);
  }
}

const AC_MOUNT_Y = 0.56;

const CAMERA_PRESETS: Record<
  Exclude<CameraPreset, 'idle' | 'cinema'>,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  // Dramatic low-angle architectural hero 3/4 showcasing brushed Daikin emblem, curved shoulder, and glowing Coanda wind
  hero: {
    pos: [-2.35, -0.26, 3.75],
    target: [-0.24, 0.28, 0.2],
  },
  // Sculptural low-side profile framing the full monolithic silhouette and forward-sweeping orange airflow arc
  side: {
    pos: [-3.95, -0.06, 2.05],
    target: [-0.15, 0.26, 0.44],
  },
  // Monumental slight low-angle front architectural elevation
  front: {
    pos: [0.0, -0.18, 4.45],
    target: [0.0, 0.26, 0.22],
  },
  // Intimate commercial close-up on the brushed-platinum Daikin logo, rounded sticker, curved shoulder & Coanda mouth
  closeup: {
    pos: [-1.72, -0.18, 1.98],
    target: [-0.94, 0.26, 0.26],
  },
};

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function AcViewport({
  controlTarget,
  cameraPreset,
  cameraPresetSeq,
  stickerMode,
  stickerDataUrl,
  stickerTransform,
  stickerStyle,
  logoDataUrl,
  logoTransform,
  acColor,
  onLiveOpenChange,
  onStickerStatusChange,
  onLogoStatusChange,
  onCinemaShotChange,
  onUserOrbitStart,
}: AcViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controlTargetRef = useRef<AcControlTarget>(controlTarget);
  const onLiveOpenChangeRef = useRef(onLiveOpenChange);
  const onStickerStatusChangeRef = useRef(onStickerStatusChange);
  const onLogoStatusChangeRef = useRef(onLogoStatusChange);
  const onCinemaShotChangeRef = useRef(onCinemaShotChange);
  const onUserOrbitStartRef = useRef(onUserOrbitStart);
  const stickerModeRef = useRef<StickerMode>(stickerMode);
  const stickerTransformRef = useRef<LogoTransform>(stickerTransform);
  const stickerStyleRef = useRef<StickerStyle>(stickerStyle);
  const stickerSourceRef = useRef<HTMLImageElement | HTMLCanvasElement | null>(null);
  const defaultStickerCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [stickerImgVersion, setStickerImgVersion] = useState(0);
  const [sceneReady, setSceneReady] = useState(0);
  const logoTransformRef = useRef<LogoTransform>(logoTransform);
  const acColorRef = useRef<string>(acColor);
  const cameraPresetRef = useRef<CameraPreset>(cameraPreset);
  const idleActiveRef = useRef<boolean>(cameraPreset === 'idle');
  const cinemaActiveRef = useRef<boolean>(cameraPreset === 'cinema');
  const idleClockRef = useRef<number>(0);
  const cinemaClockRef = useRef<number>(0);
  const lastReportedShotRef = useRef<CinematicShotId | null>(null);
  const lastHandledPresetSeqRef = useRef<number>(cameraPresetSeq);
  const cameraGoalRef = useRef<CameraGoal | null>(null);
  const acModelRef = useRef<AcModelHandle | null>(null);
  const studioRigRef = useRef<StudioRigHandles | null>(null);
  const maxAnisoRef = useRef<number>(8);
  const [webglError, setWebglError] = useState(false);

  controlTargetRef.current = controlTarget;
  onLiveOpenChangeRef.current = onLiveOpenChange;
  onStickerStatusChangeRef.current = onStickerStatusChange;
  onLogoStatusChangeRef.current = onLogoStatusChange;
  onCinemaShotChangeRef.current = onCinemaShotChange;
  onUserOrbitStartRef.current = onUserOrbitStart;
  stickerModeRef.current = stickerMode;
  stickerTransformRef.current = stickerTransform;
  stickerStyleRef.current = stickerStyle;
  logoTransformRef.current = logoTransform;
  acColorRef.current = acColor;
  cameraPresetRef.current = cameraPreset;

  // Resolve sticker source (built-in glossy default OR user's saved custom sticker OR hidden)
  useEffect(() => {
    if (stickerMode === 'hidden') {
      stickerSourceRef.current = null;
      acModelRef.current?.setSticker(null);
      onStickerStatusChangeRef.current?.('none');
      setStickerImgVersion((v) => v + 1);
      return;
    }

    if (stickerMode === 'default' || !stickerDataUrl) {
      if (!defaultStickerCanvasRef.current) {
        defaultStickerCanvasRef.current = createDefaultVinylStickerCanvas();
      }
      stickerSourceRef.current = defaultStickerCanvasRef.current;
      setStickerImgVersion((v) => v + 1);
      onStickerStatusChangeRef.current?.('loaded');
      return;
    }

    let cancelled = false;
    loadImageFromDataUrl(stickerDataUrl)
      .then((img) => {
        if (cancelled) return;
        stickerSourceRef.current = img;
        setStickerImgVersion((v) => v + 1);
        onStickerStatusChangeRef.current?.('loaded');
      })
      .catch(() => {
        if (!cancelled) {
          stickerSourceRef.current = null;
          onStickerStatusChangeRef.current?.('error');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [stickerMode, stickerDataUrl]);

  // Regenerate 3-map realistic vinyl textures & PBR finish live whenever style or source changes
  useEffect(() => {
    const model = acModelRef.current;
    if (!model) return;
    model.setStickerStyle(stickerStyle);

    if (stickerModeRef.current === 'hidden') {
      model.setSticker(null);
      return;
    }

    const src = stickerSourceRef.current;
    if (!src) return;

    const maps = createRealisticVinylStickerTextures(src, stickerStyle, maxAnisoRef.current);
    model.setSticker(maps);
  }, [stickerStyle, stickerImgVersion, sceneReady]);

  // Apply user-imported (or persisted) custom logo texture at the Daikin logo slot without remounting WebGL
  useEffect(() => {
    const model = acModelRef.current;
    if (!model) return;

    if (!logoDataUrl) {
      model.setLogo(null);
      onLogoStatusChangeRef.current?.('default');
      return;
    }

    let cancelled = false;
    createLogoTextureFromDataUrl(logoDataUrl, maxAnisoRef.current)
      .then(({ texture, bounds }) => {
        if (cancelled) {
          texture.dispose();
          return;
        }
        acModelRef.current?.setLogo(texture, bounds);
        onLogoStatusChangeRef.current?.('loaded');
      })
      .catch(() => {
        if (!cancelled) {
          onLogoStatusChangeRef.current?.('error');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [logoDataUrl, sceneReady]);

  // Update 3D logo & sticker positions and scales immediately when sliders move
  useEffect(() => {
    acModelRef.current?.setLogoTransform(logoTransform);
  }, [logoTransform]);

  useEffect(() => {
    acModelRef.current?.setStickerTransform(stickerTransform);
  }, [stickerTransform]);

  // Update 3D AC finish color & studio lighting calibration instantaneously (no WebGL remount)
  useEffect(() => {
    acModelRef.current?.setFinishColor(acColor);
    if (studioRigRef.current) {
      applyStudioLightingToRig(studioRigRef.current, acColor);
    }
  }, [acColor]);

  // Trigger smooth damped camera transition, idle showcase, or 4-act cinematic director sequence
  useEffect(() => {
    const explicitSelect = cameraPresetSeq !== lastHandledPresetSeqRef.current;
    lastHandledPresetSeqRef.current = cameraPresetSeq;

    if (cameraPreset === 'cinema') {
      cinemaActiveRef.current = true;
      idleActiveRef.current = false;
      cameraGoalRef.current = null;
      if (explicitSelect) {
        cinemaClockRef.current = 0;
      }
      return;
    }

    cinemaActiveRef.current = false;
    if (lastReportedShotRef.current !== null) {
      lastReportedShotRef.current = null;
      onCinemaShotChangeRef.current?.(null);
    }

    if (cameraPreset === 'idle') {
      idleActiveRef.current = true;
      cameraGoalRef.current = null;
      if (explicitSelect) {
        idleClockRef.current = 1.35;
      }
      return;
    }

    idleActiveRef.current = false;
    if (!explicitSelect) {
      // User manually dragged OrbitControls to exit idle/cinema mode: keep their chosen angle
      return;
    }

    const preset = CAMERA_PRESETS[cameraPreset];
    cameraGoalRef.current = {
      position: new THREE.Vector3(...preset.pos),
      target: new THREE.Vector3(...preset.target),
    };
  }, [cameraPreset, cameraPresetSeq]);

  // Mount WebGLRenderer and 3D scene exactly once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    const handleContextRestored = () => {
      setWebglError(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    // --- Scene & Deep Obsidian Black Architectural Studio Cyclorama ---
    const scene = new THREE.Scene();
    const bgHex = 0x040507;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.Fog(bgHex, 10.5, 22);

    // Procedural Studio Environment Map (always populated on both GPU and software WebGL)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // --- Camera & OrbitControls (expressive 33mm architectural cinema lens) ---
    const camera = new THREE.PerspectiveCamera(33, width / height, 0.1, 55);
    const initialPreset = CAMERA_PRESETS.hero;
    camera.position.set(...initialPreset.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...initialPreset.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.065;
    controls.enablePan = true;
    controls.minDistance = 1.75;
    controls.maxDistance = 9.5;
    // Prevent camera from going behind the solid dark architectural wall
    controls.minAzimuthAngle = -Math.PI * 0.44;
    controls.maxAzimuthAngle = Math.PI * 0.44;
    controls.minPolarAngle = 0.35;
    controls.maxPolarAngle = Math.PI * 0.68;
    controls.update();

    // Cancel any active camera preset glide, idle showcase, or cinema sequence as soon as the user orbits manually
    const onControlStart = () => {
      cameraGoalRef.current = null;
      if (idleActiveRef.current || cinemaActiveRef.current) {
        idleActiveRef.current = false;
        cinemaActiveRef.current = false;
        camera.up.set(0, 1, 0);
        if (Math.abs(camera.fov - 33) > 0.05) {
          camera.fov = 33;
          camera.updateProjectionMatrix();
        }
        if (lastReportedShotRef.current !== null) {
          lastReportedShotRef.current = null;
          onCinemaShotChangeRef.current?.(null);
        }
        onUserOrbitStartRef.current?.();
      }
    };
    controls.addEventListener('start', onControlStart);

    // --- Sculpted Dark-Studio Commercial Cinema Lighting Rig ---
    // Low ambient fill so dark shadows stay deep obsidian while rim lights carve luxury edges
    const hemiLight = new THREE.HemisphereLight(0x9fb4d8, 0x1a1518, 0.38);
    scene.add(hemiLight);

    // Overhead grazing key light sculpting the top fillet, brow groove, and subtle satin front falloff
    const keyLight = new THREE.DirectionalLight(0xf6f8ff, 2.2);
    keyLight.position.set(2.4, 5.2, 3.2);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.radius = 3.5;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 16;
    keyLight.shadow.camera.left = -4.2;
    keyLight.shadow.camera.right = 4.2;
    keyLight.shadow.camera.top = 3.6;
    keyLight.shadow.camera.bottom = -3.6;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.016;
    scene.add(keyLight);

    // Crisp cool-silver architectural left rim light carving the curved left shoulder off the black wall
    const rimLight = new THREE.DirectionalLight(0xcbe0ff, 2.55);
    rimLight.position.set(-4.8, 2.2, 0.65);
    scene.add(rimLight);

    // Secondary right-rear edge kicker outlining the right rounded corner & top contour
    const topEdgeKicker = new THREE.DirectionalLight(0xe2ecff, 1.75);
    topEdgeKicker.position.set(4.5, 2.6, 0.35);
    scene.add(topEdgeKicker);

    // Gentle front-left logo catch-light so brushed metallic Daikin badge glints crisply
    const underFillLight = new THREE.DirectionalLight(0xffe7d6, 0.42);
    underFillLight.position.set(-1.8, -1.6, 3.8);
    scene.add(underFillLight);

    // Localized studio softbox spotlight (active for White/light finishes to create authentic spatial shading falloff)
    const studioSpotLight = new THREE.SpotLight(0xfdfbf7, 0, 12, 0.5, 0.92, 1.72);
    studioSpotLight.position.set(-2.65, 2.55, 2.35);
    studioSpotLight.target.position.set(-0.75, AC_MOUNT_Y + 0.14, 0.25);
    scene.add(studioSpotLight);
    scene.add(studioSpotLight.target);

    // Elongated overhead cinema softbox strip on GPU for flagship product specular ribbon
    let softboxLight: THREE.RectAreaLight | null = null;
    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      softboxLight = new THREE.RectAreaLight(0xedf4ff, 2.1, 6.2, 0.9);
      softboxLight.position.set(0.0, 2.85, 2.1);
      softboxLight.lookAt(0, AC_MOUNT_Y, 0.3);
      scene.add(softboxLight);
    }

    // --- Procedural Textures & Wide Seamless Dark Obsidian Architectural Backdrop ---
    maxAnisoRef.current = Math.min(renderer.capabilities.getMaxAnisotropy(), 16);
    const textures = createProceduralTextures(renderer);
    const roomGeos: THREE.BufferGeometry[] = [];
    const roomMats: THREE.Material[] = [];

    const wallZ = -AC_DIMS.depth / 2; // Flush with rear mounting plate of the AC
    const wallGeo = new THREE.PlaneGeometry(44, 22);
    roomGeos.push(wallGeo);
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x282d38,
      map: textures.wallStudioColorMap,
      roughness: 0.95,
      metalness: 0.02,
      envMapIntensity: 0.06,
      bumpMap: textures.wallPlasterBump,
      bumpScale: 0.0035,
    });
    roomMats.push(wallMat);
    const wallMesh = new THREE.Mesh(wallGeo, wallMat);
    wallMesh.position.set(0, 1.4, wallZ);
    wallMesh.receiveShadow = true;
    scene.add(wallMesh);

    // Deep pitch-black architectural matte slate floor & subtle recessed plinth
    const floorY = -2.05;
    const floorGeo = new THREE.PlaneGeometry(44, 26);
    roomGeos.push(floorGeo);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x050609,
      roughness: 0.56,
      metalness: 0.06,
      envMapIntensity: 0.12,
    });
    roomMats.push(floorMat);
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(0, floorY, 12.6);
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const plinthGeo = new THREE.BoxGeometry(44, 0.14, 0.04);
    roomGeos.push(plinthGeo);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x07090d,
      roughness: 0.76,
      metalness: 0.05,
      envMapIntensity: 0.1,
    });
    roomMats.push(plinthMat);
    const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
    plinthMesh.position.set(0, floorY + 0.07, wallZ + 0.02);
    plinthMesh.receiveShadow = true;
    scene.add(plinthMesh);

    // --- Hero Assembly: Daikin Stylish Matte Black AC + 3D Orange Wind System ---
    const heroAnchor = new THREE.Group();
    heroAnchor.position.set(0, AC_MOUNT_Y, 0);
    scene.add(heroAnchor);

    const acModel = buildDaikinAcModel(textures);
    acModel.setLogoTransform(logoTransformRef.current);
    acModel.setStickerTransform(stickerTransformRef.current);
    acModel.setStickerStyle(stickerStyleRef.current);
    acModel.setFinishColor(acColorRef.current);
    // Apply glossy default vinyl sticker synchronously on frame 0 if active so there is zero empty flash
    if (stickerModeRef.current === 'default') {
      if (!defaultStickerCanvasRef.current) {
        defaultStickerCanvasRef.current = createDefaultVinylStickerCanvas();
      }
      stickerSourceRef.current = defaultStickerCanvasRef.current;
      const initialMaps = createRealisticVinylStickerTextures(
        defaultStickerCanvasRef.current,
        stickerStyleRef.current,
        maxAnisoRef.current,
      );
      acModel.setSticker(initialMaps);
      onStickerStatusChangeRef.current?.('loaded');
    }
    acModelRef.current = acModel;
    heroAnchor.add(acModel.root);
    setSceneReady((v) => v + 1);

    // Optional deterministic starting timestamp for cinema QA (?cinemaTime=seconds)
    const params = new URLSearchParams(window.location.search);
    const urlCinemaTime = Number(params.get('cinemaTime'));
    const initialCinemaClock =
      params.has('cinemaTime') && Number.isFinite(urlCinemaTime) && urlCinemaTime >= 0
        ? urlCinemaTime
        : 0;

    // Start directly on the chosen initial showcase pose ('cinema' or 'idle')
    if (cameraPresetRef.current === 'cinema') {
      const focusLocal = acModel.getFocalPointLocal();
      cinemaClockRef.current = initialCinemaClock;
      const cinemaPose = computeCinematicSequenceFrame(
        initialCinemaClock,
        { x: focusLocal.x, y: AC_MOUNT_Y + focusLocal.y, z: focusLocal.z },
        focusLocal.hasSticker,
      );
      camera.fov = cinemaPose.fov;
      camera.updateProjectionMatrix();
      camera.up.set(Math.sin(cinemaPose.rollRad), Math.cos(cinemaPose.rollRad), 0);
      camera.position.set(cinemaPose.position.x, cinemaPose.position.y, cinemaPose.position.z);
      controls.target.set(cinemaPose.target.x, cinemaPose.target.y, cinemaPose.target.z);
      controls.update();
    } else if (cameraPresetRef.current === 'idle') {
      const focusLocal = acModel.getFocalPointLocal();
      const startClock = reducedMotion ? 2.2 : 1.35;
      idleClockRef.current = startClock;
      const idlePose = computeIdleShowcaseCamera(
        startClock,
        { x: focusLocal.x, y: AC_MOUNT_Y + focusLocal.y, z: focusLocal.z },
        focusLocal.hasSticker,
      );
      camera.position.set(idlePose.position.x, idlePose.position.y, idlePose.position.z);
      controls.target.set(idlePose.target.x, idlePose.target.y, idlePose.target.z);
      controls.update();
    }

    const windSystem = createOrangeWindSystem();
    heroAnchor.add(windSystem.group);

    const studioRig: StudioRigHandles = {
      renderer,
      hemiLight,
      keyLight,
      rimLight,
      topEdgeKicker,
      underFillLight,
      softboxLight,
      studioSpotLight,
      setWarmLightScale: windSystem.setWarmLightScale,
    };
    studioRigRef.current = studioRig;
    applyStudioLightingToRig(studioRig, acColorRef.current);

    // Pre-warm shaders on GPU
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // --- Simulation & Animation Loop (with software-WebGL afterDraw pacing) ---
    let simState = createInitialSimState(reducedMotion ? 1.0 : 0.45);
    if (params.has('cinemaTime')) {
      simState = createInitialSimState(1.0);
      simState.windStrength = 1.0;
    }
    let lastTimeMs = performance.now();
    let lastReportedPct = -1;
    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;

      const nowMs = performance.now();
      const rawDt = Math.min((nowMs - lastTimeMs) / 1000, isSoftwareGl ? 0.18 : 0.08);
      lastTimeMs = nowMs;
      const dt = reducedMotion ? Math.min(rawDt, 0.016) * 0.25 : rawDt;
      const safeRawDt = Math.max(rawDt, 0.016);

      // Continuous ultra-smooth landing-page cinematic glide (zero hard cuts, zero black fades)
      if (cinemaActiveRef.current) {
        if (!reducedMotion) {
          cinemaClockRef.current += safeRawDt;
        }
        const focusLocal = acModel.getFocalPointLocal();
        const cinemaFrame = computeCinematicSequenceFrame(
          cinemaClockRef.current,
          { x: focusLocal.x, y: AC_MOUNT_Y + focusLocal.y, z: focusLocal.z },
          focusLocal.hasSticker,
        );

        const alpha = 1 - Math.exp(-3.2 * safeRawDt);
        camera.position.x += (cinemaFrame.position.x - camera.position.x) * alpha;
        camera.position.y += (cinemaFrame.position.y - camera.position.y) * alpha;
        camera.position.z += (cinemaFrame.position.z - camera.position.z) * alpha;
        controls.target.x += (cinemaFrame.target.x - controls.target.x) * alpha;
        controls.target.y += (cinemaFrame.target.y - controls.target.y) * alpha;
        controls.target.z += (cinemaFrame.target.z - controls.target.z) * alpha;
        if (Math.abs(camera.fov - cinemaFrame.fov) > 0.02) {
          camera.fov += (cinemaFrame.fov - camera.fov) * alpha;
          camera.updateProjectionMatrix();
        }
        camera.up.x += (Math.sin(cinemaFrame.rollRad) - camera.up.x) * alpha;
        camera.up.y += (Math.cos(cinemaFrame.rollRad) - camera.up.y) * alpha;
        camera.up.normalize();

        if (lastReportedShotRef.current !== cinemaFrame.shotId) {
          lastReportedShotRef.current = cinemaFrame.shotId;
          onCinemaShotChangeRef.current?.(cinemaFrame.shotId);
        }
      } else {
        // Restore level horizon & standard 33mm cinema lens outside Cinema mode
        if (Math.abs(camera.up.x) > 0.0005 || Math.abs(camera.up.y - 1) > 0.0005) {
          const resetAlpha = 1 - Math.exp(-6.0 * safeRawDt);
          camera.up.x += (0 - camera.up.x) * resetAlpha;
          camera.up.y += (1 - camera.up.y) * resetAlpha;
          camera.up.normalize();
        }
        if (Math.abs(camera.fov - 33) > 0.05) {
          camera.fov += (33 - camera.fov) * (1 - Math.exp(-6.0 * safeRawDt));
          camera.updateProjectionMatrix();
        }

        if (idleActiveRef.current) {
          if (!reducedMotion) {
            idleClockRef.current += safeRawDt;
          }
          const focusLocal = acModel.getFocalPointLocal();
          const idlePose = computeIdleShowcaseCamera(
            idleClockRef.current,
            { x: focusLocal.x, y: AC_MOUNT_Y + focusLocal.y, z: focusLocal.z },
            focusLocal.hasSticker,
          );
          const alpha = 1 - Math.exp(-3.6 * safeRawDt);
          camera.position.x += (idlePose.position.x - camera.position.x) * alpha;
          camera.position.y += (idlePose.position.y - camera.position.y) * alpha;
          camera.position.z += (idlePose.position.z - camera.position.z) * alpha;
          controls.target.x += (idlePose.target.x - controls.target.x) * alpha;
          controls.target.y += (idlePose.target.y - controls.target.y) * alpha;
          controls.target.z += (idlePose.target.z - controls.target.z) * alpha;
        } else {
          const goal = cameraGoalRef.current;
          if (goal) {
            const alpha = 1 - Math.exp(-5.4 * safeRawDt);
            camera.position.lerp(goal.position, alpha);
            controls.target.lerp(goal.target, alpha);
            if (
              camera.position.distanceToSquared(goal.position) < 0.0004 &&
              controls.target.distanceToSquared(goal.target) < 0.0004
            ) {
              camera.position.copy(goal.position);
              controls.target.copy(goal.target);
              cameraGoalRef.current = null;
            }
          }
        }
      }

      // Step pure AC kinematics & airflow simulation (respects live user controls in every camera mode)
      simState = stepAcSimulation(simState, controlTargetRef.current, Math.max(dt, 0.016));
      const pose = computePanelPose(
        simState.openAmount,
        simState.louverPitchRad,
        simState.windStrength,
      );

      acModel.applyPose(pose, simState.fanAngleRad);
      windSystem.update(
        simState.openAmount,
        simState.louverPitchRad,
        simState.windStrength,
        simState.elapsed,
        Math.max(dt, 0.016),
      );

      controls.update();
      renderer.render(scene, camera);

      // Low-frequency live open percentage notification (only when rounded integer changes)
      const pct = Math.round(simState.openAmount * 100);
      if (pct !== lastReportedPct) {
        lastReportedPct = pct;
        onLiveOpenChangeRef.current?.(pct);
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    // --- Resize Observer ---
    const handleResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      acModelRef.current = null;
      studioRigRef.current = null;
      acModel.dispose();
      windSystem.dispose();
      textures.dispose();
      envTarget.dispose();
      for (const g of roomGeos) g.dispose();
      for (const m of roomMats) m.dispose();
      if (softboxLight) scene.remove(softboxLight);

      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglError) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[#07090D] px-6 text-center text-[#F3F5F9]">
        <img
          src="/assets/aistudio/image_74bf3cb2.png"
          alt="Daikin Stylish matzwarte airconditioner"
          className="mb-6 max-h-56 w-auto rounded-lg object-contain"
        />
        <p className="text-base font-semibold">WebGL 3D-weergave niet beschikbaar</p>
        <p className="mt-1 max-w-md text-sm text-[#9CA4B3]">
          Schakel hardwareversnelling in of herlaad de pagina om het interactieve 3D-model met oranje luchtstroom te bekijken.
        </p>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      data-testid="ac-3d-viewport"
      className="h-full w-full cursor-grab active:cursor-grabbing"
      aria-label="Interactief 3D-model van de Daikin Stylish airconditioner"
    />
  );
}
