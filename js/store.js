/* Товары, корзина, избранное, опции к дереву и расчёт доставки.
   PB это общее пространство имён скриптов сайта. */
window.PB = window.PB || {};

(function (PB) {
  const MAX_QTY = 20;
  const CART_KEY = 'pe-cart';
  const FAV_KEY = 'pe-fav';

  const products = window.PB_PRODUCTS;
  const bySlug = new Map(products.map((product) => [product.slug, product]));

  // Опции дерева выбираются в карточке и корзине. Первый вариант каждой опции означает «не нужно».
  const OPTIONS = [
    // Цена установки зависит от высоты дерева: до 2 м и от 2 до 3 м.
    { id: 'install', label: 'Установка', choices: [
      { id: 'none', label: 'Не требуется', price: 0 },
      { id: 'stand', label: 'Установим в подставку', price: 1000, byHeight: [{ upTo: 200, price: 1000 }, { upTo: 300, price: 1800 }] },
    ] },
    { id: 'liquid', label: 'Жидкость для пихты', choices: [
      { id: 'none', label: 'Не требуется', price: 0 },
      { id: 'one', label: '1 флакон', price: 490 },
      { id: 'two', label: '2 флакона', price: 890 },
    ] },
    { id: 'bag', label: 'Пакет для утилизации', choices: [
      { id: 'none', label: 'Не требуется', price: 0 },
      { id: 'one', label: '1 пакет', price: 390 },
    ] },
  ];

  const DELIVERY = [
    { id: 'moscow', label: 'Курьер по Москве', price: 1100, note: 'В пределах МКАД' },
    { id: 'region', label: 'Курьер за МКАД', price: 1100, perKm: 42, note: '1 100 ₽ и 42 ₽ за каждый км от МКАД' },
    { id: 'pickup', label: 'Самовывоз', price: 0, note: 'Москва, ул. Бутлерова, д. 17' },
  ];

  const GROUPS = [
    { id: 'firs', title: 'Пихты' },
    { id: 'spruces', title: 'Ели' },
    { id: 'pines', title: 'Сосны' },
    { id: 'extras', title: 'Сопутствующие' },
  ];

  function variant(product, id) {
    return product.variants.find((item) => item.id === id);
  }

  function defaultVariant(product) {
    return variant(product, product.defaultVariant) || product.variants[0];
  }

  // Самая низкая цена среди вариантов, которые кладутся в корзину: её показывают как «от».
  function minPrice(product) {
    return Math.min(...product.variants.filter((item) => !item.request).map((item) => item.price));
  }

  function noOptions() {
    return Object.fromEntries(OPTIONS.map((option) => [option.id, option.choices[0].id]));
  }

  function choice(optionId, choiceId) {
    const option = OPTIONS.find((item) => item.id === optionId);
    return option && option.choices.find((item) => item.id === choiceId);
  }

  // variant нужен для опций с ценой по высоте; без него берётся цена для дерева до 2 м.
  function choicePrice(optionId, choiceId, variant) {
    const item = choice(optionId, choiceId);
    if (!item.byHeight || !variant) return item.price;
    const step = item.byHeight.find((entry) => variant.max <= entry.upTo) || item.byHeight[item.byHeight.length - 1];
    return step.price;
  }

  function optionsPrice(opts, variant) {
    return OPTIONS.reduce((sum, option) => sum + choicePrice(option.id, opts[option.id], variant), 0);
  }

  // В хранилище браузера может лежать что угодно: старая версия, чужая правка, товар, которого уже нет.
  function readList(key) {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      return Array.isArray(value) ? value : [];
    } catch (error) {
      return [];
    }
  }

  function validOpts(product, opts) {
    if (!product.options) return opts === null;
    return Boolean(opts) && OPTIONS.every((option) => choice(option.id, opts[option.id]));
  }

  function validLine(line) {
    const product = line && bySlug.get(line.slug);
    const item = product && variant(product, line.variant);
    return Boolean(item && !item.request && validOpts(product, line.opts)
      && Number.isInteger(line.qty) && line.qty >= 1 && line.qty <= MAX_QTY);
  }

  // Одно дерево с разными опциями это разные строки корзины: ключ собирается из всего выбора.
  function lineKey(slug, variantId, opts) {
    const optsPart = opts ? OPTIONS.map((option) => opts[option.id]).join(',') : '';
    return `${slug}|${variantId}|${optsPart}`;
  }

  let cart = [];
  let favs = [];

  function loadCart() {
    const merged = new Map();
    readList(CART_KEY).filter(validLine).forEach(({ slug, variant: variantId, opts, qty }) => {
      const key = lineKey(slug, variantId, opts);
      const known = merged.get(key);
      merged.set(key, { slug, variant: variantId, opts, qty: Math.min(MAX_QTY, (known ? known.qty : 0) + qty) });
    });
    cart = [...merged.values()];
  }

  function loadFavs() {
    favs = readList(FAV_KEY).filter((slug) => bySlug.has(slug));
  }

  // Хранилище может быть выключено или переполнено: покупка в текущей вкладке при этом продолжается.
  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      console.warn('Не удалось сохранить в хранилище браузера', error);
    }
  }

  function saveCart() {
    write(CART_KEY, cart);
    document.dispatchEvent(new CustomEvent('pb:cart'));
  }

  function findLine(key) {
    return cart.find((line) => lineKey(line.slug, line.variant, line.opts) === key);
  }

  // opts не передают для сопутствующих товаров; для дерева без выбора опций берётся «ничего не нужно».
  function add(slug, variantId, opts, qty = 1) {
    loadCart();
    const product = bySlug.get(slug);
    const lineOpts = product && product.options ? { ...noOptions(), ...opts } : null;
    const line = findLine(lineKey(slug, variantId, lineOpts));
    if (line) {
      line.qty = Math.min(MAX_QTY, line.qty + qty);
    } else if (validLine({ slug, variant: variantId, opts: lineOpts, qty })) {
      cart.push({ slug, variant: variantId, opts: lineOpts, qty });
    }
    saveCart();
  }

  function setQty(key, qty) {
    if (qty < 1) return remove(key);
    loadCart();
    const line = findLine(key);
    if (!line) return;
    line.qty = Math.min(MAX_QTY, qty);
    saveCart();
  }

  // Смена опции в корзине: строка с таким же выбором уже есть, тогда количество складывается.
  // Строка корзины меняет высоту или опции. Если такая строка уже есть, количество складывается в неё.
  function changeLine(line, variantId, opts) {
    const twin = findLine(lineKey(line.slug, variantId, opts));
    if (twin && twin !== line) {
      twin.qty = Math.min(MAX_QTY, twin.qty + line.qty);
      cart = cart.filter((item) => item !== line);
    } else {
      line.variant = variantId;
      line.opts = opts;
    }
    saveCart();
  }

  function setOption(key, optionId, choiceId) {
    loadCart();
    const line = findLine(key);
    if (!line || !line.opts || !choice(optionId, choiceId)) return;
    changeLine(line, line.variant, { ...line.opts, [optionId]: choiceId });
  }

  // Высоту с ценой «от» в корзину не положить: её считают по заявке.
  function setVariant(key, variantId) {
    loadCart();
    const line = findLine(key);
    const item = line && variant(bySlug.get(line.slug), variantId);
    if (!item || item.request) return;
    changeLine(line, variantId, line.opts);
  }

  function remove(key) {
    loadCart();
    cart = cart.filter((line) => lineKey(line.slug, line.variant, line.opts) !== key);
    saveCart();
  }

  function clear() {
    cart = [];
    saveCart();
  }

  function lines() {
    return cart.map((line) => {
      const product = bySlug.get(line.slug);
      const item = variant(product, line.variant);
      const extra = line.opts ? optionsPrice(line.opts, item) : 0;
      return {
        key: lineKey(line.slug, line.variant, line.opts),
        product,
        variant: item,
        opts: line.opts,
        qty: line.qty,
        unitPrice: item.price + extra,
        sum: (item.price + extra) * line.qty,
      };
    });
  }

  function count() {
    return cart.reduce((sum, line) => sum + line.qty, 0);
  }

  // km: расстояние от МКАД, считается только у доставки с ценой за километр.
  function deliveryPrice(deliveryId, km = 0) {
    const method = DELIVERY.find((item) => item.id === deliveryId);
    if (!method) return 0;
    return method.price + (method.perKm ? method.perKm * km : 0);
  }

  function totals(deliveryId = null, km = 0) {
    const subtotal = lines().reduce((sum, line) => sum + line.sum, 0);
    const delivery = deliveryId ? deliveryPrice(deliveryId, km) : 0;
    return { subtotal, delivery, total: subtotal + delivery };
  }

  function toggleFav(slug) {
    loadFavs();
    favs = favs.includes(slug) ? favs.filter((item) => item !== slug) : [...favs, slug];
    write(FAV_KEY, favs);
    document.dispatchEvent(new CustomEvent('pb:fav'));
    return favs.includes(slug);
  }

  /* Страница, возвращённая кнопкой «Назад», и соседняя вкладка держат старую корзину в памяти.
     Перечитываем хранилище, иначе следующая покупка затёрла бы добавленное на другой странице. */
  function sync() {
    loadCart();
    loadFavs();
    document.dispatchEvent(new CustomEvent('pb:cart'));
    document.dispatchEvent(new CustomEvent('pb:fav'));
  }

  loadCart();
  loadFavs();
  window.addEventListener('storage', (event) => {
    if (event.key === CART_KEY || event.key === FAV_KEY) sync();
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) sync();
  });

  PB.OPTIONS = OPTIONS;
  PB.DELIVERY = DELIVERY;
  PB.GROUPS = GROUPS;
  PB.money = (value) => `${value.toLocaleString('ru-RU')}&nbsp;₽`;
  PB.moneyText = (value) => `${value.toLocaleString('ru-RU')} ₽`;

  PB.store = {
    products,
    trees: products.filter((product) => product.kind === 'tree'),
    get: (slug) => bySlug.get(slug),
    variant,
    defaultVariant,
    minPrice,
    noOptions,
    choice,
    choicePrice,
    optionsPrice,
    add,
    setQty,
    setOption,
    setVariant,
    remove,
    clear,
    lines,
    count,
    totals,
    deliveryPrice,
    isFav: (slug) => favs.includes(slug),
    favCount: () => favs.length,
    toggleFav,
  };
})(window.PB);
