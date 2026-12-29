import { CollisionWorld } from '../physics/CollisionWorld';

export interface LandmarkAuditItem {
  landmark: string;
  colliderCount: number;
  thinDecks: number;
  overlaps: number;
  notes: string[];
}

const AUDIT_TARGETS: readonly {
  name: string;
  prefix?: string;
  bounds?: { minX: number; maxX: number; minZ: number; maxZ: number };
}[] = [
  { name: 'Maglev Track', prefix: 'sky-maglev-' },
  { name: 'Lowell District', prefix: 'lowell-' },
  { name: 'Halcyon Tower', prefix: 'halcyon-' },
  {
    name: 'Meridian Arena',
    bounds: { minX: -280, maxX: -120, minZ: -320, maxZ: -160 },
  },
  {
    name: 'Founders Square',
    bounds: { minX: -90, maxX: 90, minZ: -90, maxZ: 90 },
  },
];

/**
 * Lightweight audit across permanent landmarks for thin decks (<1.0u),
 * missing walkable surfaces, and overlapping building boxes.
 */
export function auditPermanentLandmarks(collision: CollisionWorld): LandmarkAuditItem[] {
  const all = collision.getAllColliders();
  const items: LandmarkAuditItem[] = [];

  for (const target of AUDIT_TARGETS) {
    const matched = all.filter((b) => {
      if (target.prefix && b.id.startsWith(target.prefix)) return true;
      if (target.bounds) {
        const cx = (b.minX + b.maxX) * 0.5;
        const cz = (b.minZ + b.maxZ) * 0.5;
        return (
          cx >= target.bounds.minX &&
          cx <= target.bounds.maxX &&
          cz >= target.bounds.minZ &&
          cz <= target.bounds.maxZ
        );
      }
      return false;
    });

    let thinDecks = 0;
    const notes: string[] = [];
    for (const b of matched) {
      const h = b.maxY - b.minY;
      const isDeck =
        b.tag === 'bridge' ||
        b.tag === 'overpass' ||
        b.tag === 'floor' ||
        b.tag === 'plaza' ||
        b.tag === 'road' ||
        b.tag === 'sidewalk';
      if (isDeck && h > 0 && h < 1.0 && b.minY > 3.0) {
        thinDecks++;
      }
    }

    // Check pairwise overlap among tall static building boxes
    const buildings = matched.filter(
      (b) => (b.tag === 'building' || b.tag === 'tower') && b.maxY - b.minY > 6.0,
    );
    let overlaps = 0;
    for (let i = 0; i < buildings.length; i++) {
      const a = buildings[i];
      for (let j = i + 1; j < buildings.length; j++) {
        const b = buildings[j];
        const ox = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX);
        const oz = Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ);
        if (ox > 1.5 && oz > 1.5 && a.id.split('-').slice(0, 2).join('-') !== b.id.split('-').slice(0, 2).join('-')) {
          overlaps++;
          if (notes.length < 3) {
            notes.push(`Overlap: ${a.id} & ${b.id} (${ox.toFixed(1)}x${oz.toFixed(1)}m)`);
          }
        }
      }
    }

    if (matched.length === 0) {
      notes.push('No dedicated static colliders found in bounds.');
    } else if (thinDecks > 0) {
      notes.push(`${thinDecks} elevated slab(s) thinner than 1.0m.`);
    }

    items.push({
      landmark: target.name,
      colliderCount: matched.length,
      thinDecks,
      overlaps,
      notes,
    });
  }

  return items;
}
