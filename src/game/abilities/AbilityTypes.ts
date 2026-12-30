import * as THREE from 'three';
import { SoundEffects } from '../audio/SoundEffects';
import { ExplosionSize } from '../destruction/DestructionTypes';
import { EnemyEntity } from '../enemies/EnemyEntity';
import { DisturbanceBus } from '../events/DisturbanceBus';
import { CollisionWorld } from '../physics/CollisionWorld';
import { PlayerCharacter } from '../player/PlayerCharacter';
import { PlayerController } from '../player/PlayerController';
import { AbilityId, AbilitySlotInfo, TelekinesisTargetInfo } from '../types';
import { ParticleEffects } from '../vfx/ParticleEffects';
import { DynamicObjectManager, DynamicProp } from '../world/DynamicObjectManager';

export interface EnergyPool {
  readonly current: number;
  readonly max: number;
  canAfford: (amount: number) => boolean;
  consume: (amount: number) => boolean;
}

export interface AbilityContext {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  playerController: PlayerController;
  playerCharacter: PlayerCharacter;
  collisionWorld: CollisionWorld;
  dynamicObjects: DynamicObjectManager;
  particles: ParticleEffects;
  energy: EnergyPool;
  getEnemies?: () => readonly EnemyEntity[];
  disturbances?: DisturbanceBus;
  sound?: SoundEffects;
  onPositionWarped?: (newPos: THREE.Vector3) => void;
  onTriggerExplosion?: (
    position: THREE.Vector3,
    size: ExplosionSize,
    customDebrisColor?: number,
  ) => void;
  onIgnitePoint?: (
    position: THREE.Vector3,
    radius?: number,
    duration?: number,
  ) => void;
  onIgniteRadius?: (
    origin: THREE.Vector3,
    radius: number,
    heat: number,
  ) => void;
  onIgniteProp?: (prop: DynamicProp, heat: number) => void;
  isWaterAt?: (x: number, y: number, z: number) => boolean;
  onFireFizzle?: (pos: THREE.Vector3) => void;
}

export abstract class SupernaturalAbility {
  public abstract readonly id: AbilityId;
  public abstract readonly name: string;
  public abstract readonly slot: number;
  public abstract readonly cooldown: number;

  public level = 1;
  public cooldownRemaining = 0;
  public isActive = false;

  public onSelect(_ctx: AbilityContext): void {}
  public onDeselect(_ctx: AbilityContext): void {}
  public onToggle(_ctx: AbilityContext): void {}
  public onInteract(_ctx: AbilityContext): void {}
  public onPrimaryFire(_ctx: AbilityContext): void {}

  public tickCooldown(dt: number): void {
    if (this.cooldownRemaining > 0) {
      this.cooldownRemaining = Math.max(0, this.cooldownRemaining - dt);
    }
  }

  public abstract update(dt: number, ctx: AbilityContext): void;
  public abstract getSlotInfo(isSelected: boolean): AbilitySlotInfo;

  public getTargetInfo(_ctx: AbilityContext): TelekinesisTargetInfo | null {
    return null;
  }

  public dispose(): void {}
}
