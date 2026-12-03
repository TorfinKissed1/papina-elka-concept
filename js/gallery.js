/* Фото товара листаются.
   Карточка: до трёх фото лентой. Мышь листает их, двигаясь по фото (каждая треть ширины своё фото, ушла с фото,
   вернулось первое); на телефоне ленту листают пальцем. Точки внизу показывают, какое фото открыто.
   Страница ёлки: все фото лентой со стрелками и миниатюрами, нажатие открывает просмотр на весь экран. */
(function (PB) {
  const { esc, icon, mountDialog, openDialog } = PB.ui;

  function slideIndex(slides) {
    return Math.round(slides.scrollLeft / slides.clientWidth);
  }

  function showSlide(slides, index, smooth = false) {
    slides.scrollTo({ left: index * slides.clientWidth, behavior: smooth ? 'smooth' : 'instant' });
  }

  function markDots(media, index) {
    media.querySelectorAll('.card__dot').forEach((dot, position) => dot.classList.toggle('card__dot--active', position === index));
  }

  /* Карточки: слушаем документ целиком, карточки рисуются скриптами в разное время.
     Ссылка названия растянута на всю карточку и лежит поверх фото, поэтому фото ищем по карточке
     и сверяем, где курсор относительно него, а не какой элемент под курсором. */

  let hovered = null;

  function resetHovered() {
    if (hovered) showSlide(hovered.querySelector('[data-slides]'), 0);
    hovered = null;
  }

  document.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || event.buttons) return;
    const media = event.target.closest('.card')?.querySelector('[data-gallery]');
    const box = media?.getBoundingClientRect();
    const inside = box && event.clientX >= box.left && event.clientX < box.right && event.clientY >= box.top && event.clientY < box.bottom;
    if (media !== hovered || !inside) resetHovered();
    if (!inside) return;
    hovered = media;
    const slides = media.querySelector('[data-slides]');
    const count = slides.children.length;
    const index = Math.min(count - 1, Math.floor(((event.clientX - box.left) / box.width) * count));
    if (index !== slideIndex(slides)) showSlide(slides, index);
  });

  // Курсор ушёл со страницы целиком: pointermove вне окна не придёт.
  document.addEventListener('pointerleave', resetHovered);

  // scroll не всплывает, поэтому ловим его на погружении.
  document.addEventListener('scroll', (event) => {
    const slides = event.target;
    if (!(slides instanceof Element) || !slides.matches('[data-slides]')) return;
    const media = slides.closest('[data-gallery]');
    if (media) markDots(media, slideIndex(slides));
  }, true);

  /* Просмотр на весь экран */

  let viewer;

  function openViewer(photos, start, title) {
    viewer = viewer || mountDialog(`
      <dialog class="dialog viewer">
        <button class="icon-button viewer__close" type="button" data-close aria-label="Закрыть">${icon('close')}</button>
        <div class="viewer__slides" data-viewer-slides tabindex="-1" autofocus></div>
        <button class="icon-button viewer__arrow viewer__arrow--prev" type="button" data-viewer-step="-1" aria-label="Предыдущее фото">${icon('arrow-left')}</button>
        <button class="icon-button viewer__arrow viewer__arrow--next" type="button" data-viewer-step="1" aria-label="Следующее фото">${icon('arrow-right')}</button>
        <p class="viewer__count" data-viewer-count></p>
      </dialog>`);
    // Просмотр общий для фото товара и скриншотов отзывов: читалка называет окно по тому, что в нём.
    viewer.setAttribute('aria-label', title);
    const slides = viewer.querySelector('[data-viewer-slides]');
    const count = viewer.querySelector('[data-viewer-count]');
    slides.innerHTML = photos.map((src, index) => `<img class="viewer__image" src="${src}"
      alt="${esc(title)}, фото ${index + 1}" width="1024" height="1536">`).join('');
    const paintCount = () => { count.textContent = `${slideIndex(slides) + 1} / ${photos.length}`; };
    slides.onscroll = paintCount;
    viewer.onclick = (event) => {
      const step = event.target.closest('[data-viewer-step]');
      if (step) showSlide(slides, Math.max(0, Math.min(photos.length - 1, slideIndex(slides) + Number(step.dataset.viewerStep))), true);
    };
    openDialog(viewer);
    showSlide(slides, start);
    paintCount();
  }

  /* Страница ёлки */

  function mountProductGallery(root, product) {
    const photos = PB.ui.productImages(product);
    const slides = root.querySelector('[data-slides]');
    const thumbs = root.querySelector('[data-thumbs]');
    if (!slides) return;
    const paint = () => {
      const index = slideIndex(slides);
      thumbs?.querySelectorAll('[data-thumb]').forEach((thumb, position) => {
        thumb.classList.toggle('gallery__thumb--active', position === index);
        thumb.setAttribute('aria-current', position === index);
      });
    };
    slides.addEventListener('scroll', paint, { passive: true });
    root.addEventListener('click', (event) => {
      const thumb = event.target.closest('[data-thumb]');
      if (thumb) return showSlide(slides, Number(thumb.dataset.thumb), true);
      const step = event.target.closest('[data-gallery-step]');
      if (step) return showSlide(slides, Math.max(0, Math.min(photos.length - 1, slideIndex(slides) + Number(step.dataset.galleryStep))), true);
      if (event.target.closest('.gallery__image')) openViewer(photos, slideIndex(slides), product.title);
    });
    paint();
  }

  /* Отзывы на главной: скриншот переписки по нажатию открывается целиком, соседние листаются там же. */

  document.addEventListener('click', (event) => {
    const image = event.target.closest('.review__image');
    if (!image) return;
    const images = [...image.closest('[data-reviews]').querySelectorAll('.review__image')];
    openViewer(images.map((node) => node.currentSrc || node.src), images.indexOf(image), 'Отзыв');
  });

  PB.gallery = { mountProductGallery };
})(window.PB);
