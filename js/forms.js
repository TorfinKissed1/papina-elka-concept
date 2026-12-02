/* Формы: маска телефона, проверка полей, окно заявки на расчёт большой ёлки. */
(function (PB) {
  const { esc, icon, productImage, mountDialog, dialogHead, openDialog } = PB.ui;
  const PHONE_LENGTH = 11;

  function phoneDigits(value) {
    let digits = value.replace(/\D/g, '');
    if (!digits) return '';
    if (digits[0] === '8') digits = `7${digits.slice(1)}`;
    else if (digits[0] !== '7') digits = `7${digits}`;
    return digits.slice(0, PHONE_LENGTH);
  }

  // Маска растёт вместе с цифрами: скобки и дефисы появляются, когда до них дошли.
  function formatPhone(digits) {
    if (!digits) return '';
    const number = digits.slice(1);
    let text = `+7 (${number.slice(0, 3)}`;
    if (number.length >= 3) text += `) ${number.slice(3, 6)}`;
    if (number.length > 6) text += `-${number.slice(6, 8)}`;
    if (number.length > 8) text += `-${number.slice(8, 10)}`;
    return text;
  }

  function maskPhone(input) {
    let previous = '';
    // Вставка заменяет поле целиком: иначе «+7 (» перед вставленным номером дало бы лишнюю семёрку.
    input.addEventListener('paste', (event) => {
      event.preventDefault();
      previous = formatPhone(phoneDigits(event.clipboardData.getData('text')));
      input.value = previous;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    input.addEventListener('input', (event) => {
      let digits = phoneDigits(input.value);
      const erased = (event.inputType || '').startsWith('delete');
      // Стёрли скобку, пробел или дефис: цифры те же, значит убираем последнюю цифру.
      if (erased && digits === phoneDigits(previous)) digits = digits.slice(0, -1);
      // Осталось одно «+7»: чистим поле, иначе его не стереть.
      previous = erased && digits.length <= 1 ? '' : formatPhone(digits);
      input.value = previous;
    });
  }

  const RULES = {
    name: (value) => (value.trim().length >= 2 ? '' : 'Укажите имя'),
    phone: (value) => (phoneDigits(value).length === PHONE_LENGTH ? '' : 'Укажите корректный номер телефона'),
    // Почта необязательна: пустое поле проходит, заполненное проверяется.
    email: (value) => (!value.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim()) ? '' : 'Введите корректный email'),
    address: (value) => (value.trim().length >= 5 ? '' : 'Укажите адрес доставки'),
    km: (value) => (/^\d{1,3}$/.test(value.trim()) && Number(value) >= 1 && Number(value) <= 150 ? '' : 'Укажите расстояние от МКАД в км'),
  };

  function checkField(input) {
    const field = input.closest('.field');
    const message = RULES[input.dataset.rule](input.value);
    field.classList.toggle('field--error', Boolean(message));
    if (message) field.querySelector('.field__error-text').textContent = message;
    return !message;
  }

  function checkConsent(input) {
    input.closest('.check').classList.toggle('check--error', !input.checked);
    return input.checked;
  }

  function validate(form) {
    const inputs = [...form.querySelectorAll('[data-rule]:not(:disabled)')];
    const consents = [...form.querySelectorAll('[data-consent]')];
    const badInputs = inputs.filter((input) => !checkField(input));
    const badConsents = consents.filter((input) => !checkConsent(input));
    const first = badInputs[0] || badConsents[0];
    if (first) first.focus();
    return !first;
  }

  function bind(form) {
    form.noValidate = true;
    form.querySelectorAll('[data-rule="phone"]').forEach(maskPhone);
    form.addEventListener('input', (event) => {
      if (event.target.matches('[data-rule]')) event.target.closest('.field').classList.remove('field--error');
    });
    form.addEventListener('change', (event) => {
      if (event.target.matches('[data-consent]')) checkConsent(event.target);
    });
  }

  function fieldHtml({ name, label, rule, type = 'text', autocomplete = 'off', inputmode = 'text' }) {
    return `<label class="field">
      <span class="field__label">${label}</span>
      <input class="field__input" name="${name}" type="${type}" data-rule="${rule}" autocomplete="${autocomplete}" inputmode="${inputmode}">
      <span class="field__error" aria-live="polite"><span class="field__error-text"></span></span>
    </label>`;
  }

  // Ссылки открываются в новой вкладке: форма с введёнными данными остаётся на месте.
  function consentHtml() {
    return `<div class="consent">
      <label class="check">
        <input class="check__input" type="checkbox" data-consent>
        <span class="check__box">${icon('check', 'icon--size_s')}</span>
        <span>Даю согласие на обработку <a class="check__link" href="privacy.html" target="_blank" rel="noopener">персональных данных</a></span>
      </label>
      <span class="field__error consent__error" aria-live="polite"><span class="field__error-text"><span class="consent__text">Подтвердите согласие</span></span></span>
    </div>`;
  }

  // Согласие на оферту ставится в оформлении заказа: там же ссылка на неё.
  function offerConsentHtml() {
    return `<div class="consent">
      <label class="check">
        <input class="check__input" type="checkbox" data-consent>
        <span class="check__box">${icon('check', 'icon--size_s')}</span>
        <span>Согласен с <a class="check__link" href="offer.html" target="_blank" rel="noopener">офертой</a> и даю согласие на обработку <a class="check__link" href="privacy.html" target="_blank" rel="noopener">персональных данных</a></span>
      </label>
      <span class="field__error consent__error" aria-live="polite"><span class="field__error-text"><span class="consent__text">Подтвердите согласие</span></span></span>
    </div>`;
  }

  function successHtml(title, text) {
    return `<div class="order-done">
      <span class="order-done__mark">${icon('check')}</span>
      <h2 class="title title--size_h2">${title}</h2>
      ${text ? `<p class="order-done__text">${text}</p>` : ''}
    </div>`;
  }

  /* Заявка на расчёт: деревья с ценой «от» в корзину не кладутся. */

  let requestDialog;

  function openRequest(product, item) {
    requestDialog = requestDialog || mountDialog(`
      <dialog class="dialog" id="request" aria-labelledby="request-title">
        ${dialogHead('Заявка на расчёт', 'request-title')}
        <div class="dialog__body request__body" data-request-body></div>
      </dialog>`);
    const body = requestDialog.querySelector('[data-request-body]');
    body.innerHTML = `
      <form class="request" data-request-form>
        <div class="request__product">
          <span class="tile request__media"><img class="tile__image" src="${productImage(product)}" alt="" width="76" height="96"></span>
          <div class="request__info">
            <span class="title title--size_h3">${esc(product.title)}</span>
            <span class="muted">${esc(item.label)}</span>
            <span class="request__price">${PB.ui.variantPrice(item)}</span>
          </div>
        </div>
        ${fieldHtml({ name: 'name', label: 'Имя', rule: 'name', autocomplete: 'name' })}
        ${fieldHtml({ name: 'phone', label: 'Телефон', rule: 'phone', type: 'tel', autocomplete: 'tel', inputmode: 'tel' })}
        <label class="field">
          <span class="field__label">Комментарий</span>
          <textarea class="field__input field__input--area" name="comment"></textarea>
        </label>
        <button class="button button--wide" type="submit">Отправить заявку</button>
        ${consentHtml()}
      </form>`;
    const form = body.querySelector('[data-request-form]');
    bind(form);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!validate(form)) return;
      body.innerHTML = `${successHtml('Заявка принята', 'Перезвоним в течение часа с&nbsp;8:00 до&nbsp;23:00')}
        <button class="button button--wide" type="button" data-close>Закрыть</button>`;
    });
    openDialog(requestDialog);
  }

  PB.forms = { bind, validate, fieldHtml, consentHtml, offerConsentHtml, successHtml, openRequest };
})(window.PB);
