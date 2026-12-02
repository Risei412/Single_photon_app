# Reproduce the neural-network fit

From the extracted demo directory, run `python training/train.py`. This optional step requires Node.js and a Python environment with NumPy installed. The script refits the weights in `src/ai-model.js` and rewrites `training/validation.json`. The demo ships with fitted weights and runs in a browser.

The training script samples the input domain using fixed NumPy seeds and calls the public `src/model.js` solver to produce labels. Sampling includes the interior, faces and edges of the input box. Training additionally includes the eight corners. Training, bandwidth selection and testing use separate sets of input coordinates. Only weights and aggregate error metrics are distributed.

Each pulse shape has its own Gaussian radial-basis-function neural network. The hidden layer has 270 fixed centers on a regular grid over the three normalized controls. Least squares fits the two output weight vectors to the solver's one-photon and multiphoton probabilities, with normalized pulse-area factors of a² and a⁴ respectively. The bandwidth shared by both networks is selected from three values by the smallest maximum absolute error on the validation set. The output transformation clips negative predictions and normalizes all three probabilities to sum to one. An area of zero gives the exact ground-state result.

The test report compares the exported JavaScript network with the public solver. The mean pools all three probabilities over all test conditions. The maximum is the largest observed absolute error across those comparisons. Multiplying an absolute error by 100 converts it to percentage points. These figures describe the tested inputs and the assumptions of the two-level model. NumPy and its linear algebra backend may give slightly different fitted weights across platforms.

## 日本語

学習を再現するには、Node.js と NumPy を導入した Python 環境で、展開先から `python training/train.py` を実行します。付属の二準位モデルで学習用の正解値を都度生成し、パルス形状ごとに RBF ニューラルネットワークの出力重みを学習します。学習・幅の選択・最終評価には、それぞれ異なる入力条件を使います。

実行すると、ブラウザーで使う重みと評価結果を更新します。`validation.json` の誤差は確率の絶対差です。100倍するとパーセントポイントになります。
