import * as THREE from 'three';
import { BeatMusicEngine } from '../audio/BeatMusicEngine';
import { SoundEffects } from '../audio/SoundEffects';
import { CutsceneCameraOverride } from '../camera/ThirdPersonCamera';
import { CollisionWorld } from '../physics/CollisionWorld';
import { PlayerController } from '../player/PlayerController';
import { DialogueLineState, MissionObjectiveState, MissionTelemetry } from '../types';
import { ParticleEffects } from '../vfx/ParticleEffects';
import { DynamicObjectManager } from '../world/DynamicObjectManager';
import { getForeshadowLevel } from './BossOrderSystem';
import { getMission3Foreshadow } from './BossReactionsContent';
import {
  MISSION3_PARTA_DRAKE_TAUNTS,
  MISSION3_PARTA_ENDING_LINES,
  MISSION3_PARTA_INTRO_LINES,
} from './DialogueData';
import {
  DialogueAudioAdapter,
  DialogueScriptLine,
  toDialogueLineState,
} from './DialogueTypes';
import {
  ARENA_CENTER_X,
  ARENA_CENTER_Z,
  ARENA_EXT_CENTER_X,
  ARENA_EXT_CENTER_Z,
  ARENA_WORLD_BOUNDS,
  ArenaLayout,
  buildMeridianArena,
} from './MeridianArenaBuilder';
import { StoryCheckpointId } from './StorySave';
import { VisibleSoundSystem } from './VisibleSoundSystem';

export type Mission3PartAPhase =
  | 'intro_cutscene'
  | 'active'
  | 'ending_cutscene'
  | 'ending_explode'
  | 'complete';

export interface Mission3PartACallbacks {
  onShakeCamera: (amount: number) => void;
  onDamagePlayer: (amount: number, knockbackVel?: THREE.Vector3) => void;
  onCheckpointReached?: (checkpoint: StoryCheckpointId) => void;
  onCompletePartA?: (stats: {
    elapsedSeconds: number;
    civiliansSaved: number;
    civiliansHurt: number;
  }) => void;
}

const _m = new THREE.Matrix4();
const _v = new THREE.Vector3();
const _redColor = new THREE.Color(0xef4444);

export class Mission3PartAController {
  public readonly root = new THREE.Group();
  public readonly soundSystem = new VisibleSoundSystem();
  public readonly beatMusic: BeatMusicEngine;
  public readonly layout: ArenaLayout;

  private readonly sound: SoundEffects;
  private readonly collisionWorld: CollisionWorld;
  private readonly dynamicObjects: DynamicObjectManager;
  private readonly particles: ParticleEffects;
  private readonly callbacks: Mission3PartACallbacks;

  private phase: Mission3PartAPhase = 'intro_cutscene';
  private dialogueIdx = 0;
  private activeDialogue: DialogueLineState | null = null;
  private commsLine: DialogueLineState | null = null;
  private commsTimer = 0;
  private dialogueAudio: DialogueAudioAdapter | null = null;

  private elapsedSec = 0;
  private endingTimer = 0;
  private fadeOutAlpha = 0;
  private toBeContinued = false;

  private crowdPanic = false;
  private barriersDown = false;
  private barriersClosed = true;
  private drakeShieldFlicker = 0;
  private drakeTauntTimer = 10.5;
  private drakeTauntIdx = 0;

  private civiliansEvacuated = 0;
  private readonly civiliansTotal = 200;
  private civiliansHurt = 0;
  private missionScore = 10000;

  private alertBanner: string | null = null;
  private alertTimer = 0;
  private civHurtCooldown = 0;
  private eqDrawTimer = 0;
  private lastPropCheck = new Map<string, number>();

  private activeCalmGroupIdx = -1;
  private lastPrompt: string | null = null;
  private lastHoldProgress: { label: string; progress: number } | null = null;

  // Foreshadowing: power outage, emergency lights, under-stage service shaft
  private foreshadowOverrideLevel: 1 | 2 | 3 | 4 | null = null;
  private foreshadowTriggered = false;
  private arenaPowerOutage = false;
  private outageTimer = 0;
  private haleFollowupTimer = 0;
  private foreshadowText: string | null = null;
  private foreshadowTextTimer = 0;
  private shaftShadowMesh: THREE.Mesh | null = null;
  private shaftScratchGroup: THREE.Group | null = null;
  private emergencyLightMeshes: THREE.Mesh[] = [];
  private shaftPos = new THREE.Vector3();
  private extraGeos: THREE.BufferGeometry[] = [];
  private extraMats: THREE.Material[] = [];

  constructor(
    scene: THREE.Scene,
    sound: SoundEffects,
    collisionWorld: CollisionWorld,
    dynamicObjects: DynamicObjectManager,
    particles: ParticleEffects,
    callbacks: Mission3PartACallbacks,
  ) {
    this.sound = sound;
    this.collisionWorld = collisionWorld;
    this.dynamicObjects = dynamicObjects;
    this.particles = particles;
    this.callbacks = callbacks;

    this.beatMusic = new BeatMusicEngine(sound, 120);
    this.layout = buildMeridianArena(collisionWorld, dynamicObjects, this.soundSystem);
    this.buildForeshadowProps();
    this.root.add(this.layout.root, this.soundSystem.root);
    scene.add(this.root);

    this.beatMusic.onBeat((beatIndex, isDownbeat) => {
      if (this.phase !== 'active') return;
      this.onBeatFired(beatIndex, isDownbeat);
    });
  }

