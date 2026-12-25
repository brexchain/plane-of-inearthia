/** Pure device-orientation maths (see useMobileFlightGyro). */
const R = Math.PI / 180;
export const wrapDeg = (d: number): number => ((((d + 180) % 360) + 360) % 360) - 180;
/** beta/gamma + screen angle → degrees: steer (right edge down +), pitch (0 flat, 90 upright). Uses gravity, so it is stable in every hold. */
export function gravityToTilt(beta: number, gamma: number, screenAngle: number): { steer: number; pitch: number } {
  const b = beta * R, g = gamma * R, a = screenAngle * R;
  const gx = Math.cos(b) * Math.sin(g), gy = -Math.sin(b), gz = -Math.cos(b) * Math.cos(g);
  const sx = gx * Math.cos(a) - gy * Math.sin(a), sy = gx * Math.sin(a) + gy * Math.cos(a);
  return { steer: Math.asin(Math.max(-1, Math.min(1, sx))) / R, pitch: Math.atan2(-sy, -gz) / R };
}
/** Dead zone, linear ramp, clamp → -1..1 */
export function shapeAxis(deg: number, dead: number, full: number): number {
  const m = Math.abs(deg); return m <= dead ? 0 : Math.sign(deg) * Math.min(1, (m - dead) / (full - dead));
}
