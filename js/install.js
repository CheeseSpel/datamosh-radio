/**
 * Установка сайта как приложения (PWA).
 *
 * Кнопка «Установить приложение» показывается в мобильной версии всегда.
 * Если браузер прислал beforeinstallprompt (Chrome, Edge и др.) — по нажатию
 * открывается его системное окно установки. Если события нет (Samsung Internet,
 * Firefox, встроенные браузеры, iOS) — показываем плоскую подсказку с шагами
 * для конкретного браузера: как добавить сайт на главный экран вручную.
 */

/** Шаги установки для браузера пользователя. */
function stepsForBrowser() {
  const ua = navigator.userAgent || '';
  const isIOS =
    /iPad|iPhone|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  if (isIOS) {
    return [
      'Нажмите кнопку «Поделиться» (квадрат со стрелкой вверх).',
      'Выберите «На экран „Домой“».',
      'Нажмите «Добавить» — значок DATAMOSH появится на главном экране.',
    ];
  }

  if (/SamsungBrowser/i.test(ua)) {
    return [
      'Нажмите ☰ в правом нижнем углу Samsung Internet.',
      'Выберите «Добавить страницу» → «На главный экран» (или «Установить приложение», если такой пункт есть).',
      'Подтвердите — значок DATAMOSH появится на главном экране.',
      'Если не получилось, откройте сайт в Chrome и выберите ⋮ → «Установить приложение».',
    ];
  }

  if (/Android/i.test(ua) && /Chrome|Chromium|Edg/i.test(ua)) {
    return [
      'Нажмите ⋮ в правом верхнем углу Chrome.',
      'Выберите «Установить приложение» (или «Добавить на главный экран»).',
      'Подтвердите — значок DATAMOSH появится на главном экране и в списке приложений.',
    ];
  }

  if (/Android/i.test(ua)) {
    return [
      'Откройте меню браузера (⋮ или ☰).',
      'Выберите «Установить приложение» или «Добавить на главный экран».',
      'Подтвердите — значок DATAMOSH появится на главном экране.',
    ];
  }

  return [
    'Нажмите значок установки в адресной строке браузера или откройте меню ⋮.',
    'Выберите «Установить DATAMOSH RADIO» (в Chrome/Edge).',
    'Подтвердите — приложение откроется в отдельном окне.',
  ];
}

export function initInstallPrompt() {
  const button = document.getElementById('install');
  if (!button) return;

  const help = document.getElementById('install-help');
  const stepsList = document.getElementById('install-help-steps');
  const closeButton = document.getElementById('install-help-close');

  // Уже запущено как установленное приложение — кнопка не нужна.
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;
  if (standalone) {
    button.hidden = true;
    return;
  }

  let deferredPrompt = null;

  const showHelp = () => {
    if (!help || !stepsList) return;
    stepsList.replaceChildren(
      ...stepsForBrowser().map((text) => {
        const item = document.createElement('li');
        item.textContent = text;
        return item;
      }),
    );
    help.hidden = false;
    document.body.classList.add('help-open');
    closeButton?.focus();
  };

  const hideHelp = () => {
    if (!help || help.hidden) return;
    help.hidden = true;
    document.body.classList.remove('help-open');
    button.focus();
  };

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event;
    document.body.classList.add('can-install');
  });

  button.addEventListener('click', async () => {
    if (!deferredPrompt) {
      showHelp();
      return;
    }

    const promptEvent = deferredPrompt;
    deferredPrompt = null;
    document.body.classList.remove('can-install');

    try {
      promptEvent.prompt();
      await promptEvent.userChoice;
    } catch {
      // Браузер не смог показать системное окно — покажем инструкцию.
      showHelp();
    }
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    document.body.classList.remove('can-install');
    button.hidden = true;
    hideHelp();
  });

  closeButton?.addEventListener('click', hideHelp);
  help?.addEventListener('click', (event) => {
    if (event.target === help) hideHelp();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') hideHelp();
  });
}
