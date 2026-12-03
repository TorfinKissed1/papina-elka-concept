/* Свой выпадающий список для всех страниц: на компьютере панель под кнопкой, на телефоне лист снизу.
   Работает через делегирование, поэтому годится и для карточек, которые рисуются скриптом.
   Выбор сообщается событием pb:select на корневом .select, в detail лежит value. */
(function (PB) {
  const SWIPE_CLOSE = 60;
  // animationend приходит не всегда (iPhone, свёрнутая вкладка): без запасного таймера список застрял бы
  // закрывающимся, и кнопка его больше не открывала бы.
  const CLOSE_FALLBACK = 500;
  const phone = matchMedia('(max-width: 768px)');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function esc(text) {
    return String(text).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
  }

  // options: [{ value, label, meta }], meta (цена, примечание) стоит справа в строке списка.
  function html({ title, value, options, modifier = '', name = '' }) {
    const current = options.find((option) => option.value === value) || options[0];
    const rows = options.map((option) => {
      const active = option.value === current.value;
      const meta = option.meta ? `<span class="select__meta">${option.meta}</span>` : '';
      return `<button class="select__option${active ? ' select__option--active' : ''}" type="button" role="option"
        aria-selected="${active}" data-value="${esc(option.value)}"><span data-select-text>${esc(option.label)}</span>${meta}</button>`;
    }).join('');
    const currentMeta = current.meta ? `<span class="select__current-meta" data-select-meta>${current.meta}</span>` : '';
    return `
      <div class="select ${modifier}" data-select data-name="${esc(name)}" data-value="${esc(current.value)}">
        <button class="select__button" type="button" aria-haspopup="listbox" aria-expanded="false" aria-label="${esc(title)}" data-select-button>
          <span class="select__label" data-select-label>${esc(current.label)}</span>${currentMeta}
          <svg class="icon icon--size_s select__arrow" aria-hidden="true"><use href="#chevron-down"></use></svg>
        </button>
        <div class="select__backdrop" data-select-close></div>
        <div class="select__panel" role="listbox" aria-label="${esc(title)}">
          <div class="select__handle" data-select-handle></div>
          <p class="select__title">${esc(title)}</p>
          ${rows}
        </div>
      </div>`;
  }

  let opened = null;

  // На компьютере панель ставится по месту кнопки поверх страницы: внутри ленты карточек
  // с горизонтальной прокруткой обычная панель обрезалась бы краем ленты.
  function place(select) {
    const panel = select.querySelector('.select__panel');
    if (phone.matches) {
      panel.style.cssText = '';
      return;
    }
    const box = select.querySelector('[data-select-button]').getBoundingClientRect();
    const below = window.innerHeight - box.bottom;
    panel.style.position = 'fixed';
    panel.style.left = `${box.left}px`;
    panel.style.right = 'auto';
    panel.style.minWidth = `${Math.max(box.width, 220)}px`;
    if (below < 260 && box.top > below) {
      panel.style.top = 'auto';
      panel.style.bottom = `${window.innerHeight - box.top + 4}px`;
    } else {
      panel.style.top = `${box.bottom + 4}px`;
      panel.style.bottom = 'auto';
    }
  }

  function open(select) {
    if (opened && opened !== select) close(opened, true);
    select.classList.remove('select--closing');
    place(select);
    select.classList.add('select--open');
    select.querySelector('[data-select-button]').setAttribute('aria-expanded', 'true');
    opened = select;
  }

  // Сдвиг от свайпа снимается только после анимации: уезжать лист начинает с того места, где его отпустили.
  function close(select, instant = false) {
    if (!select.classList.contains('select--open') || select.classList.contains('select--closing')) return;
    select.querySelector('[data-select-button]').setAttribute('aria-expanded', 'false');
    const panel = select.querySelector('.select__panel');
    if (opened === select) opened = null;
    const finish = () => {
      select.classList.remove('select--open', 'select--closing');
      panel.style.transform = '';
    };
    if (instant || reduceMotion.matches) return finish();
    select.classList.add('select--closing');
    const done = () => {
      panel.removeEventListener('animationend', onEnd);
      clearTimeout(timer);
      finish();
    };
    const onEnd = (event) => {
      if (event.target === panel) done();
    };
    const timer = setTimeout(done, CLOSE_FALLBACK);
    panel.addEventListener('animationend', onEnd);
  }

  function choose(select, option) {
    select.querySelectorAll('[data-value]').forEach((node) => {
      const active = node === option;
      node.classList.toggle('select__option--active', active);
      node.setAttribute('aria-selected', active);
    });
    select.dataset.value = option.dataset.value;
    select.querySelector('[data-select-label]').textContent = option.querySelector('[data-select-text]').textContent;
    const meta = select.querySelector('[data-select-meta]');
    const optionMeta = option.querySelector('.select__meta');
    if (meta) meta.innerHTML = optionMeta ? optionMeta.innerHTML : '';
    close(select);
    select.dispatchEvent(new CustomEvent('pb:select', { bubbles: true, detail: { value: option.dataset.value } }));
  }

  document.addEventListener('click', (event) => {
    const select = event.target.closest('[data-select]');
    if (!select) {
      if (opened) close(opened);
      return;
    }
    if (event.target.closest('[data-select-button]')) {
      if (select.classList.contains('select--open')) close(select);
      else open(select);
      return;
    }
    const option = event.target.closest('.select__option');
    if (option) choose(select, option);
    else if (event.target.closest('[data-select-close]')) close(select);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && opened) close(opened);
  });

  // Прокрутка страницы или ленты уводит кнопку из-под панели: на компьютере панель закрывается.
  document.addEventListener('scroll', (event) => {
    if (!opened || phone.matches) return;
    if (event.target instanceof Element && event.target.closest('.select__panel')) return;
    close(opened, true);
  }, true);
  window.addEventListener('resize', () => { if (opened) close(opened, true); });

  let drag = null;

  // transitionend всплывает и от строк списка (у них переход цвета фона): ждём только сам лист,
  // иначе переход снимался бы посреди возврата и лист прыгал на место.
  function settle(panel) {
    panel.style.transition = 'transform 0.25s var(--ease-out)';
    panel.style.transform = '';
    const onEnd = (event) => {
      if (event.target !== panel) return;
      panel.removeEventListener('transitionend', onEnd);
      panel.style.transition = '';
    };
    panel.addEventListener('transitionend', onEnd);
  }

  document.addEventListener('pointerdown', (event) => {
    const handle = event.target.closest('[data-select-handle]');
    if (!handle) return;
    const panel = handle.closest('.select__panel');
    drag = { handle, panel, startY: event.clientY };
    panel.style.transition = '';
    handle.setPointerCapture(event.pointerId);
  });
  document.addEventListener('pointermove', (event) => {
    if (!drag) return;
    drag.panel.style.transform = `translateY(${Math.max(0, event.clientY - drag.startY)}px)`;
  });
  document.addEventListener('pointerup', (event) => {
    if (!drag) return;
    const { panel, startY } = drag;
    drag = null;
    if (event.clientY - startY > SWIPE_CLOSE) close(panel.closest('[data-select]'));
    else settle(panel);
  });
  // Жест перехватила система (прокрутка, уведомление): лист возвращается на место.
  document.addEventListener('pointercancel', () => {
    if (!drag) return;
    settle(drag.panel);
    drag = null;
  });

  PB.select = { html, close };
})(window.PB = window.PB || {});
