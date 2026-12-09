import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  computeTerrainProfile,
  GeneratedTerrainData,
} from '../../engine/mountain-generator.ts';
import {
  dampValue,
  getTerrainQualityConfig,
  QualityTier,
  TerrainTransitionController,
} from '../../engine/terrain-controller.ts';
import { MountainFallbackView } from './MountainFallbackView.tsx';

interface MountainViewport3DProps {
  seed: string;
  remainingUnits: number;
  initialUnits?: number;
  successfulDays: number;
  relapseCount: number;
  lastActionBanner?: string | null;
}

type CameraPreset = 'overview' | 'summit' | 'basecamp';

// Module-scope reusable scratch vectors to ensure zero GC allocations in render loop
const _scratchTargetPos = new THREE.Vector3();
const _scratchTargetLook = new THREE.Vector3();
const _dummyObj = new THREE.Object3D();
const _instanceColor = new THREE.Color();

function getAspectDistanceMultiplier(aspect: number, width: number): number {
  const baseMult =
    aspect >= 1.25 ? 1.0 : Math.min(1.52, 1.32 / Math.max(0.65, aspect));
  return width < 640 ? Math.max(1.28, baseMult) : baseMult;
}

function createProceduralRockBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 128, 128);
    // Deterministic grain pattern
    let s = 1337;
    for (let y = 0; y < 128; y += 2) {
      for (let x = 0; x < 128; x += 2) {
        s = (s * 1664525 + 1013904223) >>> 0;
        const v = 100 + (s & 55);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

/**
 * Builds a composite 5-part Summit Cairn & Flag Beacon (THREE.Group)
 * with varied roughness/metalness and grounded bottom-center pivot.
 */
function buildSummitBeaconGroup(): THREE.Group {
  const group = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x58738a,
    roughness: 0.85,
    metalness: 0.1,
  });
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0xf5fbff,
    roughness: 0.22,
    metalness: 0.85,
  });
  const flagMat = new THREE.MeshStandardMaterial({
    color: 0x287fc0,
    roughness: 0.45,
    metalness: 0.12,
    emissive: 0x17324d,
    emissiveIntensity: 0.25,
  });

  // 1. Contact shadow disc
  const shadowGeo = new THREE.CircleGeometry(0.65, 20);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x17324d,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.y = 0.02;
  group.add(shadowMesh);

  // 2. Base cairn stone
  const baseStone = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.42, 0.22, 7),
    stoneMat,
  );
  baseStone.position.y = 0.11;
  group.add(baseStone);

  // 3. Mid cairn stone
  const midStone = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.3, 0.18, 7),
    stoneMat,
  );
  midStone.position.y = 0.31;
  midStone.rotation.y = 0.6;
  group.add(midStone);

  // 4. Brushed steel mast
  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.035, 1.35, 10),
    poleMat,
  );
  mast.position.y = 0.85;
  group.add(mast);

  // 5. Extruded summit pennant flag
  const flagShape = new THREE.Shape();
  flagShape.moveTo(0, 0);
  flagShape.lineTo(0.62, 0.16);
  flagShape.lineTo(0, 0.34);
  flagShape.closePath();
  const flagGeo = new THREE.ExtrudeGeometry(flagShape, {
    depth: 0.02,
    bevelEnabled: true,
    bevelSize: 0.01,
    bevelThickness: 0.01,
    bevelSegments: 2,
  });
  const flagMesh = new THREE.Mesh(flagGeo, flagMat);
  flagMesh.position.set(0.02, 1.15, -0.01);
  group.add(flagMesh);

  return group;
}

/**
 * Builds a composite 6-part Alpine Base Camp Outpost (THREE.Group)
 * pivoted at bottom-center so it sits flush on groundHeightAt(x, z).
 */
