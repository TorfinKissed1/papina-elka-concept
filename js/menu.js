/* Окно каталога: слева разделы, из-под них выезжает панель с подразделами выбранной группы.
   Группы повторяют рубрики будущего магазина на WooCommerce. */
(function (PB) {
  const { esc, icon, mountDialog, dialogHead } = PB.ui;
  const store = PB.store;

  const productLink = (slug) => [store.get(slug).title, `product.html?a=${slug}`];
  const extras = store.products.filter((product) => product.kind === 'extra').map((product) => productLink(product.slug));

  // Ссылки на каталог с условием: схема параметров адреса общая с фильтром каталога (js/catalog.js).
  const GROUPS = [
    { title: 'Пихты', links: [productLink('nordmann'), productLink('nordmann-pot'), productLink('fraser'), ['Все пихты', 'catalog.html?group=firs']] },
    { title: 'Ели', links: [productLink('blue-spruce'), productLink('russian-spruce'), productLink('russian-spruce-perm'), ['Все ели', 'catalog.html?group=spruces']] },
    { title: 'Сосны', links: [productLink('pine'), ['Все сосны', 'catalog.html?group=pines']] },
    { title: 'В кадке', links: [productLink('nordmann-pot'), productLink('blue-spruce'), ['Все в кадке', 'catalog.html?potted=1']] },
    { title: 'К ёлке', links: [...extras, ['Все товары', 'catalog.html?group=extras']] },
  ];

  function groupsHtml() {
    return GROUPS.map((group, index) => `
      <button class="menu__link" type="button" data-menu-group="${index}" aria-expanded="false">
        ${group.title}${icon('chevron-right')}
      </button>`).join('');
  }

  function init() {
    const dialog = mountDialog(`
      <dialog class="dialog dialog--menu" id="menu" aria-labelledby="menu-title">
        <div class="menu" data-menu>
          <div class="menu__panel">
            ${dialogHead('Каталог', 'menu-title')}
            <div class="menu__body">
              <nav class="menu__list" aria-label="Разделы каталога">
                <a class="menu__link" href="catalog.html">Все ёлки</a>
                ${groupsHtml()}
              </nav>
              <div class="menu__extra">
                <a class="menu__more" href="index.html#height" data-close>Калькулятор высоты</a>
                <a class="menu__more" href="delivery.html">Доставка и оплата</a>
                <a class="menu__more" href="contacts.html">Контакты</a>
              </div>
              <div class="menu__contacts">
                <a class="menu__contact" href="tel:+79990013453">+7 999 001-34-53</a>
                <a class="menu__contact" href="https://t.me/lena2413l" target="_blank" rel="noopener">Telegram</a>
                <a class="menu__contact" href="mailto:papa.elku.prines@gmail.com">papa.elku.prines@gmail.com</a>
              </div>
            </div>
          </div>
          <div class="menu__sub" data-menu-sub>
            <button class="menu__back" type="button" data-menu-back>${icon('arrow-left', 'icon--size_s')}Назад</button>
            <p class="title title--size_h3 menu__heading" data-menu-heading></p>
            <nav class="menu__sublist" data-menu-sublist></nav>
          </div>
        </div>
      </dialog>`);
    const menu = dialog.querySelector('[data-menu]');
    const heading = dialog.querySelector('[data-menu-heading]');
    const sublist = dialog.querySelector('[data-menu-sublist]');
    const buttons = [...dialog.querySelectorAll('[data-menu-group]')];
    let opened = -1;

    function show(index) {
      opened = index;
      menu.classList.toggle('menu--sub', index >= 0);
      buttons.forEach((button, position) => {
        button.classList.toggle('menu__link--active', position === index);
        button.setAttribute('aria-expanded', position === index);
      });
      if (index < 0) return;
      const group = GROUPS[index];
      heading.textContent = group.title;
      sublist.innerHTML = group.links
        .map(([label, href]) => `<a class="menu__sublink" href="${href}">${esc(label)}</a>`).join('');
    }

    dialog.addEventListener('click', (event) => {
      const button = event.target.closest('[data-menu-group]');
      if (button) {
        const index = Number(button.dataset.menuGroup);
        show(index === opened ? -1 : index);
      } else if (event.target.closest('[data-menu-back]')) {
        show(-1);
      }
    });
    dialog.addEventListener('close', () => show(-1));
  }

  document.addEventListener('DOMContentLoaded', init);
})(window.PB);
