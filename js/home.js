/* Главная: слои первого экрана за мышью и прокруткой, ленты деревьев и товаров к ёлке, заявка на декор. */
(function (PB) {
  const { cardHtml, reveal, reduceMotion, afterAnimation } = PB.ui;
  const store = PB.store;

  function renderRail(selector, products) {
    const rail = document.querySelector(selector);
    rail.innerHTML = products.map((product) => `<div class="rail__item">${cardHtml(product)}</div>`).join('');
    reveal(rail);
  }

  // Слои сцены сдвигаются по-разному: так видно глубину между стеной, словом, ёлкой и сугробом.
  function initHero() {
    const hero = document.querySelector('[data-hero]');
    if (!hero || reduceMotion.matches) return;

    let queued = false;
    let pointer = null;
    let shift = null;
    // Раскладка читается здесь, раз за кадр и до записи свойств: getBoundingClientRect в pointermove после
    // записи в прошлом кадре заставлял браузер пересчитывать стили посреди движения мыши.
    const update = () => {
      queued = false;
      const nextShift = Math.min(window.scrollY, hero.offsetHeight);
      // Первый экран ушёл вверх: сдвиг упёрся в его высоту и дальше не меняется.
      if (nextShift !== shift) {
        shift = nextShift;
        hero.style.setProperty('--hero-shift', shift);
      }
      if (!pointer) return;
      const box = hero.getBoundingClientRect();
      hero.style.setProperty('--hero-mx', ((pointer.x - box.left) / box.width - 0.5).toFixed(3));
      hero.style.setProperty('--hero-my', ((pointer.y - box.top) / box.height - 0.5).toFixed(3));
      pointer = null;
    };
    const queue = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(update);
    };
    window.addEventListener('scroll', queue, { passive: true });
    if (matchMedia('(hover: hover)').matches) {
      hero.addEventListener('pointermove', (event) => {
        pointer = { x: event.clientX, y: event.clientY };
        queue();
      });
    }
  }

  // Открытый вопрос закрывается плавно: на iPhone закрытие <details> само не анимируется (см. verstka).
  // Нажатие во время закрытия оставляет вопрос открытым: снятый класс отменяет отложенное закрытие.
  function initFaq() {
    document.querySelectorAll('.faq__item').forEach((item) => {
      item.querySelector('summary').addEventListener('click', (event) => {
        if (!item.open || reduceMotion.matches) return;
        event.preventDefault();
        if (item.classList.contains('faq__item--closing')) {
          item.classList.remove('faq__item--closing');
          return;
        }
        item.classList.add('faq__item--closing');
        afterAnimation(item.querySelector('.faq__answer'), () => {
          if (!item.classList.contains('faq__item--closing')) return;
          item.classList.remove('faq__item--closing');
          item.open = false;
        });
      });
    });
  }

  // Заявка на декор: проверка полей общая с остальными формами, отправки в прототипе нет.
  function initDecor() {
    const form = document.querySelector('[data-decor-form]');
    if (!form || !PB.forms) return;
    PB.forms.bind(form);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!PB.forms.validate(form)) return;
      form.innerHTML = PB.forms.successHtml('Заявка принята', 'Перезвоним в течение часа с&nbsp;8:00 до&nbsp;23:00 и посчитаем декор');
    });
  }

  function init() {
    renderRail('[data-trees]', store.trees);
    renderRail('[data-extras]', store.products.filter((product) => product.kind === 'extra'));
    initHero();
    initFaq();
    initDecor();
  }

  document.addEventListener('DOMContentLoaded', init);
})(window.PB);
