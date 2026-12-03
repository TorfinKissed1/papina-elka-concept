/* Вариант первого экрана: Дед Мороз из логотипа пробегает с ёлкой по гребню сугроба, следом за ним
   проявляются слово, ёлка, оффер и кнопки. Кукла собрана из частей спрайта, встроенного в страницу
   (tools/make_ded_b.py режет части, tools/build_ded_b.py встраивает их и профиль гребня сугроба).
   Походка считается здесь один раз и отдаётся браузеру готовыми кадрами: всё движение это transform и opacity,
   оно идёт мимо основного потока и не дёргается, пока страница догружается.
   Подключается в <head> без defer: класс на <html> прячет первый экран до первой отрисовки.
   При prefers-reduced-motion и без Web Animations страница остаётся обычной главной. */
(function () {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate) {
    return;
  }

  const START_DEADLINE = 2500;  // мс от ухода прелоадера: не успели начать пробежку, показываем обычный экран
  const RUN_LIMIT = 3000;       // мс: если пробежка выходит дольше, Дед Мороз шагает чаще
  const FONT_WAIT = 800;        // мс от старта пробежки: дольше шрифт названия не ждём
  const START_LEAD = 150;       // мс от готовности сцены до первого шага
  const HIDDEN = 1e7;           // мс: задержка появления, пока настоящий момент ещё не известен
  const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';
  const SVG_NS = 'http://www.w3.org/2000/svg';

  // Всё ниже в единицах исходного рисунка (точка спрайта): рамка куклы, суставы, длины костей.
  const FRAME = { left: 30, top: 20, width: 1280 };
  const HAT_TOP = 50;
  const HIP = [880, 705];
  const BACK = 760;             // спина: первый экран проявляется, когда она прошла мимо
  const SINK = 16;              // на столько подошвы уходят в снег
  const EDGE = 20;              // запас за краем экрана в пикселях, чтобы кукла появлялась и уходила целиком

  // Походка: длины в единицах рисунка, время в долях цикла (цикл это два шага).
  const GAIT = {
    cycle: 600,                 // мс
    quickCycle: 440,            // мс: чаще шагать не даём, даже если экран широкий, а кукла маленькая
    front: 170,                 // стопа впереди бедра в момент касания
    back: 200,                  // и позади в момент отрыва
    thigh: 190,                 // от бедра до колена и от колена до лодыжки, как в tools/ded_b_legs.py
    shin: 180,
    hipHeight: 392,             // бедро над землёй в среднем
    bounce: 34,                 // размах подпрыгивания
    lowest: 0.1,                // фаза, в которой тело ниже всего: сразу после касания
    samples: 30,                // кадров на цикл, между ними браузер интерполирует сам
  };
  const LANDED = 0.3;           // до этой фазы стопа стоит на земле, дальше летит
  const GROUND = HIP[1] + GAIT.hipHeight;
  const TOE = [96, 10];         // сгиб носка относительно лодыжки, как в tools/ded_b_legs.py
  // Снег из-под валенка: сколько комочков в горсти, сколько она летит (мс), где стопа относительно бедра.
  const SPRAY = { flakes: 5, life: 560, foot: GAIT.front + 60 };

  // Суставы от дальних слоёв к ближним. at это место сустава в рисунке, origin говорит, какая точка рисунка
  // части лежит на суставе: у частей тела это сам сустав, у костей ноги начало координат уже в суставе.
  // Сустав без part только держит детей: голова кивает целиком, борода и помпон на ней качаются сами.
  // Нога это штанина и валенок из голенища, стопы и носка: носок гнётся, когда пятка отрывается от земли.
  // У дальней ноги свои части спрайта (с окончанием -far): она темнее ближней.
  const leg = (side, shade) => ({
    key: `${side}Hip`, part: `thigh${shade}`, at: HIP, origin: [0, 0],
    children: [{
      key: `${side}Knee`, part: `shin${shade}`, at: [0, GAIT.thigh], origin: [0, 0],
      children: [{
        key: `${side}Ankle`, part: `foot${shade}`, at: [0, GAIT.shin], origin: [0, 0],
        children: [{ key: `${side}Toe`, part: `toe${shade}`, at: TOE, origin: [0, 0] }],
      }],
    }],
  });
  const SKELETON = [
    { key: 'tree', part: 'tree', at: [1150, 390] },
    { key: 'lining', part: 'lining', at: [900, 430] },
    leg('far', '-far'),
    leg('near', ''),
    { key: 'coat', part: 'coat', at: [900, 430] },
    {
      key: 'head', at: [940, 400],
      children: [
        { key: 'beard', part: 'beard', at: [975, 335] },
        { key: 'face', part: 'head', at: [940, 400] },
        { key: 'pompom', part: 'pompom', at: [808, 190] },
      ],
    },
    { key: 'arm', part: 'arm', at: [800, 405] },   // центр круга плеча, SHOULDER в tools/make_ded_b.py
  ];

  const root = document.documentElement;
  const degrees = (radians) => radians * 180 / Math.PI;
  const units = (value) => `calc(${value} * var(--ded-b-unit))`;
  const between = (low, high) => low + Math.random() * (high - low);

  /* Походка */

  // Плавная кривая с периодом 1 через точки [фаза, значение]: наклон в точке берётся по двум её соседям.
  function curve(keys) {
    const count = keys.length;
    const key = (index) => {
      const turn = Math.floor(index / count);
      const [phase, value] = keys[index - turn * count];
      return [phase + turn, value];
    };
    const slope = (index) => {
      const [beforePhase, before] = key(index - 1);
      const [afterPhase, after] = key(index + 1);
      return (after - before) / (afterPhase - beforePhase);
    };
    return (phase) => {
      let index = count - 1;
      while (keys[index][0] > phase) index -= 1;
      const [startPhase, start] = key(index);
      const [endPhase, end] = key(index + 1);
      const span = endPhase - startPhase;
      const t = (phase - startPhase) / span;
      return (2 * t ** 3 - 3 * t ** 2 + 1) * start + (t ** 3 - 2 * t ** 2 + t) * span * slope(index)
        + (3 * t ** 2 - 2 * t ** 3) * end + (t ** 3 - t ** 2) * span * slope(index + 1);
    };
  }

  // Путь лодыжки за цикл. Пока стопа на земле, вынос убывает равномерно: стопа стоит на месте, тело проезжает
  // над ней. Потом пятка уходит вверх и назад, нога складывается и выносится вперёд.
  const stride = GAIT.front + GAIT.back;
  const reach = curve([
    [0, GAIT.front], [LANDED / 3, GAIT.front - stride / 3], [LANDED * 2 / 3, GAIT.front - stride * 2 / 3],
    [LANDED, -GAIT.back], [0.4, -GAIT.back - 60], [0.52, -140], [0.66, 30], [0.82, GAIT.front + 50],
    [0.93, GAIT.front + 55],
  ]);
  const lift = curve([[0, 0], [LANDED / 3, 0], [LANDED * 2 / 3, 0], [LANDED, 0], [0.4, 110], [0.52, 175], [0.66, 150],
    [0.82, 105], [0.93, 48]]);
  // Наклон стопы: носок вверх плюс. Касание пяткой, перекат, отрыв с носка.
  const footTilt = curve([[0, 18], [0.06, 0], [0.2, 0], [LANDED, -35], [0.4, -78], [0.52, -70], [0.66, -30],
    [0.82, 8], [0.93, 20]]);

  // Носок относительно стопы: загибается вверх перед отрывом, чтобы оставаться на земле, пока пятка уже поднялась.
  const toeBend = curve([[0, 0], [0.16, 0], [0.24, 12], [LANDED, 28], [0.37, 10], [0.44, 0], [0.9, 0]]);

  // Точки подошвы относительно лодыжки (вперёд, вверх): пятка, подушечка, носок.
  const SOLE = [[-38, -48], [96, -48], [150, -12]];

  // Высота лодыжки, при которой наклонённая стопа касается земли нижней точкой подошвы.
  function standHeight(tilt) {
    const angle = tilt * Math.PI / 180;
    return -Math.min(...SOLE.map(([forward, up]) => forward * Math.sin(angle) + up * Math.cos(angle)));
  }

  const hipHeight = (phase) => GAIT.hipHeight - GAIT.bounce / 2 * Math.cos(4 * Math.PI * (phase - GAIT.lowest));

  // Углы суставов ноги в градусах для CSS (по часовой плюс): бедро и колено находятся по положению лодыжки.
  function legPose(phase) {
    const tilt = footTilt(phase);
    const forward = reach(phase);
    const down = hipHeight(phase) - standHeight(tilt) - Math.max(0, lift(phase));
    const { thigh, shin } = GAIT;
    const span = Math.min(Math.hypot(forward, down), (thigh + shin) * 0.998);
    const thighAngle = Math.atan2(forward, down) + Math.acos((thigh ** 2 + span ** 2 - shin ** 2) / (2 * thigh * span));
    const bend = Math.PI - Math.acos((thigh ** 2 + shin ** 2 - span ** 2) / (2 * thigh * shin));
    return {
      hip: -degrees(thighAngle),
      knee: degrees(bend),
      ankle: degrees(thighAngle - bend) - tilt,
      toe: -toeBend(phase),
    };
  }

  // Покачивание в такт шагам с отставанием от тела: ёлка, полы шубы, голова, борода и помпон догоняют прыжок.
  const sway = (amount, lag) => (phase) => amount * Math.cos(4 * Math.PI * (phase - GAIT.lowest - lag));
  const ROTATION = {
    tree: sway(-2.4, 0.12),
    lining: sway(1.2, 0.1),
    coat: sway(1.2, 0.1),
    head: sway(1.6, 0.06),
    beard: sway(3.2, 0.16),
    pompom: sway(13, 0.2),
    // Рука в рисунке отведена назад до упора; вперёд она уходит, когда ближняя нога позади.
    arm: (phase) => -47.5 * (1 - Math.cos(2 * Math.PI * (phase - 0.95))),
    nearHip: (phase) => legPose(phase).hip,
    nearKnee: (phase) => legPose(phase).knee,
    nearAnkle: (phase) => legPose(phase).ankle,
    nearToe: (phase) => legPose(phase).toe,
    farHip: (phase) => legPose((phase + 0.5) % 1).hip,
    farKnee: (phase) => legPose((phase + 0.5) % 1).knee,
    farAnkle: (phase) => legPose((phase + 0.5) % 1).ankle,
    farToe: (phase) => legPose((phase + 0.5) % 1).toe,
  };

  function cycleFrames(make) {
    return Array.from({ length: GAIT.samples + 1 }, (_, index) => ({ transform: make(index / GAIT.samples % 1) }));
  }

  /* Кукла */

  function element(className, style = {}) {
    const node = document.createElement('div');
    node.className = className;
    Object.assign(node.style, style);
    return node;
  }

  // Часть спрайта на суставе. Рамка части (viewBox символа) задана в координатах рисунка.
  function buildBone(part, origin) {
    const symbol = document.getElementById(`ded-b-${part}`);
    if (!symbol) throw new Error(`в спрайте нет части ${part}`);
    const view = symbol.viewBox.baseVal;
    const bone = document.createElementNS(SVG_NS, 'svg');
    bone.setAttribute('class', 'ded-b__bone');
    Object.assign(bone.style, {
      left: units(view.x - origin[0]),
      top: units(view.y - origin[1]),
      width: units(view.width),
      height: units(view.height),
    });
    const use = document.createElementNS(SVG_NS, 'use');
    use.setAttribute('href', `#ded-b-${part}`);
    bone.append(use);
    return bone;
  }

  function buildJoint(spec, parentOrigin, joints) {
    const origin = spec.origin || spec.at;
    const joint = element('ded-b__joint', {
      left: units(spec.at[0] - parentOrigin[0]),
      top: units(spec.at[1] - parentOrigin[1]),
    });
    if (spec.part) joint.append(buildBone(spec.part, origin));
    (spec.children || []).forEach((child) => joint.append(buildJoint(child, origin, joints)));
    joints[spec.key] = joint;
    return joint;
  }

  // Сцена накрывает первый экран и лежит под сугробом: по ней едет кукла и летит снег из-под ног,
  // а сугроб закрывает подошвы.
  function buildScene() {
    const scene = element('ded-b');
    scene.setAttribute('aria-hidden', 'true');
    scene.style.setProperty('--ded-b-figure', GROUND - HAT_TOP);
    const runner = element('ded-b__runner', { width: units(FRAME.width), height: units(GROUND - FRAME.top) });
    const body = element('ded-b__body', { left: units(-FRAME.left), top: units(-FRAME.top) });
    const joints = {};
    SKELETON.forEach((spec) => body.append(buildJoint(spec, [0, 0], joints)));
    runner.append(body);
    scene.append(runner);
    return { scene, runner, body, joints };
  }

  /* Сугроб */

  // Гребень сугроба: высота, на которой в точке x начинается снег. Профиль гребня (доли высоты картинки
  // по колонкам) снят с картинки при сборке страницы. Картинка стоит, как в css/home.css: object-fit: cover,
  // прижата к верху, по ширине выровнена по центру.
  function crestLine(hero, snow, profile) {
    const heroBox = hero.getBoundingClientRect();
    const box = snow.getBoundingClientRect();
    const scale = Math.max(box.width / snow.naturalWidth, box.height / snow.naturalHeight);
    const drawnWidth = snow.naturalWidth * scale;
    const left = box.left - heroBox.left + (box.width - drawnWidth) / 2;
    const top = box.top - heroBox.top;
    return (x) => {
      const place = Math.min(Math.max((x - left) / drawnWidth, 0), 1) * (profile.length - 1);
      const column = Math.min(Math.floor(place), profile.length - 2);
      const share = profile[column] + (profile[column + 1] - profile[column]) * (place - column);
      return top + share * snow.naturalHeight * scale;
    };
  }

  // Линия бега: гребень, сглаженный на ширину шага. Бег по самому гребню дёргался бы на каждом комке снега.
  function runLine(crest, reachAround) {
    const STEP = 8;
    const around = Math.max(1, Math.round(reachAround / STEP));
    return (x) => {
      let sum = 0;
      for (let offset = -around; offset <= around; offset += 1) sum += crest(x + offset * STEP);
      return sum / (around * 2 + 1);
    };
  }

  /* Пробежка */

  // Снег из-под валенка в момент отрыва: горсть комочков летит назад и вверх по дуге, рассыпается и падает
  // за гребень.
  function kickSnow(scene, x, y, moment, unit) {
    const spray = element('ded-b__spray', { left: `${x}px`, top: `${y}px` });
    for (let index = 0; index < SPRAY.flakes; index += 1) {
      const size = between(14, 28);
      spray.append(element('ded-b__flake', {
        left: units(between(-70, 40)),
        top: units(between(-60, 0)),
        width: units(size),
        height: units(size),
      }));
    }
    scene.append(spray);
    const far = between(90, 180) * unit;
    const high = between(90, 170) * unit;
    return spray.animate([
      { transform: 'translate(0, 0) scale(0.4)', opacity: 1, easing: 'cubic-bezier(0.2, 0.6, 0.4, 1)' },
      { transform: `translate(${-far * 0.55}px, ${-high}px) scale(1)`, opacity: 1, offset: 0.45,
        easing: 'cubic-bezier(0.6, 0, 0.9, 0.6)' },
      { transform: `translate(${-far}px, ${high * 0.3}px) scale(1.25)`, opacity: 0.6 },
    ], { delay: moment, duration: SPRAY.life });
  }

  function splitLetters(word) {
    const letters = [...word.textContent].map((letter) => {
      const span = document.createElement('span');
      span.className = 'hero__brand-letter';
      span.textContent = letter;
      return span;
    });
    word.replaceChildren(...letters);
    return letters;
  }

  // Запускает бег и возвращает passed: через сколько мс спина Деда Мороза минует середину элемента
  // (ноль, если уже миновала).
  function run(hero, snow, profile) {
    const { scene, runner, body, joints } = buildScene();
    snow.before(scene);

    const height = runner.getBoundingClientRect().height;
    const unit = height / (GROUND - FRAME.top);
    const from = -runner.offsetWidth - EDGE;
    const to = hero.clientWidth + EDGE;
    // Стопа на земле не скользит: за время опоры тело проходит весь её вынос. Отсюда скорость при обычном шаге.
    // На широком и невысоком экране кукла мала и бежала бы долго: тогда она шагает чаще.
    const usual = (to - from) * LANDED * GAIT.cycle / (stride * unit);
    const cycleTime = Math.max(GAIT.quickCycle, Math.min(GAIT.cycle, GAIT.cycle * RUN_LIMIT / usual));
    const speed = stride * unit / (LANDED * cycleTime);
    const duration = (to - from) / speed;
    const hipOffset = (HIP[0] - FRAME.left) * unit;
    const crest = crestLine(hero, snow, profile);
    const line = runLine(crest, stride * unit / 3);

    const cycle = { duration: cycleTime, iterations: Infinity };
    const loops = Object.entries(ROTATION).map(([key, angle]) => (
      joints[key].animate(cycleFrames((phase) => `rotate(${angle(phase).toFixed(2)}deg)`), cycle)
    ));
    const drop = (phase) => (GAIT.hipHeight - hipHeight(phase)) * unit;
    loops.push(body.animate(cycleFrames((phase) => `translateY(${drop(phase).toFixed(2)}px)`), cycle));

    // Путь: ровно по x, по y за линией бега. Отрезки короткие, чтобы подъёмы и спуски шли плавно.
    const pieces = Math.ceil((to - from) / 24);
    const path = Array.from({ length: pieces + 1 }, (_, index) => {
      const x = from + (to - from) * index / pieces;
      const y = line(x + hipOffset) + SINK * unit - height;
      return { transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)` };
    });
    const across = runner.animate(path, { duration, fill: 'both' });

    // Шаги: ближняя нога касается земли в начале цикла, дальняя через полцикла. Стопа встаёт впереди бедра
    // на вынос и стоит там до отрыва: из этой точки в момент отрыва летит снег.
    const sprays = [];
    for (let landing = 0; landing < duration; landing += cycleTime / 2) {
      const x = from + hipOffset + speed * landing + SPRAY.foot * unit;
      if (x > 0 && x < hero.clientWidth) {
        sprays.push(kickSnow(scene, x, crest(x), landing + LANDED * cycleTime, unit));
      }
    }
    // Убежал за край, и снизу выглядывает Дед Мороз над навигацией телефона: так он остаётся на странице.
    across.finished.then(() => root.classList.add('ded-b-home'));
    Promise.all([across, ...sprays].map((animation) => animation.finished)).then(() => {
      loops.forEach((loop) => loop.cancel());
      scene.remove();
    });

    const heroLeft = hero.getBoundingClientRect().left;
    const passed = (target) => {
      const box = target.getBoundingClientRect();
      const middle = box.left + box.width / 2 - heroLeft;
      return Math.max(0, (middle - from - (BACK - FRAME.left) * unit) / speed - across.currentTime);
    };
    return passed;
  }

  // Части первого экрана появляются следом за Дедом Морозом: каждая, когда его спина прошла её середину.
  function revealBehind(hero, brand, passed) {
    const reveal = (target, shift, delay) => target.animate(
      [{ opacity: 0, translate: shift }, { opacity: 1, translate: '0 0' }],
      { delay, duration: 700, easing: EASE_OUT, fill: 'backwards' },
    );
    hero.querySelectorAll('.hero__stage').forEach((stage) => reveal(stage, '0 40px', passed(stage)));
    hero.querySelectorAll('.hero__title, .hero__lead, .hero__actions').forEach((block, index) => {
      reveal(block, '0 20px', passed(block) + index * 90);
    });
    // Подпись к ёлке на узких экранах скрыта: анимировать нечего.
    [...hero.querySelectorAll('.hero__caption')].filter((caption) => caption.getClientRects().length)
      .forEach((caption) => reveal(caption, '0 20px', passed(caption)));

    // Ветки в углах добавляет js/ny.js, когда страница разобрана целиком: пробежка к этому времени может уже идти.
    const revealCorners = () => {
      hero.querySelectorAll('.ny-branches__corner').forEach((corner) => reveal(corner, '0 -16px', passed(corner)));
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', revealCorners);
    } else {
      revealCorners();
    }

    // Буквы названия. Их места зависят от шрифта, а он может ещё грузиться: до него стоит запасной, заметно
    // шире. Поэтому буквы ждут спрятанными, а свой момент каждая получает, когда шрифт пришёл. Момент уже
    // прошёл: буква проявляется сразу. Шрифт не пришёл за FONT_WAIT: считаем по запасному.
    // Моменты раздаются один раз: повторная раздача запускала появление уже показанных букв заново,
    // и начало слова мигало посреди пробежки.
    const letters = [...brand.querySelectorAll('.hero__brand-word')].flatMap(splitLetters)
      .map((letter) => ({ letter, shown: reveal(letter, '0 0.16em', HIDDEN) }));
    const timeLetters = () => letters.forEach(({ letter, shown }) => {
      shown.effect.updateTiming({ delay: shown.currentTime + passed(letter) });
    });
    const font = getComputedStyle(brand);
    const fontReady = document.fonts.load(`${font.fontWeight} ${font.fontSize} ${font.fontFamily}`, brand.textContent)
      .catch(() => {});
    const waitedEnough = new Promise((resolve) => { setTimeout(resolve, FONT_WAIT); });
    Promise.race([fontReady, waitedEnough]).then(timeLetters);
  }

  /* Запуск */

  // parsing: первый экран спрятан, его разметка ещё читается; waiting: разметка есть, ждём картинку сугроба;
  // running: пробежка идёт; off: обычный первый экран.
  let state = 'parsing';
  root.classList.add('ded-b-intro', 'ded-b-intro--wait');

  function giveUp(reason) {
    if (state === 'running' || state === 'off') return;
    state = 'off';
    clearTimeout(deadline);
    parsing.disconnect();
    root.classList.remove('ded-b-intro', 'ded-b-intro--wait');
    console.warn(`Пробежка Деда Мороза не запущена: ${reason}`);
  }

  function start(hero, snow, brand, profile) {
    if (state !== 'waiting') return;
    revealBehind(hero, brand, run(hero, snow, profile));
    // Подготовка сцены (кукла, брызги снега, буквы) занимает на слабом телефоне до сотни миллисекунд, и
    // первые кадры бега пропадали: Дед Мороз прыгал вперёд, подбегая ко второй букве. Поэтому всё стоит
    // на паузе, пока сцена отрисовывается за краем экрана, а через два кадра стартует разом. Старт назначен
    // с запасом START_LEAD: передача анимаций отрисовщику тоже стоит пары кадров, и без запаса они
    // пропадали уже у бегущей куклы.
    const animations = hero.getAnimations({ subtree: true });
    animations.forEach((animation) => animation.pause());
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const begin = document.timeline.currentTime + START_LEAD;
      animations.forEach((animation) => { animation.startTime = begin - animation.currentTime; });
    }));
    state = 'running';
    clearTimeout(deadline);
    root.classList.remove('ded-b-intro--wait');
  }

  // Пробежка начинается, как только разобран первый экран (за ним появился следующий элемент страницы)
  // и готова картинка сугроба. Остальная страница догружается уже во время бега.
  function prepare() {
    const hero = document.querySelector('[data-hero]');
    if (state !== 'parsing' || !hero || (!hero.nextElementSibling && document.readyState === 'loading')) return;
    state = 'waiting';
    parsing.disconnect();
    const snow = hero.querySelector('.hero__snow');
    const brand = hero.querySelector('.hero__brand');
    const sprite = document.querySelector('[data-ded-b-sprite]');
    if (!snow || !brand || !sprite || !sprite.dataset.crest) {
      giveUp('на странице нет сугроба, названия или спрайта куклы с профилем сугроба');
      return;
    }
    const profile = sprite.dataset.crest.split(' ').map(Number);
    // Бежать по сугробу, которого ещё нет на экране, нельзя: ждём его картинку. И ждём ухода прелоадера:
    // пока догружаются шрифты и стили, раскладка сдвигается, и бегун дёргался вперёд-назад.
    Promise.all([snow.decode(), pageReady])
      .then(() => start(hero, snow, brand, profile))
      .catch((error) => giveUp(error.message));
  }

  // Прелоадер (js/preloader.js) ставит is-ready на <html>; без прелоадера на странице не ждём.
  const pageReady = new Promise((resolve) => {
    if (root.classList.contains('is-ready')) resolve();
    else document.addEventListener('pb:ready', resolve, { once: true });
    document.addEventListener('DOMContentLoaded', () => {
      if (!document.querySelector('[data-preloader]')) resolve();
    });
  });
  // Отсчёт идёт с ухода прелоадера: сам прелоадер может держать экран до трёх секунд.
  let deadline;
  pageReady.then(() => { deadline = setTimeout(() => giveUp('не успела начаться'), START_DEADLINE); });
  const parsing = new MutationObserver(prepare);
  parsing.observe(root, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', () => {
    prepare();
    if (state === 'parsing') giveUp('на странице нет первого экрана');
  });
})();
