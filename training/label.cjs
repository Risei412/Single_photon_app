// Evaluate synthetic conditions with the teacher or the exported browser network.
const fs = require('node:fs');
const evaluate = process.argv[2] === '--predict'
  ? require('../src/ai-model.js').predict
  : require('../src/model.js').simulate;
const inputs = JSON.parse(fs.readFileSync(0, 'utf8'));
const labels = inputs.map(({ shape, x }) => {
  const [t, a, d] = x;
  const { p0, p1, pMulti } = evaluate({
    shape, duration: 0.1 + 2.9 * t, area: 2 * a, dephasing: d
  });
  return [p0, p1, pMulti];
});
process.stdout.write(JSON.stringify(labels));