function buildBaseCampGroup(): THREE.Group {
  const group = new THREE.Group();

  const timberMat = new THREE.MeshStandardMaterial({
    color: 0x6b4f3a,
    roughness: 0.82,
    metalness: 0.08,
  });
  const tentMat = new THREE.MeshStandardMaterial({
    color: 0x78c6ff,
    roughness: 0.55,
    metalness: 0.12,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x17324d,
    roughness: 0.35,
    metalness: 0.6,
  });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.9,
    roughness: 0.2,
    metalness: 0.1,
  });

  // 1. Contact shadow
  const shadowGeo = new THREE.CircleGeometry(1.1, 20);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMesh = new THREE.Mesh(
    shadowGeo,
    new THREE.MeshBasicMaterial({
      color: 0x17324d,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    }),
  );
  shadowMesh.position.y = 0.02;
  group.add(shadowMesh);

  // 2. Timber platform deck
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.12, 1.1), timberMat);
  deck.position.y = 0.06;
  group.add(deck);

  // 3. A-frame expedition tent hull
  const tentShape = new THREE.Shape();
  tentShape.moveTo(-0.45, 0);
  tentShape.lineTo(0.45, 0);
  tentShape.lineTo(0, 0.62);
  tentShape.closePath();
  const tentGeo = new THREE.ExtrudeGeometry(tentShape, {
    depth: 0.72,
    bevelEnabled: true,
    bevelSize: 0.015,
    bevelThickness: 0.015,
    bevelSegments: 2,
  });
  tentGeo.translate(0, 0, -0.36);
  const tentMesh = new THREE.Mesh(tentGeo, tentMat);
  tentMesh.position.y = 0.12;
  group.add(tentMesh);

  // 4. Metallic ridge beam
  const ridgeBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 0.82, 8),
    trimMat,
  );
  ridgeBeam.rotation.x = Math.PI / 2;
  ridgeBeam.position.set(0, 0.74, 0);
  group.add(ridgeBeam);

  // 5. Lantern post
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.025, 0.65, 8),
    trimMat,
  );
  post.position.set(0.52, 0.42, 0.38);
  group.add(post);

  // 6. Warm glowing lantern beacon
  const lantern = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 12, 12),
    lanternMat,
  );
  lantern.position.set(0.52, 0.76, 0.38);
  group.add(lantern);

  return group;
}

/**
 * Builds composite 4-part soft white sky cloud clusters floating around the alpine peak.
 */
function buildSkyCloudRingGroup(): THREE.Group {
  const skyGroup = new THREE.Group();
  const cloudPrimaryMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.02,
  });
  const cloudSecondaryMat = new THREE.MeshStandardMaterial({
    color: 0xf5fbff,
    roughness: 0.65,
    metalness: 0.04,
  });

  const cloudPlacements: Array<[number, number, number, number]> = [
    [-14, 9.8, -12, 1.15],
    [13, 10.6, -13, 1.25],
    [-16, 9.2, 8, 1.0],
    [15, 10.1, 10, 1.1],
    [0, 11.4, -17, 1.35],
  ];

  const puffGeo = new THREE.DodecahedronGeometry(1.0, 1);

  for (const [cx, cy, cz, scale] of cloudPlacements) {
    const cluster = new THREE.Group();
    const core = new THREE.Mesh(puffGeo, cloudPrimaryMat);
    core.scale.set(1.8 * scale, 0.72 * scale, 1.2 * scale);
    cluster.add(core);

    const leftPuff = new THREE.Mesh(puffGeo, cloudSecondaryMat);
    leftPuff.position.set(-1.15 * scale, -0.1 * scale, 0.2 * scale);
    leftPuff.scale.set(1.2 * scale, 0.56 * scale, 0.95 * scale);
    cluster.add(leftPuff);

    const rightPuff = new THREE.Mesh(puffGeo, cloudSecondaryMat);
    rightPuff.position.set(1.18 * scale, -0.08 * scale, -0.15 * scale);
    rightPuff.scale.set(1.25 * scale, 0.6 * scale, 0.92 * scale);
    cluster.add(rightPuff);

    const topCap = new THREE.Mesh(puffGeo, cloudPrimaryMat);
    topCap.position.set(0.15 * scale, 0.36 * scale, 0);
    topCap.scale.set(1.1 * scale, 0.52 * scale, 0.85 * scale);
    cluster.add(topCap);

    cluster.position.set(cx, cy, cz);
    cluster.lookAt(0, cy, 0);
    skyGroup.add(cluster);
  }

  return skyGroup;
}

