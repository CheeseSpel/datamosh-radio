/**
 * Воспроизведение радиопотока.
 *
 * RadioPlayer ничего не знает про DOM: он управляет <audio> и сообщает о своём
 * состоянии событиями (EventTarget):
 *
 *   connecting — начинаем подключение к потоку
 *   playing    — звук пошёл
 *   buffering  — поток временно не доходит, идёт буферизация
 *   error      — поток недоступен / оборвался (дальше будет автопереподключение)
 *   stopped    — пользователь остановил воспроизведение
 */
export class RadioPlayer extends EventTarget {
  /**
   * @param {object} options
   * @param {string} options.url — адрес потока
   * @param {number} [options.reconnectDelayMs] — пауза перед переподключением
   * @param {number} [options.volume] — начальная громкость (0…1)
   */
  constructor({ url, reconnectDelayMs = 3000, volume = 0.8 }) {
    super();

    this.url = url;
    this.reconnectDelayMs = reconnectDelayMs;

    const initialVolume = Math.min(1, Math.max(0, volume));
    this._volume = initialVolume;
    this._gain = null; // узел громкости Web Audio (появляется после подключения визуализатора)

    this._audio = new Audio();
    this._audio.preload = 'none';
    this._audio.crossOrigin = 'anonymous'; // нужен для анализа звука (Web Audio)
    this._audio.volume = initialVolume;

    this._wantPlay = false; // пользователь хочет слушать
    this._retryTimer = null;

    this._audio.addEventListener('playing', () => {
      this._emit('playing');
    });

    this._audio.addEventListener('waiting', () => {
      if (this._wantPlay) this._emit('buffering');
    });

    this._audio.addEventListener('error', () => {
      if (!this._wantPlay) return;
      this._emit('error');
      this._scheduleRetry();
    });
  }

  /** true, пока пользователь хочет слушать (включая момент переподключения). */
  get isActive() {
    return this._wantPlay;
  }

  get volume() {
    return this._volume;
  }

  /** DOM-элемент <audio> — нужен визуализатору для анализа звука. */
  get audio() {
    return this._audio;
  }

  setVolume(value) {
    this._volume = Math.min(1, Math.max(0, value));

    if (this._gain) {
      // Звук идёт через Web Audio: громкость меняем после анализатора,
      // чтобы эквалайзер реагировал на музыку независимо от громкости.
      this._gain.gain.value = this._volume;
    } else {
      this._audio.volume = this._volume;
    }
  }

  /**
   * Передаёт управление громкостью узлу GainNode после анализатора.
   * Элемент <audio> при этом всегда играет на полной громкости, а слышимая
   * громкость задаётся усилителем.
   * @param {GainNode|null} gain
   */
  setOutputGain(gain) {
    this._gain = gain || null;
    if (this._gain) {
      this._audio.volume = 1;
      this._gain.gain.value = this._volume;
    } else {
      this._audio.volume = this._volume;
    }
  }

  /** Запускает воспроизведение (или переподключение). */
  async play() {
    this._wantPlay = true;
    this._clearRetry();

    if (!this._audio.getAttribute('src')) {
      this._audio.src = this.url;
    }

    this._emit('connecting');

    try {
      await this._audio.play();
    } catch (err) {
      if (err && err.name === 'AbortError') return; // запуск прервали — например, нажали «стоп»
      this._emit('error');
      this._scheduleRetry();
    }
  }

  /** Полностью останавливает воспроизведение и разрывает соединение с потоком. */
  stop() {
    this._wantPlay = false;
    this._clearRetry();

    this._audio.pause();
    this._audio.removeAttribute('src'); // иначе плеер продолжит держать соединение и буфер
    this._audio.load();

    this._emit('stopped');
  }

  _clearRetry() {
    clearTimeout(this._retryTimer);
    this._retryTimer = null;
  }

  _scheduleRetry() {
    if (!this._wantPlay || this._retryTimer) return;

    this._retryTimer = setTimeout(() => {
      this._retryTimer = null;
      if (!this._wantPlay) return;

      this._audio.removeAttribute('src');
      this._audio.load();
      this.play();
    }, this.reconnectDelayMs);
  }

  _emit(type) {
    this.dispatchEvent(new CustomEvent(type));
  }
}
