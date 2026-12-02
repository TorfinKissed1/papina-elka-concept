/* Новогоднее оформление: гирлянды над заголовками и полосами, ёлочка, ветки на первом экране, редкий снег. Включено всегда,
   ?ny=0 выключает до конца сеанса (для снимков и проверки без украшений).
   Подключается в <head> без defer: класс на <html> ставится до первой отрисовки, без мигания. */
(function () {
  const STORAGE_KEY = 'pe-ny-off';
  const param = new URLSearchParams(window.location.search).get('ny');

  // sessionStorage бывает недоступен (приватный режим, запрет cookies): тогда выключение держится только по параметру.
  let enabled = param !== '0';
  try {
    if (param === '0') {
      sessionStorage.setItem(STORAGE_KEY, '1');
    } else if (param === '1') {
      sessionStorage.removeItem(STORAGE_KEY);
    } else {
      enabled = sessionStorage.getItem(STORAGE_KEY) !== '1';
    }
  } catch (error) {
    // без хранилища выключение просто не переживёт переход на другую страницу
  }

  if (!enabled) {
    return;
  }

  document.documentElement.classList.add('theme-ny');

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const GARLANDED = '.section__head > .title--size_h2, .title--size_h1:not(.catalog__title)';
  const TREE = '<img class="ny-tree" src="img/gen/deco-tree.webp" alt="" width="361" height="591" loading="lazy">';

  // Тонкая гирлянда над заголовками секций, ёлочка в местах с data-ny-tree.
  function decorate() {
    document.querySelectorAll(GARLANDED).forEach((node) => node.classList.add('ny-garlanded'));
    document.querySelectorAll('[data-ny-tree]').forEach((host) => host.insertAdjacentHTML('beforeend', TREE));
  }

  function addBranches() {
    const hero = document.querySelector('.hero');
    if (!hero) {
      return;
    }
    const branches = document.createElement('div');
    branches.className = 'ny-branches';
    branches.setAttribute('aria-hidden', 'true');
    ['left', 'right'].forEach((side) => {
      const corner = document.createElement('span');
      corner.className = `ny-branches__corner ny-branches__corner--${side}`;
      branches.append(corner);
    });
    hero.prepend(branches);
  }

  function startSnow() {
    if (reducedMotion.matches) {
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.className = 'ny-snow';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.append(canvas);

    const context = canvas.getContext('2d');
    const styles = getComputedStyle(document.documentElement);
    const fill = styles.getPropertyValue('--color-ny-snow').trim();
    const edge = styles.getPropertyValue('--color-ny-snow-edge').trim();
    const flakes = [];
    let width = 0;
    let height = 0;
    let frame = 0;
    let last = 0;

    function makeFlake(anywhere) {
      return {
        x: Math.random() * width,
        y: anywhere ? Math.random() * height : -6,
        radius: 1 + Math.random() * 1.6,
        speed: 14 + Math.random() * 22,
        phase: Math.random() * Math.PI * 2,
        sway: 6 + Math.random() * 10,
      };
    }

    function resize() {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);

      // Редкий снег: около 36 снежинок на экран, на телефоне вдвое меньше.
      const count = width < 768 ? 18 : 36;
      while (flakes.length < count) {
        flakes.push(makeFlake(true));
      }
      flakes.length = count;
    }

    function draw(now) {
      const seconds = Math.min((now - last) / 1000, 0.05);
      last = now;
      context.clearRect(0, 0, width, height);
      context.fillStyle = fill;
      context.strokeStyle = edge;
      context.lineWidth = 0.75;

      flakes.forEach((flake, index) => {
        flake.y += flake.speed * seconds;
        flake.phase += seconds * 0.6;
        if (flake.y > height + 6) {
          flakes[index] = makeFlake(false);
          return;
        }
        context.beginPath();
        context.arc(flake.x + Math.sin(flake.phase) * flake.sway, flake.y, flake.radius, 0, Math.PI * 2);
        context.fill();
        context.stroke();
      });

      frame = requestAnimationFrame(draw);
    }

    function play() {
      if (frame || document.hidden || reducedMotion.matches) {
        return;
      }
      last = performance.now();
      frame = requestAnimationFrame(draw);
    }

    function stop() {
      cancelAnimationFrame(frame);
      frame = 0;
    }

    resize();
    play();
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : play()));
    reducedMotion.addEventListener('change', () => {
      if (reducedMotion.matches) {
        stop();
        context.clearRect(0, 0, width, height);
      } else {
        play();
      }
    });
  }

  function init() {
    addBranches();
    decorate();
    startSnow();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
