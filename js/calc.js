/* Калькулятор высоты дерева: по высоте потолка и запасу подбирает наибольшую подходящую высоту.
   PB.calc.mount(container) рисует калькулятор со всеми деревьями, mount(container, { product }) только с одним. */
(function (PB) {
  const CEILING = { min: 200, max: 400, step: 5, initial: 270 };
  // Макушке нужен запас сверх выбранного: дерево в подставке выше своей категории на несколько сантиметров.
  const SAFETY = 5;
  const RESERVES = [
    { value: '15', label: '15 см, впритык' },
    { value: '25', label: '25 см, оптимально' },
    { value: '40', label: '40 см, под звезду' },
  ];
  const DEFAULT_RESERVE = '25';
  // Общая лестница высот магазина: по ней называется рекомендация, даже если у вида шаг крупнее.
  const LADDER = [125, 150, 175, 200, 225, 250, 300, 350];

  function ladderLabel(limit) {
    const top = [...LADDER].reverse().find((max) => max <= limit);
    if (!top) return null;
    const index = LADDER.indexOf(top);
    const bottom = index ? LADDER[index - 1] : 100;
    return `${bottom}-${top} см`;
  }

  // Наибольший вариант дерева, который влезает под потолок. Деревья без шага по высоте (русская ель,
  // сосна: любая высота 100-250 по одной цене) подходят, если под дерево остаётся хотя бы метр.
  function bestVariant(product, limit) {
    const anyHeight = new Set(product.variants.map((item) => item.max)).size === 1 && product.variants[0].max >= 250;
    if (anyHeight) return limit >= 100 ? PB.store.defaultVariant(product) : null;
    const fitting = product.variants.filter((item) => item.max <= limit);
    return fitting.length ? fitting[fitting.length - 1] : null;
  }

  function cm(value) {
    return `${(value / 100).toLocaleString('ru-RU', { maximumFractionDigits: 2 })}&nbsp;м`;
  }

  function resultHtml(products, ceiling, reserve) {
    const { esc, productImage, productUrl, variantPrice } = PB.ui;
    const limit = ceiling - reserve - SAFETY;
    const label = ladderLabel(limit);
    if (!label) {
      return `<div class="calc__result"><p class="calc__verdict">Под этот потолок подойдёт ёлка в кадке до 100 см</p></div>`;
    }
    const rows = products
      .map((product) => ({ product, item: bestVariant(product, limit) }))
      .filter((entry) => entry.item)
      .map(({ product, item }) => `
        <a class="calc__tree" href="${productUrl(product, item.id)}">
          <span class="tile calc__thumb"><img class="tile__image" src="${productImage(product)}" alt="" width="64" height="96" loading="lazy"></span>
          <span class="calc__tree-info">
            <span class="calc__tree-name">${esc(product.title)}</span>
            <span class="calc__tree-meta">${esc(item.label)}</span>
          </span>
          <span class="calc__tree-price">${variantPrice(item)}</span>
        </a>`).join('');
    return `
      <div class="calc__result">
        <p class="calc__verdict"><span class="calc__verdict-label">Рекомендуем</span> ${label}</p>
        <p class="calc__explain">Потолок ${cm(ceiling)}, запас ${reserve}&nbsp;см и ещё ${SAFETY}&nbsp;см на макушку: под дерево остаётся ${limit}&nbsp;см.</p>
      </div>
      ${rows ? `<div class="calc__trees">${rows}</div>` : ''}
      <div class="calc__more">
        <span class="calc__more-text">Не нашли подходящую ёлку?</span>
        <a class="button button--ghost calc__more-button" href="catalog.html">В каталог</a>
      </div>`;
  }

  function mount(container, { product } = {}) {
    const products = product ? [product] : PB.store.trees;
    const id = `calc-${Math.random().toString(36).slice(2, 8)}`;
    container.innerHTML = `
      <div class="calc__controls">
        <div class="calc__field">
          <label class="calc__label" for="${id}">Высота потолка</label>
          <div class="calc__ceiling">
            <input class="calc__range" type="range" min="${CEILING.min}" max="${CEILING.max}" step="${CEILING.step}"
              value="${CEILING.initial}" aria-label="Высота потолка, ползунок" data-calc-range>
            <span class="calc__number">
              <input class="calc__input" id="${id}" type="number" inputmode="numeric" min="${CEILING.min}" max="${CEILING.max}"
                value="${CEILING.initial}" data-calc-input>
              <span class="calc__unit">см</span>
            </span>
          </div>
        </div>
        <div class="calc__field">
          <span class="calc__label">Запас до потолка</span>
          ${PB.select.html({ title: 'Запас до потолка', value: DEFAULT_RESERVE, modifier: 'select--field calc__select', name: 'reserve',
            options: RESERVES })}
        </div>
      </div>
      <div class="calc__output" data-calc-output aria-live="polite"></div>`;

    const range = container.querySelector('[data-calc-range]');
    const input = container.querySelector('[data-calc-input]');
    const output = container.querySelector('[data-calc-output]');
    let reserve = Number(DEFAULT_RESERVE);

    const render = () => { output.innerHTML = resultHtml(products, Number(range.value), reserve); };
    const paintRange = () => {
      const share = (range.value - CEILING.min) / (CEILING.max - CEILING.min);
      range.style.setProperty('--fill', `${(share * 100).toFixed(1)}%`);
    };

    range.addEventListener('input', () => {
      input.value = range.value;
      paintRange();
      render();
    });
    // Поле принимает любые цифры, а в расчёт идёт значение в пределах ползунка: 2 м или 3,7 м, а не 27 см.
    input.addEventListener('change', () => {
      const value = Math.round(Number(input.value) || CEILING.initial);
      const clamped = Math.min(CEILING.max, Math.max(CEILING.min, value));
      input.value = clamped;
      range.value = clamped;
      paintRange();
      render();
    });
    container.addEventListener('pb:select', (event) => {
      if (event.target.dataset.name !== 'reserve') return;
      reserve = Number(event.detail.value);
      render();
    });

    paintRange();
    render();
  }

  PB.calc = { mount };

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-calc-body]').forEach((node) => mount(node));
  });
})(window.PB);
