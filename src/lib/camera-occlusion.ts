// Camera presentation only: buildings stay opaque and the camera moves in front
// of the first obstruction when there is enough room beside the character.
export type CameraPoint = Readonly<{ x: number; y: number; z: number }>;
export type CameraBounds = Readonly<{ min: CameraPoint; max: CameraPoint }>;

export const CAMERA_OCCLUSION = {
  padding: 0.22,
  minimumDistance: 0.7,
} as const;

function contains(point: CameraPoint, box: CameraBounds) {
  return point.x >= box.min.x && point.x <= box.max.x
    && point.y >= box.min.y && point.y <= box.max.y
    && point.z >= box.min.z && point.z <= box.max.z;
}

function rayEntry(origin: CameraPoint, direction: CameraPoint, box: CameraBounds) {
  let near = -Infinity;
  let far = Infinity;
  for (const axis of ["x", "y", "z"] as const) {
    const d = direction[axis];
    const o = origin[axis];
    if (Math.abs(d) < 1e-8) {
      if (o < box.min[axis] || o > box.max[axis]) return null;
      continue;
    }
    const a = (box.min[axis] - o) / d;
    const b = (box.max[axis] - o) / d;
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
    if (near > far) return null;
  }
  return far >= 0 && near >= 0 ? near : null;
}

/** Returns the camera radius that keeps the character visible without x-ray walls. */
export function unoccludedCameraDistance(
  target: CameraPoint,
  camera: CameraPoint,
  boxes: readonly CameraBounds[],
) {
  const offset = { x: camera.x - target.x, y: camera.y - target.y, z: camera.z - target.z };
  const distance = Math.hypot(offset.x, offset.y, offset.z);
  if (distance < 1e-6) return distance;
  const direction = { x: offset.x / distance, y: offset.y / distance, z: offset.z / distance };
  let nearest = distance;
  for (const box of boxes) {
    // If the character itself is inside a footprint there is no safe camera
    // shortcut; retain the real occlusion instead of making the building fade.
    if (contains(target, box)) return distance;
    const entry = rayEntry(target, direction, box);
    if (entry !== null && entry < nearest) nearest = entry;
  }
  if (nearest === distance) return distance;
  const available = nearest - CAMERA_OCCLUSION.padding;
  return available >= CAMERA_OCCLUSION.minimumDistance ? available : distance;
}
