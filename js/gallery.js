/* =========================================================
   gallery.js - 학교 생활 사진 페이지
   분류와 사진 목록은 js/components.js 의 PHOTO_ALBUMS 에서 관리한다.
   ========================================================= */

(() => {
  'use strict';

  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  const albums = window.PHOTO_ALBUMS;
  const filterEl = document.getElementById('album-filter');
  const photosEl = document.getElementById('album-photos');

  // 주소의 ?album= 으로 처음 보여줄 분류를 정한다 (없으면 첫 번째)
  const wanted = new URLSearchParams(location.search).get('album');
  let current = albums.find((a) => a.key === wanted) || albums[0];

  function render() {
    filterEl.innerHTML = albums.map((a) =>
      `<button type="button" class="news-chip${a === current ? ' is-active' : ''}" data-key="${esc(a.key)}" aria-pressed="${a === current}">${esc(a.label)}</button>`
    ).join('');
    photosEl.innerHTML = current.photos.length
      ? current.photos.map((p) => `<a class="gallery__photo" href="${esc(p.src)}" target="_blank" rel="noopener">
          <img src="${esc(p.src)}" alt="${esc(p.alt || current.label)}" loading="lazy" decoding="async"></a>`).join('')
      : '<p class="gallery__empty">아직 등록된 사진이 없습니다.</p>';
  }

  filterEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.news-chip');
    if (!btn) return;
    current = albums.find((a) => a.key === btn.dataset.key);
    history.replaceState(null, '', `gallery.html?album=${current.key}`);
    render();
    filterEl.querySelector('.is-active').focus();
  });

  render();
})();
