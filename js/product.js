/* Страница товара: галерея со стрелкой высоты, выбор высоты, опции, итог, описание, «С этим товаром покупают». */
(function (PB) {
  const { esc, icon, productUrl, likeHtml, cardHtml, variantPrice, addToCart, openRequest, reveal } = PB.ui;
  const store = PB.store;

  // «Купить ...» стоит в винительном падеже, из названия его не получить.
  const ACCUSATIVE = {
    nordmann: 'пихту Нордмана',
    'nordmann-pot': 'пихту Нордмана в кадке',
    fraser: 'пихту Фразера',
    'blue-spruce': 'голубую ель в кадке',
    'russian-spruce': 'русскую ель из Кирова',
    'russian-spruce-perm': 'русскую ель из Перми',
    pine: 'русскую сосну',
    stand: 'подставку для ёлки',
    liquid: 'средство для новогодних ёлок',
    bag: 'пакет для утилизации ёлки',
    garland: 'гирлянду тёплую',
    wreath: 'венок из живой хвои',
  };

  // Блок «Что вы получаете?»: формулировки по данным товара, у каждого вида свои.
  const PERKS = {
    nordmann: ['Долго сохраняет свежесть, не осыпается', 'Мягкая блестящая хвоя, плотная крона', 'Ровная форма, ярусы прочных ветвей'],
    'nordmann-pot': ['Живое дерево с землёй стоит дольше срубленного', 'Мягкая блестящая хвоя, плотная крона', 'После праздников можно высадить на участке'],
    fraser: ['Плотная крона держит игрушки', 'Мягкая тёмно-зелёная хвоя', 'Выразительный хвойный аромат'],
    'blue-spruce': ['Растёт в кадке с землёй, после праздников её можно высадить', 'Серебристо-голубая хвоя', 'Ровная конусная крона'],
    'russian-spruce': ['Классический хвойный аромат', 'Пушистая крона', 'Два дерева на выбор при доставке'],
    'russian-spruce-perm': ['Классический хвойный аромат', 'Пушистая крона', 'Два дерева на выбор при доставке'],
    pine: ['Долго стоит', 'Длинная мягкая хвоя', 'Подходит тем, у кого аллергия на ель'],
  };
  const PERK_ICONS = ['leaf', 'tree', 'check'];

  // Символы спрайта для иконок товара; недостающие нарисованы здесь, в спрайт index.html их не добавить.
  const SPRITE_ICONS = { 'Живая': 'leaf', 'В кадке': 'pot', 'Для дома': 'house' };
  const PIN = '<path d="M12 21s-6-5.2-6-10a6 6 0 0 1 12 0c0 4.8-6 10-6 10Z"/><circle cx="12" cy="11" r="2"/>';
  const DRAWN_ICONS = {
    'Из Дании': PIN,
    'Из России': PIN,
    'Ароматная': '<path d="M8 20c-1.5-2 1.5-3 0-5s1.5-3 0-5M13 20c-1.5-2 1.5-3 0-5s1.5-3 0-5M18 20c-1.5-2 1.5-3 0-5s1.5-3 0-5"/>',
    'Долго стоит': '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  };

  function perkIconHtml(label) {
    if (DRAWN_ICONS[label]) {
      return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${DRAWN_ICONS[label]}</svg>`;
    }
    return icon(SPRITE_ICONS[label] || 'leaf');
  }

  function groupTitle(product) {
    return PB.GROUPS.find((group) => group.id === product.group).title;
  }

  // У деревьев «Откуда» высота общая для всех вариантов и записана в характеристиках.
  function heightLabel(product, item) {
    return product.variantLabel === 'Высота' ? item.label : (product.traits['Высота'] || '');
  }

  function specRows(product, item) {
    const rows = [['Категория', groupTitle(product)]];
    if (product.kind === 'tree' && !product.traits['Высота']) rows.push(['Высота', item.label]);
    return rows.concat(Object.entries(product.traits));
  }

  function specsHtml(product, item) {
    return specRows(product, item).map(([name, value]) =>
      `<div class="specs__row"><span class="specs__name">${esc(name)}</span><span class="specs__value">${esc(value)}</span></div>`).join('');
  }

  function seoTitle(product, item) {
    const name = ACCUSATIVE[product.slug] || product.title.toLowerCase();
    const height = product.kind === 'tree' ? ` высотой ${heightLabel(product, item)}` : '';
    return `Купить ${name}${height} с доставкой по Москве`;
  }

  function seoText(product, item) {
    const pickup = PB.DELIVERY.find((method) => method.id === 'pickup');
    const facts = [`${product.title}${product.kind === 'tree' ? ` высотой ${heightLabel(product, item)}` : ''}. ${product.short}`];
    if (product.traits['Формат поставки']) facts.push(`Формат поставки: ${product.traits['Формат поставки'].toLowerCase()}.`);
    if (product.traits['Хвоя']) facts.push(`Хвоя: ${product.traits['Хвоя'].toLowerCase()}.`);
    facts.push(`Привезём курьером по Москве и Подмосковью, самовывоз: ${pickup.note}.`);
    if (product.options) facts.push('Установим дерево в подставку по желанию.');
    return facts.join(' ');
  }

  function pickHtml(product, item) {
    if (product.variants.length < 2) return '';
    const buttons = product.variants.map((entry) => {
      const active = entry.id === item.id;
      return `<button class="pick__item${active ? ' pick__item--active' : ''}" type="button" data-variant="${esc(entry.id)}" aria-pressed="${active}">${esc(entry.label)}</button>`;
    }).join('');
    return `<div class="pick" role="group" aria-label="${esc(product.variantLabel)}">
      <p class="pick__label">${esc(product.variantLabel)}</p>
      <div class="pick__list">${buttons}</div>
    </div>`;
  }

  function optionsHtml(opts, item) {
    const selects = PB.OPTIONS.map((option) => `
      <div class="buy__option">
        <span class="buy__label">${esc(option.label)}</span>
        ${PB.select.html({
          title: option.label,
          value: opts[option.id],
          modifier: 'select--field',
          name: option.id,
          options: option.choices.map((choice) => ({ value: choice.id, label: choice.label, meta: PB.ui.optionMeta(option.id, choice.id, item) })),
        })}
      </div>`).join('');
    return `<div class="buy__options" data-options><p class="buy__subtitle">Дополнительные опции</p><div class="buy__selects">${selects}</div></div>`;
  }

  function actionsHtml(item) {
    if (item.request) {
      return '<button class="button buy__button" type="button" data-request>Оставить заявку на расчёт</button>';
    }
    return `<button class="button buy__button" type="button" data-add>В корзину</button>
      <button class="button button--ghost buy__button" type="button" aria-haspopup="dialog" data-open="cart">Перейти в корзину</button>`;
  }

  // Все фото товара лентой; стрелки и миниатюры только когда фото больше одного. Нажатие на фото открывает
  // просмотр на весь экран (js/gallery.js). Имя перехода с карточки получает только первое фото.
  function galleryHtml(product, mark) {
    const photos = PB.ui.productImages(product);
    const slides = photos.map((src, index) => `<img class="tile__image gallery__image${index ? '' : ' gallery__image--lead'}"
      src="${src}" alt="${esc(product.title)}${index ? `, фото ${index + 1}` : ''}" width="1024" height="1536"${index ? ' loading="lazy"' : ' fetchpriority="high"'}>`).join('');
    if (photos.length < 2) return `<div class="tile gallery"><div class="gallery__slides" data-slides>${slides}</div>${mark}</div>`;
    const thumbs = photos.map((src, index) => `<button class="tile gallery__thumb" type="button" data-thumb="${index}"
      aria-label="Фото ${index + 1}"><img class="tile__image" src="${src}" alt="" width="96" height="144" loading="lazy"></button>`).join('');
    return `
      <div class="tile gallery">
        <div class="gallery__slides" data-slides>${slides}</div>
        ${mark}
        <button class="icon-button gallery__arrow gallery__arrow--prev" type="button" data-gallery-step="-1" aria-label="Предыдущее фото">${icon('arrow-left')}</button>
        <button class="icon-button gallery__arrow gallery__arrow--next" type="button" data-gallery-step="1" aria-label="Следующее фото">${icon('arrow-right')}</button>
      </div>
      <div class="gallery__thumbs" data-thumbs>${thumbs}</div>`;
  }

  function heroHtml(product, item, opts) {
    const isTree = product.kind === 'tree';
    const crumbGroup = `<a class="crumbs__link" href="catalog.html?group=${product.group}">${esc(groupTitle(product))}</a>`;
    const grade = product.grade ? `<p class="product__grade">${esc(product.grade)}</p>` : '';
    const icons = (product.icons || []).map((label) =>
      `<li class="perks__item">${perkIconHtml(label)}<span>${esc(label)}</span></li>`).join('');
    const offer = product.offer ? `<p class="offer">${icon('tree', 'offer__icon')}<span>${esc(product.offer)}</span></p>` : '';
    const mark = isTree
      ? '<div class="height-mark" aria-hidden="true"><span class="height-mark__label" data-height-label></span><span class="height-mark__line"></span></div>'
      : '';
    return `
      <div class="product">
        <div class="product__gallery" data-product-gallery>
          ${galleryHtml(product, mark)}
        </div>
        <div class="product__info">
          <nav class="crumbs" aria-label="Путь по сайту">
            <a class="crumbs__link" href="catalog.html">Каталог</a><span>/</span>${crumbGroup}<span>/</span><span>${esc(product.title)}</span>
          </nav>
          <p class="product__badge" data-badge hidden></p>
          <div class="product__head">
            <h1 class="title title--size_h1 product__title">${esc(product.title)}</h1>
            ${likeHtml(product)}
          </div>
          <div class="product__meta">${grade}<p class="product__avail">Доступен к заказу</p></div>
          <ul class="perks">${icons}</ul>
          <p class="product__text">${esc(product.text[0])}</p>
          ${offer}
          ${pickHtml(product, item)}
          <div class="buy__head">
            <p class="price price--size_l buy__price" data-price></p>
            <p class="buy__note" data-note></p>
          </div>
          ${product.options ? optionsHtml(opts, item) : ''}
          <div class="buy__total" data-total-row><span class="buy__total-label">Итого</span><span class="price price--size_l" data-total></span></div>
          <div class="buy__actions" data-actions></div>
          <a class="link buy__link" href="delivery.html">Условия доставки и оплаты</a>
        </div>
      </div>`;
  }

  function detailsHtml(product, item) {
    const text = product.text.map((paragraph) => `<p>${esc(paragraph)}</p>`).join('');
    return `
      <div class="tabs">
        <div class="tabs__list" role="tablist">
          <button class="tabs__tab tabs__tab--active" type="button" role="tab" id="tab-specs" aria-controls="panel-specs"
            aria-selected="true" data-tab="specs">Характеристики</button>
          <button class="tabs__tab" type="button" role="tab" id="tab-text" aria-controls="panel-text"
            aria-selected="false" data-tab="text">Описание</button>
        </div>
        <div class="tabs__panel specs" role="tabpanel" id="panel-specs" aria-labelledby="tab-specs" data-panel="specs" data-specs>${specsHtml(product, item)}</div>
        <div class="tabs__panel tabs__panel--text" role="tabpanel" id="panel-text" aria-labelledby="tab-text" data-panel="text" hidden>${text}</div>
      </div>`;
  }

  function benefitsHtml(product) {
    return `
      <h2 class="title title--size_h2">Что вы получаете?</h2>
      <ul class="benefits">${PERKS[product.slug].map((text, index) => `
        <li class="benefits__item">
          <span class="benefits__icon">${icon(PERK_ICONS[index])}</span>
          <p class="benefits__text">${esc(text)}</p>
        </li>`).join('')}
      </ul>`;
  }

  function missing(root) {
    document.title = 'Товар не найден: Папина ёлка';
    root.innerHTML = `<div class="product__missing"><h1 class="title title--size_h1">Товар не найден</h1>
      <a class="button" href="catalog.html">Перейти в каталог</a></div>`;
  }

  function init() {
    const root = document.querySelector('[data-product]');
    const params = new URLSearchParams(location.search);
    const product = store.get(params.get('a'));
    if (!product) return missing(root);

    let item = store.variant(product, params.get('v')) || store.defaultVariant(product);
    const opts = store.noOptions();

    document.title = `${product.title}, купить с доставкой: Папина ёлка`;
    root.innerHTML = heroHtml(product, item, opts);
    PB.gallery.mountProductGallery(root.querySelector('[data-product-gallery]'), product);

    const details = document.querySelector('[data-details]');
    details.querySelector('.container').innerHTML = detailsHtml(product, item);
    details.hidden = false;

    const seo = document.querySelector('[data-seo]');
    seo.hidden = false;

    if (PERKS[product.slug]) {
      const perks = document.querySelector('[data-perks]');
      perks.querySelector('.container').innerHTML = benefitsHtml(product);
      perks.hidden = false;
    }

    const calc = document.querySelector('[data-calc]');
    if (product.kind === 'tree' && PB.calc) {
      PB.calc.mount(calc, { product });
      calc.closest('section').hidden = calc.childElementCount === 0;
    }

    const names = { total: root.querySelector('[data-total]'), price: root.querySelector('[data-price]') };

    // Всё, что зависит от выбранной высоты и опций, перерисовывается здесь.
    function paint() {
      const note = root.querySelector('[data-note]');
      note.textContent = item.note || '';
      note.hidden = !note.textContent;
      const badge = root.querySelector('[data-badge]');
      badge.textContent = item.badge || product.badge || '';
      badge.hidden = !badge.textContent;
      root.querySelectorAll('[data-variant]').forEach((button) => {
        const active = button.dataset.variant === item.id;
        button.classList.toggle('pick__item--active', active);
        button.setAttribute('aria-pressed', active);
      });
      const label = root.querySelector('[data-height-label]');
      if (label) label.textContent = heightLabel(product, item);
      names.price.innerHTML = variantPrice(item);
      // Цена «от» у больших деревьев не складывается с опциями: расчёт идёт по заявке.
      root.querySelector('[data-total-row]').hidden = item.request || !product.options;
      const optionsBlock = root.querySelector('[data-options]');
      if (optionsBlock) optionsBlock.hidden = item.request;
      names.total.innerHTML = PB.money(item.price + store.optionsPrice(opts, item));
      // Цена установки зависит от высоты: подписи в списках опций пересчитываются под выбранную высоту.
      root.querySelectorAll('[data-options] [data-select]').forEach((select) => {
        select.querySelectorAll('.select__option').forEach((row) => {
          const meta = row.querySelector('.select__meta');
          if (meta) meta.innerHTML = PB.ui.optionMeta(select.dataset.name, row.dataset.value, item);
        });
      });
      root.querySelector('[data-actions]').innerHTML = actionsHtml(item);
      details.querySelector('[data-specs]').innerHTML = specsHtml(product, item);
      seo.querySelector('[data-seo-title]').textContent = seoTitle(product, item);
      seo.querySelector('[data-seo-text]').textContent = seoText(product, item);
      history.replaceState(null, '', productUrl(product, item.id));
    }

    root.addEventListener('click', (event) => {
      const pick = event.target.closest('[data-variant]');
      if (pick) {
        item = store.variant(product, pick.dataset.variant);
        paint();
        return;
      }
      const add = event.target.closest('[data-add]');
      if (add) addToCart(product, item.id, product.options ? { ...opts } : null, add);
      else if (event.target.closest('[data-request]')) openRequest(product, item);
    });

    root.addEventListener('pb:select', (event) => {
      const name = event.target.dataset.name;
      if (!Object.hasOwn(opts, name)) return;
      opts[name] = event.detail.value;
      paint();
    });

    details.addEventListener('click', (event) => {
      const tab = event.target.closest('[data-tab]');
      if (!tab) return;
      details.querySelectorAll('[data-tab]').forEach((button) => {
        const active = button === tab;
        button.classList.toggle('tabs__tab--active', active);
        button.setAttribute('aria-selected', active);
      });
      details.querySelectorAll('[data-panel]').forEach((panel) => { panel.hidden = panel.dataset.panel !== tab.dataset.tab; });
    });

    const related = (product.related || []).map((slug) => store.get(slug)).filter(Boolean);
    if (related.length) {
      document.querySelector('[data-related]').innerHTML = related
        .map((other, index) => `<div class="rail__item" data-reveal="${Math.min(index, 4)}">${cardHtml(other)}</div>`).join('');
      document.querySelector('[data-related-section]').hidden = false;
    }

    paint();
    reveal();
  }

  document.addEventListener('DOMContentLoaded', init);
})(window.PB);
