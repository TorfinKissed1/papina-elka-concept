/* Прелоадер: держит экран, пока догружаются шрифты и картинки, чтобы страница не дёргалась у покупателя
   на глазах. Уходит, когда готовы шрифты и сработала загрузка страницы, но не раньше MIN_SHOW (иначе на
   быстром интернете он мелькает вспышкой) и не позже CAP: на слабом телефоне с медленным интернетом
   показываем, что есть. Когда ушёл, на <html> ставится is-ready и
   приходит событие pb:ready: по нему стартует пробежка Деда Мороза на главной.
   Подключается в <head> без defer. */
(function () {
  const MIN_SHOW = 800;
  const CAP = 3000;
  const root = document.documentElement;
  let done = false;

  function finish() {
    if (done) return;
    done = true;
    root.classList.add('is-ready');
    document.querySelector('[data-preloader]')?.classList.add('preloader--done');
    document.dispatchEvent(new CustomEvent('pb:ready'));
  }

  const loaded = new Promise((resolve) => {
    if (document.readyState === 'complete') resolve();
    else window.addEventListener('load', resolve, { once: true });
  });
  const shownEnough = new Promise((resolve) => { setTimeout(resolve, MIN_SHOW); });
  Promise.all([loaded, document.fonts ? document.fonts.ready : null, shownEnough]).then(finish, finish);
  setTimeout(finish, CAP);
  // Страница вернулась из кеша «назад»: всё уже загружено, прелоадер не нужен.
  window.addEventListener('pageshow', (event) => { if (event.persisted) finish(); });
})();
