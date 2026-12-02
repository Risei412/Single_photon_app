// Each ribbon represents one possible photon count after one excitation cycle.
// At every vertical cross-section its width is 38 SVG units times its probability.
(() => {
  "use strict";

  const panels = new WeakMap();
  let nextId = 0;
  const centerY = 106;
  const totalWidth = 38;
  const outcomes = [
    { key: "p0", packetSize: 0, y: 43, bend: -7, color: "#bbccd7", light: "#ecf4f8" },
    { key: "p1", packetSize: 1, y: 106, bend: 10, color: "#80e0c6", light: "#dcfff4" },
    { key: "pMulti", packetSize: 2, y: 169, bend: 7, color: "#f4b17b", light: "#ffead1" }
  ];
  const words = {
    ja: { pulse: "励起パルス", emitter: "発光体", p0: "0 光子", p1: "1 光子", pMulti: "2 光子以上",
      title: "AI予測の確率分布", physics: "物理ソルバー", empty: "入力値を確認してください" },
    en: { pulse: "Pulse", emitter: "Emitter", p0: "0 photons", p1: "1 photon", pMulti: "≥2 photons",
      title: "AI-predicted photon count probabilities", physics: "Physics solver", empty: "Check the input values" }
  };

  function add(parent, tag, attributes = {}) {
    const element = parent.ownerDocument.createElementNS(parent.namespaceURI, tag);
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
    parent.appendChild(element);
    return element;
  }

  function label(parent, x, y, size, color, anchor = "start") {
    return add(parent, "text", { x, y, fill: color, "font-size": size, "font-weight": "600",
      "text-anchor": anchor, "dominant-baseline": "central" });
  }

  function paint(defs, kind, id, attributes, stops) {
    const grad = add(defs, kind, { id, ...attributes });
    for (const [offset, color, opacity] of stops) {
      add(grad, "stop", { offset, "stop-color": color, "stop-opacity": opacity });
    }
    return `url(#${id})`;
  }

  // The circles in a packet move together along the ribbon centerline.
  // Static offset distances keep packets distributed when motion is reduced.
  function createPackets(layer, count, color) {
    if (count === 0) return [];
    return [0.18, 0.51, 0.84].map(phase => {
      const group = add(layer, "g", { class: "photon-packet", fill: color });
      group.style.offsetDistance = (phase * 100) + "%";
      group.style.animationDelay = (-phase * 4) + "s";
      const dots = Array.from({ length: count }, (_, i) =>
        add(group, "circle", { cx: count === 1 ? 0 : (i - 0.5) * 7, cy: 0 }));
      return { group, dots };
    });
  }

  function create(svg) {
    const id = "photonflow-" + ++nextId;
    svg.setAttribute("viewBox", "0 0 400 212");
    svg.setAttribute("role", "img");
    svg.classList.add("photon-flow-diagram");
    const defs = add(svg, "defs");
    const style = add(defs, "style");
    style.textContent = `
      .photon-packet {
        offset-anchor: 0px 0px; offset-rotate: auto; transform-box: view-box;
        animation: photonTravel 4s linear infinite;
      }
      .photon-flow-diagram[data-paused="true"] .photon-packet { animation-play-state: paused; }
      @media (prefers-reduced-motion: reduce) {
        .photon-flow-diagram .photon-packet { animation: none; }
      }
      @keyframes photonTravel { from { offset-distance: 0%; } to { offset-distance: 100%; } }
    `;
    const field = paint(defs, "radialGradient", id + "-field",
      { cx: "30%", cy: "50%", r: "76%" },
      [["0%", "#173d4e", 1], ["100%", "#0c2030", 1]]);
    add(svg, "rect", { width: 400, height: 212, rx: 12, fill: field });

    const content = add(svg, "g");
    const grid = add(content, "g", { stroke: "#81b7bd", opacity: 0.09, "stroke-width": 0.6 });
    for (const x of [25, 65, 105, 145, 185, 225, 265, 305]) {
      add(grid, "path", { d: `M${x} 15V197` });
    }
    for (const y of [43, 74.5, 106, 137.5, 169]) add(grid, "path", { d: `M12 ${y}H307` });

    const fills = add(content, "g");
    const particles = add(content, "g", { "aria-hidden": "true" });
    const outlines = add(content, "g", {
      fill: "none", stroke: "#f2f9fc", "stroke-opacity": 0.65, "pointer-events": "none"
    });
    const branches = outcomes.map(outcome => {
      const fill = paint(defs, "linearGradient", id + "-" + outcome.key,
        { gradientUnits: "userSpaceOnUse", x1: 92, y1: 0, x2: 306, y2: 0 },
        [["0%", "#6cbfb6", 0.55], ["42%", outcome.color, 0.64], ["100%", outcome.color, 0.86]]);
      const bandId = id + "-band-" + outcome.key;
      const band = add(fills, "path", { id: bandId, fill, "data-outcome": outcome.key });
      const clip = add(defs, "clipPath", { id: bandId + "-clip" });
      add(clip, "use", { href: "#" + bandId });
      const packetLayer = add(particles, "g", {
        "data-particles": outcome.key, "clip-path": `url(#${bandId}-clip)`
      });
      const packets = createPackets(packetLayer, outcome.packetSize, outcome.light);
      const outline = add(outlines, "path", {
        "data-reference": outcome.key, "stroke-width": 0.9, "vector-effect": "non-scaling-stroke"
      });
      const text = label(content, 316, outcome.y, 14.1, outcome.light);
      return { outcome, band, packetLayer, packets, outline, text };
    });

    const glow = paint(defs, "radialGradient", id + "-halo", {},
      [["0%", "#abffee", 0.4], ["82%", "#67ddc8", 0.09], ["100%", "#67ddc8", 0]]);
    add(content, "circle", { cx: 92, cy: centerY, r: 31, fill: glow });
    add(content, "circle", { cx: 92, cy: centerY, r: 21, fill: "#193e4a", stroke: "#74c3bc" });
    add(content, "circle", { cx: 92, cy: centerY, r: 16.4, fill: "none", stroke: "#61999c",
      "stroke-width": 0.7, "stroke-dasharray": "44 6 16 9" });
    add(content, "circle", { cx: 92, cy: centerY, r: 5.4, fill: "#d6fff2" });
    add(content, "circle", { cx: 92, cy: centerY, r: 10.3, fill: "none", stroke: "#a2ded2",
      "stroke-width": 0.65 });
    const pulse = add(content, "path", { fill: "none", stroke: "#d5edea", "stroke-width": 1.8,
      "stroke-linejoin": "round" });
    const pulseLabel = label(content, 36, 143, 11.8, "#d6e3e7", "middle");
    const emitter = label(content, 94, 143, 11.8, "#d6e3e7", "middle");
    const placeholder = label(svg, 200, centerY, 14.5, "#d6e3e7", "middle");
    return { content, branches, pulse, pulseLabel, emitter, placeholder };
  }

  // These cross-sections trace a smooth cubic centerline. The two band edges
  // share its shape, so their vertical distance stays equal to the assigned width.
  function curve(start, end, bend, offset, reverse = false) {
    const s = start + offset;
    const e = end + offset;
    const m = e + bend;
    return reverse
      ? `L305 ${e} C264 ${e} 250 ${m} 215 ${m} C165 ${m} 148 ${s} 92 ${s}`
      : `M92 ${s} C148 ${s} 165 ${m} 215 ${m} C250 ${m} 264 ${e} 305 ${e}`;
  }

  function bandPath(start, outcome, width) {
    return curve(start, outcome.y, outcome.bend, -width / 2) +
      curve(start, outcome.y, outcome.bend, width / 2, true) + "Z";
  }

  function render(svg, { result, reference, language, shape }) {
    if (!panels.has(svg)) panels.set(svg, create(svg));
    const panel = panels.get(svg);
    const locale = language === "ja" ? "ja" : "en";
    const msg = words[locale];
    const valid = result && outcomes.every(({key}) => Number.isFinite(result[key]) &&
      result[key] >= 0 && result[key] <= 1);
    panel.content.style.display = valid ? "" : "none";
    panel.placeholder.style.display = valid ? "none" : "";
    if (!valid) {
      panel.placeholder.textContent = msg.empty;
      svg.setAttribute("aria-label", msg.empty);
      return;
    }

    panel.pulseLabel.textContent = msg.pulse;
    panel.emitter.textContent = msg.emitter;
    panel.pulse.setAttribute("d", result.p0 === 1 ? "M13 106H71" : shape === "gaussian"
      ? "M13 106C21 106 23 105 27 99C31 92 33 78 38 78C43 78 45 92 49 99C53 105 55 106 63 106H71"
      : "M13 106H25V82H49V106H71");
    const format = new Intl.NumberFormat(locale, {style: "percent", maximumFractionDigits: 2});
    const summary = [msg.title];
    let edge = centerY - totalWidth / 2;
    for (const { outcome, text, band, packetLayer, packets, outline } of panel.branches) {
      const probability = result[outcome.key];
      const width = probability * totalWidth;
      const start = edge + width / 2;
      band.setAttribute("d", bandPath(start, outcome, width));
      band.setAttribute("data-width", width);
      packetLayer.style.display = width > 0 ? "" : "none";
      const centerline = curve(start, outcome.y, outcome.bend, 0);
      for (const { group, dots } of packets) {
        group.style.offsetPath = `path("${centerline}")`;
        for (const dot of dots) dot.setAttribute("r", Math.min(2.55, width * 0.4));
      }
      const referenceWidth = reference ? totalWidth * reference[outcome.key] : 0;
      outline.style.display = referenceWidth > 0 ? "" : "none";
      if (referenceWidth > 0) {
        outline.setAttribute("d", bandPath(start, outcome, referenceWidth));
      }
      text.textContent = msg[outcome.key];
      const direct = reference ? `, ${msg.physics} ${format.format(reference[outcome.key])}` : "";
      summary.push(`${text.textContent} ${format.format(probability)}${direct}`);
      edge += width;
    }
    svg.setAttribute("aria-label", summary.join(", "));
  }

  window.PhotonFlow = { render };
})();
