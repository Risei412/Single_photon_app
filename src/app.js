(() => {
  "use strict";

  const messages = {
    ja: {
      language: "表示言語",
      title: "単一光子放出のAI予測",
      intro: "パルスの条件を変えて、二準位発光体が放出する光子の数をAIで予測し、物理モデルの計算値と比較できます。",
      inputs: "パルスと発光体",
      shape: "パルス形状",
      square: "矩形",
      gaussian: "ガウス",
      duration: "パルス幅",
      squareHint: "矩形パルスの全幅を放射寿命 τ で指定（0.1〜3）",
      gaussianHint: "ガウスパルスの強度半値全幅を放射寿命 τ で指定（0.1〜3）",
      area: "パルス面積",
      areaHint: "π を単位に指定（0〜2）",
      dephasing: "純粋位相緩和率",
      dephasingHint: "放射減衰率 Γ = 1/τ を単位に指定（0〜1）",
      reset: "初期値に戻す",
      results: "AIが予測した光子数分布",
      resultsHint: "パルス終了後の緩和を含む、1パルスあたりの確率",
      flowHint: "流れの太さが、各結果の予測確率を表します。",
      overlayHint: "薄い輪郭は物理ソルバーで求めた確率を表します。",
      pauseFlow: "動きを止める",
      resumeFlow: "動きを再開",
      one: "1光子",
      zero: "0光子",
      many: "2光子以上",
      compare: "物理モデルの計算値と比較する",
      count: "光子数",
      estimate: "AI予測",
      direct: "直接計算",
      difference: "差",
      differenceHint: "差は「AI予測 − 直接計算」で、単位はパーセントポイントです。",
      model: "AIの学習方法と物理モデル",
      trainingText: "AIは、一般的な二準位発光体の物理モデルで生成した合成データだけを学習したニューラルネットワークです。AI予測も物理モデルの直接計算も、このブラウザー内で実行します。",
      modelText: "発光体は基底状態から出発し、共鳴パルスで励起されます。放射減衰による光子を数え、励起が完全に緩和するまで集計します。各パルスは独立で、確率は集光・検出前の放出光子についての値です。",
      invalid: (name, min, max) => name + "に " + min + " から " + max + " の範囲の数値を入力してください。",
      failure: "計算できませんでした。ファイル一式を同じフォルダーに展開してから、再度開いてください。"
    },
    en: {
      language: "Display language",
      title: "AI prediction of single-photon emission",
      intro: "Change the pulse to predict how many photons a two-level emitter releases, then compare the AI prediction with a direct physics calculation.",
      inputs: "Pulse and emitter",
      shape: "Pulse shape",
      square: "Square",
      gaussian: "Gaussian",
      duration: "Pulse duration",
      squareHint: "Full square-pulse width in radiative lifetimes τ (0.1–3)",
      gaussianHint: "Gaussian intensity FWHM in radiative lifetimes τ (0.1–3)",
      area: "Pulse area",
      areaHint: "In units of π (0–2)",
      dephasing: "Pure dephasing rate",
      dephasingHint: "In units of the radiative decay rate Γ = 1/τ (0–1)",
      reset: "Restore defaults",
      results: "AI photon-count prediction",
      resultsHint: "Probability per pulse, including relaxation after excitation",
      flowHint: "The width of each stream shows its predicted probability.",
      overlayHint: "The pale outlines show the probabilities from the physics solver.",
      pauseFlow: "Pause motion",
      resumeFlow: "Resume motion",
      one: "One photon",
      zero: "Zero photons",
      many: "Two or more photons",
      compare: "Compare with the physics model",
      count: "Photons",
      estimate: "AI",
      direct: "Physics",
      difference: "Difference",
      differenceHint: "The difference is AI minus physics, in percentage points.",
      model: "AI training and physics model",
      trainingText: "The neural network learned from synthetic examples generated entirely by a physics model of a generic two-level emitter. Both AI prediction and direct physics calculation run in this browser.",
      modelText: "A resonant pulse excites an emitter initially in its ground state. The model counts photons from radiative decay through complete relaxation. Each pulse is independent. Probabilities refer to emission before collection and detection.",
      invalid: (name, min, max) => "Enter a value between " + min + " and " + max + " for " + name.toLowerCase() + ".",
      failure: "The calculation could not run. Extract all files together and reopen the simulator."
    }
  };

  const fields = ["duration", "area", "dephasing"];
  const counts = ["p0", "p1", "pMulti"];
  const byId = (id) => document.getElementById(id);
  const shape = byId("shape");
  const form = byId("settings");
  const comparison = byId("compare");
  const flow = byId("photon-flow");
  const motionButton = byId("flow-motion");
  const languageKey = "photon-demo-display-language";
  let language = navigator.language.toLowerCase().startsWith("ja") ? "ja" : "en";
  try {
    const saved = localStorage.getItem(languageKey);
    if (saved === "ja" || saved === "en") language = saved;
  } catch {
    // Local file viewers may disable storage. Switching still works for this visit.
  }

  function showDistribution(result, reference) {
    const format = new Intl.NumberFormat(language, {
      style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2
    });
    const detailFormat = new Intl.NumberFormat(language, {
      style: "percent", minimumFractionDigits: 3, maximumFractionDigits: 3
    });
    const pointFormat = new Intl.NumberFormat(language, {
      minimumFractionDigits: 3, maximumFractionDigits: 3, signDisplay: "exceptZero"
    });
    for (const count of counts) {
      const value = result ? result[count] : 0;
      byId("out-" + count).textContent = result ? format.format(value) : "—";
      if (comparison.open) {
        byId("ai-" + count).textContent = result ? detailFormat.format(value) : "—";
        byId("ref-" + count).textContent = reference ? detailFormat.format(reference[count]) : "—";
        byId("diff-" + count).textContent = result && reference ?
          pointFormat.format((value - reference[count]) * 100) : "—";
      }
    }
  }

  function calculate() {
    const msg = messages[language];
    const params = { shape: shape.value };
    let error = "";
    byId("duration-hint").textContent = shape.value === "gaussian" ? msg.gaussianHint : msg.squareHint;
    for (const id of fields) {
      const field = byId(id);
      const value = field.valueAsNumber;
      const valid = field.validity.valid && Number.isFinite(value);
      field.setAttribute("aria-invalid", String(!valid));
      if (valid) {
        params[id] = value;
        byId(id + "-slider").value = field.value;
      } else if (!error) {
        error = msg.invalid(msg[id], field.min, field.max);
      }
    }
    let result = null;
    let reference = null;
    if (!error) {
      try {
        result = window.PhotonAI.predict(params);
        if (comparison.open) reference = window.PhotonDemo.simulate(params);
      } catch {
        error = msg.failure;
      }
    }
    byId("status").textContent = error;
    showDistribution(result, reference);
    byId("flow-reference-key").hidden = !(result && reference);
    window.PhotonFlow.render(flow, { result, reference, language, shape: shape.value });
  }

  function updateMotionLabel() {
    motionButton.textContent = flow.dataset.paused === "true"
      ? messages[language].resumeFlow : messages[language].pauseFlow;
  }
  motionButton.addEventListener("click", () => {
    flow.dataset.paused = String(flow.dataset.paused !== "true");
    updateMotionLabel();
  });

  function translate() {
    const msg = messages[language];
    document.documentElement.lang = language;
    document.title = msg.title;
    updateMotionLabel();
    for (const el of document.querySelectorAll("[data-text]")) {
      el.textContent = msg[el.dataset.text];
    }
    for (const el of document.querySelectorAll("[data-aria]")) {
      el.setAttribute("aria-label", msg[el.dataset.aria]);
    }
    for (const button of document.querySelectorAll("[data-lang]")) {
      button.setAttribute("aria-pressed", String(button.dataset.lang === language));
    }
    calculate();
  }

  for (const button of document.querySelectorAll("[data-lang]")) {
    button.addEventListener("click", () => {
      language = button.dataset.lang;
      try { localStorage.setItem(languageKey, language); } catch { /* Storage is optional. */ }
      translate();
    });
  }
  for (const id of fields) {
    byId(id + "-slider").addEventListener("input", (event) => {
      byId(id).value = event.target.value;
    });
  }
  form.addEventListener("input", calculate);
  comparison.addEventListener("toggle", calculate);
  form.addEventListener("submit", (event) => event.preventDefault());
  // Wait until the browser has restored the form controls to their defaults.
  form.addEventListener("reset", () => setTimeout(calculate, 0));
  translate();
})();
