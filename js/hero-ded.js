/* Вступление первого экрана index-ded.html: Дед Мороз пробегает слева направо по кромке сугроба,
   за его спиной появляются буквы названия, ёлка и оффер. Подключается в <head> без defer: класс на <html>
   прячет содержимое до первой отрисовки. Скрипт считает путь бегуна и время появления, сами появления
   описаны в css/hero-ded.css. */
(function () {
  // Сколько своих ростов бегун проходит за один круг кадров (два шага). Быстрее или медленнее ноги скользят.
  const STRIDE = 1.73;
  // Доля ширины кадра от его переднего края до середины ёлки на плече: содержимое появляется за ней.
  const TRAIL = 0.7;
  // Где в кадре ноги (доля ширины) и насколько кадр уходит под кромку сугроба (доля высоты): снег закрывает подошвы.
  const FEET = 0.62;
  const SINK = 0.13;
  // Кромка сугроба читается с картинки: столько колонок и строк, и только с верхней трети, ниже сплошной снег.
  const CREST_COLUMNS = 48;
  const CREST_ROWS = 64;
  const CREST_ZONE = 0.3;
  // На столько отрезков делится путь бегуна.
  const PATH_STEPS = 24;
  // Сколько мс ждать картинки. Не успели загрузиться: экран показывается без пробега.
  const WAIT_LIMIT = 2500;
  // Где после пробега выглядывает Дед Мороз на компьютере: середина на этой доле ширины экрана, правее
  // названия и ёлки. Нижняя часть картинки (варежки) уходит под кромку сугроба на эту долю высоты.
  const PEEK_AT = 0.86;
  const PEEK_SINK = 0.12;
  const REVEALED = '.hero__brand-letter, .hero__stage, .hero__intro, .hero__caption';

  const root = document.documentElement;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  root.classList.add('ded-intro');

  // Без класса первый экран появляется своими анимациями из home.css, как на обычной главной.
  function skip() {
    root.classList.remove('ded-intro');
  }

  function splitLetters(word) {
    const letters = [...word.textContent].map((letter) => {
      const span = document.createElement('span');
      span.className = 'hero__brand-letter';
      span.textContent = letter;
      return span;
    });
    word.replaceChildren(...letters);
  }

  // Для каждой колонки картинки сугроба: на какой доле её высоты начинается снег.
  function readCrest(snow) {
    const canvas = document.createElement('canvas');
    canvas.width = CREST_COLUMNS;
    canvas.height = CREST_ROWS;
    const context = canvas.getContext('2d');
    context.drawImage(snow, 0, 0, snow.naturalWidth, snow.naturalHeight * CREST_ZONE, 0, 0, CREST_COLUMNS, CREST_ROWS);
    const pixels = context.getImageData(0, 0, CREST_COLUMNS, CREST_ROWS).data;
    return Array.from({ length: CREST_COLUMNS }, (unused, column) => {
      let row = 0;
      while (row < CREST_ROWS && pixels[(row * CREST_COLUMNS + column) * 4 + 3] < 128) row += 1;
      return (row / CREST_ROWS) * CREST_ZONE;
    });
  }

  // Высота кромки сугроба на экране в точке x. Картинка сугроба стоит как в home.css:
  // object-fit: cover, прижата к верху, по ширине по центру.
  function crestReader(snow) {
    const crest = readCrest(snow);
    const box = snow.getBoundingClientRect();
    const scale = Math.max(box.width / snow.naturalWidth, box.height / snow.naturalHeight);
    const drawnWidth = snow.naturalWidth * scale;
    const drawnLeft = box.left + (box.width - drawnWidth) / 2;
    return (x) => {
      const share = Math.min(Math.max((x - drawnLeft) / drawnWidth, 0), 1);
      return box.top + crest[Math.round(share * (CREST_COLUMNS - 1))] * snow.naturalHeight * scale;
    };
  }

  // Ставит выглядывающего Деда Мороза на кромку сугроба. На телефоне картинка скрыта: там он над навигацией.
  function placePeek(hero, peek, snow) {
    if (!peek.offsetWidth) return;
    const heroBox = hero.getBoundingClientRect();
    const center = heroBox.width * PEEK_AT;
    const crest = crestReader(snow)(heroBox.left + center) - heroBox.top;
    peek.style.left = `${(center - peek.offsetWidth / 2).toFixed(1)}px`;
    peek.style.top = `${(crest - peek.offsetHeight * (1 - PEEK_SINK)).toFixed(1)}px`;
  }

  function start(hero, runner, snow, peek) {
    hero.querySelectorAll('.hero__brand-word').forEach(splitLetters);

    const heroBox = hero.getBoundingClientRect();
    const width = runner.offsetWidth;
    const height = runner.offsetHeight;
    const cycle = parseFloat(getComputedStyle(runner).getPropertyValue('--ded-cycle'));
    const speed = (height * STRIDE) / cycle;

    hero.querySelectorAll(REVEALED).forEach((node) => {
      const box = node.getBoundingClientRect();
      const center = box.left - heroBox.left + box.width / 2;
      node.style.setProperty('--ded-delay', `${((center + width * TRAIL) / speed).toFixed(2)}s`);
    });

    const crestAt = crestReader(snow);
    const path = Array.from({ length: PATH_STEPS + 1 }, (unused, step) => {
      const x = -width + ((heroBox.width + width) * step) / PATH_STEPS;
      const y = crestAt(heroBox.left + x + width * FEET) - heroBox.top + height * SINK - height;
      return { transform: `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)` };
    });
    const run = runner.animate(path, { duration: ((heroBox.width + width) / speed) * 1000, fill: 'both' });
    // За краем экрана бегун не виден, но кадры продолжали бы листаться. Скрылся он, и снизу выглядывает
    // Дед Мороз: так он остаётся на странице, а не убегает.
    run.finished.then(() => {
      runner.remove();
      root.classList.add('ded-home');
    });
    if (peek) {
      placePeek(hero, peek, snow);
      // Кромка сугроба на другой ширине экрана лежит иначе.
      addEventListener('resize', () => placePeek(hero, peek, snow));
    }
    runner.classList.add('ded-run--running');
    hero.classList.add('hero--run');
  }

  document.addEventListener('DOMContentLoaded', () => {
    const hero = document.querySelector('[data-hero]');
    const runner = hero && hero.querySelector('[data-ded-run]');
    const snow = hero && hero.querySelector('.hero__snow');
    const peek = hero && hero.querySelector('[data-ded-peek]');
    if (!runner || !snow) return skip();

    const waited = [runner.querySelector('.ded-run__frames'), snow, peek].filter(Boolean);
    const images = Promise.all(waited.map((image) => image.decode()));
    const timeout = new Promise((resolve, reject) => setTimeout(reject, WAIT_LIMIT));
    Promise.race([images, timeout]).then(() => start(hero, runner, snow, peek)).catch((error) => {
      skip();
      // Истёкшее ожидание приходит без ошибки, остальное это сбой: о нём надо знать.
      if (error) console.error(error);
    });
  });
})();
