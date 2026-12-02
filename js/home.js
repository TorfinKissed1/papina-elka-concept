/* Главная: слои первого экрана за мышью и прокруткой, ленты деревьев и товаров к ёлке, заявка на декор. */
(function (PB) {
  const { cardHtml, reveal, reduceMotion } = PB.ui;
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
    let pointerX = 0;
    let pointerY = 0;
    const update = () => {
      queued = false;
      hero.style.setProperty('--hero-shift', Math.min(window.scrollY, hero.offsetHeight));
      hero.style.setProperty('--hero-mx', pointerX.toFixed(3));
      hero.style.setProperty('--hero-my', pointerY.toFixed(3));
    };
    const queue = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(update);
    };
    window.addEventListener('scroll', queue, { passive: true });
    if (matchMedia('(hover: hover)').matches) {
      hero.addEventListener('pointermove', (event) => {
        const box = hero.getBoundingClientRect();
        pointerX = (event.clientX - box.left) / box.width - 0.5;
        pointerY = (event.clientY - box.top) / box.height - 0.5;
        queue();
      });
    }
  }

  // Открытый вопрос закрывается плавно: на iPhone закрытие <details> само не анимируется (см. verstka).
  function initFaq() {
    document.querySelectorAll('.faq__item').forEach((item) => {
      item.querySelector('summary').addEventListener('click', (event) => {
        if (!item.open || reduceMotion.matches) return;
        event.preventDefault();
        item.classList.add('faq__item--closing');
        item.querySelector('.faq__answer').addEventListener('animationend', () => {
          item.classList.remove('faq__item--closing');
          item.open = false;
        }, { once: true });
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
