/**
 * Установка сайта как приложения (PWA).
 *
 * Chromium присылает beforeinstallprompt, когда сайт соответствует критериям
 * установки (manifest, иконки, service worker). Событие перехватываем и
 * показываем свою кнопку «Установить приложение» на мобильном экране.
 * На iOS такого события нет — там установка через «Поделиться → На экран
 * „Домой“», поэтому кнопка просто не появляется.
 */

export function initInstallPrompt() {
  const button = document.getElementById('install');
  if (!button) return;

  let deferredPrompt = null;

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event;
    document.body.classList.add('can-install');
  });

  button.addEventListener('click', async () => {
    if (!deferredPrompt) return;

    deferredPrompt.prompt();
    try {
      await deferredPrompt.userChoice;
    } catch {
      /* пользователь закрыл диалог */
    }

    deferredPrompt = null;
    document.body.classList.remove('can-install');
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    document.body.classList.remove('can-install');
  });

  // Уже запущено как установленное приложение — кнопка не нужна.
  if (window.matchMedia('(display-mode: standalone)').matches) {
    document.body.classList.remove('can-install');
  }
}
