import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CloudRain,
  DoorOpen,
  Grid,
  Moon,
  Pause,
  Play,
  Sun,
  Sunset,
  TriangleAlert,
  X,
} from 'lucide-react';
import { createMaterialLibrary } from '../game/materials/MaterialLibrary';
import { createProceduralTextures } from '../game/materials/ProceduralTextures';
import {
  getQualityPresetConfig,
  loadSavedQualityPreference,
  loadSavedShadowsOverride,
  resolveEffectiveShadowsEnabled,
} from '../game/QualitySettings';
import {
  ALL_SKY_VEHICLE_KINDS,
  buildSkyVehicleShowcaseMesh,
  SkyVehicleKind,
} from '../game/traffic/SkyTrafficSystem';
import {
  ALL_MARINE_VESSEL_KINDS,
  buildMarineVesselShowcaseMesh,
  MarineVesselKind,
} from '../game/transit/MarineTrafficSystem';
import {
  VEHICLE_BALANCE,
  VEHICLE_BRANDS,
  VEHICLE_CLASS_BRAND,
  VEHICLE_LOD_BUDGETS,
  VEHICLE_PAINTS,
  VEHICLE_VARIANTS_BY_CLASS,
} from '../game/world/VehicleDesignConfig';
import { countObjectTriangles } from '../game/world/VehicleGeometryHelpers';
import {
  ALL_GROUND_VEHICLE_KINDS,
  auditVehicleScale,
  buildCompositeVehicleMesh,
  BuiltVehicleModel,
  getVehicleLabel,
  updateVehicleVisualAnimations,
  VehicleModelKind,
  VehicleScaleAuditResult,
} from '../game/world/VehicleModels';

type ShowroomCategory = 'ground' | 'sky' | 'marine';
type ShowroomTimePreset = 'day' | 'dusk' | 'night';

const SKY_LABELS: Record<SkyVehicleKind, string> = {
  aero_taxi: 'Aero Holo-Taxi',
  aero_coupe: 'Aero Glass Coupe',
  cargo_carrier: 'Hover Cargo Carrier',
  sky_bus: 'Glass-Pod Air Bus',
  vtol_jet: 'Stealth Delta VTOL',
};

const MARINE_LABELS: Record<MarineVesselKind, string> = {
  cargo_ship: '2030 Container Carrier',
  ferry: 'Hydrofoil Shuttle Ferry',
  patrol_boat: 'Hydrofoil Patrol Boat',
};

interface VehicleShowroomModalProps {
  open: boolean;
  onClose: () => void;
}

