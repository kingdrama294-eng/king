import * as THREE from 'three';
import { SoundEffects } from '../audio/SoundEffects';
import { CutsceneCameraOverride } from '../camera/ThirdPersonCamera';
import { CollisionWorld } from '../physics/CollisionWorld';
import { PlayerController } from '../player/PlayerController';
import {
  DialogueLineState,
  MissionObjectiveState,
  MissionTelemetry,
} from '../types';
import { ParticleEffects } from '../vfx/ParticleEffects';
import {
  LOWELL_BLOCK_DEFS,
  LOWELL_CENTER_X,
  LOWELL_CENTER_Z,
  LOWELL_CLOCKTOWER_TOP_Y,
  LOWELL_DOME_MAX_Y,
  LOWELL_DOME_RADIUS,
  LowellBlockDef,
  LowellBlockId,
  LowellDistrictBuilder,
} from '../world/LowellDistrictBuilder';
import { BALANCE } from '../config/BalanceConfig';
import { StealthSystem, StealthTickResult } from './StealthSystem';
import { StoryCheckpointId } from './StorySave';

export type Mission5PartAPhase =
  | 'intro_sweep'
  | 'intro_hale'
  | 'intro_stare'
  | 'intro_kai'
  | 'active'
  | 'ending_hale_burst'
  | 'ending_freeze_kai'
  | 'ending_clocktower_reveal'
  | 'ending_flood'
  | 'to_be_continued';

interface PylonRuntime {
  id: string;
  blockId: LowellBlockId;
  pos: THREE.Vector3;
  health: number;
  maxHealth: number;
  destroyed: boolean;
  group: THREE.Group;
  crystalMat: THREE.MeshStandardMaterial;
  cableMat: THREE.MeshBasicMaterial;
}

interface RelayNodeRuntime {
  def: LowellBlockDef;
  pos: THREE.Vector3;
  health: number;
  maxHealth: number;
  shielded: boolean;
  freed: boolean;
  group: THREE.Group;
  crystal: THREE.Mesh;
  crystalMat: THREE.MeshStandardMaterial;
  shieldMesh: THREE.Mesh;
  shieldMat: THREE.MeshBasicMaterial;
  hazeMesh: THREE.Mesh;
  hazeMat: THREE.MeshBasicMaterial;
  pylons: PylonRuntime[];
}

interface LightWaveVfx {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  elapsed: number;
  duration: number;
}

export interface Mission5PartACallbacks {
  onShakeCamera: (amount: number) => void;
  onFail: (reason: string) => void;
  onCheckpointReached?: (cp: StoryCheckpointId) => void;
  onPassphraseBonus?: () => void;
  onHandOffToPartB?: (stats: { timesSpotted: number; blocksFreed: number }) => void;
}

const KAI_WHISPER_LINES: readonly string[] = [
  'Every one of these people is kinder than they let anyone see. I\'ve checked.',
  'They\'re not suffering. They\'re resting. When did you last rest?',
  'I\'ve been inside Voss\'s head, Phonix. Have you ever wondered what she thinks of you? I know.',
  'Put down the hero act. There\'s nobody here to perform for.',
];

/**
 * Mission 5, Part A: "HOLLOW CITY"
 * Runs inside the permanent Lowell District open-world footprint.
 */
export class Mission5PartAController {
  public readonly root = new THREE.Group();
  public readonly stealth: StealthSystem;

  public phase: Mission5PartAPhase = 'intro_sweep';
  public freedCount = 0;

  private nodes = new Map<LowellBlockId, RelayNodeRuntime>();
  private lightWaves: LightWaveVfx[] = [];
  private domeMesh: THREE.Mesh;
  private domeMat: THREE.MeshBasicMaterial;
  private kaiFigure: THREE.Group;
  private activeMarkerMesh: THREE.Mesh;
  private activeMarkerMat: THREE.MeshBasicMaterial;

  private phaseTimer = 0;
  private animTime = 0;
  private activeDialogue: DialogueLineState | null = null;
  private commsTimer = 0;
  private lastStealth: StealthTickResult | null = null;

  // Compromised Hale state
  private haleCompromised = false;
  private haleStaticTimer = 0; // 10s silence/static after 2nd block freed
  private falseMarkerActive = false;
  private falseMarkerPos: THREE.Vector3 | null = null;
  private falseMarkerTargetBlock: LowellBlockId | null = null;
  private triggeredTrustedTrap = false;
  private triggeredIgnoredLine = false;
  private commsIconOverride: 'amber' | 'violet' | 'dark' | null = 'amber';
  private passphrasePendingTimer = 0;
  private passphraseReplyTimer = 0;
  private passphraseExposed = false;
  private passphraseBonusTriggered = false;
  private followedFalseDirection = false;
  private rumbleCtx: AudioContext | null = null;
  private rumbleGain: GainNode | null = null;
  private rumbleTimer = 0;

  // Kai ambient whisper queue
  private whisperIdx = 0;
  private whisperCooldown = 9.0;

