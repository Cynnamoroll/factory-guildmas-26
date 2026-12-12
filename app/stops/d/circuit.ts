const left = -16;
const right = 28.8;
const radius = 13;
const arc = Math.PI * radius;
const straight = right - left;
export const lap = 2 * (straight + arc);
export const rideSeconds = 25;
export const gauge = 1.24;
export const stationEnd = -left;
export const coachOffsets = [0, 4.39, 8.81, 13.23, 17.65];

// Distance increases towards the nose (-X). The positive side faces the platform.
export function rail(distance: number, side = 0) {
  const d = ((distance % lap) + lap) % lap;
  if (d < -left || d >= lap - right) {
    return { x: d < -left ? -d : lap - d, z: side, nx: 0, nz: 1 };
  }
  if (d >= arc - left && d < arc - left + straight) {
    return { x: left + d - arc + left, z: -2 * radius - side, nx: 0, nz: -1 };
  }
  const west = d < arc - left;
  const a = (d + left - (west ? 0 : straight)) / radius;
  const nx = -Math.sin(a),
    nz = Math.cos(a);
  return {
    x: (west ? left : right) + (radius + side) * nx,
    z: -radius + (radius + side) * nz,
    nx,
    nz,
  };
}

export function carriage(distance: number, halfBase: number) {
  const front = rail(distance + halfBase);
  const rear = rail(distance - halfBase);
  return {
    x: (front.x + rear.x) / 2,
    z: (front.z + rear.z) / 2,
    yaw: Math.atan2(front.z - rear.z, rear.x - front.x),
  };
}

// Constant cruise between matching quadratic departure and braking ramps.
export function travel(seconds: number) {
  const ramp = 3;
  const cruise = lap / (rideSeconds - ramp);
  const t = Math.max(0, Math.min(rideSeconds, seconds));
  if (t < ramp) return (cruise * t * t) / (2 * ramp);
  if (t > rideSeconds - ramp) return lap - (cruise * (rideSeconds - t) ** 2) / (2 * ramp);
  return cruise * (t - ramp / 2);
}
