/* Страница избранного: карточки отмеченных сердечком товаров, без фильтров каталога.
   Сняли отметку на этой странице, и карточка уходит сразу. */
(function (PB) {
  const store = PB.store;
  const { cardHtml, plural, reveal } = PB.ui;

  function init() {
    const grid = document.querySelector('[data-fav-grid]');
    const empty = document.querySelector('[data-fav-empty]');
    const total = document.querySelector('[data-fav-total]');

    function render() {
      const items = store.products.filter((product) => store.isFav(product.slug));
      grid.innerHTML = items.map((product) => `<div class="grid__item">${cardHtml(product)}</div>`).join('');
      grid.hidden = !items.length;
      empty.hidden = Boolean(items.length);
      total.textContent = items.length ? `${items.length} ${plural(items.length, 'товар', 'товара', 'товаров')}` : '';
      reveal(grid);
    }

    render();
    document.addEventListener('pb:fav', render);
  }

  document.addEventListener('DOMContentLoaded', init);
})(window.PB);