  // Banners & ending effects
  private statusBannerText: string | null = null;
  private statusBannerTimer = 0;
  private purpleFloodOpacity = 0;
  private domeBumpCooldown = 0;
  private timesSpotted = 0;
  private wasSpottedLastTick = false;
  private handedOffToPartB = false;

  private geos: THREE.BufferGeometry[] = [];
  private mats: THREE.Material[] = [];

  private player: PlayerController;
  private sound: SoundEffects;
  private collisionWorld: CollisionWorld;
  private particles: ParticleEffects;
  private callbacks: Mission5PartACallbacks;

  constructor(
    scene: THREE.Scene,
    player: PlayerController,
    sound: SoundEffects,
    collisionWorld: CollisionWorld,
    particles: ParticleEffects,
    lowell: LowellDistrictBuilder,
    callbacks: Mission5PartACallbacks,
    startCheckpoint: StoryCheckpointId = 'mission5_part_a_intro',
  ) {
    this.player = player;
    this.sound = sound;
    this.collisionWorld = collisionWorld;
    this.particles = particles;
    this.callbacks = callbacks;

    this.root.name = 'Mission5PartAHollowCity';
    scene.add(this.root);

    this.stealth = new StealthSystem(scene, collisionWorld, lowell.stealthCoverZones);
    this.stealth.populateFromBlocks(LOWELL_BLOCK_DEFS);

    // Shimmering purple dome over Lowell District
    this.domeMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x9333ea,
        transparent: true,
        opacity: 0.16,
        side: THREE.BackSide,
        depthWrite: false,
      }),
    );
    const domeGeo = this.trackGeo(new THREE.SphereGeometry(LOWELL_DOME_RADIUS, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.5));
    this.domeMesh = new THREE.Mesh(domeGeo, this.domeMat);
    this.domeMesh.position.set(LOWELL_CENTER_X, 0, LOWELL_CENTER_Z);
    this.domeMesh.scale.set(1, LOWELL_DOME_MAX_Y / LOWELL_DOME_RADIUS, 1);
    this.root.add(this.domeMesh);

    // Objective beacon ring (real node OR compromised-Hale decoy crowd!)
    this.activeMarkerMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x4ade80,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    const ringGeo = this.trackGeo(new THREE.RingGeometry(1.6, 2.35, 24));
    ringGeo.rotateX(-Math.PI * 0.5);
    this.activeMarkerMesh = new THREE.Mesh(ringGeo, this.activeMarkerMat);
    this.activeMarkerMesh.position.y = 0.25;
    this.root.add(this.activeMarkerMesh);

    // Build all 4 Relay Nodes + 3 hidden Pylons + glowing purple cables
    this.buildNodesAndPylons();

    // Build Kai figure perched atop Lowell Clocktower for Part A climax
    this.kaiFigure = this.buildKaiFigure();
    this.kaiFigure.position.set(LOWELL_CENTER_X, LOWELL_CLOCKTOWER_TOP_Y + 0.05, LOWELL_CENTER_Z + 4.4);
    this.kaiFigure.visible = false;
    this.root.add(this.kaiFigure);

    // Position player right inside Lowell entrance street facing Clocktower
    this.player.teleportTo(-266, 0.2, 282, Math.PI * 0.5);
    this.player.heal(100);

    // Apply checkpoint fast-forward if resuming
    const preFree: LowellBlockId[] = [];
    if (startCheckpoint === 'mission5_part_a_b1') preFree.push('market');
    else if (startCheckpoint === 'mission5_part_a_b2') preFree.push('market', 'apartments');
    else if (startCheckpoint === 'mission5_part_a_b3') preFree.push('market', 'apartments', 'park');

    if (preFree.length > 0) {
      for (const bid of preFree) {
        this.applyFreeBlockSilent(bid);
      }
      this.phase = 'active';
      this.showBanner(`RESUMED · ${this.freedCount}/4 BLOCKS FREED`);
      if (preFree.length >= 2) {
        this.haleCompromised = true;
        this.commsIconOverride = 'violet';
        this.activateFalseMarker();
      }
    } else {
      this.phase = 'intro_sweep';
      this.phaseTimer = 2.6;
      this.activeDialogue = null;
    }
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    return m;
  }

  private buildNodesAndPylons(): void {
    const metalMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.4, metalness: 0.78 }),
    );
    const pylonBodyGeo = this.trackGeo(new THREE.CylinderGeometry(0.45, 0.65, 2.2, 6));
    const pylonCrystalGeo = this.trackGeo(new THREE.OctahedronGeometry(0.55, 0));
    const nodeBaseGeo = this.trackGeo(new THREE.CylinderGeometry(1.3, 1.75, 3.6, 8));
    const nodeCrystalGeo = this.trackGeo(new THREE.OctahedronGeometry(1.25, 0));
    const shieldGeo = this.trackGeo(new THREE.SphereGeometry(2.9, 18, 12));

    for (const def of LOWELL_BLOCK_DEFS) {
      const group = new THREE.Group();
      group.position.copy(def.nodePos);

      const base = new THREE.Mesh(nodeBaseGeo, metalMat);
      base.position.y = 1.8;
      base.castShadow = true;
      group.add(base);

      const crystalMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xc084fc,
          emissive: 0x9333ea,
          emissiveIntensity: 1.6,
          roughness: 0.2,
          metalness: 0.2,
        }),
      );
      const crystal = new THREE.Mesh(nodeCrystalGeo, crystalMat);
      crystal.position.y = 4.65;
      group.add(crystal);

      const shieldMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xa855f7,
          transparent: true,
          opacity: 0.34,
          wireframe: true,
          depthWrite: false,
        }),
      );
      const shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
      shieldMesh.position.y = 2.6;
      group.add(shieldMesh);

      this.root.add(group);

      // Per-block purple haze sheet hovering above street level
      const hazeMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0x7e22ce,
          transparent: true,
          opacity: 0.14,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      const hazeMesh = new THREE.Mesh(
        this.trackGeo(new THREE.PlaneGeometry(def.hazeSize.w, def.hazeSize.d)),
        hazeMat,
      );
      hazeMesh.rotation.x = -Math.PI * 0.5;
      hazeMesh.position.set(def.center.x, 4.2, def.center.z);
      this.root.add(hazeMesh);

      // 3 hidden pylons connected by glowing purple cables along the ground
      const pylons: PylonRuntime[] = [];
      def.pylonPositions.forEach((pPos, idx) => {
        const pg = new THREE.Group();
        pg.position.copy(pPos);
        const body = new THREE.Mesh(pylonBodyGeo, metalMat);
        body.position.y = 1.1;
        body.castShadow = true;
        pg.add(body);

        const pCrystalMat = this.trackMat(
          new THREE.MeshStandardMaterial({
            color: 0xe879f9,
            emissive: 0xa855f7,
            emissiveIntensity: 1.5,
            roughness: 0.2,
          }),
        );
        const pc = new THREE.Mesh(pylonCrystalGeo, pCrystalMat);
        pc.position.y = 2.55;
        pg.add(pc);
        this.root.add(pg);

        // Glowing purple cable hugging the ground from pylon -> relay node!
        const mid = pPos.clone().lerp(def.nodePos, 0.5);
        mid.x += idx === 0 ? 2.4 : idx === 1 ? -2.2 : 1.5;
        mid.z += idx === 2 ? -2.4 : 1.8;
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(pPos.x, 0.26, pPos.z),
          new THREE.Vector3(mid.x, 0.24, mid.z),
          new THREE.Vector3(def.nodePos.x, 0.26, def.nodePos.z),
        ]);
        const cableGeo = this.trackGeo(new THREE.TubeGeometry(curve, 16, 0.14, 6, false));
        const cableMat = this.trackMat(
          new THREE.MeshBasicMaterial({
            color: 0xc084fc,
            transparent: true,
            opacity: 0.9,
          }),
        );
        const cable = new THREE.Mesh(cableGeo, cableMat);
        this.root.add(cable);

        pylons.push({
          id: `${def.id}-pylon-${idx}`,
          blockId: def.id,
          pos: pPos.clone(),
          health: 60,
          maxHealth: 60,
          destroyed: false,
          group: pg,
          crystalMat: pCrystalMat,
          cableMat,
        });
      });

      this.nodes.set(def.id, {
        def,
        pos: def.nodePos.clone(),
        health: 90,
        maxHealth: 90,
        shielded: true,
        freed: false,
        group,
        crystal,
        crystalMat,
        shieldMesh,
        shieldMat,
        hazeMesh,
        hazeMat,
        pylons,
      });
    }
  }

  private buildKaiFigure(): THREE.Group {
    const g = new THREE.Group();
    const coatMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b0764,
        emissive: 0x6b21a8,
        emissiveIntensity: 0.65,
        roughness: 0.5,
      }),
    );
    const glowMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xc084fc }));
    const coat = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.32, 0.56, 2.0, 10)), coatMat);
    coat.position.y = 1.0;
    g.add(coat);
    const head = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.26, 12, 10)), glowMat);
    head.position.y = 2.25;
    g.add(head);
    const shoulders = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.95, 0.28, 0.42)), coatMat);
    shoulders.position.y = 1.82;
    g.add(shoulders);
    return g;
  }

  private applyFreeBlockSilent(blockId: LowellBlockId): void {
    const node = this.nodes.get(blockId);
    if (!node || node.freed) return;
    node.freed = true;
    node.shielded = false;
    node.shieldMesh.visible = false;
    node.crystalMat.emissiveIntensity = 0.05;
    node.crystalMat.color.setHex(0x334155);
    node.hazeMat.opacity = 0;
    node.hazeMesh.visible = false;
    for (const p of node.pylons) {
      p.destroyed = true;
      p.crystalMat.emissiveIntensity = 0.04;
      p.cableMat.opacity = 0.08;
    }
    this.stealth.freeBlock(blockId);
    this.freedCount = Array.from(this.nodes.values()).filter((n) => n.freed).length;
  }

  /** Instant block free used by both normal play & Developer Menu */
  public freeBlock(blockId: LowellBlockId, byDev = false): void {
    const node = this.nodes.get(blockId);
    if (!node || node.freed) return;

    this.applyFreeBlockSilent(blockId);

    // Expanding warm golden-white light wave
    const waveMat = new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const waveGeo = this.trackGeo(new THREE.RingGeometry(1.0, 2.2, 32));
    waveGeo.rotateX(-Math.PI * 0.5);
    const waveMesh = new THREE.Mesh(waveGeo, waveMat);
    waveMesh.position.set(node.pos.x, 1.2, node.pos.z);
    this.root.add(waveMesh);
    this.lightWaves.push({ mesh: waveMesh, mat: waveMat, elapsed: 0, duration: 1.8 });

    this.particles.emitBurst(
      node.pos.clone().add(new THREE.Vector3(0, 3.0, 0)),
      38,
      0xfef3c7,
      14,
      0.9,
      1.5,
      1.8,
    );
    this.sound.playGlassCascadeShatter();
    this.callbacks.onShakeCamera(0.45);
    this.showBanner(`${node.def.name.toUpperCase()} FREED (${this.freedCount}/4)`);

    // If compromised Hale had given a fake direction and player found a real node on their own!
    if (
      !byDev &&
      this.haleCompromised &&
      this.falseMarkerActive &&
      !this.triggeredIgnoredLine &&
      this.freedCount < 4
    ) {
      this.triggeredIgnoredLine = true;
      this.falseMarkerActive = false;
      this.pushCompromisedHaleLine(
        "Clever. You stopped listening. That's the second thing they'll try to take from you.",
      );
    }

    // Save checkpoints
    if (this.freedCount === 1) this.callbacks.onCheckpointReached?.('mission5_part_a_b1');
    else if (this.freedCount === 2) {
      this.callbacks.onCheckpointReached?.('mission5_part_a_b2');
      // After 2nd block freed: Hale's comms crackle & go silent for 10s!
      this.haleCompromised = true;
      this.haleStaticTimer = 10.0;
      this.commsIconOverride = 'violet';
      this.activeDialogue = null;
      this.showBanner('COMMS LOST — HEAVY STATIC');
    } else if (this.freedCount === 3) {
      this.callbacks.onCheckpointReached?.('mission5_part_a_b3');
      if (!byDev && this.haleCompromised && !this.falseMarkerActive) {
        this.activateFalseMarker();
      }
    } else if (this.freedCount >= 4) {
      this.startEndingSequence();
    }
  }

  public jumpToFakeHale(): void {
    const ids: LowellBlockId[] = ['market', 'apartments'];
    for (const id of ids) {
      if (!this.nodes.get(id)?.freed) this.applyFreeBlockSilent(id);
    }
    this.phase = 'active';
    this.haleCompromised = true;
    this.haleStaticTimer = 0;
    this.passphraseExposed = false;
    this.commsIconOverride = 'violet';
    this.activateFalseMarker();
    this.pushCompromisedHaleLine(
      'Subject 07? Sorry, lost you there. The next node is this way. Go straight through the market.',
    );
    this.showBanner('FAKE HALE ACTIVE · PRESS H TO TEST PASSPHRASE');
  }

  private playRealHaleRumble(durationSec: number): void {
    try {
      if (!this.rumbleCtx) {
        const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!Ctx) return;
        this.rumbleCtx = new Ctx();
        const osc = this.rumbleCtx.createOscillator();
        const filter = this.rumbleCtx.createBiquadFilter();
        const gain = this.rumbleCtx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.value = 46;
        filter.type = 'lowpass';
        filter.frequency.value = 95;
        gain.gain.value = 0;
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.rumbleCtx.destination);
        osc.start();
        this.rumbleGain = gain;
      }
      if (this.rumbleGain && this.rumbleCtx) {
        this.rumbleGain.gain.setTargetAtTime(0.032, this.rumbleCtx.currentTime, 0.12);
        this.rumbleTimer = durationSec;
      }
    } catch {
      // Ignore audio errors in headless environments
    }
  }

  public tryAskPassphrase(): boolean {
    if (this.phase !== 'active' || this.haleStaticTimer > 0 || this.passphraseExposed) {
      return false;
    }
    if (this.passphrasePendingTimer > 0) return false;
    this.activeDialogue = {
      id: `m5a-pass-q-${Date.now()}`,
      speaker: 'PHONIX',
      speakerLabel: 'PHONIX',
      colorHex: '#fbbf24',
      text: BALANCE.mission5Passphrase.questionLine,
      mode: 'comms',
    };
    this.commsTimer = 3.2;
    this.passphrasePendingTimer = this.haleCompromised
      ? BALANCE.mission5Passphrase.fakeSilenceSec
      : 1.05;
    return true;
  }

  private activateFalseMarker(): void {
    const remaining = Array.from(this.nodes.values()).filter((n) => !n.freed);
    if (remaining.length === 0) return;
    const decoyBlock = remaining[0];
    this.falseMarkerActive = true;
    this.falseMarkerTargetBlock = decoyBlock.def.id;
    this.falseMarkerPos = decoyBlock.def.decoyCrowdPos.clone();
  }

  private pushCompromisedHaleLine(text: string): void {
    this.commsIconOverride = 'violet';
    // Keep Hale's name and text green; only the comms icon shifts amber -> violet.
    this.activeDialogue = {
      id: `m5a-hale-comp-${Date.now()}`,
      speaker: 'HALE',
      speakerLabel: 'HALE',
      colorHex: '#4ade80',
      text,
      mode: 'comms',
    };
    this.commsTimer = 6.2;
  }

  private startEndingSequence(): void {
    this.phase = 'ending_hale_burst';
    this.phaseTimer = 5.0;
    this.falseMarkerActive = false;
    this.commsIconOverride = 'amber';
    this.playRealHaleRumble(4.6);
    this.activeDialogue = {
      id: 'm5a-hale-real-burst',
      speaker: 'HALE',
      speakerLabel: 'HALE',
      colorHex: '#4ade80',
      text: "Phonix! Phonix, it's me, it's really me, he had my comms, don't trust anything I said...",
      mode: 'comms',
    };
  }

  private showBanner(text: string, dur = 3.2): void {
    this.statusBannerText = text;
    this.statusBannerTimer = dur;
  }

  /**
   * Handles player attack/power impact checks inside Mission 5 Part A.
   * Harming ANY civilian fails immediately ("YOU HURT A HOSTAGE").
   * Hitting pylons or unshielded relay nodes damages/destroys them.
   */
  public applyPlayerAttackAt(point: THREE.Vector3, radius: number, damage: number): boolean {
    if (this.phase !== 'active') return false;

    // 1. Strict non-lethal hostage rule!
    const hitCiv = this.stealth.checkPlayerAttackHitsCivilian(point, radius);
    if (hitCiv) {
      this.callbacks.onFail('YOU HURT A HOSTAGE');
      return true;
    }

    // 2. Check Pylons & Relay Nodes
    let hitDevice = false;
    for (const node of this.nodes.values()) {
      if (node.freed) continue;

      for (const p of node.pylons) {
        if (p.destroyed) continue;
        if (p.pos.distanceTo(point) <= radius + 1.8) {
          p.health -= damage;
          hitDevice = true;
          this.particles.emitBurst(p.pos.clone().add(new THREE.Vector3(0, 1.8, 0)), 14, 0xc084fc, 8, 0.4, 2, 0.9);
          this.sound.playHeavyChunkHit();
          if (p.health <= 0) {
            p.destroyed = true;
            p.crystalMat.emissiveIntensity = 0.05;
            p.crystalMat.color.setHex(0x1f2937);
            p.cableMat.opacity = 0.1;
            const alive = node.pylons.filter((x) => !x.destroyed).length;
            if (alive === 0) {
              node.shielded = false;
              node.shieldMesh.visible = false;
              this.showBanner(`${node.def.name.toUpperCase()} SHIELD DOWN! DESTROY THE NODE`);
            } else {
              this.showBanner(`PYLON DESTROYED (${3 - alive}/3)`);
            }
          }
        }
      }

      if (node.pos.distanceTo(point) <= radius + 2.4) {
        if (node.shielded) {
          this.showBanner('NODE SHIELDED — FOLLOW THE PURPLE CABLES TO ITS 3 PYLONS');
          hitDevice = true;
        } else {
          node.health -= damage;
          hitDevice = true;
          this.particles.emitBurst(node.pos.clone().add(new THREE.Vector3(0, 3.2, 0)), 18, 0xe879f9, 10, 0.5, 2, 1.1);
          this.sound.playHeavyChunkHit();
          if (node.health <= 0) {
            this.freeBlock(node.def.id);
          }
        }
      }
    }
    return hitDevice;
  }

  public advanceDialogue(): void {
    if (this.phase === 'intro_hale') {
      this.phase = 'intro_stare';
      this.phaseTimer = 1.6;
      this.activeDialogue = null;
      this.stealth.setForceLookTarget(this.player.position);
      this.callbacks.onShakeCamera(0.2);
    } else if (this.phase === 'intro_kai') {
      this.stealth.setForceLookTarget(null);
      this.activeDialogue = null;
      this.phase = 'active';
      this.callbacks.onCheckpointReached?.('mission5_part_a_intro');
      this.showBanner('FOLLOW THE PURPLE CABLES TO FREE EACH BLOCK');
    } else if (this.commsTimer > 0) {
      this.activeDialogue = null;
      this.commsTimer = 0;
    }
  }

  public isInputBlocked(): boolean {
    return this.phase !== 'active';
  }

  public isPlayerGrabbed(): boolean {
    return this.stealth.isGrabbed;
  }

  public getCameraOverride(): CutsceneCameraOverride | null {
    if (this.phase === 'intro_sweep' || this.phase === 'intro_hale') {
      const a = 0.55 + this.animTime * 0.1;
      return {
        enabled: true,
        position: new THREE.Vector3(
          LOWELL_CENTER_X + Math.sin(a) * 62,
          26,
          LOWELL_CENTER_Z + Math.cos(a) * 62,
        ),
        lookAt: new THREE.Vector3(LOWELL_CENTER_X, 6, LOWELL_CENTER_Z),
        fov: 54,
      };
    }
    if (this.phase === 'intro_stare' || this.phase === 'intro_kai') {
      return {
        enabled: true,
        position: new THREE.Vector3(-278, 3.6, 294),
        lookAt: new THREE.Vector3(-296, 1.8, 268),
        fov: 48,
      };
    }
    if (this.phase === 'ending_clocktower_reveal' || this.phase === 'ending_flood' || this.phase === 'to_be_continued') {
      return {
        enabled: true,
        position: new THREE.Vector3(LOWELL_CENTER_X + 16, 10, LOWELL_CENTER_Z + 38),
        lookAt: new THREE.Vector3(LOWELL_CENTER_X, LOWELL_CLOCKTOWER_TOP_Y + 0.8, LOWELL_CENTER_Z + 2),
        fov: 46,
      };
    }
    return null;
  }

  public getDomeMaxY(): number {
    return LOWELL_DOME_MAX_Y - 1.5;
  }

  public update(dt: number, cameraPos: THREE.Vector3): void {
    this.animTime += dt;
    if (this.statusBannerTimer > 0) {
      this.statusBannerTimer = Math.max(0, this.statusBannerTimer - dt);
      if (this.statusBannerTimer === 0) this.statusBannerText = null;
    }
    if (this.domeBumpCooldown > 0) {
      this.domeBumpCooldown = Math.max(0, this.domeBumpCooldown - dt);
    }

    // Pulse shimmering dome and active node crystals
    this.domeMat.opacity = 0.14 + Math.sin(this.animTime * 2.2) * 0.04;
    for (const node of this.nodes.values()) {
      if (node.freed) continue;
      node.crystal.rotation.y += dt * 1.4;
      node.crystal.position.y = 4.65 + Math.sin(this.animTime * 3.0) * 0.18;
      if (node.shielded) {
        node.shieldMesh.rotation.y -= dt * 0.65;
        node.shieldMat.opacity = 0.28 + Math.sin(this.animTime * 4.0) * 0.09;
      }
      for (const p of node.pylons) {
        if (!p.destroyed) {
          p.cableMat.opacity = 0.72 + Math.sin(this.animTime * 5.0 + p.pos.x) * 0.24;
        }
      }
    }

    // Update light waves
    for (let i = this.lightWaves.length - 1; i >= 0; i--) {
      const w = this.lightWaves[i];
      w.elapsed += dt;
      const t = Math.min(1, w.elapsed / w.duration);
      w.mesh.scale.setScalar(1 + t * 28);
      w.mat.opacity = Math.max(0, 0.72 * (1 - t));
      if (t >= 1) {
        this.root.remove(w.mesh);
        w.mat.dispose();
        this.lightWaves.splice(i, 1);
      }
    }

    // Update stealth civilians & vision cones
    const isCutscene = this.phase !== 'active';
    const isCrouching = false;
    this.lastStealth = this.stealth.update(dt, this.player.position, isCrouching, isCutscene, cameraPos);

    if (this.phase === 'active') {
      const spottedNow = this.lastStealth.alertLevel >= 100 || this.lastStealth.isGrabbed;
      if (spottedNow && !this.wasSpottedLastTick) {
        this.timesSpotted++;
      }
      this.wasSpottedLastTick = spottedNow;

      // Enforce purple dome ceiling
      if (this.player.position.y > LOWELL_DOME_MAX_Y - 1.5) {
        this.player.position.y = LOWELL_DOME_MAX_Y - 1.8;
        this.player.velocity.y = Math.min(-4.0, this.player.velocity.y);
        if (this.domeBumpCooldown <= 0) {
          this.domeBumpCooldown = 2.0;
          this.showBanner('PURPLE DOME — STAY BELOW THE ROOFTOPS');
        }
      }

      if (this.lastStealth.overwhelmed) {
        this.callbacks.onFail('OVERWHELMED — KAI TOOK CONTROL');
        return;
      }

    if (this.rumbleTimer > 0) {
      this.rumbleTimer = Math.max(0, this.rumbleTimer - dt);
      if (this.rumbleTimer === 0 && this.rumbleGain && this.rumbleCtx) {
        this.rumbleGain.gain.setTargetAtTime(0, this.rumbleCtx.currentTime, 0.25);
      }
    }
    if (this.passphrasePendingTimer > 0) {
      this.passphrasePendingTimer = Math.max(0, this.passphrasePendingTimer - dt);
      if (this.passphrasePendingTimer === 0) {
        if (!this.haleCompromised) {
          this.playRealHaleRumble(3.2);
          this.activeDialogue = {
            id: `m5a-pass-real-${Date.now()}`,
            speaker: 'HALE',
            speakerLabel: 'HALE',
            colorHex: '#4ade80',
            text: BALANCE.mission5Passphrase.realHaleReply,
            mode: 'comms',
          };
          this.commsTimer = 3.8;
        } else {
          this.passphraseExposed = true;
          this.falseMarkerActive = false;
          this.commsIconOverride = 'dark';
          this.activeDialogue = {
            id: `m5a-pass-fake-${Date.now()}`,
            speaker: 'KAI',
            speakerLabel: 'KAI',
            colorHex: '#a855f7',
            text: '...A— a bird? No. Fine. Enough of her voice.',
            mode: 'comms',
          };
          this.commsTimer = 4.2;
          if (!this.followedFalseDirection && !this.passphraseBonusTriggered) {
            this.passphraseBonusTriggered = true;
            this.passphraseReplyTimer = 3.2;
            this.callbacks.onPassphraseBonus?.();
          }
          this.showBanner('PASSPHRASE FAILED — KAI EXPOSED · FALSE ROUTES CLEARED', 3.6);
        }
      }
    }
    if (this.passphraseReplyTimer > 0) {
      this.passphraseReplyTimer = Math.max(0, this.passphraseReplyTimer - dt);
      if (this.passphraseReplyTimer === 0) {
        this.activeDialogue = {
          id: `m5a-pass-bonus-${Date.now()}`,
          speaker: 'KAI',
          speakerLabel: 'KAI',
          colorHex: '#a855f7',
          text: BALANCE.mission5Passphrase.bonusKaiLine,
          mode: 'comms',
        };
        this.commsTimer = 4.4;
      }
    }

    // Compromised Hale static countdown (10s silence)
      if (this.haleStaticTimer > 0) {
        this.haleStaticTimer = Math.max(0, this.haleStaticTimer - dt);
        if (this.haleStaticTimer === 0) {
          this.activateFalseMarker();
          this.pushCompromisedHaleLine(
            'Subject 07? Sorry, lost you there. The next node is this way. Go straight through the market.',
          );
        }
      }

      // Check if player walked into false marker crowd trap
      if (this.falseMarkerActive && this.falseMarkerPos && !this.triggeredTrustedTrap) {
        if (this.player.position.distanceTo(this.falseMarkerPos) < 6.5) {
          this.triggeredTrustedTrap = true;
          this.followedFalseDirection = true;
          this.falseMarkerActive = false;
          this.pushCompromisedHaleLine(
            "You trusted her. That's the first thing they built into you. Trust.",
          );
        }
      }

      // Comms auto-expire
      if (this.commsTimer > 0) {
        this.commsTimer = Math.max(0, this.commsTimer - dt);
        if (this.commsTimer === 0) {
          this.activeDialogue = null;
        }
      }

      // Kai whispers through crowds as player passes near entranced civilians
      this.whisperCooldown -= dt;
      if (
        !this.activeDialogue &&
        this.haleStaticTimer <= 0 &&
        this.whisperIdx < KAI_WHISPER_LINES.length &&
        this.whisperCooldown <= 0 &&
        this.lastStealth.passedEntrancedCount > 0
      ) {
        const line = KAI_WHISPER_LINES[this.whisperIdx++];
        this.activeDialogue = {
          id: `m5a-kai-whisper-${this.whisperIdx}`,
          speaker: 'KAI',
          speakerLabel: 'KAI',
          colorHex: '#a855f7',
          text: line,
          mode: 'comms',
        };
        this.commsTimer = 5.4;
        this.whisperCooldown = 14.0;
      }

      // Update floating objective beacon
      if (this.falseMarkerActive && this.falseMarkerPos) {
        this.activeMarkerMesh.visible = true;
        this.activeMarkerMesh.position.set(this.falseMarkerPos.x, 0.28, this.falseMarkerPos.z);
        this.activeMarkerMat.color.setHex(0xc084fc);
      } else {
        const nextNode = Array.from(this.nodes.values()).find((n) => !n.freed);
        if (nextNode) {
          this.activeMarkerMesh.visible = true;
          this.activeMarkerMesh.position.set(nextNode.pos.x, 0.28, nextNode.pos.z);
          this.activeMarkerMat.color.setHex(0xa855f7);
        } else {
          this.activeMarkerMesh.visible = false;
        }
      }
      this.activeMarkerMesh.scale.setScalar(1 + Math.sin(this.animTime * 4) * 0.12);
    } else if (this.phase === 'intro_sweep') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.phase = 'intro_hale';
        this.playRealHaleRumble(5.0);
        this.activeDialogue = {
          id: 'm5a-intro-hale',
          speaker: 'HALE',
          speakerLabel: 'HALE',
          colorHex: '#4ade80',
          text: "This is Kai. He's taken the whole district. Phonix, listen to me: none of these people chose this. If you hurt them, you're hurting hostages.",
          mode: 'cutscene',
        };
      }
    } else if (this.phase === 'intro_stare') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.phase = 'intro_kai';
        this.activeDialogue = {
          id: 'm5a-intro-kai',
          speaker: 'KAI',
          speakerLabel: 'KAI',
          colorHex: '#a855f7',
          text: 'You\'re not the hero, Phonix. You\'re the product launch.',
          mode: 'cutscene',
        };
      }
    } else if (this.phase === 'ending_hale_burst') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.phase = 'ending_freeze_kai';
        this.phaseTimer = 3.8;
        this.stealth.setForceLookTarget(this.player.position);
        this.activeDialogue = {
          id: 'm5a-end-kai',
          speaker: 'KAI',
          speakerLabel: 'KAI',
          colorHex: '#a855f7',
          text: 'Enough. Let\'s talk somewhere quieter.',
          mode: 'cutscene',
        };
      }
    } else if (this.phase === 'ending_freeze_kai') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.phase = 'ending_clocktower_reveal';
        this.phaseTimer = 3.2;
        this.activeDialogue = null;
        this.kaiFigure.visible = true;
      }
    } else if (this.phase === 'ending_clocktower_reveal') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.phase = 'ending_flood';
        this.phaseTimer = 2.0;
        this.callbacks.onShakeCamera(0.7);
      }
    } else if (this.phase === 'ending_flood') {
      this.phaseTimer -= dt;
      this.purpleFloodOpacity = Math.min(1, this.purpleFloodOpacity + dt * 0.72);
      if (this.phaseTimer <= 0 && !this.handedOffToPartB) {
        this.purpleFloodOpacity = 1;
        if (this.callbacks.onHandOffToPartB) {
          this.handedOffToPartB = true;
          this.callbacks.onHandOffToPartB({
            timesSpotted: this.timesSpotted,
            blocksFreed: this.freedCount,
          });
        } else {
          this.phase = 'to_be_continued';
        }
      }
    }
  }

  public getTelemetry(): MissionTelemetry {
    const remaining = Array.from(this.nodes.values()).filter((n) => !n.freed);
    const targetNode = remaining[0];
    const objectivePos =
      this.falseMarkerActive && this.falseMarkerPos
        ? this.falseMarkerPos
        : targetNode?.pos ?? new THREE.Vector3(LOWELL_CENTER_X, 0, LOWELL_CENTER_Z);
    const dist = Math.round(this.player.position.distanceTo(objectivePos));

    const objective: MissionObjectiveState = {
      title: `Free the Lowell District (${this.freedCount}/4 blocks)`,
      detail: this.falseMarkerActive
        ? 'HALE MARKER: Go this way — or follow the purple cables'
        : targetNode
          ? `${targetNode.def.name} · Destroy 3 pylons then the relay node`
          : 'Clocktower Square reached',
      targetPos: { x: objectivePos.x, y: objectivePos.y, z: objectivePos.z },
      distanceMeters: dist,
    };

    const contextual =
      this.lastStealth?.isGrabbed
        ? 'TAP E TO BREAK FREE'
        : this.lastStealth?.holdingDistractionLabel ?? this.lastStealth?.nearDistractionLabel ?? null;

    return {
      mode: 'mission5_part_a',
      cutsceneActive: this.phase !== 'active',
      activeDialogue: this.activeDialogue,
      objective,
      interactionPrompt: contextual,
      holdInteractProgress: this.lastStealth?.isGrabbed
        ? { label: 'Pull Free (Tap E)', progress: this.lastStealth.grabProgress }
        : null,
      guardsNeutralized: this.freedCount,
      totalGuards: 4,
      doorsBreached: 0,
      elapsedSeconds: this.animTime,
      partAComplete: this.phase === 'to_be_continued',
      missionComplete: false,
      hasKeycard: false,
      flightEnabled: true,
      slowMoActive: false,
      timeFrozen: false,
      yellowTintStrength: 0,
      shardDamageFlash: 0,
      rebirthUnlocked: true,
      rebirthUsed: false,
      rebirthNotice: false,
      gameOver: false,
      fadeOutAlpha: this.purpleFloodOpacity,
      partLabel: 'MISSION 5 · HOLLOW CITY (PART A)',
      altitudeMeters: Math.round(Math.max(0, this.player.position.y)),
      flightLockedReason: null,
      alertLevel: this.lastStealth?.alertLevel ?? 0,
      isGrabbed: this.lastStealth?.isGrabbed ?? false,
      grabProgress: this.lastStealth?.grabProgress ?? 0,
      commsStaticActive: this.haleStaticTimer > 0,
      commsIconOverride: this.commsIconOverride,
      passphrasePromptActive:
        this.phase === 'active' &&
        this.haleStaticTimer <= 0 &&
        !this.passphraseExposed &&
        this.passphrasePendingTimer <= 0,
      statusBanner: this.statusBannerText,
      freedSpeechBubble: this.lastStealth?.freedSpeechBubble ?? null,
      distractionPrompt: contextual,
      purpleFloodOpacity: this.purpleFloodOpacity,
      toBeContinued: this.phase === 'to_be_continued',
      toBeContinuedTitle: this.phase === 'to_be_continued' ? 'TO BE CONTINUED' : null,
      toBeContinuedSubtitle:
        this.phase === 'to_be_continued'
          ? 'MISSION 5 · HOLLOW CITY — PART B'
          : null,
    };
  }

  public dispose(): void {
    this.stealth.dispose();
    if (this.rumbleCtx) {
      this.rumbleCtx.close().catch(() => {});
      this.rumbleCtx = null;
      this.rumbleGain = null;
    }
    for (const w of this.lightWaves) {
      this.root.remove(w.mesh);
      w.mat.dispose();
    }
    this.lightWaves.length = 0;
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
    this.geos.length = 0;
    this.mats.length = 0;
    this.root.parent?.remove(this.root);
  }
}
