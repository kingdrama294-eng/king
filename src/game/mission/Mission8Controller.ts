import * as THREE from 'three';
import { BALANCE } from '../config/BalanceConfig';
import {
  BossOrderEntry,
  DialogueChoiceState,
  DialogueLineState,
  DialogueTone,
  HeroId,
  Mission8CompleteStats,
  Mission8Telemetry,
} from '../types';
import { ParticleEffects } from '../vfx/ParticleEffects';
import { SoundEffects } from '../audio/SoundEffects';
import { buildRooftopMarkFigure } from '../world/HollowBossBuilder';
import {
  getBossCounterDef,
  getBossReactionLine,
} from './BossReactionsContent';
import {
  MISSION_8_ABSORB_LINE,
  MISSION_8_BOSS_LABEL,
  MISSION_8_CRY_THIN_AIR_HINT,
  MISSION_8_OPENING_CHOICE,
  MISSION_8_OPENING_MARK_LINE,
  MISSION_8_OPENING_SHOW_ME,
  MISSION_8_SPARE_LINES,
} from './Mission8Content';
import { toDialogueLineState } from './DialogueTypes';

export type Mission8Phase = Mission8Telemetry['phase'];
type MarkMoveId = 'heavy_combo' | 'charge' | 'grab' | 'slam';

export interface Mission8Callbacks {
  onPlayLine: (line: DialogueLineState, durationSec?: number) => void;
  onShowChoice: (choice: DialogueChoiceState | null) => void;
  onDamagePlayer: (amount: number, knockbackDir: THREE.Vector3, knockbackSpeed: number) => void;
  onSetTimeScale: (scale: number) => void;
  onTeleportPlayer: (pos: THREE.Vector3) => void;
  onPhaseChange: (phase: Mission8Phase) => void;
  onMissionResolved: (choice: 'spared' | 'absorbed', stats: Mission8CompleteStats) => void;
  onShowBanner: (text: string) => void;
  onPlayLightning: () => void;
  onTriggerStorm: (active: boolean) => void;
  onCheckpoint: (checkpoint: string) => void;
}

/**
 * MISSION 8: "GRAVITY" — Vanguard (Mark) rematch across Campus Annex Roof,
 * Storm Cloud Pillars, the Stratosphere Ascent, and the Freefall Dive.
 * All repeated meshes (debris, cloud pillars, dive hazards) use InstancedMesh
 * and are completely removed and disposed on end / dispose().
 */
export class Mission8Controller {
  public readonly root = new THREE.Group();
  public active = false;
  public phase: Mission8Phase = 'opening';

  // Mark boss state
  private markRig: ReturnType<typeof buildRooftopMarkFigure> | null = null;
  private markCutGlow: THREE.Mesh | null = null;
  private markWarnRing: THREE.Mesh | null = null;
  private markOutlineRing: THREE.Mesh | null = null;
  private markCounterAura: THREE.Mesh | null = null;
  private markPosition = new THREE.Vector3();
  private markVelocity = new THREE.Vector3();
  private markHp = BALANCE.mission8.markBaseHp;
  private markMaxHp = BALANCE.mission8.markBaseHp;
  private markFacingYaw = 0;
  private markAir = BALANCE.stratosphere.maxAir;
  private markRecoveringAir = false;
  private markStaggerTimer = 0;
  private markAttackTimer = 1.6;
  private markMove: MarkMoveId | null = null;
  private markMoveWarnTimer = 0;
  private markMoveActiveTimer = 0;
  private markMoveHitApplied = false;
  private markChargeDir = new THREE.Vector3(1, 0, 0);

  // Adaptive learning
  private lastPlayerMove = '';
  private repeatCount = 0;
  private learningTimer = 0;
  public showLearningDebug = false;

  // Counter phase (~50% HP)
  private prevBoss: BossOrderEntry | null = null;
  private counterTriggered = false;
  private counterActive = false;
  private counterTimer = 0;
  private counterHint: string | null = null;

  // Opening / dialogue sequencing
  private openingStep: 'mark_line' | 'choice' | 'show_me' | 'reaction' | 'done' = 'mark_line';
  private openingTimer = 0;
  private cryHintShown = false;
  private cryHintTimer = 0;

  // Lightning & slam shockwave ring (temporary layer)
  private lightningTimer = BALANCE.mission8.lightningIntervalSec;
  private lightningWarning = false;
  private lightningWarnTimer = 0;
  private lightningStrikePos = new THREE.Vector3();
  private lightningWarnMesh: THREE.Mesh | null = null;
  private lightningBoltMesh: THREE.Mesh | null = null;
  private lightningBoltTimer = 0;
  private slamRingMesh: THREE.Mesh | null = null;
  private slamRingActive = false;
  private slamRingRadius = 0;
  private slamRingOrigin = new THREE.Vector3();
  private slamRingHitPlayer = false;

  // Instanced temporary world props (fully cleared on end)
  private roofDebrisInst: THREE.InstancedMesh | null = null;
  private cloudPillarsInst: THREE.InstancedMesh | null = null;
  private diveDebrisInst: THREE.InstancedMesh | null = null;
  private diveRingMesh: THREE.Mesh | null = null;
  private diveDebrisData: { x: number; y: number; z: number; rx: number; rz: number }[] = [];
  private roofDamageCount = 0;
  private roofCracksGroup = new THREE.Group();
  private tempGeos: THREE.BufferGeometry[] = [];
  private tempMats: THREE.Material[] = [];
  private dummyObj = new THREE.Object3D();

  // Choice & Freefall Dive
  private choiceHoldSpare = 0;
  private choiceHoldAbsorb = 0;
  private choiceResolved: 'spared' | 'absorbed' | null = null;
  private diveTimeRemaining = BALANCE.mission8.diveCountdownSec;
  private diveDistanceMeters = BALANCE.mission8.diveStartY - BALANCE.mission8.diveGroundY;
  private diveBoostActive = false;
  private diveFailedFlashTimer = 0;
  private divePlayerOffset = new THREE.Vector2(0, 0);
  private diveMarkPos = new THREE.Vector3();
  private endCardTimer = 0;

  // Stats
  private elapsedSeconds = 0;
  private parries = 0;
  private highestAltitude = 32;
  private windPhase = 0;
  private readonly callbacks: Mission8Callbacks;
  private readonly particles: ParticleEffects;
  private readonly sound: SoundEffects;
  private readonly scene: THREE.Scene;

