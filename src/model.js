// Resonant excitation of a single two-level emitter.
// Time is measured in radiative lifetimes. The initial state is the ground state.
(function () {
  "use strict";

  const steps = 1024;

  // A unit-area Gaussian amplitude over the normalized integration interval.
  // x is time in intensity FWHM, truncated to [-3, 3]. Evaluate at every
  // RK4 stage time and use Simpson quadrature for the finite pulse area.
  function gaussianEnvelope() {
    const samples = new Float64Array(2 * steps + 1);
    let weightedSum = 0;
    for (let i = 0; i < samples.length; i++) {
      const x = 6 * i / (2 * steps) - 3;
      samples[i] = Math.exp(-2 * Math.LN2 * x * x);
      const endpoint = i === 0 || i === 2 * steps;
      const weight = endpoint ? 1 : (i % 2 === 1 ? 4 : 2);
      weightedSum += weight * samples[i];
    }
    const integral = weightedSum / (6 * steps);
    return samples.map(value => value / integral);
  }

  const gaussian = gaussianEnvelope();

  function inRange(name, value, minimum, maximum) {
    if (!Number.isFinite(value) || value < minimum || value > maximum) {
      throw new RangeError(name + " must be a finite number between " + minimum + " and " + maximum + ".");
    }
  }

  // Each triple describes the unnormalized density matrix for exactly zero or
  // one photon emitted so far: [ground, excited, imaginary ground-excited coherence].
  // A second radiative emission transfers probability into the final accumulator.
  function derivative(state, output, angle, duration, coherenceDamping) {
    for (let offset = 0; offset <= 3; offset += 3) {
      const ground = state[offset];
      const excited = state[offset + 1];
      const coherence = state[offset + 2];
      const drive = angle * coherence;
      const incomingEmission = offset === 3 ? duration * state[1] : 0;
      output[offset] = incomingEmission - drive;
      output[offset + 1] = drive - duration * excited;
      output[offset + 2] = angle * (ground - excited) / 2 - coherenceDamping * coherence;
    }
    output[6] = duration * state[4];
  }

  function stage(output, state, slope, step) {
    for (let i = 0; i < state.length; i++) {
      output[i] = state[i] + step * slope[i];
    }
  }

  function simulate({duration, area, dephasing, shape = "square"}) {
    inRange("duration", duration, 0.1, 3);
    inRange("area", area, 0, 2);
    inRange("dephasing", dephasing, 0, 1);
    if (shape !== "square" && shape !== "gaussian") {
      throw new RangeError("shape must be square or gaussian.");
    }

    // Scale the entire integration interval to [0, 1].
    const angle = Math.PI * area;
    const isGaussian = shape === "gaussian";
    const span = (isGaussian ? 6 : 1) * duration;
    const coherenceDamping = span * (0.5 + dephasing);
    const state = new Float64Array([1, 0, 0, 0, 0, 0, 0]);
    const trial = new Float64Array(7);
    const k1 = new Float64Array(7);
    const k2 = new Float64Array(7);
    const k3 = new Float64Array(7);
    const k4 = new Float64Array(7);
    const step = 1 / steps;
    for (let n = 0; n < steps; n++) {
      const startDrive = isGaussian ? angle * gaussian[2 * n] : angle;
      const middleDrive = isGaussian ? angle * gaussian[2 * n + 1] : angle;
      const endDrive = isGaussian ? angle * gaussian[2 * n + 2] : angle;
      derivative(state, k1, startDrive, span, coherenceDamping);
      stage(trial, state, k1, step / 2);
      derivative(trial, k2, middleDrive, span, coherenceDamping);
      stage(trial, state, k2, step / 2);
      derivative(trial, k3, middleDrive, span, coherenceDamping);
      stage(trial, state, k3, step);
      derivative(trial, k4, endDrive, span, coherenceDamping);
      for (let i = 0; i < state.length; i++) {
        state[i] += step * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]) / 6;
      }
    }

    // After switch-off each remaining excited population emits one more photon.
    return {p0: state[0], p1: state[3] + state[1], pMulti: state[6] + state[4]};
  }

  if (typeof module === "object" && module.exports) {
    module.exports = {simulate};
  } else {
    globalThis.PhotonDemo = {simulate};
  }
})();