export const MountainViewport3D: React.FC<MountainViewport3DProps> = ({
  seed,
  remainingUnits,
  initialUnits = 66,
  successfulDays,
  relapseCount,
  lastActionBanner,
}) => {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);

  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [forceFallbackView, setForceFallbackView] = useState(false);
  // Default extra detail controls collapsed on mobile phones so the 3D peak is never occluded
  const [controlsCollapsed, setControlsCollapsed] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false,
  );
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('overview');
  const [qualityTier, setQualityTier] = useState<QualityTier>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'low' : 'medium',
  );

  // Mutable refs for React -> Three.js synchronization without recreating WebGLRenderer
  const controllerRef = useRef<TerrainTransitionController | null>(null);
  const requestRenderRef = useRef<(() => void) | null>(null);
  const cameraPresetRef = useRef<CameraPreset>('overview');
  const presetTransitionActiveRef = useRef<boolean>(false);
  const reducedMotionRef = useRef<boolean>(false);
  const aspectDistMultiplierRef = useRef<number>(1.0);

  const profile = computeTerrainProfile(remainingUnits, initialUnits);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      reducedMotionRef.current = window.matchMedia(
        '(prefers-reduced-motion: reduce)',
      ).matches;
    }
  }, []);

  // Initialize WebGLRenderer & Scene when active and not in fallback view
  useEffect(() => {
    if (forceFallbackView || webglUnavailable) return;
    const container = canvasMountRef.current;
    if (!container) return;

    // 1. Software-WebGL and capability probe
    let isSoftwareGl = false;
    try {
      const probeCanvas = document.createElement('canvas');
      const gl =
        probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
      if (!gl) {
        setWebglUnavailable(true);
        return;
      }
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(
        gpu,
      );
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const qConfig = getTerrainQualityConfig(qualityTier, isSoftwareGl);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const rect = container.getBoundingClientRect();
    const width = Math.max(260, Math.round(rect.width || container.clientWidth || 360));
    const height = Math.max(260, Math.round(rect.height || container.clientHeight || 340));
    const initialAspect = width / height;
    aspectDistMultiplierRef.current = getAspectDistanceMultiplier(
      initialAspect,
      width,
    );

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(
      isSoftwareGl
        ? 1
        : Math.min(window.devicePixelRatio || 1, qConfig.pixelRatioCap),
    );
    // Pass updateStyle = false so inline pixel styles never prevent mobile flex containers from shrinking
    renderer.setSize(width, height, false);
    renderer.shadowMap.enabled = qConfig.enableShadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.replaceChildren();
    renderer.domElement.setAttribute('data-testid', 'mountain-3d-canvas');
    renderer.domElement.className = 'w-full h-full block outline-none touch-none';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglUnavailable(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    // 2. Scene, Sky-Blue Atmosphere, Soft Blue Fog & Studio Environment Reflection
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xd6f0ff);
    scene.fog = new THREE.FogExp2(0xeaf7ff, 0.015);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04,
    ).texture;
    scene.environment = envTexture;
    pmremGenerator.dispose();

    // 3. Camera & OrbitControls (Aspect-adaptive distance so portrait mobile screens frame the entire mountain)
    const camera = new THREE.PerspectiveCamera(45, initialAspect, 0.1, 160);
    const mult = aspectDistMultiplierRef.current;
    camera.position.set(16.5 * mult, 11.2 * mult, 18.5 * mult);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 3.2, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.rotateSpeed = 0.85;
    controls.zoomSpeed = 0.9;
    controls.enablePan = false;
    controls.maxPolarAngle = Math.PI * 0.47;
    controls.minDistance = 7;
    controls.maxDistance = 44;
    controls.update();

    // 4. Balanced 3-Point Daylight Sunlight & Sky-Blue Hemisphere Rig
    const hemiLight = new THREE.HemisphereLight(0x9dd7ff, 0x3b6e52, 1.15);
    hemiLight.position.set(0, 28, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7e6, 2.15);
    keyLight.position.set(18, 25, 15);
    keyLight.castShadow = qConfig.enableShadows;
    if (qConfig.enableShadows) {
      keyLight.shadow.mapSize.width = 1024;
      keyLight.shadow.mapSize.height = 1024;
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 65;
      const d = 18;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x78c6ff, 0.95);
    rimLight.position.set(-16, 13, -15);
    scene.add(rimLight);

    // Soft white sky cloud clusters floating in upper sky
    const skyClouds = buildSkyCloudRingGroup();
    scene.add(skyClouds);

    // 5. Procedural Terrain Controller & Displaced BufferGeometry
    const controller = new TerrainTransitionController({
      seed,
      remainingUnits,
      initialUnits,
      segments: qConfig.segments,
    });
    controllerRef.current = controller;
    const initData = controller.getCurrentData();

    const terrainGeo = new THREE.BufferGeometry();
    const posArray = new Float32Array(initData.positions);
    const colArray = new Float32Array(initData.colors);
    const normArray = new Float32Array(initData.normals);

    // Generate UV coordinates for rock micro-relief bump map
    const vertCount = posArray.length / 3;
    const uvArray = new Float32Array(vertCount * 2);
    for (let i = 0; i < vertCount; i++) {
      uvArray[i * 2] =
        (posArray[i * 3] + initData.gridSize / 2) / initData.gridSize;
      uvArray[i * 2 + 1] =
        (posArray[i * 3 + 2] + initData.gridSize / 2) / initData.gridSize;
    }

    terrainGeo.setAttribute('position', new THREE.BufferAttribute(posArray, 3));
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colArray, 3));
    terrainGeo.setAttribute('normal', new THREE.BufferAttribute(normArray, 3));
    terrainGeo.setAttribute('uv', new THREE.BufferAttribute(uvArray, 2));
    terrainGeo.setIndex(new THREE.BufferAttribute(initData.indices, 1));

    const rockBumpTex = createProceduralRockBumpTexture();
    rockBumpTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.82,
      metalness: 0.06,
      bumpMap: rockBumpTex,
      bumpScale: 0.055,
      flatShading: false,
    });

    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = qConfig.enableShadows;
    terrainMesh.castShadow = qConfig.enableShadows;
    scene.add(terrainMesh);

    // Outer ice-blue horizon skirt disc so terrain perimeter blends into sky fog
    const horizonDiscGeo = new THREE.RingGeometry(15.2, 65, 48);
    horizonDiscGeo.rotateX(-Math.PI / 2);
    const horizonDiscMat = new THREE.MeshStandardMaterial({
      color: 0xd6f0ff,
      roughness: 0.94,
      metalness: 0.02,
    });
    const horizonDisc = new THREE.Mesh(horizonDiscGeo, horizonDiscMat);
    horizonDisc.position.y = 0.01;
    scene.add(horizonDisc);

    // Peaceful Crystal Sky-Blue Alpine Lake disc (visible when remaining_units === 0)
    const lakeGeo = new THREE.CircleGeometry(5.6, 36);
    lakeGeo.rotateX(-Math.PI / 2);
    const lakeMat = new THREE.MeshStandardMaterial({
      color: 0x78c6ff,
      roughness: 0.12,
      metalness: 0.45,
    });
    const lakeMesh = new THREE.Mesh(lakeGeo, lakeMat);
    lakeMesh.position.y = 0.42;
    lakeMesh.visible = controller.getProfile().isCompletedValley;
    scene.add(lakeMesh);

    // 6. Composite Summit Beacon & Base Camp Outpost Groups
    const summitBeacon = buildSummitBeaconGroup();
    scene.add(summitBeacon);

    const baseCamp = buildBaseCampGroup();
    scene.add(baseCamp);

    // 7. Instanced Composite Pine Trees (Trunk + 2 Canopy Tiers) & Alpine Boulders
    const maxTrees = 68;
    const trunkGeo = new THREE.CylinderGeometry(0.05, 0.09, 0.42, 6);
    trunkGeo.translate(0, 0.21, 0);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x5c4033,
      roughness: 0.9,
      metalness: 0.05,
    });
    const trunkInstanced = new THREE.InstancedMesh(
      trunkGeo,
      trunkMat,
      maxTrees,
    );

    const lowerCrownGeo = new THREE.ConeGeometry(0.32, 0.65, 7);
    lowerCrownGeo.translate(0, 0.58, 0);
    const crownMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.62,
      metalness: 0.08,
    });
    const lowerCrownInstanced = new THREE.InstancedMesh(
      lowerCrownGeo,
      crownMat,
      maxTrees,
    );

    const upperCrownGeo = new THREE.ConeGeometry(0.23, 0.52, 7);
    upperCrownGeo.translate(0, 0.94, 0);
    const upperCrownMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.38,
      metalness: 0.12,
    });
    const upperCrownInstanced = new THREE.InstancedMesh(
      upperCrownGeo,
      upperCrownMat,
      maxTrees,
    );

    const maxBoulders = 36;
    const boulderGeo = new THREE.DodecahedronGeometry(0.28, 0);
    boulderGeo.translate(0, 0.18, 0);
    const boulderMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.85,
      metalness: 0.15,
    });
    const boulderInstanced = new THREE.InstancedMesh(
      boulderGeo,
      boulderMat,
      maxBoulders,
    );

    scene.add(trunkInstanced);
    scene.add(lowerCrownInstanced);
    scene.add(upperCrownInstanced);
    scene.add(boulderInstanced);

    // Helper to sync props & instanced meshes with current terrain data
    function syncPropsToTerrain(data: GeneratedTerrainData) {
      const prof = controller.getProfile();
      lakeMesh.visible = prof.isCompletedValley;

      // Summit beacon at peak
      summitBeacon.position.set(
        data.summitPosition[0],
        data.summitPosition[1],
        data.summitPosition[2],
      );

      // Base camp at first trail waypoint
      const startWp = data.trailWaypoints[0] || [8, 0.4, 8];
      baseCamp.position.set(startWp[0], startWp[1] - 0.06, startWp[2]);
      baseCamp.lookAt(0, startWp[1], 0);

      // Populate instanced trees (natural vibrant alpine pine greens)
      const treeCount = Math.min(maxTrees, data.trees.length);
      trunkInstanced.count = treeCount;
      lowerCrownInstanced.count = treeCount;
      upperCrownInstanced.count = treeCount;

      for (let i = 0; i < treeCount; i++) {
        const t = data.trees[i];
        _dummyObj.position.set(t.x, t.y, t.z);
        _dummyObj.rotation.set(0, t.rotationY, 0);
        _dummyObj.scale.setScalar(t.scale);
        _dummyObj.updateMatrix();

        trunkInstanced.setMatrixAt(i, _dummyObj.matrix);
        lowerCrownInstanced.setMatrixAt(i, _dummyObj.matrix);
        upperCrownInstanced.setMatrixAt(i, _dummyObj.matrix);

        _instanceColor.setRGB(
          0.16 * t.tint,
          0.44 * t.tint,
          0.27 * t.tint,
        );
        lowerCrownInstanced.setColorAt(i, _instanceColor);

        _instanceColor.setRGB(
          0.22 * t.tint,
          0.54 * t.tint,
          0.34 * t.tint,
        );
        upperCrownInstanced.setColorAt(i, _instanceColor);
      }

      trunkInstanced.instanceMatrix.needsUpdate = true;
      lowerCrownInstanced.instanceMatrix.needsUpdate = true;
      upperCrownInstanced.instanceMatrix.needsUpdate = true;
      if (lowerCrownInstanced.instanceColor)
        lowerCrownInstanced.instanceColor.needsUpdate = true;
      if (upperCrownInstanced.instanceColor)
        upperCrownInstanced.instanceColor.needsUpdate = true;

      trunkInstanced.computeBoundingSphere();
      lowerCrownInstanced.computeBoundingSphere();
      upperCrownInstanced.computeBoundingSphere();

      // Populate instanced boulders
      const bCount = Math.min(maxBoulders, data.boulders.length);
      boulderInstanced.count = bCount;
      for (let i = 0; i < bCount; i++) {
        const b = data.boulders[i];
        _dummyObj.position.set(b.x, b.y, b.z);
        _dummyObj.rotation.set(b.rotationY * 0.3, b.rotationY, 0);
        _dummyObj.scale.set(b.scale, b.scale * 0.75, b.scale);
        _dummyObj.updateMatrix();
        boulderInstanced.setMatrixAt(i, _dummyObj.matrix);

        _instanceColor.setRGB(0.46 * b.tint, 0.54 * b.tint, 0.62 * b.tint);
        boulderInstanced.setColorAt(i, _instanceColor);
      }
      boulderInstanced.instanceMatrix.needsUpdate = true;
      if (boulderInstanced.instanceColor)
        boulderInstanced.instanceColor.needsUpdate = true;
      boulderInstanced.computeBoundingSphere();
    }

    syncPropsToTerrain(initData);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // 8. On-Demand Coalesced Render Loop with Software-WebGL afterDraw Pacing
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let isDisposed = false;
    let lastTimestamp = performance.now();

    function afterDraw(cb: () => void) {
      if (isDisposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (isDisposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (isDisposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame((now) => {
        if (isDisposed) return;
        renderDirty = false;
        const dt = Math.min(0.1, Math.max(0.005, (now - lastTimestamp) / 1000));
        lastTimestamp = now;

        let needsMoreFrames = false;

        // Step smooth vertex displacement transition if active
        const posAttr = terrainGeo.getAttribute(
          'position',
        ) as THREE.BufferAttribute;
        const colAttr = terrainGeo.getAttribute(
          'color',
        ) as THREE.BufferAttribute;

        if (
          controller.stepTransition(
            dt,
            posAttr.array as Float32Array,
            colAttr.array as Float32Array,
          )
        ) {
          posAttr.needsUpdate = true;
          colAttr.needsUpdate = true;
          terrainGeo.computeVertexNormals();
          syncPropsToTerrain(controller.getCurrentData());
          needsMoreFrames = controller.isAnimating();
        }

        // Step smooth camera preset transition if active
        if (presetTransitionActiveRef.current) {
          const curData = controller.getCurrentData();
          const preset = cameraPresetRef.current;
          const distM = aspectDistMultiplierRef.current;
          if (preset === 'summit') {
            _scratchTargetPos.set(
              curData.summitPosition[0] + 6.5 * distM,
              curData.summitPosition[1] + 4.2 * distM,
              curData.summitPosition[2] + 7.5 * distM,
            );
            _scratchTargetLook.set(
              curData.summitPosition[0],
              curData.summitPosition[1] + 0.5,
              curData.summitPosition[2],
            );
          } else if (preset === 'basecamp') {
            const wp = curData.trailWaypoints[0] || [8, 0.5, 8];
            _scratchTargetPos.set(
              wp[0] + 5.2 * distM,
              wp[1] + 3.2 * distM,
              wp[2] + 5.8 * distM,
            );
            _scratchTargetLook.set(0, curData.maxMeasuredHeight * 0.55, 0);
          } else {
            _scratchTargetPos.set(
              16.5 * distM,
              11.2 * distM,
              18.5 * distM,
            );
            _scratchTargetLook.set(0, 3.2, 0);
          }

          if (reducedMotionRef.current) {
            camera.position.copy(_scratchTargetPos);
            controls.target.copy(_scratchTargetLook);
            presetTransitionActiveRef.current = false;
          } else {
            camera.position.x = dampValue(
              camera.position.x,
              _scratchTargetPos.x,
              6,
              dt,
            );
            camera.position.y = dampValue(
              camera.position.y,
              _scratchTargetPos.y,
              6,
              dt,
            );
            camera.position.z = dampValue(
              camera.position.z,
              _scratchTargetPos.z,
              6,
              dt,
            );

            controls.target.x = dampValue(
              controls.target.x,
              _scratchTargetLook.x,
              6,
              dt,
            );
            controls.target.y = dampValue(
              controls.target.y,
              _scratchTargetLook.y,
              6,
              dt,
            );
            controls.target.z = dampValue(
              controls.target.z,
              _scratchTargetLook.z,
              6,
              dt,
            );

            if (
              camera.position.distanceToSquared(_scratchTargetPos) < 0.02 &&
              controls.target.distanceToSquared(_scratchTargetLook) < 0.02
            ) {
              presetTransitionActiveRef.current = false;
            } else {
              needsMoreFrames = true;
            }
          }
        }

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || needsMoreFrames) {
            requestRender();
          }
        };

        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    requestRenderRef.current = requestRender;

    const onControlStart = () => {
      presetTransitionActiveRef.current = false;
    };
    const onControlChange = () => {
      requestRender();
    };
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('change', onControlChange);

    let lastWidth = width;
    let lastHeight = height;
    let resizeRafId = 0;

    const handleResize = () => {
      if (!container || isDisposed) return;
      const box = container.getBoundingClientRect();
      const w = Math.max(260, Math.round(box.width || container.clientWidth || 320));
      const h = Math.max(260, Math.round(box.height || container.clientHeight || 320));
      if (w === lastWidth && h === lastHeight) return;
      lastWidth = w;
      lastHeight = h;

      const newAspect = w / h;
      const prevMult = aspectDistMultiplierRef.current;
      const nextMult = getAspectDistanceMultiplier(newAspect, w);
      aspectDistMultiplierRef.current = nextMult;

      // Smoothly scale camera distance when switching between desktop landscape and mobile portrait
      if (Math.abs(nextMult - prevMult) > 0.02) {
        presetTransitionActiveRef.current = true;
      }

      camera.aspect = newAspect;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      requestRender();
    };

    const scheduleResize = () => {
      if (isDisposed || resizeRafId) return;
      resizeRafId = requestAnimationFrame(() => {
        resizeRafId = 0;
        handleResize();
      });
    };

    window.addEventListener('resize', scheduleResize);
    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        scheduleResize();
      });
      resizeObserver.observe(container);
    }

    // Initial paint
    requestRender();

    return () => {
      isDisposed = true;
      cancelAnimationFrame(frameId);
      cancelAnimationFrame(resizeRafId);
      clearTimeout(frameId);
      window.removeEventListener('resize', scheduleResize);
      resizeObserver?.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', onControlChange);
      controls.dispose();
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        handleContextLost,
      );
      terrainGeo.dispose();
      terrainMat.dispose();
      rockBumpTex.dispose();
      horizonDiscGeo.dispose();
      horizonDiscMat.dispose();
      lakeGeo.dispose();
      lakeMat.dispose();
      trunkGeo.dispose();
      trunkMat.dispose();
      lowerCrownGeo.dispose();
      crownMat.dispose();
      upperCrownGeo.dispose();
      upperCrownMat.dispose();
      boulderGeo.dispose();
      boulderMat.dispose();
      envTexture.dispose();
      renderer.dispose();
    };
  }, [seed, qualityTier, forceFallbackView, webglUnavailable]);

  // Smoothly morph mountain vertices whenever remainingUnits updates after server confirmation
  useEffect(() => {
    const controller = controllerRef.current;
    if (!controller) return;
    controller.setTargetRemainingUnits(
      remainingUnits,
      reducedMotionRef.current,
    );
    requestRenderRef.current?.();
  }, [remainingUnits]);

  const handleSelectCameraPreset = (preset: CameraPreset) => {
    setCameraPreset(preset);
    cameraPresetRef.current = preset;
    presetTransitionActiveRef.current = true;
    requestRenderRef.current?.();
  };

  if (webglUnavailable || forceFallbackView) {
    return (
      <MountainFallbackView
        seed={seed}
        remainingUnits={remainingUnits}
        initialUnits={initialUnits}
        successfulDays={successfulDays}
        relapseCount={relapseCount}
        reason={
          webglUnavailable
            ? 'WebGL 3D hardware context is unavailable on this browser; showing deterministic 2D topographic contour view.'
            : 'Displaying 2D topographic contour fallback mode.'
        }
        onRetryWebGL={
          !webglUnavailable ? () => setForceFallbackView(false) : undefined
        }
      />
    );
  }

  return (
    <div
      data-testid="mountain-viewport-container"
      data-remaining-units={remainingUnits}
      data-peak-elevation={profile.peakElevation}
      className="relative w-full h-full bg-[#D6F0FF] border border-[#D6F0FF] rounded-2xl overflow-hidden select-none shadow-sm"
    >
      {/* Top-Left Minimal Elevation Spec Overlay (Compact mobile layout — no backdrop-filter over WebGL) */}
      <div className="absolute top-2.5 left-2.5 sm:top-4 sm:left-4 z-10 pointer-events-none bg-[#FFFFFF]/95 border border-[#D6F0FF] rounded-xl px-2.5 py-1.5 sm:px-4 sm:py-3 shadow-sm max-w-[calc(100%-1.25rem)]">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-medium text-[#58738A] font-stats">
          <span>Seed {seed.slice(0, 8)}</span>
          <span aria-hidden="true">·</span>
          <span>
            Peak {profile.peakElevation.toFixed(1)}m (
            {Math.round(profile.heightFactor * 100)}%)
          </span>
        </div>
        <div className="text-xs sm:text-lg font-bold text-[#17324D] font-stats mt-0.5 leading-snug">
          {profile.isCompletedValley
            ? 'Alpine Valley · 0 Units Remaining'
            : `${remainingUnits} Mountain Units Remaining`}
        </div>
        {lastActionBanner && (
          <div className="text-[11px] sm:text-xs text-[#167A70] mt-0.5 font-semibold">
            {lastActionBanner}
          </div>
        )}
      </div>

      {/* Dedicated Isolated WebGL Canvas Mount Ref (absolute inset-0 prevents canvas buffer size from affecting parent layout) */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 w-full h-full overflow-hidden"
        aria-label={`Interactive 3D procedural mountain with ${remainingUnits} units remaining`}
      />

      {/* Mobile-Friendly Unified Bottom Control Dock */}
      <div className="absolute bottom-2.5 left-2.5 right-2.5 sm:bottom-4 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 z-10 sm:w-auto sm:max-w-[94%]">
        <div className="flex flex-col items-center">
          {/* Primary Single-Row Touch Camera Bar + Options Toggle */}
          <div className="w-full sm:w-auto flex items-center justify-between sm:justify-center gap-1 sm:gap-2 p-1 sm:px-3 sm:py-2 bg-[#FFFFFF]/95 border border-[#D6F0FF] rounded-2xl shadow-md">
            <div
              className="flex items-center gap-0.5 sm:gap-1 flex-1 sm:flex-initial justify-between sm:justify-center min-w-0"
              role="group"
              aria-label="Camera View Presets"
            >
              {(
                [
                  ['overview', 'Overview'],
                  ['summit', 'Summit'],
                  ['basecamp', 'Base Camp'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleSelectCameraPreset(key)}
                  className={`min-h-[36px] flex-1 sm:flex-initial px-1.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold rounded-xl transition-colors whitespace-nowrap cursor-pointer ${
                    cameraPreset === key
                      ? 'bg-[#287FC0] text-[#FFFFFF] shadow-xs'
                      : 'text-[#405D75] hover:bg-[#EAF7FF] hover:text-[#17324D]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <span className="text-[#D6F0FF] shrink-0" aria-hidden="true">
              |
            </span>

            <button
              type="button"
              onClick={() => setControlsCollapsed((prev) => !prev)}
              aria-expanded={!controlsCollapsed}
              className="min-h-[36px] px-2 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold text-[#17324D] bg-[#EAF7FF] hover:bg-[#BCE7FF] border border-[#D6F0FF] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {controlsCollapsed ? '▴ 2D' : '▾ Hide'}
            </button>
          </div>

          {/* Expandable Mesh Detail & 2D Contour Drawer */}
          {!controlsCollapsed && (
            <div className="mt-1.5 w-full sm:w-auto flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 p-2 bg-[#FFFFFF]/95 border border-[#D6F0FF] rounded-2xl shadow-md">
              <div
                className="flex items-center gap-1"
                role="group"
                aria-label="Terrain Mesh Detail"
              >
                {(
                  [
                    ['low', 'Low Detail'],
                    ['medium', 'Standard'],
                    ['high', 'High Detail'],
                  ] as const
                ).map(([qKey, qLabel]) => (
                  <button
                    key={qKey}
                    type="button"
                    onClick={() => setQualityTier(qKey)}
                    className={`min-h-[36px] px-2.5 py-1 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      qualityTier === qKey
                        ? 'bg-[#EAF7FF] text-[#17324D] border border-[#9DD7FF]'
                        : 'text-[#58738A] hover:text-[#17324D] hover:bg-[#F5FBFF]'
                    }`}
                  >
                    {qLabel}
                  </button>
                ))}
              </div>

              <span className="text-[#D6F0FF]" aria-hidden="true">
                |
              </span>

              <button
                type="button"
                onClick={() => setForceFallbackView(true)}
                className="min-h-[36px] px-3 py-1 text-xs font-semibold text-[#287FC0] hover:text-[#17324D] hover:bg-[#EAF7FF] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                2D Contour Fallback
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MountainViewport3D;
