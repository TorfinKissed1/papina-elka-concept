/* Окно «Выбрать высоту» из карточки дерева: высота кнопками, дополнительные опции, итог и «В корзину».
   На компьютере обычное окно, на телефоне лист снизу: закрывается свайпом за ручку и нажатием мимо.
   Кнопка в карточке остаётся ссылкой на страницу товара: без этого скрипта она просто ведёт туда. */
(function (PB) {
  const store = PB.store;
  const { esc, productImage, variantPrice, optionMeta, mountDialog, openDialog, closeDialog, addToCart, openRequest } = PB.ui;
  const SWIPE_CLOSE = 80;
  // Сколько держать окно после «В корзину»: покупатель успевает увидеть «Добавлено» на кнопке.
  const CLOSE_DELAY = 700;

  let dialog;
  let state;
  let closeTimer;

  function heightsHtml(product, item) {
    return product.variants.map((entry) => {
      const active = entry.id === item.id;
      return `<button class="pick__item${active ? ' pick__item--active' : ''}" type="button" data-pick-variant="${esc(entry.id)}"
        aria-pressed="${active}">${esc(entry.label)}</button>`;
    }).join('');
  }

  function optionsHtml(opts, item) {
    const selects = PB.OPTIONS.map((option) => `
      <div class="pick-sheet__option">
        <span class="pick-sheet__option-label">${esc(option.label)}</span>
        ${PB.select.html({
          title: option.label,
          value: opts[option.id],
          modifier: 'select--field',
          name: option.id,
          options: option.choices.map((choice) => ({ value: choice.id, label: choice.label, meta: optionMeta(option.id, choice.id, item) })),
        })}
      </div>`).join('');
    return `<div class="pick-sheet__options"><p class="pick__label">Дополнительные опции</p>${selects}</div>`;
  }

  function bodyHtml() {
    const { product, item, opts } = state;
    const options = product.options && !item.request ? optionsHtml(opts, item) : '';
    return `
      <div class="pick-sheet__product">
        <span class="tile pick-sheet__media"><img class="tile__image" src="${productImage(product)}" alt="" width="76" height="114"></span>
        <div class="pick-sheet__info">
          <span class="title title--size_h3">${esc(product.title)}</span>
          <span class="pick-sheet__price">${variantPrice(item)}</span>
          ${item.note ? `<span class="muted pick-sheet__note">${esc(item.note)}</span>` : ''}
        </div>
      </div>
      <div class="pick" role="group" aria-label="${esc(product.variantLabel)}">
        <div class="pick__list">${heightsHtml(product, item)}</div>
      </div>
      ${options}`;
  }

  function footHtml() {
    const { item, opts } = state;
    if (item.request) {
      return '<button class="button button--wide" type="button" data-pick-request>Оставить заявку на расчёт</button>';
    }
    return `<div class="pick-sheet__total"><span class="muted">Итого</span><span class="price price--size_l">${PB.money(item.price + store.optionsPrice(opts, item))}</span></div>
      <button class="button button--wide" type="button" data-pick-add>В корзину</button>`;
  }

  function render() {
    // У ели «Киров/Пермь» вместо высоты выбирают, откуда она: тогда заголовком идёт подпись из данных товара.
    const label = state.product.variantLabel;
    dialog.querySelector('[data-pick-title]').textContent = label === 'Высота' ? 'Выберите высоту' : label;
    dialog.querySelector('[data-pick-body]').innerHTML = bodyHtml();
    dialog.querySelector('[data-pick-foot]').innerHTML = footHtml();
  }

  function onClick(event) {
    const variant = event.target.closest('[data-pick-variant]');
    if (variant) {
      state.item = store.variant(state.product, variant.dataset.pickVariant);
      render();
      return;
    }
    const add = event.target.closest('[data-pick-add]');
    if (add) {
      const { product, item, opts } = state;
      addToCart(product, item.id, product.options ? { ...opts } : null, add);
      closeTimer = setTimeout(() => closeDialog(dialog), CLOSE_DELAY);
      return;
    }
    if (event.target.closest('[data-pick-request]')) {
      closeDialog(dialog);
      openRequest(state.product, state.item);
    }
  }

  // Свайп вниз за ручку закрывает лист; короткий рывок возвращает его на место.
  function bindSwipe(handle) {
    let startY = null;
    handle.addEventListener('pointerdown', (event) => {
      startY = event.clientY;
      dialog.style.transition = '';
      handle.setPointerCapture(event.pointerId);
    });
    handle.addEventListener('pointermove', (event) => {
      if (startY === null) return;
      dialog.style.transform = `translateY(${Math.max(0, event.clientY - startY)}px)`;
    });
    const release = (event) => {
      if (startY === null) return;
      const pulled = event.type === 'pointerup' ? event.clientY - startY : 0;
      startY = null;
      if (pulled > SWIPE_CLOSE) {
        // Сдвиг не сбрасываем: анимация закрытия едет вниз от места, где отпустили палец, а не прыгает наверх.
        dialog.addEventListener('close', () => { dialog.style.transform = ''; }, { once: true });
        closeDialog(dialog);
        return;
      }
      dialog.style.transition = 'transform 0.25s var(--ease-out)';
      dialog.style.transform = '';
    };
    // transitionend всплывает и от кнопок листа: переход снимаем только по концу возврата самого листа.
    dialog.addEventListener('transitionend', (event) => {
      if (event.target === dialog && event.propertyName === 'transform') dialog.style.transition = '';
    });
    handle.addEventListener('pointerup', release);
    handle.addEventListener('pointercancel', release);
  }

  function mount() {
    dialog = mountDialog(`
      <dialog class="dialog dialog--sheet pick-sheet" aria-labelledby="pick-title">
        <div class="pick-sheet__handle" data-pick-handle></div>
        <div class="dialog__head">
          <h2 class="title title--size_h3" id="pick-title" data-pick-title></h2>
          <button class="icon-button pick-sheet__close" type="button" data-close aria-label="Закрыть">${PB.ui.icon('close')}</button>
        </div>
        <div class="dialog__body pick-sheet__body" data-pick-body></div>
        <div class="dialog__foot pick-sheet__foot" data-pick-foot></div>
      </dialog>`);
    dialog.addEventListener('click', onClick);
    dialog.addEventListener('pb:select', (event) => {
      if (!Object.hasOwn(state.opts, event.target.dataset.name)) return;
      state.opts[event.target.dataset.name] = event.detail.value;
      render();
    });
    bindSwipe(dialog.querySelector('[data-pick-handle]'));
  }

  function open(product) {
    if (!dialog) mount();
    // Отложенное закрытие после «В корзину» не должно закрыть окно, открытое уже для другого дерева.
    clearTimeout(closeTimer);
    state = { product, item: store.defaultVariant(product), opts: store.noOptions() };
    render();
    openDialog(dialog);
  }

  document.addEventListener('click', (event) => {
    const opener = event.target.closest('[data-pick]');
    if (!opener) return;
    const product = store.get(opener.dataset.pick);
    if (!product) return;
    event.preventDefault();
    open(product);
  });

  PB.pick = { open };
})(window.PB);
