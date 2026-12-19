/**
 * Связка логики с DOM: кнопка, слайдер громкости, подписи и Media Session.
 * Здесь нет ни сети, ни <audio> — только обновление интерфейса.
 */
export class PlayerUI {
  /**
   * @param {object} options
   * @param {string} options.stationName — название станции для подписей
   */
  constructor({ stationName }) {
    this.stationName = stationName;

    this._btn = document.getElementById('play');
    this._trackEl = document.getElementById('track');
    this._statusEl = document.getElementById('status');
    this._volumeEl = document.getElementById('volume');

    // Текст-подсказка из разметки — показываем его, когда радио выключено.
    this._hint = this._trackEl.textContent.trim();
  }

  /** Клик по кнопке Play/Stop. @param {() => void} handler */
  onToggle(handler) {
    this._btn.addEventListener('click', handler);
  }

  /** Перемещение слайдера громкости. @param {(value: number) => void} handler — value в диапазоне 0…1 */
  onVolumeInput(handler) {
    this._volumeEl.addEventListener('input', () => {
      handler(Number(this._volumeEl.value) / 100);
    });
  }

  /** @param {boolean} playing */
  setPlaying(playing) {
    document.body.classList.toggle('playing', playing);
    this._btn.setAttribute('aria-label', playing ? 'Остановить' : 'Слушать');
  }

  /** @param {string} text */
  setStatus(text) {
    this._statusEl.textContent = text;
  }

  /** @param {string} [title] — название трека; если пусто, показываем название станции */
  setTrack(title = '') {
    const text = title || `${this.stationName} — прямой эфир`;
    this._trackEl.textContent = text;
    this._setMediaTitle(text);
  }

  /** Возвращает подсказку «Нажмите ▶…» и очищает название трека. */
  showHint() {
    this._trackEl.textContent = this._hint;
    this._setMediaTitle(this.stationName);
  }

  /** @param {number} value — громкость 0…1 */
  setVolume(value) {
    this._volumeEl.value = String(Math.round(value * 100));
  }

  _setMediaTitle(title) {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title,
        artist: this.stationName,
      });
    } catch (err) {
      /* Media Session необязателен */
    }
  }
}
