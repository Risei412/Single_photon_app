// Evaluate the shipped JavaScript predictor directly against the public solver.
// Run from any directory: node tests/evaluate-ai.cjs
const assert = require('node:assert/strict');
const { simulate } = require('../src/model.js');
const { predict } = require('../src/ai-model.js');

const keys = ['p0', 'p1', 'pMulti'];
const perShape = 512;
const seed = 38174259;
let state = seed;
function random() {
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
  return (state + 0.5) / 4294967296;
}

function measure(inputs) {
  const sums = Object.fromEntries(keys.map(key => [key, 0]));
  const maxima = { ...sums };
  for (const input of inputs) {
    const prediction = predict(input);
    const reference = simulate(input);
    let total = 0;
    for (const key of keys) {
      assert.ok(Number.isFinite(prediction[key]) && prediction[key] >= 0 && prediction[key] <= 1);
      total += prediction[key];
      const errorPP = 100 * Math.abs(prediction[key] - reference[key]);
      sums[key] += errorPP;
      maxima[key] = Math.max(maxima[key], errorPP);
    }
    assert.ok(Math.abs(total - 1) < 1e-10);
    if (input.area === 0) assert.deepEqual([prediction.p0, prediction.p1, prediction.pMulti], [1, 0, 0]);
  }
  return {
    inputs: inputs.length,
    meanAbsoluteErrorPP: Object.fromEntries(keys.map(key => [key, sums[key] / inputs.length])),
    maxAbsoluteErrorPP: maxima
  };
}

const result = { seed, unit: 'percentage points', interior: {}, boundary: {} };
for (const shape of ['square', 'gaussian']) {
  const interior = Array.from({ length: perShape }, () => ({
    shape, duration: 0.1 + 2.9 * random(), area: 2 * random(), dephasing: random()
  }));
  const boundary = [];
  for (const duration of [0.1, 1, 3]) {
    for (const area of [0, 1e-8, 0.25, 1, 1.75, 2]) {
      for (const dephasing of [0, 0.5, 1]) {
        if (duration !== 1 || dephasing !== 0.5 || area === 0 || area === 2) {
          boundary.push({ shape, duration, area, dephasing });
        }
      }
    }
  }
  result.interior[shape] = measure(interior);
  result.boundary[shape] = measure(boundary);
}
console.log(JSON.stringify(result, null, 2));
