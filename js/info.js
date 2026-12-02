/* Информационные страницы: способы доставки берутся из тех же данных, что и оформление заказа. */
(function (PB) {
  function deliveryRowHtml(method) {
    const price = method.price ? PB.money(method.price) : 'Бесплатно';
    return `<li class="info__row">
      <span class="info__row-main">
        <span>${method.label}</span>
        <span class="info__row-note">${method.note}</span>
      </span>
      <span class="info__row-price">${price}</span>
    </li>`;
  }

  document.addEventListener('DOMContentLoaded', () => {
    const list = document.querySelector('[data-delivery-list]');
    if (list) list.innerHTML = PB.DELIVERY.map(deliveryRowHtml).join('');
  });
})(window.PB);
