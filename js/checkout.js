/* Оформление заказа: состав, доставка, проверка формы, экран «заказ принят». */
(function (PB) {
  const { cartListHtml, totalsHtml, esc } = PB.ui;
  const store = PB.store;
  const PICKUP = 'pickup';
  const DAYS_AHEAD = 8;
  const INTERVALS = ['8:00-11:00', '11:00-14:00', '14:00-17:00', '17:00-20:00', '20:00-23:00'];
  const PAYMENTS = [
    { id: 'online', title: 'Картой онлайн', note: 'Оплата на странице Альфа-Банка' },
    { id: 'card', title: 'Картой при получении' },
    { id: 'cash', title: 'Наличными при получении' },
  ];

  function choiceHtml({ name, id, title, price = '', note = '', checked }) {
    return `<label class="choice">
      <input class="choice__input" type="radio" name="${name}" value="${id}"${checked ? ' checked' : ''}>
      <span class="choice__body">
        <span class="checkout__choice-head">
          <span class="choice__title">${title}</span>
          <span class="checkout__choice-price" data-price>${price}</span>
        </span>
        ${note ? `<span class="choice__note">${note}</span>` : ''}
      </span>
    </label>`;
  }

  // Доставка начинается с завтрашнего дня: заказ на сегодня принимается по телефону.
  function nextDays() {
    const days = [];
    for (let i = 1; i <= DAYS_AHEAD; i += 1) {
      const date = new Date();
      date.setDate(date.getDate() + i);
      const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      const weekday = date.toLocaleDateString('ru-RU', { weekday: 'short' });
      days.push({
        iso,
        top: i === 1 ? 'Завтра' : weekday[0].toUpperCase() + weekday.slice(1),
        bottom: date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace('.', ''),
        full: date.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' }),
      });
    }
    return days;
  }

  function dayHtml(day, index) {
    return `<label class="checkout__day">
      <input class="checkout__day-input" type="radio" name="day" value="${day.iso}"${index ? '' : ' checked'}>
      <span class="checkout__day-body">
        <span class="checkout__day-top">${day.top}</span>
        <span class="checkout__day-bottom">${day.bottom}</span>
      </span>
    </label>`;
  }

  function orderNumber() {
    return 1000 + Math.floor(Math.random() * 9000);
  }

  function init() {
    const checkout = document.querySelector('[data-checkout]');
    const form = document.querySelector('[data-order-form]');
    const summary = document.querySelector('[data-summary]');
    const summaryBox = document.querySelector('[data-summary-box]');
    const summarySum = document.querySelector('[data-summary-sum]');
    const done = document.querySelector('[data-order-done]');
    const empty = document.querySelector('[data-order-empty]');
    const courier = document.querySelector('[data-courier]');
    const submit = document.querySelector('[data-submit]');
    const days = nextDays();
    let ordered = false;

    form.querySelector('[data-delivery-choices]').innerHTML = PB.DELIVERY
      .map((method, index) => choiceHtml({ name: 'delivery', id: method.id, title: method.label, note: method.note, checked: !index }))
      .join('');
    form.querySelector('[data-payment-choices]').innerHTML = PAYMENTS
      .map((payment, index) => choiceHtml({ name: 'payment', id: payment.id, title: payment.title, note: payment.note, checked: !index }))
      .join('');
    form.querySelector('[data-days]').innerHTML = days.map(dayHtml).join('');
    form.querySelector('[data-interval]').innerHTML = PB.select.html({
      title: 'Выберите время',
      value: INTERVALS[1],
      modifier: 'select--field',
      name: 'interval',
      options: INTERVALS.map((value) => ({ value, label: value })),
    });
    form.querySelector('[data-consent-slot]').innerHTML = PB.forms.offerConsentHtml();

    const intervalSelect = () => form.querySelector('[data-name="interval"]');
    const deliveryId = () => form.elements.delivery.value;

    function deliveryPrices() {
      const subtotal = store.totals().subtotal;
      form.querySelectorAll('[name="delivery"]').forEach((input) => {
        const price = store.deliveryPrice(input.value, subtotal);
        input.closest('.choice').querySelector('[data-price]').innerHTML = price ? PB.money(price) : 'Бесплатно';
      });
    }

    function render() {
      if (ordered) return;
      const hasItems = store.count() > 0;
      checkout.hidden = !hasItems;
      empty.hidden = hasItems;
      if (!hasItems) return;
      const total = store.totals(deliveryId()).total;
      deliveryPrices();
      summary.innerHTML = `<div class="checkout__summary-content">${cartListHtml(false)}<div class="checkout__totals">${totalsHtml(deliveryId())}</div></div>`;
      summarySum.innerHTML = PB.money(total);
      // Итог повторён на кнопке: на телефоне состав заказа к этому моменту уже ушёл вверх за экран.
      submit.innerHTML = `Оформить заказ на ${PB.money(total)}`;
    }

    // Адрес, дата и время нужны только курьеру; inert убирает скрытые поля из табуляции.
    function syncCourier() {
      const needed = deliveryId() !== PICKUP;
      courier.classList.toggle('checkout__courier--open', needed);
      courier.inert = !needed;
      form.elements.address.disabled = !needed;
      if (!needed) form.elements.address.closest('.field').classList.remove('field--error');
    }

    function doneHtml(number) {
      const method = PB.DELIVERY.find((item) => item.id === deliveryId());
      const payment = PAYMENTS.find((item) => item.id === form.elements.payment.value);
      const day = days.find((item) => item.iso === form.elements.day.value);
      const rows = deliveryId() === PICKUP
        ? [['Получение', `Самовывоз, ${method.note}, с&nbsp;8:00 до&nbsp;23:00`]]
        : [
          ['Получение', `${method.label}, ${esc(form.elements.address.value.trim())}`],
          ['Дата и время', `${day.full}, ${intervalSelect().dataset.value}`],
        ];
      rows.push(['Оплата', payment.title]);
      const details = rows.map(([term, value]) => `<div class="checkout-done__row"><dt>${term}</dt><dd>${value}</dd></div>`).join('');
      const bank = payment.id === 'online'
        ? `<p class="checkout-done__bank">Сейчас откроется страница банка для оплаты.</p>
           <button class="button" type="button" data-pay>Оплатить картой</button>`
        : '';
      return `
        ${PB.forms.successHtml(`Заказ №&nbsp;${number} принят`, `Позвоним по номеру ${esc(form.elements.phone.value)}, чтобы подтвердить заказ.`)}
        <dl class="checkout-done__details">${details}</dl>
        <div class="checkout-done__order">${summary.innerHTML}</div>
        <div class="checkout-done__actions">
          ${bank}
          <a class="button${bank ? ' button--ghost' : ''}" href="catalog.html">Вернуться в каталог</a>
        </div>`;
    }

    PB.forms.bind(form);
    form.addEventListener('change', (event) => {
      if (event.target.name !== 'delivery') return;
      syncCourier();
      render();
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!PB.forms.validate(form)) return;
      // Состав снимается до очистки корзины: после неё список пуст.
      done.innerHTML = doneHtml(orderNumber());
      ordered = true;
      store.clear();
      checkout.hidden = true;
      done.hidden = false;
      window.scrollTo({ top: 0 });
    });

    done.addEventListener('click', (event) => {
      if (event.target.closest('[data-pay]')) PB.ui.toast('Страница банка откроется на рабочем сайте');
    });

    document.querySelector('[data-summary-toggle]').addEventListener('click', (event) => {
      const open = summaryBox.classList.toggle('checkout__summary--open');
      event.currentTarget.setAttribute('aria-expanded', open);
    });

    document.addEventListener('pb:cart', render);
    syncCourier();
    render();
  }

  document.addEventListener('DOMContentLoaded', init);
})(window.PB);
