/**
 * Разбор ICY-метаданных (Icecast / Shoutcast).
 *
 * Поток с заголовком `Icy-MetaData: 1` устроен так: идут `metaint` байт аудио,
 * затем блок метаданных — 1 байт длины (длина строки = значение * 16), сама
 * строка вида "StreamTitle='Исполнитель - Трек';", добитая нулями до кратности 16.
 * Дальше снова `metaint` байт аудио и т.д.
 *
 * Класс не знает о сети: ему просто скармливают куски потока через push().
 */
export class IcyMetadataParser {
  /**
   * @param {number} metaint — значение заголовка icy-metaint (байт аудио до метаданных)
   */
  constructor(metaint) {
    this.metaint = metaint;
    this._audioLeft = metaint;
    this._buffer = new Uint8Array(0);
    this._decoder = new TextDecoder('utf-8');
  }

  /**
   * Принимает очередной кусок потока.
   * @param {Uint8Array} chunk
   * @returns {string[]} названия треков, встретившиеся в этом куске (обычно 0 или 1)
   */
  push(chunk) {
    const titles = [];

    const merged = new Uint8Array(this._buffer.length + chunk.length);
    merged.set(this._buffer);
    merged.set(chunk, this._buffer.length);
    const buf = merged;

    let pos = 0;

    for (;;) {
      // 1. Пропускаем аудио-байты до следующего блока метаданных.
      if (this._audioLeft > 0) {
        const skip = Math.min(this._audioLeft, buf.length - pos);
        pos += skip;
        this._audioLeft -= skip;
        if (this._audioLeft > 0) break; // кусок кончился раньше, чем начался блок
      }

      if (pos >= buf.length) break;

      // 2. Читаем длину блока метаданных.
      const len = buf[pos] * 16;
      pos++;

      if (len === 0) {
        // Пустой блок — названия нет, сразу начинается следующее аудио.
        this._audioLeft = this.metaint;
        continue;
      }

      if (buf.length - pos < len) {
        // Блок пришёл не целиком — возвращаем байт длины обратно и ждём ещё данных.
        pos--;
        break;
      }

      // 3. Разбираем строку метаданных.
      const text = this._decoder.decode(buf.subarray(pos, pos + len)).replace(/\0+$/, '');
      pos += len;
      this._audioLeft = this.metaint;

      const match = /StreamTitle='(.*?)';/s.exec(text);
      if (match) titles.push(match[1]);
    }

    // В буфере оставляем только недополученный хвост.
    this._buffer = buf.slice(pos);
    return titles;
  }
}
