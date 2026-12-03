/* Общий интерфейс всех страниц: карточка товара, окна, корзина, счётчики в шапке. */
(function (PB) {
  const store = PB.store;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const TELEGRAM = 'https://t.me/lena2413l';
  const PHONE = '+79990013453';

  // Тексты товаров приходят из данных магазина, в разметку они попадают только через esc().
  function esc(text) {
    return String(text).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
  }

  function icon(name, modifier = '') {
    return `<svg class="icon ${modifier}" aria-hidden="true"><use href="#${name}"></use></svg>`;
  }

  function plural(count, one, few, many) {
    const tail = count % 100;
    if (tail >= 11 && tail <= 14) return many;
    return [many, one, few, few, few][count % 10] || many;
  }

  // У дерева несколько фото (голое и наряженные), у допов одно: где нужна одна картинка, берётся первая.
  function productImages(product) {
    return (product.images || [product.image]).map((name) => `img/gen/${name}`);
  }

  function productImage(product) {
    return productImages(product)[0];
  }

  // В карточке не больше трёх фото: их листают наведением мыши или пальцем.
  const CARD_PHOTOS = 3;

  function cardMediaHtml(product, badge) {
    const photos = productImages(product).slice(0, CARD_PHOTOS);
    const slides = photos.map((src, index) => `<img class="tile__image card__image card__slide" src="${src}"
      alt="${index ? '' : esc(product.title)}" width="1024" height="1536" loading="lazy">`).join('');
    const dots = photos.length > 1
      ? `<span class="card__dots" aria-hidden="true">${photos.map((src, index) => `<span class="card__dot${index ? '' : ' card__dot--active'}"></span>`).join('')}</span>`
      : '';
    // Фото само ссылка на товар и лежит над растянутой ссылкой названия: иначе свайп по фото доставался бы ей
    // и фото не листались пальцем. Для клавиатуры и читалки ссылка одна, на названии.
    return `<a class="tile card__media" href="${productUrl(product)}" tabindex="-1" aria-hidden="true"${photos.length > 1 ? ' data-gallery' : ''}>
        <span class="card__slides" data-slides>${slides}</span>
        ${dots}
        <span class="card__badge" data-card-badge${badge ? '' : ' hidden'}>${esc(badge)}</span>
      </a>`;
  }

  function productUrl(product, variantId = '') {
    const tail = variantId ? `&v=${encodeURIComponent(variantId)}` : '';
    return `product.html?a=${encodeURIComponent(product.slug)}${tail}`;
  }

  function variantPrice(item) {
    return item.request ? `от&nbsp;${PB.money(item.price)}` : PB.money(item.price);
  }

  function variantSelectHtml(product, current, modifier = '') {
    return PB.select.html({
      title: `Выберите ${product.variantLabel === 'Откуда' ? 'питомник' : 'высоту'}`,
      value: current.id,
      modifier: `select--field ${modifier}`,
      name: 'variant',
      options: product.variants.map((item) => ({ value: item.id, label: item.label, meta: variantPrice(item) })),
    });
  }

  function likeHtml(product, modifier = '') {
    const active = store.isFav(product.slug);
    return `<button class="like ${modifier}${active ? ' like--active' : ''}" type="button" data-like="${esc(product.slug)}"
      aria-label="В избранное" aria-pressed="${active}">${icon('heart', 'like__icon')}</button>`;
  }

  // Метка варианта (например «Осталось мало») важнее общей метки товара: она про выбранную высоту.
  function badgeText(product, item) {
    return item.badge || product.badge || '';
  }

  function buyButtonHtml(item) {
    return item.request
      ? '<button class="button button--ghost button--wide" type="button" data-request>Оставить заявку</button>'
      : '<button class="button button--wide" type="button" data-add>В корзину</button>';
  }

  function cardHtml(product, variantId = '') {
    const item = store.variant(product, variantId) || store.defaultVariant(product);
    const badge = badgeText(product, item);
    const isTree = product.kind === 'tree';
    const choose = isTree && product.variants.length > 1 ? variantSelectHtml(product, item, 'card__select') : '';
    const note = isTree ? `<p class="card__note" data-card-note>${esc(item.note || '')}</p>` : '';
    // На телефоне у дерева с несколькими высотами вместо списка цена «от» и переход на страницу товара:
    // список и примечание разной длины сдвигали кнопки соседних карточек.
    const hasVariants = product.variants.length > 1;
    const phoneBuy = hasVariants
      ? `<div class="card__phone-buy">
          <span class="price card__price">от&nbsp;${PB.money(store.minPrice(product))}</span>
          <a class="button button--wide" href="${productUrl(product)}" data-pick="${esc(product.slug)}">Выбрать высоту</a>
        </div>`
      : '';
    const modifiers = `${isTree ? '' : ' card--extra'}${hasVariants ? ' card--variants' : ''}`;
    return `
      <article class="card${modifiers}" data-card="${esc(product.slug)}" data-variant="${esc(item.id)}">
        ${cardMediaHtml(product, badge)}
        ${likeHtml(product, 'card__like')}
        <h3 class="title title--size_h3 card__title"><a class="card__link" href="${productUrl(product)}">${esc(product.title)}</a></h3>
        <p class="card__text">${esc(product.short)}</p>
        <div class="card__bottom">
          ${choose}
          ${note}
          <div class="card__buy">
            <span class="price card__price" data-price>${variantPrice(item)}</span>
            <span data-buy>${buyButtonHtml(item)}</span>
          </div>
          ${phoneBuy}
        </div>
      </article>`;
  }

  function updateCard(card, product, item) {
    card.dataset.variant = item.id;
    card.querySelector('[data-price]').innerHTML = variantPrice(item);
    card.querySelector('[data-buy]').innerHTML = buyButtonHtml(item);
    const note = card.querySelector('[data-card-note]');
    if (note) note.textContent = item.note || '';
    const badge = card.querySelector('[data-card-badge]');
    const text = badgeText(product, item);
    badge.textContent = text;
    badge.hidden = !text;
    card.querySelectorAll('.card__link, .card__media').forEach((link) => { link.href = productUrl(product, item.id); });
  }

  /* Окна */

  // Сколько ждать конца анимации закрытия. animationend приходит не всегда (iPhone, свёрнутая вкладка):
  // без запасного таймера окно так и осталось бы открытым.
  const CLOSE_FALLBACK = 500;

  // Окно открыли, пока оно закрывалось: снятый класс отменяет закрытие в closeDialog.
  // Браузер ставит фокус на первую кнопку окна, обычно крестик, и рисует вокруг него кольцо. Фокус
  // переносится на само окно; поле с autofocus сохраняет свой.
  function openDialog(dialog) {
    dialog.classList.remove('dialog--closing');
    if (dialog.open) return;
    dialog.showModal();
    if (!dialog.querySelector('[autofocus]')) {
      dialog.tabIndex = -1;
      dialog.focus({ preventScroll: true });
    }
  }

  function closeDialog(dialog) {
    if (!dialog.open || dialog.classList.contains('dialog--closing')) return;
    if (reduceMotion.matches) return dialog.close(); // без анимации animationend не придёт
    dialog.classList.add('dialog--closing');
    const finish = () => {
      dialog.removeEventListener('animationend', onEnd);
      clearTimeout(timer);
      if (!dialog.classList.contains('dialog--closing')) return;
      dialog.classList.remove('dialog--closing');
      dialog.close();
    };
    // animationend всплывает от вложенных элементов и приходит от ::backdrop: ждём только само окно.
    const onEnd = (event) => {
      if (event.target === dialog && !event.pseudoElement) finish();
    };
    const timer = setTimeout(finish, CLOSE_FALLBACK);
    dialog.addEventListener('animationend', onEnd);
  }

  function openedDialog() {
    return document.querySelector('dialog[open]:not(.dialog--closing)');
  }

  function mountDialog(html) {
    document.body.insertAdjacentHTML('beforeend', html);
    const dialog = document.body.lastElementChild;
    // Выделение текста в поле, отпущенное за краем окна, тоже даёт click по фону: закрываем,
    // только если и нажатие началось на фоне.
    let pressedBackdrop = false;
    dialog.addEventListener('pointerdown', (event) => { pressedBackdrop = event.target === dialog; });
    dialog.addEventListener('click', (event) => {
      if ((event.target === dialog && pressedBackdrop) || event.target.closest('[data-close]')) closeDialog(dialog);
    });
    dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      closeDialog(dialog);
    });
    return dialog;
  }

  function dialogHead(title, id) {
    return `<div class="dialog__head">
      <h2 class="title title--size_h3" id="${id}">${title}</h2>
      <button class="icon-button" type="button" data-close aria-label="Закрыть">${icon('close')}</button>
    </div>`;
  }

  /* Корзина */

  function optionsSummary(opts) {
    if (!opts) return '';
    return PB.OPTIONS
      .filter((option) => opts[option.id] !== option.choices[0].id)
      .map((option) => `${option.label}: ${store.choice(option.id, opts[option.id]).label.toLowerCase()}`)
      .join('; ');
  }

  function optionMeta(optionId, choiceId, variant) {
    const price = store.choicePrice(optionId, choiceId, variant);
    return price ? `+${PB.money(price)}` : '';
  }

  function optionSelectsHtml(opts, variant) {
    return PB.OPTIONS.map((option) => `
      <div class="cart-item__option">
        <span class="cart-item__option-label">${option.label}</span>
        ${PB.select.html({
          title: option.label,
          value: opts[option.id],
          modifier: 'select--field select--size_s',
          name: option.id,
          options: option.choices.map((item) => ({ value: item.id, label: item.label, meta: optionMeta(option.id, item.id, variant) })),
        })}
      </div>`).join('');
  }

  // Высоту дерева меняют прямо в корзине. Высоты с ценой «от» в списке нет: их считают по заявке.
  function heightSelectHtml(line) {
    const choices = line.product.variants.filter((item) => !item.request);
    if (choices.length < 2) return '';
    return `<div class="cart-item__option">
        <span class="cart-item__option-label">${esc(line.product.variantLabel)}</span>
        ${PB.select.html({
          title: line.product.variantLabel,
          value: line.variant.id,
          modifier: 'select--field select--size_s',
          name: 'variant',
          options: choices.map((item) => ({ value: item.id, label: item.label, meta: PB.money(item.price) })),
        })}
      </div>`;
  }

  // editable: корзина-окно, где меняются высота, количество и опции; без него строка только для чтения (оформление).
  function cartItemHtml(line, editable) {
    const controls = editable
      ? `<span class="stepper">
          <button class="stepper__button" type="button" data-qty="-1" aria-label="Меньше">${icon('minus', 'icon--size_s')}</button>
          <span class="stepper__value">${line.qty}</span>
          <button class="stepper__button" type="button" data-qty="1" aria-label="Больше">${icon('plus', 'icon--size_s')}</button>
        </span>`
      : `<span class="cart-item__meta">${line.qty}&nbsp;шт.</span>`;
    const remove = editable
      ? `<button class="icon-button cart-item__remove" type="button" data-remove aria-label="Удалить">${icon('close', 'icon--size_s')}</button>`
      : '';
    const summary = optionsSummary(line.opts);
    const height = editable ? heightSelectHtml(line) : '';
    const options = editable && (line.opts || height)
      ? `<div class="cart-item__options">${height}${line.opts ? optionSelectsHtml(line.opts, line.variant) : ''}</div>`
      : (summary ? `<span class="cart-item__meta">${esc(summary)}</span>` : '');
    // Высота подписью, только когда её не выбирают списком выше.
    const heightLabel = height ? '' : `<span class="cart-item__meta">${esc(line.variant.label)}</span>`;
    return `
      <li class="cart-item" data-key="${esc(line.key)}">
        <span class="tile cart-item__media"><img class="tile__image" src="${productImage(line.product)}" alt="" width="76" height="114"></span>
        <div class="cart-item__info">
          <a class="cart-item__title" href="${productUrl(line.product, line.variant.id)}">${esc(line.product.title)}</a>
          ${heightLabel}
          ${options}
          <div class="cart-item__row">${controls}<span class="cart-item__price">${PB.money(line.sum)}</span></div>
        </div>
        ${remove}
      </li>`;
  }

  function cartListHtml(editable) {
    return `<ul class="cart__list">${store.lines().map((line) => cartItemHtml(line, editable)).join('')}</ul>`;
  }

  // deliveryId не передают в корзине-окне: способ доставки выбирают при оформлении.
  function totalsHtml(deliveryId = null, km = 0) {
    const totals = store.totals(deliveryId, km);
    const delivery = deliveryId
      ? `<div class="totals__row"><span>Доставка</span><span>${totals.delivery ? PB.money(totals.delivery) : 'Бесплатно'}</span></div>`
      : `<p class="totals__hint">Доставка по Москве ${PB.money(PB.DELIVERY[0].price)}, за МКАД +${PB.money(PB.DELIVERY[1].perKm)} за км</p>`;
    return `<div class="totals">
      <div class="totals__row"><span>Товары</span><span>${PB.money(totals.subtotal)}</span></div>
      ${delivery}
      <div class="totals__row totals__row--total"><span>Итого</span><span>${PB.money(totals.total)}</span></div>
    </div>`;
  }

  function renderCart(dialog) {
    const body = dialog.querySelector('[data-cart-body]');
    const foot = dialog.querySelector('[data-cart-foot]');
    const empty = store.count() === 0;
    foot.hidden = empty;
    if (empty) {
      body.innerHTML = `<div class="empty cart__empty">
        <p class="empty__title">Корзина пуста</p>
        <p class="empty__text">Добавьте ёлку из каталога, и она появится здесь</p>
        <a class="button empty__button" href="catalog.html">Перейти в каталог</a></div>`;
      return;
    }
    body.innerHTML = cartListHtml(true);
    foot.innerHTML = `${totalsHtml()}<a class="button button--wide" href="checkout.html">Оформить заказ</a>`;
  }

  function handleCartClick(event) {
    const item = event.target.closest('.cart-item');
    if (!item) return;
    const key = item.dataset.key;
    const step = event.target.closest('[data-qty]');
    if (step) {
      const line = store.lines().find((entry) => entry.key === key);
      store.setQty(key, line.qty + Number(step.dataset.qty));
    } else if (event.target.closest('[data-remove]')) {
      store.remove(key);
    }
  }

  /* Счётчики, сообщения, полёт товара в корзину */

  function updateCounters() {
    const values = { '[data-cart-count]': store.count(), '[data-fav-count]': store.favCount() };
    Object.entries(values).forEach(([selector, value]) => {
      document.querySelectorAll(selector).forEach((badge) => {
        if (badge.textContent !== String(value)) {
          badge.classList.remove('icon-button__count--bump');
          void badge.offsetWidth; // перезапуск анимации счётчика
          badge.classList.add('icon-button__count--bump');
        }
        badge.textContent = value;
        badge.hidden = value === 0;
      });
    });
  }

  let toastTimer;

  function hideToast(node) {
    if (node.classList.contains('toast--closing')) return;
    if (reduceMotion.matches) return node.remove();
    node.classList.add('toast--closing');
    node.addEventListener('animationend', () => node.remove(), { once: true });
  }

  // Открытое окно лежит в верхнем слое: сообщение кладём внутрь него, иначе его не видно.
  function topLayer() {
    return openedDialog() || document.body;
  }

  function toast(text, action) {
    document.querySelectorAll('.toast').forEach(hideToast);
    clearTimeout(toastTimer);
    const button = action ? `<button class="button button--light button--size_s toast__action" type="button">${action.label}</button>` : '';
    const layer = topLayer();
    layer.insertAdjacentHTML('beforeend', `<div class="toast" role="status"><span>${text}</span>${button}</div>`);
    const node = layer.lastElementChild;
    node.querySelector('.toast__action')?.addEventListener('click', () => {
      hideToast(node);
      action.run();
    });
    toastTimer = setTimeout(() => hideToast(node), 4500);
  }

  const doneTimers = new WeakMap();

  function markDone(button) {
    // Исходную подпись запоминаем один раз: второй быстрый клик иначе запомнил бы «Добавлено».
    button.dataset.label ??= button.textContent;
    clearTimeout(doneTimers.get(button));
    button.textContent = 'Добавлено';
    button.classList.add('button--done');
    doneTimers.set(button, setTimeout(() => {
      button.textContent = button.dataset.label;
      button.classList.remove('button--done');
    }, 1400));
  }

  // opts только для деревьев; button на 1,4 с показывает «Добавлено», о добавлении говорит и счётчик корзины.
  function addToCart(product, variantId, opts, button) {
    store.add(product.slug, variantId, opts);
    if (button) markDone(button);
  }

  // Заявку на расчёт (большие деревья) открывает forms.js; без него ведём на страницу контактов.
  function openRequest(product, item) {
    if (PB.forms && PB.forms.openRequest) PB.forms.openRequest(product, item);
    else location.href = 'contacts.html';
  }

  /* Карточки: вариант, корзина, заявка, избранное */

  function handleCardClick(event) {
    const card = event.target.closest('[data-card]');
    if (!card) return;
    const product = store.get(card.dataset.card);
    const item = store.variant(product, card.dataset.variant);
    const button = event.target.closest('[data-add]');
    if (button) {
      addToCart(product, item.id, null, button);
      return;
    }
    if (event.target.closest('[data-request]')) {
      openRequest(product, item);
      return;
    }
    // Фото из карточки перелетает на страницу товара: имя перехода получает только нажатая карточка.
    if (event.target.closest('.card__link, .card__media')) {
      document.querySelectorAll('.card__image').forEach((image) => { image.style.viewTransitionName = ''; });
      card.querySelector('.card__image').style.viewTransitionName = 'product-image';
    }
  }

  function handleCardSelect(event) {
    const card = event.target.closest('[data-card]');
    if (!card || event.target.dataset.name !== 'variant') return;
    const product = store.get(card.dataset.card);
    updateCard(card, product, store.variant(product, event.detail.value));
  }

  function handleLikeClick(event) {
    const like = event.target.closest('[data-like]');
    if (!like) return;
    const active = store.toggleFav(like.dataset.like);
    document.querySelectorAll(`[data-like="${CSS.escape(like.dataset.like)}"]`).forEach((node) => {
      node.classList.toggle('like--active', active);
      node.setAttribute('aria-pressed', active);
    });
  }

  /* Появление блоков при прокрутке */

  function reveal(root = document) {
    const nodes = root.querySelectorAll('[data-reveal]:not(.reveal)');
    if (reduceMotion.matches || !nodes.length) return;
    const observer = new IntersectionObserver((entries) => {
      entries.filter((entry) => entry.isIntersecting).forEach((entry) => {
        entry.target.classList.add('reveal--visible');
        observer.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    nodes.forEach((node) => {
      node.classList.add('reveal');
      node.style.setProperty('--reveal-delay', `${Number(node.dataset.reveal) * 0.08}s`);
      observer.observe(node);
    });
  }

  // Ленты листаются перетаскиванием мышью; пальцем они и так прокручиваются браузером.
  // После перетаскивания клик по карточке гасится, иначе отпущенная мышь открыла бы товар.
  function initRailDrag() {
    const DRAG_START = 6;
    let drag = null;

    document.addEventListener('pointerdown', (event) => {
      if (event.pointerType !== 'mouse' || event.button !== 0) return;
      const rail = event.target.closest('.rail');
      if (!rail || event.target.closest('button, input, textarea, [data-select]')) return;
      drag = { rail, x: event.clientX, left: rail.scrollLeft, moved: false };
    });
    document.addEventListener('pointermove', (event) => {
      if (!drag) return;
      const dx = event.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) < DRAG_START) return;
      drag.moved = true;
      drag.rail.classList.add('rail--dragging');
      drag.rail.scrollLeft = drag.left - dx;
    });
    document.addEventListener('pointerup', () => {
      if (!drag) return;
      const { rail, moved } = drag;
      drag = null;
      rail.classList.remove('rail--dragging');
      if (!moved) return;
      const swallow = (click) => {
        click.preventDefault();
        click.stopPropagation();
      };
      rail.addEventListener('click', swallow, { capture: true, once: true });
      // Клик приходит сразу за отпусканием; если мышь отпустили мимо ленты, его не будет вовсе.
      setTimeout(() => rail.removeEventListener('click', swallow, { capture: true }), 0);
    });
    document.addEventListener('dragstart', (event) => {
      if (event.target.closest('.rail')) event.preventDefault();
    });
  }

  // Плавающие кнопки справа внизу: Telegram всегда, «Наверх» выезжает под ним, когда первый экран ушёл вверх.
  function initFloatActions() {
    document.body.insertAdjacentHTML('beforeend', `
      <div class="float-actions">
        <a class="float-actions__button float-actions__button--phone" href="tel:${PHONE}" aria-label="Позвонить">
          <svg class="float-actions__icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 10.8a15.2 15.2 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.6a1 1 0 0 1-.25 1l-2.2 2.2Z"/></svg>
        </a>
        <a class="float-actions__button float-actions__button--telegram" href="${TELEGRAM}" target="_blank" rel="noopener" aria-label="Написать в Telegram">
          <svg class="float-actions__icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.7 4.3 3.4 11a.6.6 0 0 0 0 1.1l4.3 1.5 1.7 5.3a.6.6 0 0 0 1 .2l2.4-2.3 4.4 3.3a.6.6 0 0 0 1-.4l3.3-14.6a.6.6 0 0 0-.8-.8ZM9.8 14l-.4 3.4-1.2-3.9 9.3-6.3L9.8 14Z"/></svg>
        </a>
        <div class="float-actions__slot" data-up-slot inert>
          <button class="float-actions__button float-actions__button--up" type="button" aria-label="Наверх" data-up>${icon('arrow-left', 'float-actions__arrow')}</button>
        </div>
      </div>`);
    const slot = document.querySelector('[data-up-slot]');
    const sync = () => {
      const shown = window.scrollY > window.innerHeight * 0.8;
      slot.classList.toggle('float-actions__slot--open', shown);
      slot.inert = !shown;
    };
    window.addEventListener('scroll', sync, { passive: true });
    sync();
    document.querySelector('[data-up]').addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    });
  }

  // Шапка и навигация одинаковы на всех страницах (их копирует сборка), текущий пункт отмечаем здесь.
  function markTab() {
    const page = location.pathname.split('/').pop() || 'index.html';
    const fav = new URLSearchParams(location.search).get('filter') === 'fav';
    const tabs = { 'index.html': 'home', 'catalog.html': fav ? 'fav' : 'catalog', 'favorites.html': 'fav', 'product.html': 'catalog', 'checkout.html': 'cart' };
    const item = document.querySelector(`.tabbar [data-tab="${tabs[page]}"]`);
    if (!item) return;
    item.classList.add('tabbar__item--active');
    if (item.tagName === 'A') item.setAttribute('aria-current', 'page');
  }

  function init() {
    const cart = mountDialog(`
      <dialog class="dialog dialog--side cart" id="cart" aria-labelledby="cart-title">
        ${dialogHead('Корзина', 'cart-title')}
        <div class="dialog__body cart__body" data-cart-body></div>
        <div class="dialog__foot" data-cart-foot></div>
      </dialog>`);
    markTab();

    renderCart(cart);
    cart.addEventListener('click', handleCartClick);
    cart.addEventListener('pb:select', (event) => {
      const item = event.target.closest('.cart-item');
      if (!item) return;
      if (event.target.dataset.name === 'variant') store.setVariant(item.dataset.key, event.detail.value);
      else store.setOption(item.dataset.key, event.target.dataset.name, event.detail.value);
    });
    document.addEventListener('pb:cart', () => {
      renderCart(cart);
      updateCounters();
    });
    document.addEventListener('pb:fav', updateCounters);
    updateCounters();

    document.addEventListener('click', (event) => {
      const opener = event.target.closest('[data-open]');
      if (opener) {
        if (opener.closest('dialog')) closeDialog(opener.closest('dialog'));
        const target = document.getElementById(opener.dataset.open);
        if (target) openDialog(target);
        return;
      }
      const arrow = event.target.closest('[data-scroll]');
      if (arrow) {
        const rail = document.querySelector(arrow.dataset.scrollTarget);
        rail.scrollBy({ left: Number(arrow.dataset.scroll) * rail.clientWidth * 0.9, behavior: 'smooth' });
        return;
      }
      handleLikeClick(event);
      handleCardClick(event);
    });
    document.addEventListener('pb:select', handleCardSelect);

    const header = document.querySelector('.header');
    const onScroll = () => header.classList.toggle('header--stuck', window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    reveal();
    initRailDrag();
    initFloatActions();
  }

  PB.ui = {
    esc, icon, plural, productImage, productImages, productUrl, variantPrice, variantSelectHtml, likeHtml, cardHtml, buyButtonHtml,
    openDialog, closeDialog, mountDialog, dialogHead, cartListHtml, totalsHtml, optionsSummary, optionSelectsHtml, optionMeta,
    addToCart, openRequest, toast, reveal, reduceMotion,
  };

  document.addEventListener('DOMContentLoaded', init);
})(window.PB);
