const { test } = require('node:test');
const assert = require('node:assert/strict');
const { simulate } = require('../src/model.js');

for (const shape of ['square', 'gaussian']) {
  test(`${shape}: a ground-state emitter stays dark without a drive`, () => {
    const { p0, p1, pMulti } = simulate({ shape, duration: 1, area: 0, dephasing: 1 });
    assert.equal(p0, 1);
    assert.equal(p1, 0);
    assert.equal(pMulti, 0);
  });
}

test('zero-photon probability agrees with the no-jump square-pulse solution', () => {
  // The ground component of the unnormalized no-jump state survives the
  // final relaxation without emitting. Its squared modulus gives P(0).
  for (const duration of [0.1, 1, 3]) {
    const omega = Math.PI / duration;
    const k = Math.sqrt(omega ** 2 / 4 - 1 / 16);
    const ground = Math.exp(-duration / 4) *
      (Math.cos(k * duration) + Math.sin(k * duration) / (4 * k));
    const { p0 } = simulate({ duration, area: 1, dephasing: 0, shape: 'square' });
    assert.ok(Math.abs(p0 - ground ** 2) < 1e-8);
  }
});
