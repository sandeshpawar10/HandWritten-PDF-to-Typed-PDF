import { test, describe } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import {
  easeOutCurve,
  easeInOutCurve,
  easeDrawerCurve,
  springUI,
  springMomentum,
  springCounter,
  rubberband,
  projectEndpoint
} from '../src/lib/fluidPhysics.js';

describe('Apple Design & Fluid Motion Architecture Tests', () => {
  test('Motion curves and Apple-calibrated spring tokens match specification', () => {
    assert.deepStrictEqual(easeOutCurve, [0.23, 1, 0.32, 1]);
    assert.deepStrictEqual(easeInOutCurve, [0.77, 0, 0.175, 1]);
    assert.deepStrictEqual(easeDrawerCurve, [0.32, 0.72, 0, 1]);

    // Critically damped default UI spring (zero bounce)
    assert.strictEqual(springUI.type, 'spring');
    assert.strictEqual(springUI.bounce, 0);
    assert.ok(springUI.duration <= 0.4);

    // Momentum spring reserves subtle bounce for gestures
    assert.strictEqual(springMomentum.type, 'spring');
    assert.ok(springMomentum.bounce > 0 && springMomentum.bounce <= 0.3);

    // Counter spring is crisp and settled
    assert.ok(springCounter.stiffness >= 200);
    assert.ok(springCounter.damping >= 24);
  });

  test('rubberband applies progressive boundary resistance without hard stops', () => {
    const dim = 400;
    const smallPull = rubberband(-20, dim, 0.55);
    const largePull = rubberband(-400, dim, 0.55);
    const hugePull = rubberband(-4000, dim, 0.55);

    // Sign is preserved and resistance compresses displacement asymptotically toward -dim
    assert.ok(smallPull < 0 && Math.abs(smallPull) < 20);
    assert.ok(largePull < smallPull && Math.abs(largePull) < 400);
    assert.ok(hugePull < largePull && Math.abs(hugePull) < dim);
    assert.strictEqual(rubberband(10, 0), 0);
  });

  test('projectEndpoint computes exponential momentum projection accurately', () => {
    // At 1000 px/s with d=0.998: (1000/1000)*0.998 / 0.002 = 499 px
    const projected = projectEndpoint(1000, 0.998);
    assert.ok(Math.abs(projected - 499) < 0.01);
    assert.strictEqual(projectEndpoint(0, 0.998), 0);
    assert.strictEqual(projectEndpoint(500, 1), 0);
  });

  test('src/index.css defines warm Apple materials, optical typography, and GPU shimmer', () => {
    const css = fs.readFileSync(path.resolve('src', 'index.css'), 'utf8');

    assert.ok(css.includes('--ease-out: cubic-bezier(0.23, 1, 0.32, 1)'), 'Must define --ease-out token');
    assert.ok(css.includes('--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)'), 'Must define --ease-in-out token');
    assert.ok(css.includes('--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)'), 'Must define --ease-drawer token');
    assert.ok(css.includes('.apple-glass-bar'), 'Must define translucent warm bar material');
    assert.ok(css.includes('.type-display') && css.includes('.type-heading'), 'Must define optical tracking utilities');
    assert.ok(css.includes('transform: translateX(100%)'), 'Shimmer must animate GPU transform instead of left');
    assert.ok(!css.includes('to { left: 100%; }'), 'Legacy layout-triggering shimmer must be removed');
    assert.ok(!css.includes('background-position: 200%'), 'Skeleton loader must use GPU transform rather than background-position paint');
    assert.ok(css.includes('touch-action: manipulation'), 'Mobile touch targets must eliminate tap delay');
    assert.ok(css.includes('prefers-reduced-transparency: reduce'), 'Must handle reduced transparency');
  });

  test('Fluid components include origin anchoring, drag capture, and segmented control', () => {
    const segmentedSrc = fs.readFileSync(path.resolve('src', 'components', 'SegmentedControl.jsx'), 'utf8');
    assert.ok(segmentedSrc.includes('export function SegmentedControl'));
    assert.ok(segmentedSrc.includes('ResizeObserver'));

    const panelSrc = fs.readFileSync(path.resolve('src', 'components', 'Panel.jsx'), 'utf8');
    assert.ok(panelSrc.includes('setPointerCapture'), 'Bottom sheet must use pointer capture');
    assert.ok(panelSrc.includes('rubberband') && panelSrc.includes('projectEndpoint'));

    const bellSrc = fs.readFileSync(path.resolve('src', 'components', 'rare', 'NotificationBell.jsx'), 'utf8');
    assert.ok(bellSrc.includes("transformOrigin: 'top right'"), 'Popover must scale from bell trigger');

    const counterSrc = fs.readFileSync(path.resolve('src', 'components', 'rare', 'AnimatedCounter.jsx'), 'utf8');
    assert.ok(counterSrc.includes('tabular-nums'), 'AnimatedCounter must prevent digit-width jitter');
  });
});