  private buildForeshadowProps(): void {
    const sx = this.layout.stagePos.x;
    const sz = this.layout.stagePos.z + 7.9;
    this.shaftPos.set(sx, 1.3, sz);

    const shaftGroup = new THREE.Group();
    shaftGroup.position.set(sx, 0, sz);

    const recessGeo = new THREE.BoxGeometry(5.6, 2.3, 0.8);
    const recessMat = new THREE.MeshBasicMaterial({ color: 0x020617 });
    const recess = new THREE.Mesh(recessGeo, recessMat);
    recess.position.set(0, 1.2, -0.1);
    shaftGroup.add(recess);
    this.extraGeos.push(recessGeo);
    this.extraMats.push(recessMat);

    const barGeo = new THREE.BoxGeometry(0.12, 2.2, 0.12);
    const barMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.35 });
    for (let i = -2.4; i <= 2.41; i += 0.6) {
      const bar = new THREE.Mesh(barGeo, barMat);
      bar.position.set(i, 1.2, 0.32);
      shaftGroup.add(bar);
    }
    this.extraGeos.push(barGeo);
    this.extraMats.push(barMat);

    // KILLA hazard tape strips across the grate
    const tapeGeo = new THREE.BoxGeometry(6.1, 0.18, 0.08);
    const tapeMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const tape1 = new THREE.Mesh(tapeGeo, tapeMat);
    tape1.position.set(0, 1.75, 0.44);
    tape1.rotation.z = 0.08;
    const tape2 = new THREE.Mesh(tapeGeo, tapeMat);
    tape2.position.set(0, 0.75, 0.44);
    tape2.rotation.z = -0.1;
    shaftGroup.add(tape1, tape2);
    this.extraGeos.push(tapeGeo);
    this.extraMats.push(tapeMat);

    // Moving dark shadow silhouette behind grate
    const shGeo = new THREE.BoxGeometry(1.15, 1.85, 0.25);
    const shMat = new THREE.MeshBasicMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.85,
    });
    this.shaftShadowMesh = new THREE.Mesh(shGeo, shMat);
    this.shaftShadowMesh.position.set(-1.6, 1.15, 0.06);
    shaftGroup.add(this.shaftShadowMesh);
    this.extraGeos.push(shGeo);
    this.extraMats.push(shMat);

    // Scratch marks revealed with Heat Sight (V)
    this.shaftScratchGroup = new THREE.Group();
    const scGeo = new THREE.BoxGeometry(0.06, 0.68, 0.04);
    const scMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.0 });
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(scGeo, scMat);
      m.position.set(-0.45 + i * 0.28, 1.12, 0.41);
      m.rotation.z = 0.24;
      this.shaftScratchGroup.add(m);
    }
    this.shaftScratchGroup.userData.mat = scMat;
    shaftGroup.add(this.shaftScratchGroup);
    this.extraGeos.push(scGeo);
    this.extraMats.push(scMat);

    this.layout.interiorGroup.add(shaftGroup);

    // Emergency guide strips above each amplifier tower / exit (no extra PointLights)
    const emGeo = new THREE.BoxGeometry(2.8, 0.22, 0.22);
    const emMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    this.extraGeos.push(emGeo);
    this.extraMats.push(emMat);
    for (const t of this.layout.towers) {
      const strip = new THREE.Mesh(emGeo, emMat);
      strip.position.set(t.position.x, 10.6, t.position.z);
      strip.visible = false;
      this.layout.interiorGroup.add(strip);
      this.emergencyLightMeshes.push(strip);
    }
  }

  public setForeshadowOverrideLevel(level: 1 | 2 | 3 | 4 | null): void {
    this.foreshadowOverrideLevel = level;
  }

  private getEffectiveForeshadowLevel(): 1 | 2 | 3 | 4 {
    return this.foreshadowOverrideLevel ?? getForeshadowLevel();
  }

  public triggerForeshadowScene(overrideLevel?: 1 | 2 | 3 | 4): void {
    const level = overrideLevel ?? this.getEffectiveForeshadowLevel();
    const cfg = getMission3Foreshadow(level);
    this.foreshadowTriggered = true;
    this.arenaPowerOutage = true;
    this.outageTimer = 6.5;

    // Dim arena lighting temporarily (no extra PointLights added)
    this.layout.interiorGroup.traverse((o) => {
      if (o instanceof THREE.HemisphereLight) {
        if (o.userData.baseIntensity === undefined) o.userData.baseIntensity = o.intensity;
        o.intensity = o.userData.baseIntensity * 0.28;
      } else if (o instanceof THREE.DirectionalLight) {
        if (o.userData.baseIntensity === undefined) o.userData.baseIntensity = o.intensity;
        o.intensity = o.userData.baseIntensity * 0.22;
      }
    });

    if (cfg.emergencyLights) {
      this.emergencyLightMeshes.forEach((m, i) => {
        m.visible = !this.layout.towers[i]?.destroyed;
      });
    }

    if (cfg.genesisLine) {
      this.commsLine = {
        id: 'm3-foreshadow-genesis',
        speaker: 'GENESIS',
        speakerLabel: 'GENESIS (PA)',
        colorHex: '#e2e8f0',
        text: 'Assistance provided, Subject 07.',
        mode: 'comms',
      };
      this.commsTimer = 3.2;
      this.haleFollowupTimer = 2.6;
      this.showAlert('ARENA POWER LOST · EMERGENCY LIGHTS ACTIVE', 3.4);
    } else {
      this.showAlert('ARENA POWER FLICKERED', 2.8);
    }
  }

  public setDialogueAudioAdapter(adapter: DialogueAudioAdapter | null): void {
    this.dialogueAudio = adapter;
  }

  public isInputBlocked(): boolean {
    return (
      this.phase === 'intro_cutscene' ||
      this.phase === 'ending_cutscene' ||
      this.phase === 'ending_explode' ||
      this.phase === 'complete'
    );
  }

  public start(player: PlayerController, checkpoint?: StoryCheckpointId): void {
    this.collisionWorld.setTerrainHeightFn(() => 0);
    this.dynamicObjects.setWorldBounds(ARENA_WORLD_BOUNDS);
    player.setWorldBounds(ARENA_WORLD_BOUNDS);
    player.setMaxFlightAltitude(27);
    player.teleportTo(ARENA_CENTER_X, 0.05, ARENA_CENTER_Z + 18, Math.PI);

    this.elapsedSec = 0;
    this.fadeOutAlpha = 0;
    this.toBeContinued = false;
    this.civiliansHurt = 0;
    this.missionScore = 10000;
    this.alertBanner = null;
    this.alertTimer = 0;

    // Support jumping directly to mid-mission tower checkpoints
    let preDestroyed = 0;
    if (checkpoint === 'mission3_part_a_t1') preDestroyed = 1;
    else if (checkpoint === 'mission3_part_a_t2') preDestroyed = 2;
    else if (checkpoint === 'mission3_part_a_t3') preDestroyed = 3;
    else if (checkpoint === 'mission3_part_a_t4') preDestroyed = 4;

    if (preDestroyed > 0) {
      this.phase = 'active';
      this.layout.exteriorGroup.visible = false;
      this.layout.interiorGroup.visible = true;
      this.crowdPanic = true;
      this.barriersDown = true;
      for (let i = 0; i < this.layout.towers.length; i++) {
        if (i < preDestroyed) {
          this.destroyTowerImmediate(i);
        } else {
          this.activateExitBarrier(i);
        }
      }
      // Adjust civilians slightly so resumed checkpoint feels consistent
      const groupsToMark = Math.min(this.layout.civGroups.length, preDestroyed * 2);
      for (let g = 0; g < groupsToMark; g++) {
        this.layout.civGroups[g].state = 'evacuated';
        for (const m of this.layout.civGroups[g].members) {
          m.escaped = true;
        }
        this.civiliansEvacuated += this.layout.civGroups[g].count;
      }
      this.updateCivilianInstances(0, true);
      player.setCutsceneLock(false, false);
      this.beatMusic.start();
    } else {
      this.phase = 'intro_cutscene';
      this.dialogueIdx = 0;
      this.crowdPanic = false;
      this.barriersDown = false;
      this.barriersClosed = true;
      this.layout.exteriorGroup.visible = true;
      this.layout.interiorGroup.visible = false;
      player.setCutsceneLock(true, true);
      this.showScriptLine(MISSION3_PARTA_INTRO_LINES[0]);
      this.callbacks.onCheckpointReached?.('mission3_part_a_intro');
    }
  }

  private showScriptLine(line: DialogueScriptLine): void {
    const state = toDialogueLineState(line);
    this.activeDialogue = state;
    this.dialogueAudio?.playLine(state);

    if (line.eventId === 'drake_arena_exterior') {
      this.layout.exteriorGroup.visible = true;
      this.layout.interiorGroup.visible = false;
    } else if (line.eventId === 'drake_arena_interior') {
      this.layout.exteriorGroup.visible = false;
      this.layout.interiorGroup.visible = true;
    } else if (line.eventId === 'drake_mic_blast') {
      this.layout.exteriorGroup.visible = false;
      this.layout.interiorGroup.visible = true;
      this.crowdPanic = true;
      this.barriersDown = true;
      this.soundSystem.spawnWave({
        origin: new THREE.Vector3(
          this.layout.drakeGroup.position.x,
          this.layout.drakeGroup.position.y + 1.6,
          this.layout.drakeGroup.position.z + 1.2,
        ),
        kind: 'ring',
        maxRadius: 60,
        speed: 44,
        damage: 0,
        knockback: 0,
        damagesPlayer: false,
        colorHex: 0xe0f2fe,
      });
      for (let i = 0; i < this.layout.towers.length; i++) {
        this.activateExitBarrier(i);
      }
      this.sound.playDrakeRumble();
      this.callbacks.onShakeCamera(0.45);
    } else if (line.eventId === 'drake_ending_explode') {
      this.soundSystem.spawnWave({
        origin: new THREE.Vector3(
          this.layout.drakeGroup.position.x,
          this.layout.drakeGroup.position.y + 1.4,
          this.layout.drakeGroup.position.z,
        ),
        kind: 'shell',
        maxRadius: 72,
        speed: 36,
        damage: 0,
        knockback: 0,
        damagesPlayer: false,
        colorHex: 0xbae6fd,
      });
      this.layout.drakeShieldMat.opacity = 0;
      this.sound.playGlassCascadeShatter();
      this.callbacks.onShakeCamera(0.8);
    }
  }

  public advanceDialogue(player: PlayerController): void {
    if (this.phase === 'intro_cutscene') {
      this.dialogueIdx++;
      if (this.dialogueIdx < MISSION3_PARTA_INTRO_LINES.length) {
        this.showScriptLine(MISSION3_PARTA_INTRO_LINES[this.dialogueIdx]);
      } else {
        this.activeDialogue = null;
        this.dialogueAudio?.stopLine();
        this.phase = 'active';
        player.setCutsceneLock(false, false);
        this.beatMusic.start();
        this.showAlert('DESTROY AMPLIFIER TOWERS · EVACUATE CIVILIANS', 3.4);
      }
    } else if (this.phase === 'ending_cutscene') {
      this.dialogueIdx++;
      if (this.dialogueIdx < MISSION3_PARTA_ENDING_LINES.length) {
        this.showScriptLine(MISSION3_PARTA_ENDING_LINES[this.dialogueIdx]);
      } else {
        this.activeDialogue = null;
        this.dialogueAudio?.stopLine();
        this.phase = 'ending_explode';
        this.endingTimer = 0;
      }
    }
  }

  private activateExitBarrier(index: number): void {
    const t = this.layout.towers[index];
    if (!t || t.destroyed) return;
    t.barrierMesh.visible = true;
    this.collisionWorld.addBox({
      id: t.barrierColliderId,
      minX: t.exitPosition.x - 5.5,
      maxX: t.exitPosition.x + 5.5,
      minY: 0,
      maxY: 8.2,
      minZ: t.exitPosition.z - 5.5,
      maxZ: t.exitPosition.z + 5.5,
      tag: 'arena_barrier',
    });
  }

  private destroyTowerImmediate(index: number): void {
    const t = this.layout.towers[index];
    if (!t || t.destroyed) return;
    t.destroyed = true;
    t.health = 0;
    t.coreMat.emissiveIntensity = 0.05;
    t.coreMat.color.setHex(0x1e293b);
    t.ringMat.color.setHex(0x334155);
    t.group.rotation.z = (index % 2 === 0 ? 1 : -1) * 0.09;
    t.barrierMesh.visible = false;
    this.collisionWorld.removeBox(t.barrierColliderId);
  }

  private showAlert(text: string, durationSec: number): void {
    this.alertBanner = text;
    this.alertTimer = durationSec;
  }

  private onBeatFired(beatIndex: number, isDownbeat: boolean): void {
    const aliveTowers = this.getAliveTowerCount();
    const powerScale = 0.52 + (aliveTowers / 4) * 0.48;

    // Drake blasts sound waves on every downbeat (every 4 beats) or every 2 beats if healthy
    if (isDownbeat || (aliveTowers >= 3 && beatIndex % 2 === 0)) {
      this.soundSystem.spawnWave({
        origin: new THREE.Vector3(
          this.layout.drakeGroup.position.x,
          this.layout.drakeGroup.position.y + 1.5,
          this.layout.drakeGroup.position.z + 1.2,
        ),
        kind: isDownbeat ? 'shell' : 'ring',
        maxRadius: 56,
        speed: isDownbeat ? 22 + aliveTowers * 2.5 : 28,
        damage: Math.round((isDownbeat ? 13 : 9) * powerScale),
        knockback: (isDownbeat ? 15 : 10) * powerScale,
        colorHex: 0xbae6fd,
        thickness: 2.3,
        yHeight: 1.6,
      });
    }

    // Active Amplifier Towers pulse sound rings on alternating beats
    for (let i = 0; i < this.layout.towers.length; i++) {
      const t = this.layout.towers[i];
      if (t.destroyed) continue;
      if (beatIndex % 4 === i) {
        this.soundSystem.spawnWave({
          origin: new THREE.Vector3(t.position.x, 1.8, t.position.z),
          kind: 'ring',
          maxRadius: 26,
          speed: 22,
          damage: 8,
          knockback: 11,
          colorHex: 0x7dd3fc,
          thickness: 1.9,
          sourceId: t.id,
          yHeight: 1.5,
        });
      }
    }
  }

  public getAliveTowerCount(): number {
    let n = 0;
    for (const t of this.layout.towers) {
      if (!t.destroyed) n++;
    }
    return n;
  }

  private damageTower(index: number, damage: number): void {
    const t = this.layout.towers[index];
    if (!t || t.destroyed || this.phase !== 'active') return;
    t.health = Math.max(0, t.health - damage);
    t.flashTimer = 0.16;
    this.particles.emitBurst(
      new THREE.Vector3(t.position.x, 4.2, t.position.z),
      14,
      0x7dd3fc,
      8.5,
      0.45,
      7.0,
      2.0,
    );

    if (t.health <= 0) {
      this.destroyTowerImmediate(index);
      this.particles.emitBurst(
        new THREE.Vector3(t.position.x, 6.0, t.position.z),
        42,
        0xe0f2fe,
        14.0,
        0.75,
        8.5,
        4.0,
      );
      this.sound.playGlassCascadeShatter();
      this.callbacks.onShakeCamera(0.65);
      this.drakeShieldFlicker = 1.4;
      this.showAlert('DRAKE WEAKENED', 3.4);

      const destroyedCount = 4 - this.getAliveTowerCount();
      this.beatMusic.setIntensity(0.45 + ((4 - destroyedCount) / 4) * 0.55);
      const cpMap: Record<number, StoryCheckpointId> = {
        1: 'mission3_part_a_t1',
        2: 'mission3_part_a_t2',
        3: 'mission3_part_a_t3',
        4: 'mission3_part_a_t4',
      };
      const cp = cpMap[destroyedCount];
      if (cp) this.callbacks.onCheckpointReached?.(cp);

      if (destroyedCount === 2 && !this.foreshadowTriggered) {
        this.triggerForeshadowScene();
      }
    }
  }

  public handlePlayerImpact(pos: THREE.Vector3, radius: number, damage: number): boolean {
    if (this.phase !== 'active') return false;
    let hitSomething = false;

    // 1. Deflect off Drake's shimmering shield (invulnerable in Part A)
    const dDist = pos.distanceTo(this.layout.drakeGroup.position);
    if (dDist < radius + 3.2) {
      this.drakeShieldFlicker = 0.7;
      this.particles.emitBurst(pos, 10, 0xbae6fd, 7.0, 0.35, 3.0, 1.5);
      this.sound.playShardHit();
      hitSomething = true;
    }

    // 2. Damage Amplifier Towers
    for (let i = 0; i < this.layout.towers.length; i++) {
      const t = this.layout.towers[i];
      if (t.destroyed) continue;
      const dx = pos.x - t.position.x;
      const dz = pos.z - t.position.z;
      if (dx * dx + dz * dz < (radius + 3.4) * (radius + 3.4) && pos.y < 12) {
        this.damageTower(i, damage);
        hitSomething = true;
      }
    }

    // 3. Check accidental injury to huddled/evacuating civilians
    if (damage > 10 && this.civHurtCooldown <= 0) {
      for (const g of this.layout.civGroups) {
        if (g.state === 'evacuated') continue;
        if (pos.distanceTo(g.anchorPos) < radius + 3.0) {
          this.injureCivilianNear(pos, radius + 2.5);
          break;
        }
      }
    }

    return hitSomething;
  }

  private injureCivilianNear(pos: THREE.Vector3, radius: number): void {
    if (this.civHurtCooldown > 0) return;
    let injured = false;
    for (const g of this.layout.civGroups) {
      if (g.state === 'evacuated') continue;
      for (const m of g.members) {
        if (m.escaped || m.hurt) continue;
        if (m.pos.distanceTo(pos) <= radius) {
          m.hurt = true;
          injured = true;
          break;
        }
      }
      if (injured) break;
    }
    if (injured) {
      this.civHurtCooldown = 1.25;
      this.civiliansHurt++;
      this.missionScore = Math.max(0, this.missionScore - 350);
      this.showAlert('Civilian hurt', 2.4);
    }
  }

  private checkThrownProps(): void {
    const props = this.dynamicObjects.getProps();
    const now = this.elapsedSec;
    for (let p = 0; p < props.length; p++) {
      const prop = props[p];
      if (!prop.id.startsWith('m3a-tk-prop-')) continue;
      if (prop.isHeld) continue;
      const speedSq = prop.velocity.lengthSq();
      if (speedSq < 36) continue; // Only fast thrown impacts count
      const lastHit = this.lastPropCheck.get(prop.id) ?? -10;
      if (now - lastHit < 0.45) continue;

      const pp = prop.mesh.position;
      for (let i = 0; i < this.layout.towers.length; i++) {
        const t = this.layout.towers[i];
        if (t.destroyed) continue;
        const dx = pp.x - t.position.x;
        const dz = pp.z - t.position.z;
        if (dx * dx + dz * dz < 4.4 * 4.4 && pp.y < 11) {
          this.lastPropCheck.set(prop.id, now);
          this.damageTower(i, 95);
          prop.velocity.multiplyScalar(-0.35);
          break;
        }
      }

      if (this.civHurtCooldown <= 0) {
        this.injureCivilianNear(pp, 3.2);
      }
    }
  }

  private drawEqualizer(pulse: number): void {
    const ctx = this.layout.eqCtx;
    const w = this.layout.eqCanvas.width;
    const h = this.layout.eqCanvas.height;
    ctx.fillStyle = '#041226';
    ctx.fillRect(0, 0, w, h);

    const bars = 24;
    const bw = (w - 32) / bars;
    for (let i = 0; i < bars; i++) {
      const wave = Math.sin(this.elapsedSec * 7.5 + i * 0.52) * 0.5 + 0.5;
      const barH = (22 + wave * (h - 56)) * (0.45 + pulse * 0.65);
      const x = 16 + i * bw;
      const grad = ctx.createLinearGradient(0, h, 0, h - barH);
      grad.addColorStop(0, '#0284c7');
      grad.addColorStop(0.65, '#38bdf8');
      grad.addColorStop(1, '#e0f2fe');
      ctx.fillStyle = grad;
      ctx.fillRect(x + 2, h - barH, bw - 4, barH);
    }
    this.layout.eqTex.needsUpdate = true;
  }

  private updateCivilianInstances(dt: number, forceWrite = false): void {
    let idx = 0;
    let dirty = forceWrite;
    for (const g of this.layout.civGroups) {
      const exitPos = this.layout.towers[g.exitIndex].exitPosition;
      let escapedInGroup = 0;
      for (let m = 0; m < g.members.length; m++) {
        const mem = g.members[m];
        if (mem.escaped) {
          escapedInGroup++;
          _m.makeScale(0, 0, 0);
          this.layout.civBodyInst.setMatrixAt(idx, _m);
          this.layout.civHeadInst.setMatrixAt(idx, _m);
          idx++;
          continue;
        }
        if (g.state === 'evacuating') {
          _v.subVectors(exitPos, mem.pos);
          _v.y = 0;
          const dist = _v.length();
          if (dist < 2.8) {
            mem.escaped = true;
            escapedInGroup++;
            this.civiliansEvacuated = Math.min(this.civiliansTotal, this.civiliansEvacuated + 1);
            this.missionScore += 25;
            dirty = true;
            _m.makeScale(0, 0, 0);
            this.layout.civBodyInst.setMatrixAt(idx, _m);
            this.layout.civHeadInst.setMatrixAt(idx, _m);
            idx++;
            continue;
          }
          _v.divideScalar(dist);
          mem.pos.addScaledVector(_v, mem.speed * dt);
          const hop = Math.abs(Math.sin(this.elapsedSec * 12 + mem.phase)) * 0.14;
          _m.makeTranslation(mem.pos.x, 0.55 + hop, mem.pos.z);
          this.layout.civBodyInst.setMatrixAt(idx, _m);
          _m.makeTranslation(mem.pos.x, 1.18 + hop, mem.pos.z);
          this.layout.civHeadInst.setMatrixAt(idx, _m);
          dirty = true;
        } else {
          const shiver = this.crowdPanic
            ? Math.sin(this.elapsedSec * 18 + mem.phase) * 0.04
            : 0;
          const crouch = this.crowdPanic ? -0.18 : 0;
          _m.makeTranslation(mem.pos.x + shiver, 0.55 + crouch, mem.pos.z);
          this.layout.civBodyInst.setMatrixAt(idx, _m);
          _m.makeTranslation(mem.pos.x + shiver, 1.18 + crouch, mem.pos.z);
          this.layout.civHeadInst.setMatrixAt(idx, _m);
          dirty = true;
        }
        this.layout.civBodyInst.setColorAt(idx, mem.hurt ? _redColor : mem.color);
        idx++;
      }
      if (g.state === 'evacuating' && escapedInGroup >= g.members.length) {
        g.state = 'evacuated';
      }
    }
    if (dirty) {
      this.layout.civBodyInst.instanceMatrix.needsUpdate = true;
      this.layout.civHeadInst.instanceMatrix.needsUpdate = true;
      if (this.layout.civBodyInst.instanceColor) {
        this.layout.civBodyInst.instanceColor.needsUpdate = true;
      }
    }
  }

  public update(
    dt: number,
    player: PlayerController,
    interactHeld: boolean,
    heatSightActive = false,
  ): CutsceneCameraOverride | null {
    this.elapsedSec += dt;
    this.beatMusic.update(dt);
    if (this.alertTimer > 0) {
      this.alertTimer = Math.max(0, this.alertTimer - dt);
      if (this.alertTimer === 0) this.alertBanner = null;
    }
    if (this.civHurtCooldown > 0) this.civHurtCooldown = Math.max(0, this.civHurtCooldown - dt);
    if (this.commsTimer > 0) {
      this.commsTimer = Math.max(0, this.commsTimer - dt);
      if (this.commsTimer === 0) this.commsLine = null;
    }
    if (this.haleFollowupTimer > 0) {
      this.haleFollowupTimer = Math.max(0, this.haleFollowupTimer - dt);
      if (this.haleFollowupTimer === 0) {
        this.commsLine = {
          id: 'm3-foreshadow-hale',
          speaker: 'HALE',
          speakerLabel: 'HALE (COMMS)',
          colorHex: '#4ade80',
          text: "...I didn't do that.",
          mode: 'comms',
        };
        this.commsTimer = 3.2;
      }
    }
    if (this.outageTimer > 0) {
      this.outageTimer = Math.max(0, this.outageTimer - dt);
      if (this.outageTimer === 0) {
        this.arenaPowerOutage = false;
        this.layout.interiorGroup.traverse((o) => {
          if (o instanceof THREE.HemisphereLight && o.userData.baseIntensity !== undefined) {
            o.intensity = o.userData.baseIntensity;
          } else if (o instanceof THREE.DirectionalLight && o.userData.baseIntensity !== undefined) {
            o.intensity = o.userData.baseIntensity;
          }
        });
        this.emergencyLightMeshes.forEach((m) => {
          m.visible = false;
        });
      }
    }
    if (this.foreshadowTextTimer > 0) {
      this.foreshadowTextTimer = Math.max(0, this.foreshadowTextTimer - dt);
      if (this.foreshadowTextTimer === 0) this.foreshadowText = null;
    }

    // Animate moving shadow & Heat Sight scratch marks behind under-stage grate
    const fCfg = getMission3Foreshadow(this.getEffectiveForeshadowLevel());
    if (this.shaftShadowMesh) {
      this.shaftShadowMesh.visible = fCfg.movingShadow || this.foreshadowTriggered;
      this.shaftShadowMesh.position.x = Math.sin(this.elapsedSec * 0.65) * 1.9;
    }
    if (this.shaftScratchGroup) {
      const mat = this.shaftScratchGroup.userData.mat as THREE.MeshBasicMaterial | undefined;
      const distToShaft = player.position.distanceTo(this.shaftPos);
      const showScratches = heatSightActive && distToShaft < 18;
      if (mat) {
        mat.opacity = showScratches ? (fCfg.scratchHighlight ? 0.95 : 0.65) : 0.0;
      }
      if (showScratches) {
        this.foreshadowText = 'Only fresh scratch marks appear behind the grate.';
        this.foreshadowTextTimer = 0.5;
      }
    }

    const pulse = this.beatMusic.getBeatPulse();

    // Animate exterior news drones
    if (this.layout.exteriorGroup.visible) {
      for (let i = 0; i < this.layout.extDrones.length; i++) {
        const dg = this.layout.extDrones[i];
        const a = this.elapsedSec * 0.55 + i * 1.57;
        dg.position.set(
          ARENA_EXT_CENTER_X + Math.cos(a) * 28,
          17 + Math.sin(this.elapsedSec * 1.8 + i) * 2.5,
          ARENA_EXT_CENTER_Z + 8 + Math.sin(a) * 16,
        );
        dg.rotation.y = -a;
      }
    }

    // Animate interior stage equalizer, sweeping lights, lasers & smoke
    if (this.layout.interiorGroup.visible) {
      this.eqDrawTimer += dt;
      if (this.eqDrawTimer >= 0.08) {
        this.eqDrawTimer = 0;
        this.drawEqualizer(pulse);
      }
      for (let i = 0; i < this.layout.spotCones.length; i++) {
        const c = this.layout.spotCones[i];
        c.rotation.z = Math.sin(this.elapsedSec * 1.2 + i * 1.1) * 0.48;
        c.rotation.x = Math.cos(this.elapsedSec * 0.9 + i * 0.9) * 0.35;
      }
      for (let i = 0; i < this.layout.laserBeams.length; i++) {
        const b = this.layout.laserBeams[i];
        b.rotation.z = Math.sin(this.elapsedSec * (1.8 + pulse * 0.4) + i * 0.7) * 0.55;
        b.rotation.x = 0.32 + Math.cos(this.elapsedSec * 1.4 + i) * 0.28;
      }
      for (let i = 0; i < this.layout.smokePlanes.length; i++) {
        this.layout.smokePlanes[i].position.y =
          2.8 + Math.sin(this.elapsedSec * 0.9 + i) * 0.75;
      }
    }

    // Drake pacing & shield intensity
    const aliveTowers = this.getAliveTowerCount();
    const shieldBase = 0.08 + (aliveTowers / 4) * 0.28;
    if (this.drakeShieldFlicker > 0) this.drakeShieldFlicker = Math.max(0, this.drakeShieldFlicker - dt);
    if (this.phase === 'active') {
      this.layout.drakeGroup.position.x =
        this.layout.drakeOriginPos.x + Math.sin(this.elapsedSec * 0.65) * 9.5;
      this.layout.drakeRightArm.rotation.x = -0.8 + pulse * -0.45;
      this.layout.drakeLeftArm.rotation.x = Math.sin(this.elapsedSec * 3.5) * 0.4;
      const flick = this.drakeShieldFlicker > 0 ? Math.abs(Math.sin(this.elapsedSec * 34)) * 0.45 : 0;
      this.layout.drakeShieldMat.opacity = Math.min(0.8, shieldBase + pulse * 0.1 + flick);
    }

    // Tower flash visuals
    for (const t of this.layout.towers) {
      if (t.destroyed) continue;
      if (t.flashTimer > 0) {
        t.flashTimer = Math.max(0, t.flashTimer - dt);
        t.coreMat.emissive.setHex(0xffffff);
        t.coreMat.emissiveIntensity = 2.8;
      } else {
        t.coreMat.emissive.setHex(0x38bdf8);
        t.coreMat.emissiveIntensity = 1.0 + pulse * 1.1;
      }
    }

    // Update visible sound wave rings/shells + occlusion + cover breaking
    this.soundSystem.update(
      dt,
      player.position,
      (dmg, knockback) => {
        if (this.phase === 'active') {
          this.callbacks.onDamagePlayer(dmg, knockback);
          this.callbacks.onShakeCamera(0.28);
        }
      },
      (cover, pt) => {
        this.particles.emitBurst(pt, cover.broken ? 22 : 8, cover.broken ? 0xef4444 : 0xbae6fd, 7.5, 0.45, 7.0, 2.0);
      },
    );

    if (this.phase === 'intro_cutscene') {
      const line = MISSION3_PARTA_INTRO_LINES[this.dialogueIdx];
      if (line?.cameraShotId === 'arena_exterior') {
        return {
          enabled: true,
          position: new THREE.Vector3(ARENA_EXT_CENTER_X + 6, 12, ARENA_EXT_CENTER_Z + 38),
          lookAt: new THREE.Vector3(ARENA_EXT_CENTER_X, 15, ARENA_EXT_CENTER_Z - 14),
          fov: 54,
        };
      }
      if (line?.cameraShotId === 'arena_stage') {
        return {
          enabled: true,
          position: new THREE.Vector3(ARENA_CENTER_X + 7, 7.5, ARENA_CENTER_Z - 8),
          lookAt: new THREE.Vector3(ARENA_CENTER_X, 6.2, ARENA_CENTER_Z - 26),
          fov: 50,
        };
      }
      return {
        enabled: true,
        position: new THREE.Vector3(ARENA_CENTER_X - 18, 18, ARENA_CENTER_Z + 30),
        lookAt: new THREE.Vector3(ARENA_CENTER_X, 5, ARENA_CENTER_Z - 12),
        fov: 58,
      };
    }

    if (this.phase === 'active') {
      this.checkThrownProps();

      // Drake periodic taunts
      this.drakeTauntTimer -= dt;
      if (this.drakeTauntTimer <= 0) {
        this.drakeTauntTimer = 12.5 + Math.random() * 4;
        const taunt =
          MISSION3_PARTA_DRAKE_TAUNTS[this.drakeTauntIdx % MISSION3_PARTA_DRAKE_TAUNTS.length];
        this.drakeTauntIdx++;
        this.commsLine = toDialogueLineState(taunt);
        this.commsTimer = taunt.commsDurationSec ?? 3.5;
        this.dialogueAudio?.playLine(this.commsLine);
      }

      // Check hold-E civilian calm/evacuation interaction
      this.lastPrompt = null;
      this.lastHoldProgress = null;
      let candidateIdx = -1;
      let bestDistSq = 9.2 * 9.2;
      for (let i = 0; i < this.layout.civGroups.length; i++) {
        const g = this.layout.civGroups[i];
        if (g.state !== 'huddled') continue;
        const dSq =
          (player.position.x - g.anchorPos.x) ** 2 +
          (player.position.z - g.anchorPos.z) ** 2;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          candidateIdx = i;
        }
      }
      if (candidateIdx >= 0) {
        const g = this.layout.civGroups[candidateIdx];
        const exitOpen = this.layout.towers[g.exitIndex].destroyed;
        if (!exitOpen) {
          this.lastPrompt = `Exit Blocked · Destroy ${this.layout.towers[g.exitIndex].label} first`;
        } else {
          this.lastPrompt = 'Hold E · Calm & Evacuate Civilians (20)';
          if (interactHeld) {
            this.activeCalmGroupIdx = candidateIdx;
            g.calmProgress = Math.min(1, g.calmProgress + dt / 1.05);
            this.lastHoldProgress = {
              label: 'Guiding civilians to open exit...',
              progress: g.calmProgress,
            };
            if (g.calmProgress >= 1) {
              g.state = 'evacuating';
              this.showAlert('Civilians moving to open exit!', 2.2);
              this.sound.playKeycardPickup();
              this.activeCalmGroupIdx = -1;
            }
          } else {
            g.calmProgress = Math.max(0, g.calmProgress - dt * 0.5);
          }
        }
      } else {
        this.activeCalmGroupIdx = -1;
      }

      this.updateCivilianInstances(dt, false);

      // End trigger: all 4 towers destroyed & all 200 civilians evacuated!
      if (this.getAliveTowerCount() === 0 && this.civiliansEvacuated >= this.civiliansTotal) {
        this.beatMusic.stop();
        this.soundSystem.clearWaves();
        this.phase = 'ending_cutscene';
        this.dialogueIdx = 0;
        player.setCutsceneLock(true, true);
        this.showScriptLine(MISSION3_PARTA_ENDING_LINES[0]);
      }
      return null;
    }

    if (this.phase === 'ending_cutscene') {
      const line = MISSION3_PARTA_ENDING_LINES[this.dialogueIdx];
      return {
        enabled: true,
        position: new THREE.Vector3(
          this.layout.drakeGroup.position.x + (line?.cameraShotId === 'arena_end_close' ? 2.5 : 5.5),
          this.layout.drakeGroup.position.y + 2.2,
          this.layout.drakeGroup.position.z + (line?.cameraShotId === 'arena_end_close' ? 5.2 : 10.5),
        ),
        lookAt: new THREE.Vector3(
          this.layout.drakeGroup.position.x,
          this.layout.drakeGroup.position.y + 1.5,
          this.layout.drakeGroup.position.z,
        ),
        fov: 46,
      };
    }

    if (this.phase === 'ending_explode') {
      this.endingTimer += dt;
      this.fadeOutAlpha = Math.min(0.65, this.endingTimer * 0.45);
      if (this.endingTimer >= 1.55) {
        this.phase = 'complete';
        this.toBeContinued = false;
        this.callbacks.onCompletePartA?.({
          elapsedSeconds: this.elapsedSec,
          civiliansSaved: this.civiliansEvacuated,
          civiliansHurt: this.civiliansHurt,
        });
      }
      return {
        enabled: true,
        position: new THREE.Vector3(ARENA_CENTER_X, 9.5, ARENA_CENTER_Z + 12),
        lookAt: new THREE.Vector3(ARENA_CENTER_X, 4.5, ARENA_CENTER_Z - 24),
        fov: 56,
      };
    }

    return null;
  }

  public getTelemetrySummary(playerPos: THREE.Vector3, gameOver: boolean): MissionTelemetry {
    const aliveTowers = this.getAliveTowerCount();
    let objective: MissionObjectiveState | null = null;
    if (this.phase === 'active') {
      if (aliveTowers > 0) {
        const nearest = this.layout.towers.find((t) => !t.destroyed);
        objective = {
          title: 'Dead Air · Meridian Arena',
          detail: `Destroy ${aliveTowers} amplifier tower${aliveTowers === 1 ? '' : 's'} & evacuate civilians`,
          targetPos: nearest
            ? { x: nearest.position.x, y: 4, z: nearest.position.z }
            : undefined,
          distanceMeters: nearest
            ? Math.round(playerPos.distanceTo(nearest.position))
            : undefined,
        };
      } else {
        const nextGroup = this.layout.civGroups.find((g) => g.state === 'huddled');
        objective = {
          title: 'Evacuate Remaining Civilians',
          detail: `Hold E near huddled groups (${this.civiliansEvacuated}/${this.civiliansTotal})`,
          targetPos: nextGroup
            ? { x: nextGroup.anchorPos.x, y: 1, z: nextGroup.anchorPos.z }
            : undefined,
          distanceMeters: nextGroup
            ? Math.round(playerPos.distanceTo(nextGroup.anchorPos))
            : undefined,
        };
      }
    }

    return {
      mode: 'mission3_part_a',
      cutsceneActive: this.isInputBlocked() && !this.toBeContinued,
      activeDialogue: this.activeDialogue ?? this.commsLine,
      objective,
      interactionPrompt: this.phase === 'active' ? this.lastPrompt : null,
      holdInteractProgress: this.phase === 'active' ? this.lastHoldProgress : null,
      guardsNeutralized: 4 - aliveTowers,
      totalGuards: 4,
      doorsBreached: 4 - aliveTowers,
      elapsedSeconds: Number(this.elapsedSec.toFixed(1)),
      partAComplete: this.toBeContinued,
      missionComplete: false,
      hasKeycard: false,
      flightEnabled: this.phase === 'active',
      slowMoActive: false,
      timeFrozen: false,
      yellowTintStrength: 0,
      shardDamageFlash: 0,
      rebirthUnlocked: true,
      rebirthUsed: false,
      rebirthNotice: false,
      gameOver,
      fadeOutAlpha: this.fadeOutAlpha,
      partLabel: 'Mission 3 · Dead Air (Part A)',
      altitudeMeters: Math.max(0, Math.round(playerPos.y)),
      flightLockedReason: null,
      toBeContinued: this.toBeContinued,
      toBeContinuedTitle: this.toBeContinued ? 'DEAD AIR' : null,
      toBeContinuedSubtitle: this.toBeContinued ? 'Chapter Three · Part A Complete' : null,
      beatPulse: this.phase === 'active' ? this.beatMusic.getBeatPulse() : undefined,
      beatIndex: this.phase === 'active' ? this.beatMusic.getBeatIndex() : undefined,
      civiliansEvacuated: this.civiliansEvacuated,
      civiliansTotal: this.civiliansTotal,
      civiliansHurt: this.civiliansHurt,
      missionScore: this.missionScore,
      towers: this.layout.towers.map((t) => ({
        id: t.id,
        label: t.label,
        health: Math.round(t.health),
        maxHealth: t.maxHealth,
        destroyed: t.destroyed,
      })),
      missionAlert: this.alertBanner,
      foreshadowLevel: this.getEffectiveForeshadowLevel(),
      foreshadowText: this.foreshadowText,
      arenaPowerOutage: this.arenaPowerOutage,
      liveBroadcastBadge: this.phase !== 'complete',
    };
  }

  public dispose(): void {
    this.beatMusic.dispose();
    this.layout.dispose();
    this.soundSystem.dispose();
    this.extraGeos.forEach((g) => g.dispose());
    this.extraMats.forEach((m) => m.dispose());
    this.root.parent?.remove(this.root);
  }
}
