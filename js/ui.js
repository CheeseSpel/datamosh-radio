import { splitIcyTitle, toTrack } from './track.js';

/**
 * Связка логики с DOM: обложка, подписи, кнопка, громкость и Media Session.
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
    this._statusEl = document.getElementById('status');
    this._volumeEl = document.getElementById('volume');
    this._favBtn = document.getElementById('now-favorite');

    this._coverEl = document.getElementById('cover');
    this._coverImg = document.getElementById('cover-img');
    this._titleEl = document.getElementById('track-title');
    this._artistEl = document.getElementById('track-artist');

    // Текст-подсказка из разметки — показываем его, когда радио выключено.
    this._hint = this._titleEl.textContent.trim();
    this._artUrl = '';
    this._lastMedia = null;
    this._mediaLiked = false;

    this._coverImg.addEventListener('load', () => {
      this._coverEl.classList.add('has-art');
    });
    this._coverImg.addEventListener('error', () => {
      this._coverEl.classList.remove('has-art');
    });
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

  /** Клик по сердечку текущего трека. @param {() => void} handler */
  onToggleFavorite(handler) {
    this._favBtn.addEventListener('click', handler);
  }

  /**
   * Состояние сердечка текущего трека в строке управления.
   * @param {object} options
   * @param {boolean} options.visible — есть ли текущий трек (иначе кнопка скрыта)
   * @param {boolean} options.liked — трек уже в избранном
   * @param {string} options.label — подпись трека для доступности
   */
  setFavorite({ visible, liked, label }) {
    const btn = this._favBtn;
    const name = label ? `: ${label}` : '';

    btn.hidden = !visible;
    btn.classList.toggle('is-liked', Boolean(visible && liked));
    btn.setAttribute('aria-pressed', String(Boolean(visible && liked)));
    btn.setAttribute(
      'aria-label',
      liked ? `Убрать из избранного${name}` : `Добавить в избранное${name}`,
    );
    btn.title = liked ? 'Убрать из избранного' : 'В избранное';

    // В уведомлении и на экране блокировки лайкнутый трек помечается ♥.
    this._setMediaFavorite(Boolean(visible && liked));
  }

  /** @param {boolean} playing */
  setPlaying(playing) {
    document.body.classList.toggle('playing', playing);
    if (playing) this.setPaused(false);
    this._btn.setAttribute('aria-label', playing ? 'Остановить' : 'Слушать');
  }

  /** @param {boolean} paused — обложка размывается и показывает знак паузы */
  setPaused(paused) {
    document.body.classList.toggle('paused', paused);
  }

  /** @param {string} text */
  setStatus(text) {
    this._statusEl.textContent = text;
  }

  /**
   * Показывает текущий трек: название, автора и (если есть) обложку.
   * @param {object|string} track — запись трека или строка ICY
   * @param {object} [options]
   * @param {boolean} [options.clearArt] — убрать старую обложку, если новой нет
   * @param {boolean} [options.keepArt] — не трогать обложку (когда пришла только
   *   строка ICY, а обложка уже загружена из API)
   */
  setTrack(track, { clearArt = false, keepArt = false } = {}) {
    let t;
    if (typeof track === 'string') {
      const parsed = splitIcyTitle(track);
      t = { title: parsed.title, artist: parsed.artist, art: '', at: 0 };
    } else {
      t = toTrack(track);
    }

    if (!t.title) {
      this.showHint();
      return;
    }

    this._titleEl.textContent = t.title;
    this._artistEl.textContent = t.artist;
    this._artistEl.hidden = !t.artist;

    if (t.art) {
      this._setArtwork(t.art);
    } else if (clearArt) {
      this.clearArtwork();
    } else if (!keepArt) {
      this.clearArtwork();
    }

    this._setMedia(t, false);
  }

  /** Убирает обложку и возвращает плоскую заглушку. */
  clearArtwork() {
    this._artUrl = '';
    this._coverEl.classList.remove('has-art');
    this._coverImg.removeAttribute('src');
  }

  /** Возвращает подсказку «Нажмите ▶…» и очищает название трека. */
  showHint() {
    this.setPaused(false);
    this._titleEl.textContent = this._hint;
    this._artistEl.textContent = '';
    this._artistEl.hidden = true;
    this.clearArtwork();
    this._setMedia({ title: this.stationName, artist: '' }, false);
  }

  /** @param {number} value — громкость 0…1 */
  setVolume(value) {
    this._volumeEl.value = String(Math.round(value * 100));
  }

  _setArtwork(url) {
    if (url === this._artUrl && this._coverEl.classList.contains('has-art')) return;

    this._artUrl = url;
    this._coverEl.classList.remove('has-art');
    this._coverImg.src = url;
  }

  /**
   * Запоминает трек для Media Session и обновляет метаданные.
   * @param {object} track
   * @param {boolean} liked — добавить ли к названию ♥ (видно на экране блокировки)
   */
  _setMedia(track, liked = false) {
    this._lastMedia = track;
    this._mediaLiked = liked;
    this._writeMedia(track, liked);
  }

  /** Меняет только пометку ♥ в метаданных, не трогая остальное. */
  _setMediaFavorite(liked) {
    if (liked === this._mediaLiked) return;
    this._mediaLiked = liked;
    if (this._lastMedia) this._writeMedia(this._lastMedia, liked);
  }

  _writeMedia(track, liked) {
    if (!('mediaSession' in navigator)) return;
    try {
      const artwork = track.art
        ? [{ src: track.art, sizes: '512x512', type: 'image/jpeg' }]
        : [];
      navigator.mediaSession.metadata = new MediaMetadata({
        title: liked && track.title ? `${track.title} ♥` : track.title,
        artist: track.artist || this.stationName,
        artwork,
      });
    } catch (err) {
      /* Media Session необязателен */
    }
  }
}
