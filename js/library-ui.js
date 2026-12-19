/**
 * Блок «История / Понравилось»: вкладки, списки треков, сердечки.
 *
 * Здесь только DOM: данные приходят из TrackHistory и Favorites, а о нажатии
 * на сердечко UI сообщает наружу через onToggleFavorite().
 */

const HEART_SVG =
  '<svg viewBox="0 0 24 24" aria-hidden="true">' +
  '<path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3' +
  'c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5' +
  'c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>';

export class LibraryUI {
  constructor() {
    this._tabs = [
      { tab: document.getElementById('tab-history'), panel: document.getElementById('panel-history') },
      { tab: document.getElementById('tab-favorites'), panel: document.getElementById('panel-favorites') },
    ];
    this._historyList = document.getElementById('history-list');
    this._historyEmpty = document.getElementById('history-empty');
    this._favoritesList = document.getElementById('favorites-list');
    this._favoritesEmpty = document.getElementById('favorites-empty');

    this._onToggleFavorite = null;
    this._bindTabs();
  }

  /** @param {(title: string) => void} handler — нажатие на сердечко */
  onToggleFavorite(handler) {
    this._onToggleFavorite = handler;
  }

  /**
   * @param {string[]} items — названия, новые сверху
   * @param {(title: string) => boolean} isFavorite
   */
  renderHistory(items, isFavorite) {
    this._renderList(this._historyList, this._historyEmpty, items, (title) => {
      const liked = isFavorite(title);
      return {
        liked,
        label: liked
          ? `Убрать из понравившихся: ${title}`
          : `Добавить в понравившиеся: ${title}`,
      };
    });
  }

  /** @param {string[]} items — названия, новые сверху */
  renderFavorites(items) {
    this._renderList(this._favoritesList, this._favoritesEmpty, items, (title) => ({
      liked: true,
      label: `Убрать из понравившихся: ${title}`,
    }));
  }

  _renderList(listEl, emptyEl, items, describe) {
    listEl.replaceChildren();

    for (const title of items) {
      const { liked, label } = describe(title);

      const row = document.createElement('li');
      row.className = 'track-row';

      const name = document.createElement('span');
      name.className = 'track-title';
      name.textContent = title;

      const heart = document.createElement('button');
      heart.type = 'button';
      heart.className = liked ? 'heart is-liked' : 'heart';
      heart.setAttribute('aria-pressed', String(liked));
      heart.setAttribute('aria-label', label);
      heart.title = liked ? 'Убрать из понравившихся' : 'Нравится';
      heart.innerHTML = HEART_SVG;
      heart.addEventListener('click', () => {
        this._onToggleFavorite?.(title);
      });

      row.append(name, heart);
      listEl.append(row);
    }

    emptyEl.hidden = items.length > 0;
  }

  _bindTabs() {
    this._tabs.forEach((entry, index) => {
      entry.tab.addEventListener('click', () => this._select(index));

      entry.tab.addEventListener('keydown', (event) => {
        const dir =
          event.key === 'ArrowRight' ? 1 :
          event.key === 'ArrowLeft' ? -1 : 0;
        if (!dir) return;

        event.preventDefault();
        const next = (index + dir + this._tabs.length) % this._tabs.length;
        this._select(next);
        this._tabs[next].tab.focus();
      });
    });
  }

  _select(index) {
    this._tabs.forEach((entry, i) => {
      const active = i === index;
      entry.tab.classList.toggle('is-active', active);
      entry.tab.setAttribute('aria-selected', String(active));
      entry.tab.tabIndex = active ? 0 : -1;
      entry.panel.hidden = !active;
    });
  }
}
