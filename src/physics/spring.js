/** Analytic damped harmonic oscillator. Returns true while it is still moving. */

export function createSpring(value = 0, omega = 18, zeta = 0.72) {
  return { x: value, v: 0, omega, zeta };
}

export function stepSpring(spring, target, dt, reduced = false) {
  if (!Number.isFinite(target)) target = spring.x;
  if (reduced || !(dt > 0)) {
    spring.x = target;
    spring.v = 0;
    return false;
  }

  const { omega, zeta } = spring;
  const d = spring.x - target;

  if (zeta >= 0.999) {
    const b = spring.v + omega * d;
    const e = Math.exp(-omega * dt);
    spring.x = target + (d + b * dt) * e;
    spring.v = (spring.v - omega * b * dt) * e;
  } else {
    const wd = omega * Math.sqrt(Math.max(0, 1 - zeta * zeta));
    const b = (spring.v + zeta * omega * d) / (wd || 1);
    const e = Math.exp(-zeta * omega * dt);
    const cos = Math.cos(wd * dt);
    const sin = Math.sin(wd * dt);
    const x = (d * cos + b * sin) * e;
    spring.x = target + x;
    spring.v = e * wd * (b * cos - d * sin) - zeta * omega * x;
  }

  const scale = Math.max(1, Math.abs(target));
  if (Math.abs(spring.x - target) < 0.0008 * scale && Math.abs(spring.v) < 0.02) {
    spring.x = target;
    spring.v = 0;
    return false;
  }
  return true;
}
