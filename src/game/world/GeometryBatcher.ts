import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export interface MergeStaticOptions {
  /** Optional world XZ cell size (meters) so large groups split into frustum-cullable spatial chunks. */
  spatialCellSize?: number;
  /** Optional geometry tracker for clean disposal. */
  trackGeo?: <T extends THREE.BufferGeometry>(geo: T) => T;
  /** Objects (and their subtrees) that must never be merged (dynamic props, doors, animated signals). */
  skipObjects?: Set<THREE.Object3D>;
}

interface MergeCandidate {
  mesh: THREE.Mesh;
  material: THREE.Material;
  castShadow: boolean;
  receiveShadow: boolean;
  hasUv: boolean;
  hasColor: boolean;
  cellX: number;
  cellZ: number;
}

const _rootInv = new THREE.Matrix4();
const _relMatrix = new THREE.Matrix4();
const _bboxCenter = new THREE.Vector3();

function isInsideSkippedSubtree(
  obj: THREE.Object3D,
  root: THREE.Object3D,
  skipObjects?: Set<THREE.Object3D>,
): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (cur.userData?.noMerge) return true;
    if (skipObjects && skipObjects.has(cur)) return true;
    if (!cur.visible) return true;
    if (cur === root) break;
    cur = cur.parent;
  }
  return false;
}

function pruneEmptyGroups(node: THREE.Object3D, root: THREE.Object3D): void {
  for (let i = node.children.length - 1; i >= 0; i--) {
    const child = node.children[i];
    if (child.children.length > 0) {
      pruneEmptyGroups(child, root);
    }
    if (
      child !== root &&
      child.type === 'Group' &&
      child.children.length === 0 &&
      !child.userData?.noMerge
    ) {
      node.remove(child);
    }
  }
}

/**
 * Merges static THREE.Mesh children under `root` grouped by material, shadow flags,
 * vertex attribute layout, and optional XZ spatial chunking.
 * Preserves InstancedMesh, animated/dynamic subtrees, multi-material meshes, and singletons.
 */
export function mergeStaticGroupMeshes(
  root: THREE.Group,
  opts: MergeStaticOptions = {},
): void {
  root.updateMatrixWorld(true);
  _rootInv.copy(root.matrixWorld).invert();

  const cellSize = opts.spatialCellSize ?? 0;
  const buckets = new Map<string, MergeCandidate[]>();

  root.traverse((obj) => {
    if (obj === root) return;
    if ((obj as THREE.InstancedMesh).isInstancedMesh) return;
    if (!(obj as THREE.Mesh).isMesh) return;

    const mesh = obj as THREE.Mesh;
    if (Array.isArray(mesh.material)) return;
    const mat = mesh.material;
    if (!mat) return;

    const geo = mesh.geometry;
    if (!geo || !geo.getAttribute('position')) return;
    if (isInsideSkippedSubtree(mesh, root, opts.skipObjects)) return;

    const hasUv = Boolean(geo.getAttribute('uv'));
    const hasColor = Boolean(geo.getAttribute('color'));

    let cellX = 0;
    let cellZ = 0;
    if (cellSize > 0) {
      if (!geo.boundingBox) geo.computeBoundingBox();
      if (geo.boundingBox) {
        geo.boundingBox.getCenter(_bboxCenter).applyMatrix4(mesh.matrixWorld);
        cellX = Math.floor(_bboxCenter.x / cellSize);
        cellZ = Math.floor(_bboxCenter.z / cellSize);
      }
    }

    const key = `${mat.uuid}|${mesh.castShadow ? 1 : 0}|${mesh.receiveShadow ? 1 : 0}|${hasUv ? 1 : 0}|${hasColor ? 1 : 0}|${cellX},${cellZ}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = [];
      buckets.set(key, bucket);
    }
    bucket.push({
      mesh,
      material: mat,
      castShadow: mesh.castShadow,
      receiveShadow: mesh.receiveShadow,
      hasUv,
      hasColor,
      cellX,
      cellZ,
    });
  });

  for (const items of buckets.values()) {
    if (items.length < 2) continue;

    const sample = items[0];
    const clonedGeos: THREE.BufferGeometry[] = [];
    const removedMeshes: THREE.Mesh[] = [];

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const srcGeo = item.mesh.geometry;
      const g = srcGeo.index ? srcGeo.toNonIndexed() : srcGeo.clone();

      if (!g.getAttribute('normal')) {
        g.computeVertexNormals();
      }

      const attrNames = Object.keys(g.attributes);
      for (let a = 0; a < attrNames.length; a++) {
        const name = attrNames[a];
        if (
          name !== 'position' &&
          name !== 'normal' &&
          !(sample.hasUv && name === 'uv') &&
          !(sample.hasColor && name === 'color')
        ) {
          g.deleteAttribute(name);
        }
      }

      _relMatrix.multiplyMatrices(_rootInv, item.mesh.matrixWorld);
      g.applyMatrix4(_relMatrix);

      clonedGeos.push(g);
      removedMeshes.push(item.mesh);
    }

    const merged = mergeGeometries(clonedGeos, false);
    for (let i = 0; i < clonedGeos.length; i++) {
      clonedGeos[i].dispose();
    }

    if (!merged) continue;

    for (let i = 0; i < removedMeshes.length; i++) {
      removedMeshes[i].parent?.remove(removedMeshes[i]);
    }

    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    if (opts.trackGeo) {
      opts.trackGeo(merged);
    }

    const mergedMesh = new THREE.Mesh(merged, sample.material);
    mergedMesh.castShadow = sample.castShadow;
    mergedMesh.receiveShadow = sample.receiveShadow;
    mergedMesh.frustumCulled = true;
    root.add(mergedMesh);
  }

  pruneEmptyGroups(root, root);
}
