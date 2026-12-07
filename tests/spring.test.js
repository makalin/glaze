import assert from 'node:assert/strict';
import test from 'node:test';
import { createSpring, stepSpring } from '../src/physics/spring.js';

test('a spring settles on its target', () => {
  const spring = createSpring(0, 18, 1);
  let moving = true;
  for (let i = 0; i < 240 && moving; i += 1) moving = stepSpring(spring, 10, 1 / 60);
  assert.equal(spring.x, 10);
  assert.equal(spring.v, 0);
  assert.equal(moving, false);
});

test('low damping overshoots', () => {
  const spring = createSpring(0, 12, 0.34);
  let peak = 0;
  for (let i = 0; i < 180; i += 1) {
    stepSpring(spring, 1, 1 / 60);
    peak = Math.max(peak, spring.x);
  }
  assert.ok(peak > 1.02, `peak was ${peak}`);
});

test('reduced motion snaps', () => {
  const spring = createSpring(0, 18, 0.5);
  const moving = stepSpring(spring, 5, 1 / 60, true);
  assert.equal(spring.x, 5);
  assert.equal(spring.v, 0);
  assert.equal(moving, false);
});
