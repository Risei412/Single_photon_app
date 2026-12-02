"""Fit the browser RBF networks to the public two-level solver (Python 3 + NumPy + Node)."""
import json
import os
import re
import subprocess
from pathlib import Path

os.environ["OPENBLAS_NUM_THREADS"] = "1"
os.environ["MKL_NUM_THREADS"] = "1"
import numpy as np


HERE = Path(__file__).resolve().parent
MODEL = HERE.parent / "src" / "ai-model.js"
SHAPES = ["square", "gaussian"]
GRID = [6, 9, 5]
CENTERS = np.stack(np.meshgrid(*(np.arange(n) for n in GRID), indexing="ij"), axis=-1).reshape(-1, 3)


def sample(seed, interior, faces, edges, include_corners=False):
    """Independent random interior points, six faces, twelve edges and optional corners."""
    rng = np.random.default_rng(seed)
    parts = [rng.random((interior, 3))]
    for i in range(3):
        for value in [0, 1]:
            face = rng.random((faces, 3))
            face[:, i] = value
            parts.append(face)
    for i in range(3):
        for u in [0, 1]:
            for v in [0, 1]:
                edge = rng.random((edges, 3))
                edge[:, (i + 1) % 3] = u
                edge[:, (i + 2) % 3] = v
                parts.append(edge)
    if include_corners:
        parts.append(np.asarray(list(np.ndindex(2, 2, 2))))
    return np.concatenate(parts)


def label(x, use_exported_network=False):
    inputs = [{"shape": shape, "x": row} for shape in SHAPES for row in x.tolist()]
    command = ["node", str(HERE / "label.cjs")]
    if use_exported_network:
        command.append("--predict")
    worker = subprocess.run(command, input=json.dumps(inputs),
                            text=True, capture_output=True, check=True)
    return np.asarray(json.loads(worker.stdout)).reshape(len(SHAPES), len(x), 3)


def hidden(x, width):
    offsets = x[:, None, :] * (np.asarray(GRID) - 1) - CENTERS
    return np.exp(-0.5 * np.sum(offsets ** 2, axis=2) / width ** 2)


def fit(x, truth, width):
    neurons = hidden(x, width)
    weights = []
    for category, power in [(1, 2), (2, 4)]:
        # Fit both shapes at once to minimize squared probability error.
        design = neurons * x[:, 1:2] ** power
        coef, _, _, _ = np.linalg.lstsq(design, truth[:, :, category].T, rcond=1e-13)
        weights.append(coef.T)
    return np.stack(weights, axis=1)


def predict(x, width, weights):
    neurons = hidden(x, width)
    p1 = np.maximum(0, weights[:, 0] @ neurons.T * x[:, 1] ** 2)
    p_multi = np.maximum(0, weights[:, 1] @ neurons.T * x[:, 1] ** 4)
    probs = np.stack([np.maximum(0, 1 - p1 - p_multi), p1, p_multi], axis=-1)
    return probs / probs.sum(axis=-1, keepdims=True)


def score(truth, prediction):
    error = np.abs(truth - prediction)
    return {"meanAbsolute": float(error.mean()), "maxAbsolute": float(error.max()),
            "perOutputMax": error.max(axis=(0, 1)).tolist()}


def export(width, weights):
    rows = ["  // BEGIN LEARNED PARAMETERS", f"  const grid = {GRID};",
            f"  const width = {width};", "  const weights = {"]
    for shape, outputs in zip(SHAPES, weights):
        rows.append(f"    {shape}: [")
        for output in outputs:
            rows.append("      [")
            for start in range(0, len(output), 6):
                rows.append("        " + ", ".join(format(w, ".17g") for w in output[start:start+6]) + ",")
            rows.append("      ],")
        rows.append("    ],")
    rows.extend(["  };", "  // END LEARNED PARAMETERS"])
    source = MODEL.read_text(encoding="utf-8")
    updated, count = re.subn(r"  // BEGIN LEARNED PARAMETERS.*?  // END LEARNED PARAMETERS",
                             "\n".join(rows), source, count=1, flags=re.S)
    assert count == 1
    MODEL.write_text(updated, encoding="utf-8")


def main():
    train_x = sample(103, 1800, 120, 25, include_corners=True)
    valid_x = sample(204, 480, 35, 8)
    test_x = sample(305, 840, 60, 15)
    assert len(set(map(tuple, np.concatenate([train_x, valid_x, test_x])))) == sum(
        len(x) for x in (train_x, valid_x, test_x))
    print("Generating labels with src/model.js...", flush=True)
    train_y, valid_y = label(train_x), label(valid_x)
    # Select bandwidth using the maximum absolute error on validation only.
    best = None
    for width in [1.25, 1.65, 2.05]:
        weights = fit(train_x, train_y, width)
        metrics = score(valid_y, predict(valid_x, width, weights))
        print("Validation", width, metrics, flush=True)
        if best is None or metrics["maxAbsolute"] < best[0]:
            best = (metrics["maxAbsolute"], width, weights)
    _, width, weights = best
    # Evaluate the chosen model once on the independently sampled test set.
    export(width, weights)
    test_y = label(test_x)
    prediction = label(test_x, use_exported_network=True)
    assert np.isfinite(prediction).all() and np.min(prediction) >= 0
    assert np.max(np.abs(prediction.sum(axis=-1) - 1)) < 1e-12
    report = {
        "teacher": "src/model.js", "shapes": SHAPES, "gridPerShape": GRID,
        "bandwidthInGridSpacings": width,
        "sampleCountsBothShapes": {"training": 2*len(train_x), "validation": 2*len(valid_x),
                                   "test": 2*len(test_x)},
        "units": "absolute probability; multiply by 100 for percentage points",
        "outputOrder": ["P0", "P1", "P>=2"],
        "test": score(test_y, prediction),
        "byShape": {s: score(test_y[i:i+1], prediction[i:i+1]) for i, s in enumerate(SHAPES)}
    }
    (HERE / "validation.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
