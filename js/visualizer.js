/**
 * Визуализатор эквалайзера: полоски над заголовком колеблются в такт звуку.
 *
 * Звук идёт из <audio> (RadioPlayer) через Web Audio API:
 *   <audio> → MediaElementSource → AnalyserNode → destination
 * AnalyserNode раз в кадр отдаёт спектр; для каждой полоски берётся своя
 * полоса частот (от басов слева к высоким справа). Громкость и плавность
 * подбираются сглаживанием: вверх полоска реагирует быстро, вниз — плавно.
 *
 * Если Web Audio недоступен, класс молча выключается, а CSS-анимация
 * эквалайзера остаётся как запасная.
 */

const BANDS = [
  // [от Гц, до Гц, усиление]
  [40, 200, 1.15],
  [200, 500, 1.2],
  [500, 1200, 1.25],
  [1200, 3200, 1.5],
  [3200, 9000, 1.8],
];

/** Минимальная высота полоски в покое, %. */
const MIN_HEIGHT = 12;
/** Максимальная высота, %. */
const MAX_HEIGHT = 100;
/** Порог тишины: всё, что тише, считаем нулём. */
const GATE = 0.06;

export class EqVisualizer {
  /**
   * @param {HTMLAudioElement} audio — элемент, звук которого анализируем
   * @param {Iterable<HTMLElement>} bars — полоски эквалайзера
   * @param {object} [options]
   * @param {number} [options.fftSize] — размер БПФ (степень двойки)
   * @param {number} [options.smoothing] — сглаживание анализатора 0…1
   * @param {(gain: GainNode) => void} [options.onGain] — вызывается после
   *   подключения графа: через узел можно управлять слышимой громкостью,
   *   не влияя на сигнал, который видит анализатор
   */
  constructor(audio, bars, { fftSize = 256, smoothing = 0.72, onGain } = {}) {
    this._audio = audio;
    this._bars = [...bars];
    this._fftSize = fftSize;
    this._smoothing = smoothing;
    this._onGain = onGain;

    this._levels = this._bars.map(() => 0);
    this._ctx = null;
    this._analyser = null;
    this._data = null;
    this._bands = null;
    this._raf = 0;
    this._active = false;
    this._want = false;
    this._unavailable = false;

    this._tick = this._tick.bind(this);
  }

  /** Запускает визуализацию (идемпотентно). Вызывать из жеста пользователя. */
  async start() {
    if (this._unavailable) return;
    this._want = true;
    if (this._active) return;

    try {
      if (!this._ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) {
          this._unavailable = true;
          return;
        }
        this._ctx = new AudioCtx();
      }

      if (this._ctx.state === 'suspended') {
        await this._ctx.resume();
      }
    } catch (err) {
      // Без жеста пользователя контекст мог не запуститься — попробуем позже.
      if (this._ctx?.state !== 'running') {
        this._want = false;
        return;
      }
    }

    if (!this._want || this._active) return;

    try {
      if (!this._analyser) this._connect();
    } catch (err) {
      this._unavailable = true;
      return;
    }

    this._active = true;
    document.body.classList.add('has-eq');
    cancelAnimationFrame(this._raf);
    this._raf = requestAnimationFrame(this._tick);
  }

  /** Останавливает анимацию и возвращает полоски в спокойное состояние. */
  stop() {
    this._want = false;
    this._active = false;
    cancelAnimationFrame(this._raf);
    this._raf = 0;
    document.body.classList.remove('has-eq');
    this._levels.fill(0);
    for (const bar of this._bars) bar.style.removeProperty('height');
  }

  _connect() {
    const ctx = this._ctx;
    const source = ctx.createMediaElementSource(this._audio);
    const analyser = ctx.createAnalyser();

    analyser.fftSize = this._fftSize;
    analyser.smoothingTimeConstant = this._smoothing;
    analyser.minDecibels = -85;
    analyser.maxDecibels = -15;

    // source → analyser → gain → destination: анализатор видит полный
    // сигнал, а громкость для слушателя регулируется после него.
    const gain = ctx.createGain();
    gain.gain.value = 1;

    source.connect(analyser);
    analyser.connect(gain);
    gain.connect(ctx.destination);

    this._analyser = analyser;
    this._gain = gain;
    this._onGain?.(gain);
    this._data = new Uint8Array(analyser.frequencyBinCount);
    this._bands = this._buildBands(
      ctx.sampleRate,
      analyser.fftSize,
      analyser.frequencyBinCount,
    );
  }

  _buildBands(sampleRate, fftSize, binCount) {
    const binHz = sampleRate / fftSize;
    return BANDS.map(([fromHz, toHz, gain]) => {
      const from = Math.max(1, Math.floor(fromHz / binHz));
      const to = Math.min(binCount, Math.max(from + 1, Math.ceil(toHz / binHz)));
      return { from, to, gain };
    });
  }

  _tick() {
    if (!this._active || !this._analyser) return;

    this._analyser.getByteFrequencyData(this._data);
    const data = this._data;

    for (let i = 0; i < this._bars.length; i++) {
      const band = this._bands[i] ?? this._bands[this._bands.length - 1];

      let sum = 0;
      let count = 0;
      for (let b = band.from; b < band.to; b++) {
        sum += data[b];
        count++;
      }

      const raw = count > 0 ? sum / count / 255 : 0;
      const energy = Math.min(1, Math.max(0, raw - GATE) * band.gain);
      const current = this._levels[i];
      // Быстрый подъём, плавное падение — как у настоящего эквалайзера.
      const speed = energy > current ? 0.5 : 0.1;
      const next = current + (energy - current) * speed;
      this._levels[i] = next;

      const height = MIN_HEIGHT + next * (MAX_HEIGHT - MIN_HEIGHT);
      this._bars[i].style.height = `${height.toFixed(1)}%`;
    }

    this._raf = requestAnimationFrame(this._tick);
  }
}