export function VehicleShowroomModal({ open, onClose }: VehicleShowroomModalProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [category, setCategory] = useState<ShowroomCategory>('ground');
  const [groundKind, setGroundKind] = useState<VehicleModelKind>('coupe');
  const [skyKind, setSkyKind] = useState<SkyVehicleKind>('aero_coupe');
  const [marineKind, setMarineKind] = useState<MarineVesselKind>('ferry');

  const [variantIdx, setVariantIdx] = useState(0);
  const [paintIdx, setPaintIdx] = useState(0);
  const [timePreset, setTimePreset] = useState<ShowroomTimePreset>('dusk');
  const [wireframe, setWireframe] = useState(false);
  const [lodLevel, setLodLevel] = useState<0 | 1 | 2>(0);
  const [doorsOpen, setDoorsOpen] = useState(false);
  const [rainOn, setRainOn] = useState(false);
  const [rotating, setRotating] = useState(true);
  const [dockOpen, setDockOpen] = useState(true);

  const [triCount, setTriCount] = useState(0);
  const [triAll, setTriAll] = useState<{ lod0: number; lod1: number; lod2: number }>({
    lod0: 0,
    lod1: 0,
    lod2: 0,
  });
  const [scaleAudit, setScaleAudit] = useState<VehicleScaleAuditResult | null>(null);

  const stateRef = useRef({
    timePreset,
    wireframe,
    lodLevel,
    doorsOpen,
    rainOn,
    rotating,
  });
  stateRef.current = { timePreset, wireframe, lodLevel, doorsOpen, rainOn, rotating };

  const activeGroundBrand = useMemo(
    () => VEHICLE_BRANDS[VEHICLE_CLASS_BRAND[groundKind]],
    [groundKind],
  );
  const activeVariants = useMemo(
    () => VEHICLE_VARIANTS_BY_CLASS[groundKind],
    [groundKind],
  );
  const safeVariantIdx = variantIdx % Math.max(1, activeVariants.length);
  const activeBudget = VEHICLE_LOD_BUDGETS[groundKind];

  // Reset variant index cleanly whenever the selected ground class changes
  useEffect(() => {
    setVariantIdx(0);
  }, [groundKind]);

  // Escape key closes showroom cleanly
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const container = mountRef.current;
    if (!container) return;

    const savedQuality = loadSavedQualityPreference();
    const savedPreset =
      savedQuality === 'auto'
        ? 'medium'
        : savedQuality;
    const savedShadows = loadSavedShadowsOverride();
    const allowShowroomAntialias =
      savedPreset !== 'ultra_low' && savedPreset !== 'low';

    const renderer = new THREE.WebGLRenderer({
      antialias: allowShowroomAntialias,
      powerPreference: 'high-performance',
    });
    const gl = renderer.getContext();
    const dbg = gl?.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = dbg
      ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? '')
      : '';
    const isSoftwareGl = /swiftshader|llvmpipe|software/i.test(rendererStr);

    const shadowsOn =
      !isSoftwareGl &&
      resolveEffectiveShadowsEnabled(
        getQualityPresetConfig(savedPreset),
        savedShadows,
        isSoftwareGl,
      );
    const prCap = isSoftwareGl
      ? 1
      : Math.min(getQualityPresetConfig(savedPreset).pixelRatioCap, 1.5);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, prCap));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = shadowsOn;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.setSize(container.clientWidth || 960, container.clientHeight || 540);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      38,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      200,
    );
    camera.position.set(5.4, 2.5, 6.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = VEHICLE_BALANCE.showroom.cameraMinDist;
    controls.maxDistance = 68;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.target.set(0, 0.9, 0);
    controls.update();

    // Studio Lighting Rig
    const hemi = new THREE.HemisphereLight(0xcbe4ff, 0x1e293b, 0.95);
    const keyLight = new THREE.DirectionalLight(0xfff4e0, 2.3);
    keyLight.position.set(9, 14, 10);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 42;
    const d = 12;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.15);
    rimLight.position.set(-10, 6, -9);
    scene.add(hemi, keyLight, rimLight);

    // Turntable Platform
    const stageGroup = new THREE.Group();
    const deckGeo = new THREE.CylinderGeometry(10.5, 11.2, 0.36, 48);
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0x161d28,
      roughness: 0.42,
      metalness: 0.55,
    });
    const deck = new THREE.Mesh(deckGeo, deckMat);
    deck.position.y = -0.18;
    deck.receiveShadow = true;
    stageGroup.add(deck);

    const ringGeo = new THREE.RingGeometry(4.8, 4.92, 64);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.65,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.012;
    stageGroup.add(ring);

    const grid = new THREE.GridHelper(28, 28, 0x334155, 0x1e293b);
    grid.position.y = 0.006;
    stageGroup.add(grid);

    const modelPivot = new THREE.Group();
    stageGroup.add(modelPivot);
    scene.add(stageGroup);

    const texBundle = createProceduralTextures(2);
    const matLib = createMaterialLibrary(texBundle);
    let localGeos: THREE.BufferGeometry[] = [];
    let localMats: THREE.Material[] = [];
    let currentBuiltGround: BuiltVehicleModel | null = null;
    let currentRotors: THREE.Object3D[] = [];
    let currentExtraGlowMat: THREE.MeshStandardMaterial | null = null;
    let currentDisposeFn: (() => void) | null = null;

    const clearCurrentModel = () => {
      if (currentDisposeFn) {
        currentDisposeFn();
        currentDisposeFn = null;
      }
      while (modelPivot.children.length > 0) {
        modelPivot.remove(modelPivot.children[0]);
      }
      for (const g of localGeos) g.dispose();
      for (const m of localMats) m.dispose();
      localGeos = [];
      localMats = [];
      currentBuiltGround = null;
      currentRotors = [];
      currentExtraGlowMat = null;
    };

    const paintOption = VEHICLE_PAINTS[paintIdx % VEHICLE_PAINTS.length];

    if (category === 'ground') {
      const built = buildCompositeVehicleMesh({
        kind: groundKind,
        colorHex: paintOption.hex,
        materials: matLib,
        trackGeo: (g) => {
          localGeos.push(g);
          return g;
        },
        trackMat: (m) => {
          localMats.push(m);
          return m;
        },
        variantIndex: safeVariantIdx,
        paintIndex: paintIdx % VEHICLE_PAINTS.length,
        includeLodLevels: true,
        rainWetness: stateRef.current.rainOn ? 1 : 0,
      });
      currentBuiltGround = built;
      modelPivot.add(built.group);

      const tc = built.triCounts ?? {
        lod0: countObjectTriangles(built.lod0Group ?? built.group),
        lod1: built.lod1Group ? countObjectTriangles(built.lod1Group) : 0,
        lod2: built.lod2Group ? countObjectTriangles(built.lod2Group) : 0,
      };
      setTriAll(tc);
      setTriCount(
        stateRef.current.lodLevel === 0
          ? tc.lod0
          : stateRef.current.lodLevel === 1
            ? tc.lod1
            : tc.lod2,
      );
      setScaleAudit(auditVehicleScale(groundKind, built));

      // Frame camera to vehicle size cleanly
      const span = Math.max(built.length, built.width * 1.4, built.height * 1.6);
      const dist = Math.max(3.6, span * 1.45);
      camera.position.set(dist * 0.8, Math.max(1.8, built.height * 1.2), dist * 0.9);
      controls.target.set(0, Math.max(0.55, built.height * 0.45), 0);
      controls.update();
      deck.scale.setScalar(Math.max(0.75, Math.min(1.6, span / 6.5)));
      ring.scale.setScalar(Math.max(0.65, Math.min(1.5, span / 5.5)));
    } else if (category === 'sky') {
      const showcase = buildSkyVehicleShowcaseMesh(
        skyKind,
        paintOption.hex,
        paintOption.id === 'signal_orange' ? 0xf97316 : 0x38bdf8,
      );
      showcase.group.position.y = 1.65;
      modelPivot.add(showcase.group);
      currentRotors = showcase.rotors;
      currentExtraGlowMat = showcase.glowMat;
      currentDisposeFn = showcase.dispose;

      const tris = countObjectTriangles(showcase.group);
      setTriAll({ lod0: tris, lod1: tris, lod2: tris });
      setTriCount(tris);
      setScaleAudit(null);

      const dist = skyKind === 'sky_bus' || skyKind === 'vtol_jet' ? 12.5 : 6.8;
      camera.position.set(dist * 0.82, 3.6, dist * 0.85);
      controls.target.set(0, 1.65, 0);
      controls.update();
      deck.scale.setScalar(1.0);
      ring.scale.setScalar(1.0);
    } else {
      const showcase = buildMarineVesselShowcaseMesh(
        marineKind,
        paintOption.hex,
        paintOption.id === 'signal_orange' ? 0xf97316 : 0x38bdf8,
      );
      showcase.group.position.y = 1.1;
      modelPivot.add(showcase.group);
      currentExtraGlowMat = showcase.cabinEmissiveMat;
      currentDisposeFn = showcase.dispose;

      const tris = countObjectTriangles(showcase.group);
      setTriAll({ lod0: tris, lod1: tris, lod2: tris });
      setTriCount(tris);
      setScaleAudit(null);

      const dist = marineKind === 'cargo_ship' ? 54 : marineKind === 'ferry' ? 30 : 17;
      camera.position.set(dist * 0.78, dist * 0.32, dist * 0.82);
      controls.target.set(0, marineKind === 'cargo_ship' ? 4.5 : 2.2, 0);
      controls.update();
      deck.scale.setScalar(marineKind === 'cargo_ship' ? 2.8 : marineKind === 'ferry' ? 1.8 : 1.1);
      ring.scale.setScalar(marineKind === 'cargo_ship' ? 2.9 : marineKind === 'ferry' ? 1.9 : 1.1);
    }

    const applyWireframe = (obj: THREE.Object3D, wire: boolean) => {
      obj.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (!mesh.isMesh || !mesh.material) return;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if ('wireframe' in m && typeof (m as THREE.MeshStandardMaterial).wireframe === 'boolean') {
            (m as THREE.MeshStandardMaterial).wireframe = wire;
          }
        }
      });
    };

    const resize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let rafId = 0;
    let timeoutId = 0;
    let disposed = false;
    let lastMs = performance.now();
    let elapsed = 0;
    let prevWire = !stateRef.current.wireframe;

    const tick = (nowMs: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) / 1000));
      lastMs = nowMs;
      elapsed += dt;

      const s = stateRef.current;

      // Time-of-day showroom lighting preset
      let dayFactor = 0.55;
      if (s.timePreset === 'day') {
        dayFactor = 1.0;
        scene.background = new THREE.Color(0xbdd4e8);
        hemi.intensity = 1.35;
        keyLight.intensity = 2.6;
        keyLight.color.setHex(0xffffff);
        rimLight.intensity = 0.85;
        deckMat.color.setHex(0x283344);
        ringMat.opacity = 0.4;
      } else if (s.timePreset === 'dusk') {
        dayFactor = 0.42;
        scene.background = new THREE.Color(0x162033);
        hemi.intensity = 0.92;
        keyLight.intensity = 2.15;
        keyLight.color.setHex(0xffc994);
        rimLight.intensity = 1.25;
        deckMat.color.setHex(0x161d28);
        ringMat.opacity = 0.72;
      } else {
        dayFactor = 0.08;
        scene.background = new THREE.Color(0x060b14);
        hemi.intensity = 0.35;
        keyLight.intensity = 0.85;
        keyLight.color.setHex(0xa5c8ff);
        rimLight.intensity = 1.65;
        deckMat.color.setHex(0x0b1019);
        ringMat.opacity = 0.92;
      }

      if (s.rotating) {
        modelPivot.rotation.y += VEHICLE_BALANCE.showroom.turntableSpeedRadPerSec * dt;
      }

      if (currentBuiltGround) {
        if (currentBuiltGround.lod0Group && currentBuiltGround.lod1Group && currentBuiltGround.lod2Group) {
          currentBuiltGround.lod0Group.visible = s.lodLevel === 0;
          currentBuiltGround.lod1Group.visible = s.lodLevel === 1;
          currentBuiltGround.lod2Group.visible = s.lodLevel === 2;
        }
        updateVehicleVisualAnimations(
          currentBuiltGround,
          {
            elapsedTime: elapsed,
            speedMs: s.rotating ? 14 : 0,
            dayFactor,
            isBraking: false,
            isBoosting: false,
            isParked: false,
            turnSignal: Math.floor(elapsed * 0.25) % 2 === 0 ? 1 : 0,
            doorsOpen: s.doorsOpen,
            rainWetness: s.rainOn ? 1 : 0,
          },
          dt,
        );
      }

      for (const r of currentRotors) {
        r.rotation.y += VEHICLE_BALANCE.animation.fanSpinCruiseRadPerSec * dt;
      }
      if (currentExtraGlowMat) {
        currentExtraGlowMat.emissiveIntensity = THREE.MathUtils.lerp(0.65, 2.35, 1 - dayFactor);
      }

      if (s.wireframe !== prevWire) {
        prevWire = s.wireframe;
        applyWireframe(modelPivot, s.wireframe);
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        timeoutId = window.setTimeout(() => {
          if (!disposed) rafId = requestAnimationFrame(tick);
        }, 45);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      if (timeoutId) window.clearTimeout(timeoutId);
      ro.disconnect();
      controls.dispose();
      clearCurrentModel();
      deckGeo.dispose();
      deckMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      envRT.dispose();
      matLib.dispose();
      texBundle.dispose();
      renderer.dispose();
    };
  }, [open, category, groundKind, skyKind, marineKind, safeVariantIdx, paintIdx]);

  // Keep displayed triangle readout in sync immediately when LOD toggle changes
  useEffect(() => {
    setTriCount(lodLevel === 0 ? triAll.lod0 : lodLevel === 1 ? triAll.lod1 : triAll.lod2);
  }, [lodLevel, triAll]);

  if (!open) return null;

  const budgetMax =
    category === 'ground'
      ? lodLevel === 0
        ? activeBudget.lod0MaxTris
        : lodLevel === 1
          ? activeBudget.lod1MaxTris
          : activeBudget.lod2MaxTris
      : null;
  const withinBudget = budgetMax === null || triCount <= budgetMax;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="2030 Vehicle Showroom"
      className="fixed inset-0 z-[60] flex flex-col bg-[#060b14] text-slate-100 select-none"
    >
      {/* Top thin title & readout bar */}
      <div className="flex items-center justify-between border-b border-white/15 bg-[#09111f] px-4 py-2.5">
        <div className="flex items-center gap-4">
          <div>
            <div className="font-mono-tabular text-[11px] font-bold tracking-wider text-cyan-300 uppercase">
              2030 Vehicle Showroom
            </div>
            <div className="text-xs font-semibold text-white">
              {category === 'ground'
                ? `${getVehicleLabel(groundKind)} · ${activeVariants[safeVariantIdx]?.name ?? ''}`
                : category === 'sky'
                  ? SKY_LABELS[skyKind]
                  : MARINE_LABELS[marineKind]}
            </div>
          </div>

          {category === 'ground' && (
            <div className="hidden items-center gap-2 border-l border-white/15 pl-4 sm:flex">
              <span className="rounded border border-cyan-400/35 bg-cyan-950/60 px-2 py-0.5 text-[10px] font-bold text-cyan-200 uppercase">
                {activeGroundBrand.name}
              </span>
              <span className="max-w-xs truncate text-[11px] text-slate-400">
                {activeGroundBrand.description}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3">
          {/* Live Triangle Budget Readout */}
          <div className="font-mono-tabular flex items-center gap-1.5 rounded border border-white/15 bg-slate-900 px-2.5 py-1 text-[11px]">
            <span className={withinBudget ? 'font-bold text-emerald-300' : 'font-bold text-amber-300'}>
              {triCount.toLocaleString()} tris
            </span>
            {budgetMax !== null && (
              <span className="text-slate-400">/ {budgetMax.toLocaleString()} max (LOD {lodLevel})</span>
            )}
          </div>

          {/* Live Scale Audit Readout */}
          {scaleAudit && (
            <div
              title={
                scaleAudit.passed
                  ? 'Matches WorldScale.VEHICLE_DIMENSIONS tolerances'
                  : scaleAudit.notes.join(' | ')
              }
              className={`font-mono-tabular flex items-center gap-1.5 rounded border px-2.5 py-1 text-[11px] font-bold ${
                scaleAudit.passed
                  ? 'border-emerald-400/45 bg-emerald-950/50 text-emerald-200'
                  : 'border-amber-400/45 bg-amber-950/50 text-amber-200'
              }`}
            >
              {scaleAudit.passed ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
              ) : (
                <TriangleAlert className="h-3.5 w-3.5 text-amber-300" />
              )}
              <span>
                Scale {scaleAudit.passed ? 'PASS' : 'CHECK'} ·{' '}
                {scaleAudit.measuredLength.toFixed(1)}×{scaleAudit.measuredWidth.toFixed(1)}×
                {scaleAudit.measuredHeight.toFixed(1)}m
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Vehicle Showroom"
            className="inline-flex h-8 w-8 items-center justify-center rounded border border-white/20 bg-slate-900 text-slate-200 hover:border-white/40 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Main unobstructed 3D viewport */}
      <div ref={mountRef} className="relative min-h-0 flex-1 overflow-hidden" />

      {/* Collapsible bottom dock leaving center 3D turntable clear */}
      <div className="border-t border-white/15 bg-[#09111f] px-4 py-2">
        <div className="flex items-center justify-between gap-3">
          {/* Category switcher + quick toggles */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(['ground', 'sky', 'marine'] as ShowroomCategory[]).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded border px-2.5 py-1 text-[11px] font-bold uppercase transition-colors ${
                  category === cat
                    ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                    : 'border-white/15 bg-slate-900 text-slate-300 hover:text-white'
                }`}
              >
                {cat === 'ground'
                  ? `Ground (${ALL_GROUND_VEHICLE_KINDS.length})`
                  : cat === 'sky'
                    ? `Flying (${ALL_SKY_VEHICLE_KINDS.length})`
                    : `Marine (${ALL_MARINE_VESSEL_KINDS.length})`}
              </button>
            ))}

            <div className="mx-1 h-5 w-px bg-white/15" />

            {/* Time of Day */}
            {(
              [
                ['day', Sun, 'Day'],
                ['dusk', Sunset, 'Dusk'],
                ['night', Moon, 'Night'],
              ] as const
            ).map(([preset, Icon, label]) => (
              <button
                key={preset}
                type="button"
                onClick={() => setTimePreset(preset)}
                className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-semibold ${
                  timePreset === preset
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-white/15 bg-slate-900 text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}

            {/* Wireframe */}
            <button
              type="button"
              onClick={() => setWireframe((w) => !w)}
              className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-semibold ${
                wireframe
                  ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                  : 'border-white/15 bg-slate-900 text-slate-300 hover:text-white'
              }`}
            >
              <Grid className="h-3.5 w-3.5" />
              Wire
            </button>

            {/* Doors & Rain */}
            {category === 'ground' && (
              <>
                <button
                  type="button"
                  onClick={() => setDoorsOpen((d) => !d)}
                  className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-semibold ${
                    doorsOpen
                      ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                      : 'border-white/15 bg-slate-900 text-slate-300 hover:text-white'
                  }`}
                >
                  <DoorOpen className="h-3.5 w-3.5" />
                  Doors
                </button>
                <button
                  type="button"
                  onClick={() => setRainOn((r) => !r)}
                  className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-semibold ${
                    rainOn
                      ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                      : 'border-white/15 bg-slate-900 text-slate-300 hover:text-white'
                  }`}
                >
                  <CloudRain className="h-3.5 w-3.5" />
                  Rain
                </button>
                <div className="flex items-center rounded border border-white/15 bg-slate-900 p-0.5">
                  {([0, 1, 2] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setLodLevel(lvl)}
                      className={`rounded px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold ${
                        lodLevel === lvl
                          ? 'bg-cyan-500/30 text-cyan-200'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      LOD {lvl}
                    </button>
                  ))}
                </div>
              </>
            )}

            <button
              type="button"
              onClick={() => setRotating((r) => !r)}
              className="inline-flex items-center gap-1 rounded border border-white/15 bg-slate-900 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:text-white"
            >
              {rotating ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {rotating ? 'Spin' : 'Paused'}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setDockOpen((o) => !o)}
            className="inline-flex items-center gap-1 rounded border border-white/15 bg-slate-900 px-2 py-1 text-[11px] font-semibold text-slate-300 hover:text-white"
          >
            {dockOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
            Fleet
          </button>
        </div>

        {dockOpen && (
          <div className="mt-2.5 space-y-2 border-t border-white/10 pt-2.5">
            {/* Vehicle class selector row */}
            <div className="flex flex-wrap items-center gap-1">
              {category === 'ground' &&
                ALL_GROUND_VEHICLE_KINDS.map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setGroundKind(k)}
                    className={`rounded border px-2 py-1 text-[10px] font-bold uppercase transition-colors ${
                      groundKind === k
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                        : 'border-white/10 bg-slate-900/90 text-slate-300 hover:border-white/30'
                    }`}
                  >
                    {k.replace(/_/g, ' ')}
                  </button>
                ))}
              {category === 'sky' &&
                ALL_SKY_VEHICLE_KINDS.map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setSkyKind(k)}
                    className={`rounded border px-2 py-1 text-[10px] font-bold uppercase transition-colors ${
                      skyKind === k
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                        : 'border-white/10 bg-slate-900/90 text-slate-300 hover:border-white/30'
                    }`}
                  >
                    {SKY_LABELS[k]}
                  </button>
                ))}
              {category === 'marine' &&
                ALL_MARINE_VESSEL_KINDS.map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setMarineKind(k)}
                    className={`rounded border px-2 py-1 text-[10px] font-bold uppercase transition-colors ${
                      marineKind === k
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                        : 'border-white/10 bg-slate-900/90 text-slate-300 hover:border-white/30'
                    }`}
                  >
                    {MARINE_LABELS[k]}
                  </button>
                ))}
            </div>

            {/* Variants & Paint Swatches */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              {category === 'ground' ? (
                <div className="flex flex-wrap items-center gap-1">
                  <span className="mr-1 font-mono-tabular text-[10px] font-semibold text-slate-400 uppercase">
                    Variant:
                  </span>
                  {activeVariants.map((v, i) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setVariantIdx(i)}
                      className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${
                        safeVariantIdx === i
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-white/10 bg-slate-900 text-slate-300 hover:text-white'
                      }`}
                    >
                      {v.name}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="text-[11px] text-slate-400">
                  Drag to orbit · Scroll to zoom · {category === 'sky' ? 'Spinning ducted fan rings' : 'Hydrofoil & hull light strips'}
                </div>
              )}

              <div className="flex items-center gap-1.5">
                <span className="font-mono-tabular text-[10px] font-semibold text-slate-400 uppercase">
                  Paint:
                </span>
                {VEHICLE_PAINTS.map((p, idx) => (
                  <button
                    key={p.id}
                    type="button"
                    title={p.name}
                    onClick={() => setPaintIdx(idx)}
                    style={{ backgroundColor: `#${p.hex.toString(16).padStart(6, '0')}` }}
                    className={`h-5 w-5 rounded-full border-2 transition-transform ${
                      paintIdx === idx ? 'scale-110 border-cyan-300' : 'border-white/30'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
