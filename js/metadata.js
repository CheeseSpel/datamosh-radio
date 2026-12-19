import { IcyMetadataParser } from './icy.js';

/**
 * Читает название текущего трека из ICY-метаданных потока.
 *
 * Это отдельное «беззвучное» соединение с тем же потоком: звук идёт через
 * <audio> в RadioPlayer, а здесь мы только вычитываем метаданные из тела ответа.
 * Название трека — необязательная часть: если сервер не отдаёт ICY или запрос
 * не удался, читатель молча повторит попытку позже.
 */
export class IcyMetadataReader {
  /**
   * @param {string} url — адрес потока
   * @param {object} options
   * @param {(title: string) => void} options.onTitle — вызывается при смене названия трека
   * @param {number} [options.retryDelayMs] — пауза перед переподключением
   */
  constructor(url, { onTitle, retryDelayMs = 5000 } = {}) {
    this.url = url;
    this.onTitle = onTitle;
    this.retryDelayMs = retryDelayMs;

    this._running = false;
    this._abort = null;
    this._retryTimer = null;
  }

  /** Запускает чтение (идемпотентно). */
  start() {
    if (this._running) return;
    this._running = true;
    this._connect();
  }

  /** Останавливает чтение и разрывает соединение. */
  stop() {
    this._running = false;
    clearTimeout(this._retryTimer);
    this._retryTimer = null;
    if (this._abort) {
      this._abort.abort();
      this._abort = null;
    }
  }

  async _connect() {
    const ctrl = new AbortController();
    this._abort = ctrl;

    try {
      const res = await fetch(this.url, {
        headers: { 'Icy-MetaData': '1' },
        cache: 'no-store',
        signal: ctrl.signal,
      });

      const metaint = parseInt(res.headers.get('icy-metaint') || '0', 10);
      if (!res.ok || !res.body || !metaint) {
        throw new Error('ICY metadata is not available');
      }

      const parser = new IcyMetadataParser(metaint);
      const reader = res.body.getReader();

      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        for (const title of parser.push(value)) {
          this.onTitle?.(title);
        }
      }
    } catch (err) {
      if (ctrl.signal.aborted) return; // остановили вручную — переподключаться не нужно
    }

    if (!this._running) return;
    this._retryTimer = setTimeout(() => this._connect(), this.retryDelayMs);
  }
}
