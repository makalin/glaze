import assert from 'node:assert/strict';
import test from 'node:test';
import { isVisibleColor, parseColor } from '../src/core/color.js';
import { materials } from '../src/materials/presets.js';
import { FRAGMENT, VERTEX } from '../src/shaders/glass.js';

test('parses hex and rgb', () => {
  const hex = parseColor('#ff5a36');
  assert.ok(Math.abs(hex[0] - 1) < 0.01);
  assert.ok(Math.abs(hex[1] - 90 / 255) < 0.01);
  assert.ok(Math.abs(hex[2] - 54 / 255) < 0.01);
  assert.deepEqual(parseColor('#abc'), parseColor('#aabbcc'));
  const rgb = parseColor('rgb(10, 20, 30)');
  assert.deepEqual(rgb, [10 / 255, 20 / 255, 30 / 255]);
});

test('transparent colors are invisible', () => {
  assert.equal(isVisibleColor('transparent'), false);
  assert.equal(isVisibleColor('rgba(0, 0, 0, 0)'), false);
  assert.equal(isVisibleColor('rgb(255, 80, 40)'), true);
});

test('materials and shaders are present', () => {
  for (const name of ['clear', 'frosted', 'tinted']) {
    assert.equal(materials[name].tint.length, 3);
    assert.ok(materials[name].refract > 0);
  }
  assert.match(VERTEX, /#version 300 es/);
  assert.match(FRAGMENT, /uRefract/);
  assert.match(FRAGMENT, /uDrop\b/);
  assert.match(FRAGMENT, /uBodyX/);
  assert.match(FRAGMENT, /uFieldRadius/);
});
