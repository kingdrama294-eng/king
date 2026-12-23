import { WorldDisturbance } from '../types';

const MAX_DISTURBANCES = 24;
const DISTURBANCE_LIFETIME = 4.0;

export class DisturbanceBus {
  private readonly items: WorldDisturbance[] = [];
  private nextId = 1;

  public emit(
    x: number,
    y: number,
    z: number,
    radius: number,
    severity: WorldDisturbance['severity'],
    source: WorldDisturbance['source'] = 'player',
  ): WorldDisturbance {
    const entry: WorldDisturbance = {
      id: this.nextId++,
      x,
      y,
      z,
      radius,
      severity,
      source,
      age: 0,
    };
    this.items.push(entry);
    if (this.items.length > MAX_DISTURBANCES) {
      this.items.shift();
    }
    return entry;
  }

  public getActive(): readonly WorldDisturbance[] {
    return this.items;
  }

  public update(dt: number): void {
    for (let i = this.items.length - 1; i >= 0; i--) {
      this.items[i].age += dt;
      if (this.items[i].age >= DISTURBANCE_LIFETIME) {
        this.items.splice(i, 1);
      }
    }
  }

  public clear(): void {
    this.items.length = 0;
  }
}
