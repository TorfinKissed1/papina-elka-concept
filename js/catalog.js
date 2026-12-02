/* Каталог: разделы, фильтр, поиск из шапки, сортировка. */
(function (PB) {
  const { cardHtml, plural, reveal, esc, icon, mountDialog, dialogHead } = PB.ui;
  const store = PB.store;
  const PRICE_STEP = 100;
  const QUERY_MAX = 60;
  const BAR_THRESHOLD = 6;
  const narrow = matchMedia('(max-width: 1024px)');

  const GROUP_IDS = PB.GROUPS.map((group) => group.id);

  // Чипсы это быстрые наборы условий фильтра: у каждого свой набор видов и формата.
  const SECTIONS = [
    { id: 'all', label: 'Все', kinds: [], potted: null },
    { id: 'firs', label: 'Пихты', kinds: ['firs'], potted: null },
    { id: 'spruces', label: 'Ели', kinds: ['spruces'], potted: null },
    { id: 'pines', label: 'Сосны', kinds: ['pines'], potted: null },
    { id: 'potted', label: 'В кадке', kinds: [], potted: true },
    { id: 'extras', label: 'Сопутствующие', kinds: ['extras'], potted: null },
  ];

  // Высота: дерево проходит, если диапазон какого-то его варианта пересекается с выбранным.
  const HEIGHTS = [
    { id: 'low', label: 'До 150 см', from: 0, to: 150 },
    { id: 'mid', label: '150-200 см', from: 150, to: 200 },
    { id: 'high', label: 'От 200 см', from: 200, to: Infinity },
  ];

  const FORMATS = [
    { id: 'cut', label: 'Срубленная' },
    { id: 'potted', label: 'В кадке' },
  ];

  // Сортировка идёт по цене того варианта, который показан на карточке.
  const SORTS = {
    popular: { label: 'Популярные', compare: () => 0 },
    cheap: { label: 'Дешевле', compare: (a, b) => a.price - b.price },
    expensive: { label: 'Дороже', compare: (a, b) => b.price - a.price },
  };

  // Диапазон высоты варианта в см: у деревьев «Откуда» он записан в характеристиках, а не в варианте.
  function variantSpan(product, item) {
    const text = product.variantLabel === 'Высота' ? item.id : product.traits['Высота'];
    const match = /(\d+)\D+(\d+)/.exec(text || '');
    return match ? { from: Number(match[1]), to: Number(match[2]) } : null;
  }

  // Границы ползунка по ценам, которые кладутся в корзину; «от» у больших деревьев в них не входит.
  const BOUNDS = (() => {
    const prices = store.products.flatMap((product) => product.variants.filter((item) => !item.request).map((item) => item.price));
    return {
      min: Math.floor(Math.min(...prices) / PRICE_STEP) * PRICE_STEP,
      max: Math.ceil(Math.max(...prices) / PRICE_STEP) * PRICE_STEP,
    };
  })();

  const cleanQuery = (value) => String(value || '').trim().slice(0, QUERY_MAX);

  function listParam(value, allowed) {
    return [...new Set((value || '').split(',').filter((item) => allowed.includes(item)))];
  }

  // Цена на границе или за ней ничего не ограничивает, поэтому превращается в «не задано».
  function priceParam(value) {
    if (!/^\d{1,7}$/.test(value || '')) return null;
    const number = Number(value);
    return number > BOUNDS.min && number < BOUNDS.max ? number : null;
  }

  // Состояние приходит из адреса страницы: всё неизвестное отбрасывается.
  function readState() {
    const params = new URLSearchParams(location.search);
    let min = priceParam(params.get('min'));
    let max = priceParam(params.get('max'));
    if (min !== null && max !== null && min > max) [min, max] = [max, min];
    const sort = params.get('sort');
    const potted = params.get('potted');
    return {
      kinds: listParam(params.get('group'), GROUP_IDS),
      potted: potted === '1' ? true : (potted === '0' ? false : null),
      heights: listParam(params.get('h'), HEIGHTS.map((item) => item.id)),
      min,
      max,
      fav: params.get('filter') === 'fav',
      sort: Object.hasOwn(SORTS, sort) ? sort : 'popular',
      query: cleanQuery(params.get('q')),
    };
  }

  function optionHtml(group, value, label) {
    return `<label class="check filter__option">
      <input class="check__input" type="checkbox" value="${esc(value)}" data-group="${group}">
      <span class="check__box">${icon('check', 'icon--size_s')}</span>
      <span class="filter__label">${esc(label)}</span>
    </label>`;
  }

  function groupHtml(title, body) {
    return `<fieldset class="filter__group"><legend class="filter__title">${title}</legend><div class="filter__options">${body}</div></fieldset>`;
  }

  // Разметка фильтра одна: на широком экране она в колонке, на узком переезжает в окно.
  function filterHtml() {
    const field = (edge, label) => `<label class="price-range__field">
      <span class="price-range__prefix">${label}</span>
      <input class="price-range__number" type="text" inputmode="numeric" autocomplete="off" aria-label="Цена ${label}" data-price-field="${edge}">
    </label>`;
    const kinds = PB.GROUPS.map((group) => optionHtml('kinds', group.id, group.title)).join('');
    const formats = FORMATS.map((item) => optionHtml('formats', item.id, item.label)).join('');
    const heights = HEIGHTS.map((item) => optionHtml('heights', item.id, item.label)).join('');
    return `<div class="filter">
      <div class="filter__head">
        <p class="filter__count" data-filter-count></p>
        <button class="filter__reset" type="button" data-filter-reset>Сбросить</button>
      </div>
      ${groupHtml('Вид', kinds)}
      ${groupHtml('Формат', formats)}
      <fieldset class="filter__group">
        <legend class="filter__title">Цена</legend>
        <div class="price-range">
          <div class="price-range__track" data-range-track>
            <input class="price-range__input" type="range" min="${BOUNDS.min}" max="${BOUNDS.max}" step="${PRICE_STEP}" aria-label="Цена от" data-range="min">
            <input class="price-range__input" type="range" min="${BOUNDS.min}" max="${BOUNDS.max}" step="${PRICE_STEP}" aria-label="Цена до" data-range="max">
          </div>
          <div class="price-range__fields">${field('min', 'от')}${field('max', 'до')}</div>
        </div>
      </fieldset>
      ${groupHtml('Высота', heights)}
    </div>`;
  }

  function init() {
    const state = readState();
    const grid = document.querySelector('[data-grid]');
    const chips = document.querySelector('[data-chips]');
    const count = document.querySelector('[data-count]');
    const empty = document.querySelector('[data-empty]');
    const aside = document.querySelector('[data-filter-aside]');
    const badge = document.querySelector('[data-filter-badge]');
    const queryTag = document.querySelector('[data-query]');
    const favTag = document.querySelector('[data-fav-tag]');
    const sortSlot = document.querySelector('[data-sort-slot]');

    sortSlot.innerHTML = PB.select.html({
      title: 'Сортировка',
      value: state.sort,
      modifier: 'catalog__sort',
      name: 'sort',
      options: Object.entries(SORTS).map(([value, item]) => ({ value, label: item.label })),
    });
    const sortRoot = sortSlot.firstElementChild;
    sortRoot.querySelector('[data-select-button]').insertAdjacentHTML('afterbegin', icon('sort', 'icon--size_s'));

    aside.innerHTML = filterHtml();
    const panel = aside.firstElementChild;
    const track = panel.querySelector('[data-range-track]');
    const ranges = { min: panel.querySelector('[data-range="min"]'), max: panel.querySelector('[data-range="max"]') };
    const fields = { min: panel.querySelector('[data-price-field="min"]'), max: panel.querySelector('[data-price-field="max"]') };

    const dialog = mountDialog(`
      <dialog class="dialog filter-dialog" id="catalog-filter" aria-labelledby="catalog-filter-title">
        ${dialogHead('Фильтры', 'catalog-filter-title')}
        <div class="dialog__body" data-filter-slot></div>
        <div class="dialog__foot"><button class="button button--wide" type="button" data-close data-filter-show></button></div>
      </dialog>`);
    const slot = dialog.querySelector('[data-filter-slot]');
    const showButton = dialog.querySelector('[data-filter-show]');

    function place() {
      panel.classList.toggle('filter--sheet', narrow.matches);
      if (narrow.matches) return slot.append(panel);
      if (dialog.open) dialog.close();
      aside.append(panel);
    }

    function priceEdges() {
      return { min: state.min ?? BOUNDS.min, max: state.max ?? BOUNDS.max };
    }

    // Варианты товара, которые проходят цену и высоту; без этих условий подходит любой.
    function matchingVariants(product) {
      const edges = priceEdges();
      const spans = HEIGHTS.filter((item) => state.heights.includes(item.id));
      return product.variants.filter((item) => {
        if (item.price < edges.min || item.price > edges.max) return false;
        if (!spans.length) return true;
        const span = variantSpan(product, item);
        return Boolean(span) && spans.some((range) => span.from < range.to && span.to > range.from);
      });
    }

    // Карточка показывает вариант по умолчанию, а если он не подходит под фильтр, первый подходящий.
    function shownVariant(product, variants) {
      return variants.find((item) => item.id === product.defaultVariant) || variants[0];
    }

    function found() {
      const words = state.query.toLowerCase().split(/\s+/).filter(Boolean);
      const sort = SORTS[state.sort];
      return store.products
        .filter((product) => !state.fav || store.isFav(product.slug))
        .filter((product) => !state.kinds.length || state.kinds.includes(product.group))
        .filter((product) => state.potted === null || (product.kind === 'tree' && Boolean(product.potted) === state.potted))
        .filter((product) => {
          const text = [product.title, product.short, product.grade, ...Object.values(product.traits)].join(' ').toLowerCase();
          return words.every((word) => text.includes(word));
        })
        .map((product) => {
          const variants = matchingVariants(product);
          const item = variants.length ? shownVariant(product, variants) : null;
          return { product, item, price: item ? item.price : 0 };
        })
        .filter((entry) => entry.item)
        .sort(sort.compare);
    }

    // Условия колонки фильтра; чипсы, избранное и запрос живут отдельно, над сеткой.
    function chosenCount() {
      const priceSet = state.min !== null || state.max !== null ? 1 : 0;
      return state.kinds.length + (state.potted === null ? 0 : 1) + state.heights.length + priceSet;
    }

    function formatsChecked() {
      if (state.potted === null) return [];
      return [state.potted ? 'potted' : 'cut'];
    }

    function activeSection() {
      return SECTIONS.find((item) => item.potted === state.potted
        && item.kinds.length === state.kinds.length && item.kinds.every((kind) => state.kinds.includes(kind)));
    }

    function saveState() {
      const params = new URLSearchParams();
      if (state.kinds.length) params.set('group', state.kinds.join(','));
      if (state.potted !== null) params.set('potted', state.potted ? '1' : '0');
      if (state.heights.length) params.set('h', state.heights.join(','));
      if (state.min !== null) params.set('min', state.min);
      if (state.max !== null) params.set('max', state.max);
      if (state.fav) params.set('filter', 'fav');
      if (state.sort !== 'popular') params.set('sort', state.sort);
      if (state.query) params.set('q', state.query);
      const query = params.toString();
      history.replaceState(null, '', query ? `?${query}` : location.pathname);
    }

    function syncFilter(total) {
      const checked = { kinds: state.kinds, formats: formatsChecked(), heights: state.heights };
      panel.querySelectorAll('[data-group]').forEach((input) => {
        input.checked = checked[input.dataset.group].includes(input.value);
      });
      const edges = priceEdges();
      const span = BOUNDS.max - BOUNDS.min;
      // Запись в ползунок, который сейчас тянут, обрывает перетаскивание: пишем только изменившееся.
      ['min', 'max'].forEach((edge) => {
        if (Number(ranges[edge].value) !== edges[edge]) ranges[edge].value = edges[edge];
        if (document.activeElement !== fields[edge]) fields[edge].value = edges[edge];
      });
      track.style.setProperty('--from', (edges.min - BOUNDS.min) / span);
      track.style.setProperty('--to', (edges.max - BOUNDS.min) / span);
      // Оба края у верхней границы: нижний поднимается наверх, иначе его не стащить из-под верхнего.
      ranges.min.classList.toggle('price-range__input--front', edges.min - BOUNDS.min > span / 2);

      const chosen = chosenCount();
      const words = `${total} ${plural(total, 'товар', 'товара', 'товаров')}`;
      panel.querySelector('[data-filter-count]').textContent = `Найдено ${words}`;
      panel.querySelector('[data-filter-reset]').disabled = chosen === 0;
      showButton.textContent = `Показать ${words}`;
      badge.textContent = chosen;
      badge.hidden = chosen === 0;
    }

    // Пока тянут ползунок, меняются только счётчики: сетка перестраивается при отпускании,
    // иначе страница на каждом шаге меняет высоту и ручка уезжает из-под пальца.
    function render({ preview = false } = {}) {
      const list = found();
      syncFilter(list.length);
      if (preview) return;
      const section = activeSection();
      chips.innerHTML = SECTIONS.map((item) => {
        const active = item === section && !state.fav;
        return `<button class="chips__item${active ? ' chips__item--active' : ''}" type="button" data-section="${item.id}" aria-pressed="${active}">${item.label}</button>`;
      }).join('');
      grid.innerHTML = list.map((entry, index) =>
        `<div class="grid__item" data-reveal="${index % 3}">${cardHtml(entry.product, entry.item.id)}</div>`).join('');
      count.textContent = `${list.length} ${plural(list.length, 'товар', 'товара', 'товаров')}`;
      queryTag.hidden = !state.query;
      queryTag.querySelector('[data-query-text]').textContent = `По запросу: ${state.query}`;
      favTag.hidden = !state.fav;
      empty.hidden = list.length > 0;
      reveal(grid);
      saveState();
    }

    function update(change, options) {
      Object.assign(state, change);
      render(options);
    }

    function setSearchField(value) {
      const field = document.querySelector('[data-site-search]');
      if (field) field.value = value;
    }

    const NO_FILTER = { kinds: [], potted: null, heights: [], min: null, max: null };

    chips.addEventListener('click', (event) => {
      const chip = event.target.closest('[data-section]');
      if (!chip) return;
      const section = SECTIONS.find((item) => item.id === chip.dataset.section);
      update({ kinds: [...section.kinds], potted: section.potted, fav: false });
    });

    panel.addEventListener('change', (event) => {
      const input = event.target;
      if (input.dataset.group === 'formats') {
        // Обе отметки или ни одной значат «любой формат».
        const picked = [...panel.querySelectorAll('[data-group="formats"]:checked')].map((node) => node.value);
        update({ potted: picked.length === 1 ? picked[0] === 'potted' : null });
      } else if (input.dataset.group) {
        const checked = panel.querySelectorAll(`[data-group="${input.dataset.group}"]:checked`);
        update({ [input.dataset.group]: [...checked].map((node) => node.value) });
      } else if (input.dataset.range) {
        render();
      } else if (input.dataset.priceField) {
        const digits = input.value.replace(/\D/g, '').slice(0, 7);
        setPrice(input.dataset.priceField, digits ? Number(digits) : null);
        input.value = priceEdges()[input.dataset.priceField];
      }
    });

    panel.addEventListener('input', (event) => {
      const range = event.target.closest('[data-range]');
      if (range) setPrice(range.dataset.range, Number(range.value), { preview: true });
    });

    // Края не заходят друг за друга, значение на границе снимает ограничение.
    function setPrice(edge, value, options) {
      const edges = priceEdges();
      if (edge === 'min') {
        const min = value === null ? BOUNDS.min : Math.min(Math.max(value, BOUNDS.min), edges.max);
        update({ min: min > BOUNDS.min ? min : null }, options);
      } else {
        const max = value === null ? BOUNDS.max : Math.max(Math.min(value, BOUNDS.max), edges.min);
        update({ max: max < BOUNDS.max ? max : null }, options);
      }
    }

    panel.querySelector('[data-filter-reset]').addEventListener('click', () => update(NO_FILTER));

    document.querySelector('[data-reset]').addEventListener('click', () => {
      setSearchField('');
      update({ ...NO_FILTER, fav: false, query: '' });
    });

    queryTag.querySelector('[data-query-clear]').addEventListener('click', () => {
      setSearchField('');
      update({ query: '' });
    });

    favTag.querySelector('[data-fav-clear]').addEventListener('click', () => update({ fav: false }));

    // Поле поиска в шапке шлёт запрос событием, каталог фильтрует сразу.
    document.addEventListener('pb:search', (event) => {
      const query = event.detail && event.detail.query;
      if (typeof query === 'string') update({ query: cleanQuery(query) });
    });

    // Сердечко сняли в избранном: карточка уходит из списка.
    document.addEventListener('pb:fav', () => {
      if (state.fav) render();
    });

    document.addEventListener('pb:select', (event) => {
      if (event.target.dataset.name === 'sort') update({ sort: event.detail.value });
    });

    narrow.addEventListener('change', place);
    initBar(document.querySelector('[data-catalog-bar]'), document.querySelector('.catalog__head'),
      () => sortRoot.classList.contains('select--open') || dialog.open);
    place();
    render();

    const siteSearch = document.querySelector('[data-site-search]');
    if (siteSearch && state.query && !siteSearch.value) siteSearch.value = state.query;
    if (siteSearch && new URLSearchParams(location.search).get('focus') === 'search') siteSearch.focus();
  }

  /* Липкая полоса на узком экране: при прокрутке вниз уезжает под шапку, при движении вверх возвращается.
     Порог в несколько пикселей гасит дрожание от инерции пальца. */
  function initBar(bar, head, isPinned) {
    let lastY = scrollY;
    let queued = false;

    function update() {
      queued = false;
      const y = scrollY;
      // Пока полоса не прилипла, над ней заголовок: спрятанная, она наехала бы на него.
      const stuck = head.getBoundingClientRect().bottom < parseFloat(getComputedStyle(bar).top);
      if (!narrow.matches || !stuck || isPinned()) {
        bar.classList.remove('catalog__top--hidden');
        lastY = y;
        return;
      }
      if (Math.abs(y - lastY) < BAR_THRESHOLD) return;
      bar.classList.toggle('catalog__top--hidden', y > lastY);
      lastY = y;
    }

    addEventListener('scroll', () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(update);
    }, { passive: true });

    // Переход с клавиатуры в спрятанную полосу должен её показать.
    bar.addEventListener('focusin', () => bar.classList.remove('catalog__top--hidden'));
  }

  document.addEventListener('DOMContentLoaded', init);
})(window.PB);
