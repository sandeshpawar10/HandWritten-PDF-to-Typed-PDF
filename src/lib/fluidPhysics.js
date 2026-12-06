/**
 * Pure fluid-interface physics and Apple-style motion constants.
 * Zero framework dependencies so helpers can be shared across components and unit tests.
 */

export const easeOutCurve = [0.23, 1, 0.32, 1];
export const easeInOutCurve = [0.77, 0, 0.175, 1];
export const easeDrawerCurve = [0.32, 0.72, 0, 1];

// Critically damped default UI spring (zero overshoot)
export const springUI = { type: 'spring', duration: 0.35, bounce: 0 };

// Under-damped spring reserved for momentum / gesture release
export const springMomentum = { type: 'spring', duration: 0.45, bounce: 0.18 };

// Crisp calibrated counter spring (settled, non-sluggish)
export const springCounter = { stiffness: 220, damping: 28, restDelta: 0.01 };

/**
 * Progressive rubber-band resistance past a boundary (WWDC Designing Fluid Interfaces).
 * @param {number} overshoot - Distance dragged past the boundary (signed or unsigned).
 * @param {number} dimension - Characteristic dimension of the container (e.g. sheet height).
 * @param {number} constant - Resistance constant (default 0.55).
 * @returns {number} Damped visual displacement.
 */
export function rubberband(overshoot, dimension, constant = 0.55) {
  if (!Number.isFinite(overshoot) || !Number.isFinite(dimension) || dimension <= 0) {
    return 0;
  }
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}

/**
 * Exponential momentum projection (WWDC Designing Fluid Interfaces).
 * Projects resting offset from release velocity in px/s.
 * @param {number} initialVelocity - Release velocity in px/s.
 * @param {number} decelerationRate - 0.998 for scroll/sheet feel, 0.99 for snappier settle.
 * @returns {number} Projected travel distance in px.
 */
export function projectEndpoint(initialVelocity, decelerationRate = 0.998) {
  if (!Number.isFinite(initialVelocity) || decelerationRate >= 1 || decelerationRate <= 0) {
    return 0;
  }
  return ((initialVelocity / 1000) * decelerationRate) / (1 - decelerationRate);
}