  constructor(
    scene: THREE.Scene,
    particles: ParticleEffects,
    sound: SoundEffects,
    callbacks: Mission8Callbacks,
  ) {
    this.scene = scene;
    this.particles = particles;
    this.sound = sound;
    this.callbacks = callbacks;
    this.root.name = 'Mission8Layer';
    this.root.visible = false;
    this.scene.add(this.root);
    this.root.add(this.roofCracksGroup);
  }

  private tg<T extends THREE.BufferGeometry>(g: T): T {
    this.tempGeos.push(g);
    return g;
  }

  private tm<T extends THREE.Material>(m: T): T {
    this.tempMats.push(m);
    return m;
  }

  private ensureVisualsBuilt(): void {
    if (this.markRig) return;

    // 1. Composite Vanguard/Mark rig
    this.markRig = buildRooftopMarkFigure();
    this.markRig.group.scale.setScalar(1.12);
    // Unhealed cut emissive scar across chest/shoulder
    const cutGeo = this.tg(new THREE.BoxGeometry(0.42, 0.06, 0.06));
    const cutMat = this.tm(
      new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.92 }),
    );
    this.markCutGlow = new THREE.Mesh(cutGeo, cutMat);
    this.markCutGlow.position.set(0.08, 1.48, -0.2);
    this.markCutGlow.rotation.z = -0.45;
    this.markRig.group.add(this.markCutGlow);

    // Attack warning ring
    const warnGeo = this.tg(new THREE.RingGeometry(1.15, 1.45, 28));
    const warnMat = this.tm(
      new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.markWarnRing = new THREE.Mesh(warnGeo, warnMat);
    this.markWarnRing.rotation.x = Math.PI / 2;
    this.markWarnRing.position.y = 0.25;
    this.markWarnRing.visible = false;
    this.markRig.group.add(this.markWarnRing);

    // Heat Sight outline ring (visible in clouds when Heat Sight is on)
    const outGeo = this.tg(new THREE.TorusGeometry(1.0, 0.09, 8, 28));
    const outMat = this.tm(
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.95,
        depthTest: false,
      }),
    );
    this.markOutlineRing = new THREE.Mesh(outGeo, outMat);
    this.markOutlineRing.position.y = 1.2;
    this.markOutlineRing.visible = false;
    this.markRig.group.add(this.markOutlineRing);

    // Mid-fight counter aura
    const caGeo = this.tg(new THREE.SphereGeometry(1.65, 16, 12));
    const caMat = this.tm(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.24,
        wireframe: true,
        depthWrite: false,
      }),
    );
    this.markCounterAura = new THREE.Mesh(caGeo, caMat);
    this.markCounterAura.position.y = 1.15;
    this.markCounterAura.visible = false;
    this.markRig.group.add(this.markCounterAura);
    this.root.add(this.markRig.group);

    // 2. Lightning warning column & strike bolt
    const lWarnGeo = this.tg(new THREE.CylinderGeometry(BALANCE.mission8.lightningStrikeRadius, BALANCE.mission8.lightningStrikeRadius, 26, 20, 1, true));
    const lWarnMat = this.tm(
      new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.lightningWarnMesh = new THREE.Mesh(lWarnGeo, lWarnMat);
    this.lightningWarnMesh.visible = false;
    this.root.add(this.lightningWarnMesh);

    const lBoltGeo = this.tg(new THREE.CylinderGeometry(0.45, 1.1, 140, 10));
    const lBoltMat = this.tm(
      new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.96,
      }),
    );
    this.lightningBoltMesh = new THREE.Mesh(lBoltGeo, lBoltMat);
    this.lightningBoltMesh.visible = false;
    this.root.add(this.lightningBoltMesh);

    // 3. Ground slam shockwave ring
    const sGeo = this.tg(new THREE.RingGeometry(0.82, 1.0, 32));
    const sMat = this.tm(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.slamRingMesh = new THREE.Mesh(sGeo, sMat);
    this.slamRingMesh.rotation.x = -Math.PI / 2;
    this.slamRingMesh.visible = false;
    this.root.add(this.slamRingMesh);

    // 4. Instanced temporary roof debris (restored when mission ends)
    const debrisGeo = this.tg(new THREE.BoxGeometry(1.1, 0.45, 0.9));
    const debrisMat = this.tm(
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85, metalness: 0.2 }),
    );
    this.roofDebrisInst = new THREE.InstancedMesh(
      debrisGeo,
      debrisMat,
      BALANCE.mission8.roofDebrisPoolSize,
    );
    this.roofDebrisInst.count = 0;
    this.roofDebrisInst.frustumCulled = false;
    this.root.add(this.roofDebrisInst);

    // 5. Instanced storm cloud pillars (Phase 2)
    const pillarGeo = this.tg(
      new THREE.CylinderGeometry(
        BALANCE.mission8.cloudPillarRadius * 0.78,
        BALANCE.mission8.cloudPillarRadius,
        BALANCE.mission8.cloudPillarHeight,
        14,
      ),
    );
    const pillarMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        emissive: 0x0f172a,
        emissiveIntensity: 0.4,
        roughness: 0.95,
        transparent: true,
        opacity: 0.78,
      }),
    );
    this.cloudPillarsInst = new THREE.InstancedMesh(
      pillarGeo,
      pillarMat,
      BALANCE.mission8.cloudPillarCount,
    );
    const cx = BALANCE.mission8.campusRoofPlayerPos.x;
    const cz = BALANCE.mission8.campusRoofPlayerPos.z;
    for (let i = 0; i < BALANCE.mission8.cloudPillarCount; i++) {
      const ang = (i / BALANCE.mission8.cloudPillarCount) * Math.PI * 2;
      const dist = i % 2 === 0 ? 52 : 96;
      this.dummyObj.position.set(
        cx + Math.cos(ang) * dist,
        BALANCE.mission8.cloudArenaY + ((i % 3) - 1) * 14,
        cz + Math.sin(ang) * dist,
      );
      this.dummyObj.rotation.set(0, ang, 0);
      this.dummyObj.scale.set(1, 0.85 + (i % 4) * 0.14, 1);
      this.dummyObj.updateMatrix();
      this.cloudPillarsInst.setMatrixAt(i, this.dummyObj.matrix);
    }
    this.cloudPillarsInst.instanceMatrix.needsUpdate = true;
    this.cloudPillarsInst.visible = false;
    this.root.add(this.cloudPillarsInst);

    // 6. Instanced freefall dive debris hazards
    const diveGeo = this.tg(new THREE.DodecahedronGeometry(2.2, 0));
    const diveMat = this.tm(
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8, metalness: 0.35 }),
    );
    this.diveDebrisInst = new THREE.InstancedMesh(
      diveGeo,
      diveMat,
      BALANCE.mission8.diveDebrisCount,
    );
    this.diveDebrisInst.visible = false;
    this.diveDebrisInst.frustumCulled = false;
    this.root.add(this.diveDebrisInst);

    // Freefall dive catch distance ring
    const dRingGeo = this.tg(new THREE.RingGeometry(4.2, 5.2, 32));
    const dRingMat = this.tm(
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.diveRingMesh = new THREE.Mesh(dRingGeo, dRingMat);
    this.diveRingMesh.rotation.x = Math.PI / 2;
    this.diveRingMesh.visible = false;
    this.root.add(this.diveRingMesh);
  }

  public start(bossOrder: readonly BossOrderEntry[], startPhase: Mission8Phase = 'opening'): void {
    this.ensureVisualsBuilt();
    this.active = true;
    this.root.visible = true;
    this.prevBoss = bossOrder.length > 0 ? bossOrder[bossOrder.length - 1] : null;

    // 5th-fight hardest difficulty scale
    const hpMult = BALANCE.bossOrder.healthMultipliers[4] ?? 1.88;
    this.markMaxHp = Math.round(BALANCE.mission8.markBaseHp * hpMult);
    this.markHp = this.markMaxHp;
    this.markAir = BALANCE.stratosphere.maxAir;
    this.markRecoveringAir = false;
    this.markStaggerTimer = 0;
    this.markAttackTimer = 1.6;
    this.markMove = null;
    this.markMoveWarnTimer = 0;
    this.markMoveActiveTimer = 0;
    this.lastPlayerMove = '';
    this.repeatCount = 0;
    this.learningTimer = 0;
    this.counterTriggered = false;
    this.counterActive = false;
    this.counterHint = null;
    this.cryHintShown = false;
    this.cryHintTimer = 0;
    this.choiceHoldSpare = 0;
    this.choiceHoldAbsorb = 0;
    this.choiceResolved = null;
    this.elapsedSeconds = 0;
    this.parries = 0;
    this.highestAltitude = BALANCE.mission8.campusRoofPlayerPos.y;
    this.clearRoofDamage();

    this.callbacks.onTriggerStorm(true);
    this.jumpToPhase(startPhase);
  }

  public jumpToPhase(
    target: Mission8Phase,
    overridePrevBoss?: BossOrderEntry,
  ): void {
    this.ensureVisualsBuilt();
    if (overridePrevBoss) {
      this.prevBoss = overridePrevBoss;
    }
    this.phase = target;
    this.markMove = null;
    this.markMoveWarnTimer = 0;
    this.markMoveActiveTimer = 0;
    this.markStaggerTimer = 0;
    this.lightningWarning = false;
    if (this.lightningWarnMesh) this.lightningWarnMesh.visible = false;
    if (this.lightningBoltMesh) this.lightningBoltMesh.visible = false;
    if (this.slamRingMesh) this.slamRingMesh.visible = false;
    if (this.cloudPillarsInst) this.cloudPillarsInst.visible = target === 'phase2';
    if (this.diveDebrisInst) this.diveDebrisInst.visible = target === 'dive';
    if (this.diveRingMesh) this.diveRingMesh.visible = target === 'dive';
    this.callbacks.onShowChoice(null);
    this.callbacks.onSetTimeScale(1.0);

    const roofP = BALANCE.mission8.campusRoofPlayerPos;
    const roofM = BALANCE.mission8.campusRoofMarkPos;

    if (target === 'opening') {
      this.markHp = this.markMaxHp;
      this.markPosition.set(roofM.x, roofM.y, roofM.z);
      this.callbacks.onTeleportPlayer(new THREE.Vector3(roofP.x, roofP.y, roofP.z));
      this.openingStep = 'mark_line';
      this.openingTimer = 6.2;
      this.callbacks.onPlayLine(toDialogueLineState(MISSION_8_OPENING_MARK_LINE), 6.2);
      this.callbacks.onCheckpoint('mission8_opening');
    } else if (target === 'phase1') {
      this.markHp = this.markMaxHp;
      this.markPosition.set(roofM.x, roofM.y, roofM.z);
      this.callbacks.onTeleportPlayer(new THREE.Vector3(roofP.x, roofP.y, roofP.z));
      this.callbacks.onCheckpoint('mission8_phase1');
      this.callbacks.onShowBanner('PHASE 1 · ROOFTOPS');
    } else if (target === 'phase2') {
      this.markHp = Math.min(this.markHp, this.markMaxHp * BALANCE.mission8.roofPhaseEndRatio);
      this.markPosition.set(roofM.x, BALANCE.mission8.cloudArenaY, roofM.z);
      this.callbacks.onTeleportPlayer(new THREE.Vector3(roofP.x, BALANCE.mission8.cloudArenaY, roofP.z));
      this.callbacks.onCheckpoint('mission8_phase2');
      this.callbacks.onShowBanner('PHASE 2 · STORM CLOUDS');
    } else if (target === 'phase3') {
      this.markHp = Math.min(this.markHp, this.markMaxHp * BALANCE.mission8.cloudPhaseEndRatio);
      this.markAir = BALANCE.stratosphere.maxAir;
      this.markRecoveringAir = false;
      this.markPosition.set(roofM.x, BALANCE.mission8.ascentTargetY, roofM.z);
      this.callbacks.onTeleportPlayer(new THREE.Vector3(roofP.x, BALANCE.mission8.ascentTargetY - 4, roofP.z));
      this.callbacks.onSetTimeScale(BALANCE.mission8.ascentSlowMoScale);
      this.callbacks.onCheckpoint('mission8_phase3');
      this.callbacks.onShowBanner('PHASE 3 · THE STRATOSPHERE');
    } else if (target === 'choice') {
      this.markHp = 0;
      this.choiceHoldSpare = 0;
      this.choiceHoldAbsorb = 0;
      this.choiceResolved = null;
      this.markPosition.set(roofP.x - 10, BALANCE.mission8.diveStartY - 6, roofP.z);
      this.callbacks.onTeleportPlayer(new THREE.Vector3(roofP.x, BALANCE.mission8.diveStartY, roofP.z));
      this.callbacks.onSetTimeScale(BALANCE.mission8.choiceSlowMoScale);
      this.callbacks.onCheckpoint('mission8_choice');
    } else if (target === 'dive') {
      this.startFreefallDive();
    } else if (target === 'complete') {
      this.endCardTimer = BALANCE.mission8.summaryHoldSec;
      this.callbacks.onCheckpoint('mission8_complete');
    }
    this.callbacks.onPhaseChange(target);
    this.syncMarkRig(0);
  }

  public triggerCounterPhaseDev(prevHeroId: HeroId, outcome: 'spared' | 'absorbed'): void {
    this.ensureVisualsBuilt();
    this.prevBoss = { heroId: prevHeroId, outcome };
    this.jumpToPhase('phase2', this.prevBoss);
    this.markHp = this.markMaxHp * BALANCE.mission8.counterTriggerRatio;
    this.activateCounterPhase();
  }

  private activateCounterPhase(): void {
    this.counterTriggered = true;
    this.counterActive = true;
    this.counterTimer = 11.0;
    const def = getBossCounterDef('mark', this.prevBoss);
    this.counterHint = def?.hintText ?? null;
    if (this.counterHint) {
      this.callbacks.onShowBanner(this.counterHint);
    }
    if (this.markCounterAura) this.markCounterAura.visible = true;
  }

  public selectOpeningTone(tone: DialogueTone): void {
    if (this.phase !== 'opening' || this.openingStep !== 'choice') return;
    this.callbacks.onShowChoice(null);
    this.openingStep = 'show_me';
    this.openingTimer = 2.6;
    this.callbacks.onPlayLine(toDialogueLineState(MISSION_8_OPENING_SHOW_ME), 2.6);
    void tone;
  }

  private startFreefallDive(): void {
    this.phase = 'dive';
    this.choiceResolved = 'spared';
    this.diveTimeRemaining = BALANCE.mission8.diveCountdownSec;
    this.diveFailedFlashTimer = 0;
    this.divePlayerOffset.set(0, 0);
    const fs = BALANCE.mission8.foundersSquarePos;
    this.diveMarkPos.set(fs.x + 8, BALANCE.mission8.diveStartY - 34, fs.z - 6);
    this.diveDistanceMeters = 34;
    this.diveDebrisData = [];
    for (let i = 0; i < BALANCE.mission8.diveDebrisCount; i++) {
      this.diveDebrisData.push({
        x: fs.x + (Math.random() - 0.5) * 46,
        y: BALANCE.mission8.diveGroundY + 35 + i * 28,
        z: fs.z + (Math.random() - 0.5) * 46,
        rx: (Math.random() - 0.5) * 2.5,
        rz: (Math.random() - 0.5) * 2.5,
      });
    }
    if (this.diveDebrisInst) this.diveDebrisInst.visible = true;
    if (this.diveRingMesh) this.diveRingMesh.visible = true;
    this.callbacks.onTeleportPlayer(
      new THREE.Vector3(fs.x, BALANCE.mission8.diveStartY, fs.z),
    );
    this.callbacks.onSetTimeScale(1.0);
    this.callbacks.onCheckpoint('mission8_dive');
    this.callbacks.onShowBanner('FREEFALL DIVE · CATCH MARK');
  }

  public recordPlayerMove(moveName: string): void {
    if (!this.active || (this.phase !== 'phase1' && this.phase !== 'phase2' && this.phase !== 'phase3')) {
      return;
    }
    if (moveName === this.lastPlayerMove) {
      this.repeatCount++;
      if (this.repeatCount > BALANCE.mission8.learnRepeatThreshold) {
        this.learningTimer = BALANCE.mission8.learnHintDurationSec;
        this.callbacks.onShowBanner("He's learning");
      }
    } else {
      this.lastPlayerMove = moveName;
      this.repeatCount = 1;
    }
  }

  public notifyCryUsedInThinAir(): void {
    if (this.active && this.phase === 'phase3' && !this.cryHintShown) {
      this.cryHintShown = true;
      this.cryHintTimer = 4.2;
      this.callbacks.onShowBanner(MISSION_8_CRY_THIN_AIR_HINT);
    }
  }

  public getMoveDamageMultiplier(moveName: string): number {
    if (this.learningTimer > 0 && moveName === this.lastPlayerMove) return 0.55;
    if (this.phase === 'phase3' && moveName === 'phoenix_cry') {
      return BALANCE.mission8.cryThinAirMult;
    }
    if (this.counterActive && this.prevBoss) {
      if (this.prevBoss.heroId === 'drake' && moveName === 'phoenix_cry') return 0.25;
      if (this.prevBoss.heroId === 'kai' && moveName === 'ember_link') return 0.2;
      if (this.prevBoss.heroId === 'brian' && moveName === 'afterburn') return 0.3;
    }
    return 1.0;
  }

  public onPlayerParryAttempt(): boolean {
    if (!this.active || !this.markMove || this.markMoveWarnTimer <= 0) return false;
    if (this.markMove === 'grab' || this.markMove === 'heavy_combo') {
      this.parries++;
      this.markStaggerTimer = BALANCE.mission8.parryStaggerSec;
      this.markMove = null;
      this.markMoveWarnTimer = 0;
      this.markMoveActiveTimer = 0;
      this.callbacks.onShowBanner('PARRIED! VANGUARD STAGGERED');
      this.particles.spawnShockwave(this.markPosition.clone().add(new THREE.Vector3(0, 1.2, 0)), 0xfbbf24, 0.8, 7.5, 0.4);
      this.sound.playHeavyChunkHit();
      return true;
    }
    return false;
  }

  public damageMark(amount: number, hitPos?: THREE.Vector3): boolean {
    if (!this.active) return false;
    if (this.phase !== 'phase1' && this.phase !== 'phase2' && this.phase !== 'phase3') return false;
    if (hitPos && hitPos.distanceTo(this.markPosition) > 12) return false;

    const dmg = Math.max(0, amount);
    this.markHp = Math.max(0, this.markHp - dmg);
    this.particles.emitBurst(
      this.markPosition.clone().add(new THREE.Vector3(0, 1.3, 0)),
      10,
      0x38bdf8,
      9,
      0.35,
      1.0,
      0.8,
    );

    if (this.phase === 'phase1') {
      this.spawnRoofDebrisChunk(this.markPosition.x, this.markPosition.z);
    }

    const ratio = this.markHp / this.markMaxHp;
    if (this.phase === 'phase1' && ratio <= BALANCE.mission8.roofPhaseEndRatio) {
      this.jumpToPhase('phase2');
      return true;
    }
    if (this.phase === 'phase2' && !this.counterTriggered && ratio <= BALANCE.mission8.counterTriggerRatio) {
      this.activateCounterPhase();
    }
    if (this.phase === 'phase2' && ratio <= BALANCE.mission8.cloudPhaseEndRatio) {
      this.jumpToPhase('phase3');
      return true;
    }
    if (this.phase === 'phase3' && this.markHp <= 0) {
      this.jumpToPhase('choice');
      return true;
    }
    return true;
  }

  private spawnRoofDebrisChunk(x: number, z: number): void {
    if (!this.roofDebrisInst) return;
    if (this.roofDamageCount >= BALANCE.mission8.roofDebrisPoolSize) return;
    const y = BALANCE.mission8.campusRoofPlayerPos.y + 0.2;
    this.dummyObj.position.set(
      x + (Math.random() - 0.5) * 6.5,
      y,
      z + (Math.random() - 0.5) * 6.5,
    );
    this.dummyObj.rotation.set(
      (Math.random() - 0.5) * 0.4,
      Math.random() * Math.PI * 2,
      (Math.random() - 0.5) * 0.4,
    );
    this.dummyObj.scale.set(0.7 + Math.random() * 0.9, 0.5 + Math.random() * 0.8, 0.7 + Math.random() * 0.9);
    this.dummyObj.updateMatrix();
    this.roofDebrisInst.setMatrixAt(this.roofDamageCount, this.dummyObj.matrix);
    this.roofDamageCount++;
    this.roofDebrisInst.count = this.roofDamageCount;
    this.roofDebrisInst.instanceMatrix.needsUpdate = true;

    // Add simple scorched crack slab
    if (this.roofCracksGroup.children.length < 10) {
      const cGeo = this.tg(new THREE.CircleGeometry(1.4 + Math.random() * 1.4, 8));
      const cMat = this.tm(
        new THREE.MeshBasicMaterial({
          color: 0x0f172a,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
        }),
      );
      const crack = new THREE.Mesh(cGeo, cMat);
      crack.rotation.x = -Math.PI / 2;
      crack.position.set(x, y - 0.08, z);
      this.roofCracksGroup.add(crack);
    }
  }

  public clearRoofDamage(): void {
    this.roofDamageCount = 0;
    if (this.roofDebrisInst) {
      this.roofDebrisInst.count = 0;
      this.roofDebrisInst.instanceMatrix.needsUpdate = true;
    }
    while (this.roofCracksGroup.children.length > 0) {
      const c = this.roofCracksGroup.children[0];
      this.roofCracksGroup.remove(c);
    }
  }

  public update(
    dt: number,
    realDt: number,
    playerPos: THREE.Vector3,
    heatSightOn: boolean,
    input: {
      holdE: boolean;
      holdQ: boolean;
      boost: boolean;
      steerX: number;
      steerZ: number;
    },
    windShearOut: THREE.Vector3,
  ): void {
    windShearOut.set(0, 0, 0);
    if (!this.active) return;

    this.elapsedSeconds += realDt;
    if (playerPos.y > this.highestAltitude) {
      this.highestAltitude = playerPos.y;
    }
    if (this.learningTimer > 0) this.learningTimer = Math.max(0, this.learningTimer - realDt);
    if (this.cryHintTimer > 0) this.cryHintTimer = Math.max(0, this.cryHintTimer - realDt);
    if (this.diveFailedFlashTimer > 0) this.diveFailedFlashTimer = Math.max(0, this.diveFailedFlashTimer - realDt);

    if (this.markOutlineRing) {
      this.markOutlineRing.visible = this.phase === 'phase2' && heatSightOn;
    }

    if (this.phase === 'opening') {
      this.updateOpening(realDt);
      this.syncMarkRig(realDt);
      return;
    }

    if (this.phase === 'choice') {
      this.updateChoice(realDt, input.holdE, input.holdQ);
      this.syncMarkRig(realDt);
      return;
    }

    if (this.phase === 'dive') {
      this.updateFreefallDive(realDt, playerPos, input);
      this.syncMarkRig(realDt);
      return;
    }

    if (
      this.phase === 'complete' ||
      this.phase === 'act3_end' ||
      this.phase === 'days_later' ||
      this.phase === 'tbc'
    ) {
      this.updateEndingCards(realDt);
      return;
    }

    // Combat phases: phase1 / phase2 / phase3
    if (this.counterActive) {
      this.counterTimer -= dt;
      if (this.counterTimer <= 0) {
        this.counterActive = false;
        this.counterHint = null;
        if (this.markCounterAura) this.markCounterAura.visible = false;
      }
    }

    if (this.phase === 'phase2') {
      this.windPhase += dt * 0.65;
      windShearOut.set(
        Math.sin(this.windPhase) * BALANCE.mission8.windShearStrength,
        0,
        Math.cos(this.windPhase * 0.7) * BALANCE.mission8.windShearStrength * 0.6,
      );
      this.markPosition.addScaledVector(windShearOut, dt * 0.4);
    }

    if (this.phase === 'phase3') {
      const airRatio = this.markAir / BALANCE.stratosphere.maxAir;
      if (this.markPosition.y > BALANCE.stratosphere.thinAirStartY) {
        this.markAir = Math.max(0, this.markAir - BALANCE.stratosphere.missionDrainPerSec * 0.78 * dt);
      } else {
        this.markAir = Math.min(BALANCE.stratosphere.maxAir, this.markAir + BALANCE.stratosphere.refillPerSec * dt);
      }
      if (airRatio * 100 <= BALANCE.mission8.thinAirDescendAirThreshold) {
        this.markRecoveringAir = true;
      } else if (airRatio > 0.78) {
        this.markRecoveringAir = false;
      }
    }

    this.updateLightning(dt, playerPos);
    this.updateSlamRing(dt, playerPos);
    this.updateMarkAI(dt, playerPos);
    this.syncMarkRig(dt);
  }

  private updateOpening(realDt: number): void {
    this.openingTimer -= realDt;
    if (this.openingTimer > 0) return;

    if (this.openingStep === 'mark_line') {
      this.openingStep = 'choice';
      this.callbacks.onShowChoice(MISSION_8_OPENING_CHOICE);
    } else if (this.openingStep === 'show_me') {
      const reaction = getBossReactionLine('mark', this.prevBoss);
      if (reaction) {
        this.openingStep = 'reaction';
        this.openingTimer = 4.4;
        this.callbacks.onPlayLine(
          {
            id: 'm8_open_reaction',
            speaker: 'MARK',
            speakerLabel: 'MARK',
            colorHex: '#38bdf8',
            text: reaction,
            mode: 'cutscene',
          },
          4.4,
        );
      } else {
        this.openingStep = 'done';
        this.jumpToPhase('phase1');
      }
    } else if (this.openingStep === 'reaction') {
      this.openingStep = 'done';
      this.jumpToPhase('phase1');
    }
  }

  private updateLightning(dt: number, playerPos: THREE.Vector3): void {
    if (this.phase === 'phase3') return;
    if (this.lightningBoltTimer > 0) {
      this.lightningBoltTimer -= dt;
      if (this.lightningBoltTimer <= 0 && this.lightningBoltMesh) {
        this.lightningBoltMesh.visible = false;
      }
    }

    if (this.lightningWarning) {
      this.lightningWarnTimer -= dt;
      if (this.lightningWarnTimer <= 0) {
        this.lightningWarning = false;
        if (this.lightningWarnMesh) this.lightningWarnMesh.visible = false;
        if (this.lightningBoltMesh) {
          this.lightningBoltMesh.position.set(
            this.lightningStrikePos.x,
            this.lightningStrikePos.y + 68,
            this.lightningStrikePos.z,
          );
          this.lightningBoltMesh.visible = true;
          this.lightningBoltTimer = 0.28;
        }
        this.callbacks.onPlayLightning();
        const r = BALANCE.mission8.lightningStrikeRadius;
        if (playerPos.distanceTo(this.lightningStrikePos) <= r) {
          this.callbacks.onDamagePlayer(
            BALANCE.mission8.lightningPlayerDamage,
            new THREE.Vector3(0, 1, 0),
            10,
          );
        }
        if (this.markPosition.distanceTo(this.lightningStrikePos) <= r + 1.5) {
          this.damageMark(BALANCE.mission8.lightningMarkDamage);
          this.callbacks.onShowBanner('LIGHTNING HIT VANGUARD!');
        }
      }
      return;
    }

    this.lightningTimer -= dt;
    if (this.lightningTimer <= 0) {
      this.lightningTimer = BALANCE.mission8.lightningIntervalSec;
      this.lightningWarning = true;
      this.lightningWarnTimer = BALANCE.mission8.lightningWarningSec;
      const offsetAng = Math.random() * Math.PI * 2;
      const offsetDist = 4 + Math.random() * 12;
      this.lightningStrikePos.set(
        playerPos.x * 0.5 + this.markPosition.x * 0.5 + Math.cos(offsetAng) * offsetDist,
        this.phase === 'phase1' ? BALANCE.mission8.campusRoofPlayerPos.y : this.markPosition.y - 6,
        playerPos.z * 0.5 + this.markPosition.z * 0.5 + Math.sin(offsetAng) * offsetDist,
      );
      if (this.lightningWarnMesh) {
        this.lightningWarnMesh.position.set(
          this.lightningStrikePos.x,
          this.lightningStrikePos.y + 12,
          this.lightningStrikePos.z,
        );
        this.lightningWarnMesh.visible = true;
      }
    }
  }

  private updateSlamRing(dt: number, playerPos: THREE.Vector3): void {
    if (!this.slamRingActive || !this.slamRingMesh) return;
    this.slamRingRadius += BALANCE.mission8.slamRingSpeed * dt;
    this.slamRingMesh.scale.setScalar(this.slamRingRadius);
    this.slamRingMesh.position.set(
      this.slamRingOrigin.x,
      this.slamRingOrigin.y + 0.35,
      this.slamRingOrigin.z,
    );
    const d = Math.hypot(playerPos.x - this.slamRingOrigin.x, playerPos.z - this.slamRingOrigin.z);
    if (
      !this.slamRingHitPlayer &&
      Math.abs(d - this.slamRingRadius) < 1.8 &&
      Math.abs(playerPos.y - this.slamRingOrigin.y) < 3.5
    ) {
      this.slamRingHitPlayer = true;
      const dir = playerPos.clone().sub(this.slamRingOrigin).normalize();
      this.callbacks.onDamagePlayer(BALANCE.mission8.slamDamage, dir, 18);
    }
    if (this.slamRingRadius >= BALANCE.mission8.slamRingRadius) {
      this.slamRingActive = false;
      this.slamRingMesh.visible = false;
    }
  }

  private updateMarkAI(dt: number, playerPos: THREE.Vector3): void {
    const toPlayer = playerPos.clone().sub(this.markPosition);
    const dist = toPlayer.length();
    const dir = dist > 0.01 ? toPlayer.clone().divideScalar(dist) : new THREE.Vector3(1, 0, 0);
    this.markFacingYaw = Math.atan2(dir.x, dir.z);

    if (this.markStaggerTimer > 0) {
      this.markStaggerTimer -= dt;
      if (this.markWarnRing) this.markWarnRing.visible = false;
      return;
    }

    const dmgScale =
      (BALANCE.bossOrder.damageMultipliers[4] ?? 1.62) *
      (this.phase === 'phase3' && this.markAir < 40 ? BALANCE.mission8.thinAirMarkDamageMult : 1.0);
    const speedScale =
      this.phase === 'phase3' && this.markAir < 40 ? BALANCE.mission8.thinAirMarkSlowMult : 1.0;

    if (this.markRecoveringAir && this.phase === 'phase3') {
      const targetY = BALANCE.mission8.thinAirDescendTargetY;
      this.markPosition.y += Math.sign(targetY - this.markPosition.y) * 26 * dt;
      if (this.markWarnRing) this.markWarnRing.visible = false;
      return;
    }

    if (this.markMove) {
      if (this.markMoveWarnTimer > 0) {
        this.markMoveWarnTimer -= dt;
        if (this.markWarnRing) this.markWarnRing.visible = true;
        return;
      }
      if (this.markWarnRing) this.markWarnRing.visible = false;
      this.markMoveActiveTimer -= dt;

      if (this.markMove === 'charge') {
        this.markPosition.addScaledVector(
          this.markChargeDir,
          BALANCE.mission8.chargeSpeed * speedScale * dt,
        );
        if (!this.markMoveHitApplied && dist < 3.6) {
          this.markMoveHitApplied = true;
          this.callbacks.onDamagePlayer(BALANCE.mission8.chargeDamage * dmgScale, this.markChargeDir, 24);
        }
      } else if (this.markMove === 'heavy_combo' && !this.markMoveHitApplied) {
        this.markMoveHitApplied = true;
        if (dist < 6.4) {
          this.callbacks.onDamagePlayer(
            BALANCE.mission8.heavyComboDamage * dmgScale,
            dir,
            BALANCE.mission8.heavyComboKnockback,
          );
        }
      } else if (this.markMove === 'grab' && !this.markMoveHitApplied) {
        this.markMoveHitApplied = true;
        if (dist < BALANCE.mission8.grabRange + 1.5) {
          this.callbacks.onDamagePlayer(BALANCE.mission8.grabDamage * dmgScale, dir, 30);
        }
      } else if (this.markMove === 'slam' && !this.markMoveHitApplied) {
        this.markMoveHitApplied = true;
        this.slamRingActive = true;
        this.slamRingHitPlayer = false;
        this.slamRingRadius = 1.5;
        this.slamRingOrigin.copy(this.markPosition);
        if (this.slamRingMesh) {
          this.slamRingMesh.visible = true;
          this.slamRingMesh.scale.setScalar(1.5);
        }
        this.sound.playHeavyChunkHit();
        if (this.phase === 'phase1') {
          this.spawnRoofDebrisChunk(this.markPosition.x, this.markPosition.z);
        }
      }

      if (this.markMoveActiveTimer <= 0) {
        this.markMove = null;
      }
      return;
    }

    // Move toward player
    const desiredDist = this.phase === 'phase1' ? 5.2 : 8.5;
    if (dist > desiredDist) {
      this.markVelocity.copy(dir).multiplyScalar(15 * speedScale);
      this.markPosition.addScaledVector(this.markVelocity, dt);
    }
    if (this.phase === 'phase1') {
      this.markPosition.y = BALANCE.mission8.campusRoofPlayerPos.y;
    }

    this.markAttackTimer -= dt;
    if (this.markAttackTimer <= 0) {
      const roll = Math.random();
      if (dist > 14 && roll < 0.55) {
        this.markMove = 'charge';
        this.markChargeDir.copy(dir);
        this.markMoveActiveTimer = 0.72;
        this.markAttackTimer = BALANCE.mission8.chargeCooldownSec * 0.72;
      } else if (roll < 0.35) {
        this.markMove = 'heavy_combo';
        this.markMoveActiveTimer = 0.45;
        this.markAttackTimer = BALANCE.mission8.heavyComboCooldownSec * 0.75;
      } else if (roll < 0.65) {
        this.markMove = 'grab';
        this.markMoveActiveTimer = 0.38;
        this.markAttackTimer = BALANCE.mission8.grabCooldownSec * 0.72;
      } else {
        this.markMove = 'slam';
        this.markMoveActiveTimer = 0.48;
        this.markAttackTimer = BALANCE.mission8.slamCooldownSec * 0.75;
      }
      this.markMoveWarnTimer = BALANCE.mission8.attackWarnSec;
      this.markMoveHitApplied = false;
    }
  }

  private updateChoice(realDt: number, holdE: boolean, holdQ: boolean): void {
    if (this.choiceResolved) return;
    if (holdE) {
      this.choiceHoldSpare = Math.min(1, this.choiceHoldSpare + realDt / BALANCE.mission8.choiceHoldSpareSec);
      this.choiceHoldAbsorb = 0;
      if (this.choiceHoldSpare >= 1) {
        this.startFreefallDive();
      }
    } else if (holdQ) {
      this.choiceHoldAbsorb = Math.min(1, this.choiceHoldAbsorb + realDt / BALANCE.mission8.choiceHoldAbsorbSec);
      this.choiceHoldSpare = 0;
      if (this.choiceHoldAbsorb >= 1) {
        this.choiceResolved = 'absorbed';
        this.callbacks.onSetTimeScale(1.0);
        this.callbacks.onPlayLine(toDialogueLineState(MISSION_8_ABSORB_LINE), 3.4);
        this.particles.emitBurst(this.markPosition, 48, 0x991b1b, 16, 0.9, 6.0, 2.0);
        this.finishMission('absorbed');
      }
    } else {
      this.choiceHoldSpare = Math.max(0, this.choiceHoldSpare - realDt * 2.5);
      this.choiceHoldAbsorb = Math.max(0, this.choiceHoldAbsorb - realDt * 2.5);
    }
  }

  private updateFreefallDive(
    realDt: number,
    playerPos: THREE.Vector3,
    input: { boost: boolean; steerX: number; steerZ: number },
  ): void {
    this.diveTimeRemaining -= realDt;
    this.diveBoostActive = input.boost;
    const fallSpd = input.boost ? BALANCE.mission8.diveBoostSpeed : BALANCE.mission8.diveFallSpeed;
    const markFallSpd = BALANCE.mission8.diveFallSpeed * 0.84;

    this.divePlayerOffset.x += input.steerX * BALANCE.mission8.diveSteerSpeed * realDt;
    this.divePlayerOffset.y += input.steerZ * BALANCE.mission8.diveSteerSpeed * realDt;
    this.divePlayerOffset.x = THREE.MathUtils.clamp(this.divePlayerOffset.x, -26, 26);
    this.divePlayerOffset.y = THREE.MathUtils.clamp(this.divePlayerOffset.y, -26, 26);

    const fs = BALANCE.mission8.foundersSquarePos;
    const nextY = Math.max(BALANCE.mission8.diveGroundY, playerPos.y - fallSpd * realDt);
    const nextPos = new THREE.Vector3(
      fs.x + this.divePlayerOffset.x,
      nextY,
      fs.z + this.divePlayerOffset.y,
    );
    this.callbacks.onTeleportPlayer(nextPos);

    this.diveMarkPos.y = Math.max(BALANCE.mission8.diveGroundY, this.diveMarkPos.y - markFallSpd * realDt);
    this.markPosition.copy(this.diveMarkPos);

    // Update instanced falling debris hazards
    if (this.diveDebrisInst) {
      for (let i = 0; i < this.diveDebrisData.length; i++) {
        const d = this.diveDebrisData[i];
        d.y += 6 * realDt;
        if (Math.hypot(nextPos.x - d.x, nextPos.y - d.y, nextPos.z - d.z) < 4.0) {
          this.diveTimeRemaining -= BALANCE.mission8.diveHazardDamageSec * realDt * 4.5;
        }
        this.dummyObj.position.set(d.x, d.y, d.z);
        this.dummyObj.rotation.set(d.rx + this.elapsedSeconds, 0, d.rz);
        this.dummyObj.scale.setScalar(1);
        this.dummyObj.updateMatrix();
        this.diveDebrisInst.setMatrixAt(i, this.dummyObj.matrix);
      }
      this.diveDebrisInst.instanceMatrix.needsUpdate = true;
    }

    if (this.diveRingMesh) {
      this.diveRingMesh.position.set(this.diveMarkPos.x, this.diveMarkPos.y + 1.0, this.diveMarkPos.z);
    }

    this.diveDistanceMeters = nextPos.distanceTo(this.diveMarkPos);
    if (this.diveDistanceMeters <= BALANCE.mission8.diveCatchRadius) {
      this.callbacks.onPlayLine(toDialogueLineState(MISSION_8_SPARE_LINES[0]), 4.4);
      this.finishMission('spared');
      return;
    }

    if (this.diveTimeRemaining <= 0 || nextY <= BALANCE.mission8.diveGroundY + 0.5) {
      this.diveFailedFlashTimer = 1.4;
      this.startFreefallDive();
    }
  }

  private finishMission(choice: 'spared' | 'absorbed'): void {
    this.clearRoofDamage();
    if (this.cloudPillarsInst) this.cloudPillarsInst.visible = false;
    if (this.diveDebrisInst) this.diveDebrisInst.visible = false;
    if (this.diveRingMesh) this.diveRingMesh.visible = false;
    if (this.lightningWarnMesh) this.lightningWarnMesh.visible = false;
    if (this.lightningBoltMesh) this.lightningBoltMesh.visible = false;
    if (this.slamRingMesh) this.slamRingMesh.visible = false;
    this.callbacks.onTriggerStorm(false);
    this.callbacks.onSetTimeScale(1.0);

    const dest =
      choice === 'spared'
        ? BALANCE.mission8.foundersSquarePos
        : BALANCE.mission8.campusRoofPlayerPos;
    this.callbacks.onTeleportPlayer(new THREE.Vector3(dest.x, dest.y, dest.z));

    const stats: Mission8CompleteStats = {
      elapsedSeconds: Math.round(this.elapsedSeconds),
      parries: this.parries,
      highestAltitude: Math.round(this.highestAltitude),
      choice,
    };
    this.phase = 'complete';
    this.endCardTimer = BALANCE.mission8.summaryHoldSec;
    this.callbacks.onMissionResolved(choice, stats);
    this.callbacks.onPhaseChange('complete');
  }

  private updateEndingCards(realDt: number): void {
    this.endCardTimer -= realDt;
    if (this.endCardTimer > 0) return;
    if (this.phase === 'complete') {
      this.phase = 'act3_end';
      this.endCardTimer = BALANCE.mission8.act3CardSec;
      this.callbacks.onPhaseChange('act3_end');
    } else if (this.phase === 'act3_end') {
      this.phase = 'days_later';
      this.endCardTimer = BALANCE.mission8.daysLaterCardSec;
      this.callbacks.onPhaseChange('days_later');
    } else if (this.phase === 'days_later') {
      this.phase = 'tbc';
      this.endCardTimer = 999;
      this.callbacks.onPhaseChange('tbc');
    }
  }

  public dismissEnding(): void {
    this.active = false;
    this.root.visible = false;
    this.clearRoofDamage();
    this.callbacks.onTriggerStorm(false);
    this.callbacks.onSetTimeScale(1.0);
  }

  private syncMarkRig(dt: number): void {
    if (!this.markRig) return;
    this.markRig.group.visible = this.active && this.phase !== 'complete' && this.phase !== 'act3_end' && this.phase !== 'days_later' && this.phase !== 'tbc';
    this.markRig.group.position.copy(this.markPosition);
    this.markRig.group.rotation.y = this.markFacingYaw;
    const flap = Math.sin(this.elapsedSeconds * 9.5) * 0.28 + 0.35;
    this.markRig.capePivot.rotation.x = flap;
    if (this.markCounterAura && this.counterActive) {
      this.markCounterAura.rotation.y += dt * 3.0;
    }
  }

  public getBossBarState() {
    if (!this.active || (this.phase !== 'phase1' && this.phase !== 'phase2' && this.phase !== 'phase3')) {
      return null;
    }
    return {
      bossId: 'mark' as HeroId,
      name: MISSION_8_BOSS_LABEL,
      subtitle:
        this.phase === 'phase1'
          ? 'ROOFTOPS'
          : this.phase === 'phase2'
            ? 'STORM CLOUDS'
            : 'STRATOSPHERE',
      hp: Math.round(this.markHp),
      maxHp: this.markMaxHp,
      staggered: this.markStaggerTimer > 0,
      colorHex: '#38bdf8',
      phaseLabel: this.counterActive ? 'COUNTER' : this.phase.toUpperCase(),
    };
  }

  public getTelemetry(): Mission8Telemetry {
    return {
      active: this.active,
      phase: this.phase,
      heIsLearning: this.learningTimer > 0,
      learningRepeatCount: this.repeatCount,
      learningMoveName: this.lastPlayerMove,
      showLearningDebug: this.showLearningDebug,
      counterActive: this.counterActive,
      counterHint: this.counterHint,
      lightningWarning: this.lightningWarning,
      cryWeakHint: this.cryHintTimer > 0,
      daybreakLocked: this.phase === 'phase3',
      markAirRatio: this.markAir / BALANCE.stratosphere.maxAir,
      markRecoveringAir: this.markRecoveringAir,
      diveDistanceMeters: Math.round(this.diveDistanceMeters),
      diveTargetMeters: BALANCE.mission8.diveCatchRadius,
      diveTimeRemaining: Math.max(0, Number(this.diveTimeRemaining.toFixed(1))),
      diveBoostActive: this.diveBoostActive,
      diveFailedFlash: this.diveFailedFlashTimer > 0,
      choiceHoldSpare: this.choiceHoldSpare,
      choiceHoldAbsorb: this.choiceHoldAbsorb,
      stats: this.choiceResolved
        ? {
            elapsedSeconds: Math.round(this.elapsedSeconds),
            parries: this.parries,
            highestAltitude: Math.round(this.highestAltitude),
            choice: this.choiceResolved,
          }
        : null,
    };
  }

  public dispose(): void {
    this.clearRoofDamage();
    this.markRig?.dispose();
    this.markRig = null;
    this.tempGeos.forEach((g) => g.dispose());
    this.tempMats.forEach((m) => m.dispose());
    this.tempGeos.length = 0;
    this.tempMats.length = 0;
    this.root.removeFromParent();
  }
}
