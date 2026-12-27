/* =========================================================
   ○○학교 홈페이지 - 메인 스크립트
   - 모바일 메뉴 토글
   - 히어로 캐러셀 (자동 슬라이드, 일시정지, 스와이프)
   - 헤더 스크롤 그림자 / 맨 위로 버튼 / 스크롤스파이
   - 스크롤 등장 효과 / 최근 소식 불러오기
   - 계좌번호 복사 + 토스트
   ========================================================= */

(() => {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ---------- 공통 유틸 ---------- */
  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  const formatDate = (iso) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
    return m ? `${m[1]}.${m[2]}.${m[3]}` : String(iso || '');
  };

  /* ---------- Footer year ---------- */
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ---------- Mobile nav ---------- */
  const navToggle = document.querySelector('.nav-toggle');
  const primaryNav = document.getElementById('primary-nav');
  if (navToggle && primaryNav) {
    navToggle.addEventListener('click', () => {
      const open = primaryNav.classList.toggle('is-open');
      navToggle.setAttribute('aria-expanded', String(open));
      navToggle.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
    });
    primaryNav.querySelectorAll('a').forEach((a) =>
      a.addEventListener('click', () => {
        primaryNav.classList.remove('is-open');
        navToggle.setAttribute('aria-expanded', 'false');
        navToggle.setAttribute('aria-label', '메뉴 열기');
      })
    );
  }

  /* ---------- Header 그림자 + 맨 위로 버튼 (rAF 로 묶음) ---------- */
  const header = document.querySelector('.site-header');
  const toTop = document.querySelector('.to-top');
  if (toTop) {
    toTop.hidden = false;
    toTop.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  }
  let scrollScheduled = false;
  const applyScroll = () => {
    scrollScheduled = false;
    const y = window.scrollY || window.pageYOffset;
    if (header) header.classList.toggle('is-scrolled', y > 8);
    if (toTop) toTop.classList.toggle('is-visible', y > 400);
  };
  window.addEventListener('scroll', () => {
    if (!scrollScheduled) { scrollScheduled = true; requestAnimationFrame(applyScroll); }
  }, { passive: true });
  applyScroll();

  /* ---------- Carousel ---------- */
  document.querySelectorAll('[data-carousel]').forEach(initCarousel);

  function initCarousel(viewport) {
    const track = viewport.querySelector('.hero__track');
    const slides = Array.from(viewport.querySelectorAll('.hero__slide'));
    const prevBtn = viewport.querySelector('.hero__nav--prev');
    const nextBtn = viewport.querySelector('.hero__nav--next');
    const playBtn = viewport.querySelector('.hero__playpause');
    const dots = Array.from(viewport.querySelectorAll('.hero__dots button'));
    const autoplay = parseInt(viewport.dataset.autoplay || '0', 10);

    if (!track || slides.length === 0) return;

    let index = 0;
    let timer = null;
    let inView = true;
    // 모션 최소화 설정이면 기본적으로 멈춘 상태에서 시작 (재생 버튼으로 켤 수 있음)
    let userPaused = reduceMotion || autoplay <= 0;

    const goTo = (i) => {
      index = (i + slides.length) % slides.length;
      track.style.transform = `translateX(-${index * 100}%)`;
      slides.forEach((s, n) => s.classList.toggle('is-active', n === index));
      dots.forEach((d, n) => {
        if (n === index) d.setAttribute('aria-current', 'true');
        else d.removeAttribute('aria-current');
      });
    };
    const next = () => goTo(index + 1);
    const prev = () => goTo(index - 1);

    /* --- 자동재생 제어 (중복 setInterval 방지) --- */
    const canRun = () => autoplay > 0 && !userPaused && inView && !document.hidden;
    const start = () => {
      if (timer) return;            // 이미 돌고 있으면 새로 만들지 않음
      if (!canRun()) return;
      timer = setInterval(next, autoplay);
    };
    const stop = () => {
      if (timer) { clearInterval(timer); timer = null; }
    };
    const restart = () => { stop(); start(); };

    /* --- 컨트롤 --- */
    nextBtn?.addEventListener('click', () => { next(); restart(); });
    prevBtn?.addEventListener('click', () => { prev(); restart(); });
    dots.forEach((d, n) => d.addEventListener('click', () => { goTo(n); restart(); }));

    if (playBtn) {
      const syncPlayBtn = () => {
        const playing = !userPaused;
        playBtn.dataset.state = playing ? 'playing' : 'paused';
        playBtn.setAttribute('aria-label',
          playing ? '슬라이드 자동 넘김 멈춤' : '슬라이드 자동 넘김 시작');
      };
      playBtn.addEventListener('click', () => {
        userPaused = !userPaused;
        userPaused ? stop() : start();
        syncPlayBtn();
      });
      syncPlayBtn();
    }

    /* --- 터치 스와이프 --- */
    let startX = 0, dx = 0, active = false;
    viewport.addEventListener('touchstart', (e) => {
      active = true; startX = e.touches[0].clientX; dx = 0; stop();
    }, { passive: true });
    viewport.addEventListener('touchmove', (e) => {
      if (active) dx = e.touches[0].clientX - startX;
    }, { passive: true });
    const endTouch = () => {
      if (!active) return;
      active = false;
      if (Math.abs(dx) > 40) (dx < 0 ? next() : prev());
      restart();
    };
    viewport.addEventListener('touchend', endTouch);
    viewport.addEventListener('touchcancel', endTouch);

    /* --- 마우스 호버 시 일시정지 (호버 가능한 기기에서만) --- */
    if (canHover) {
      viewport.addEventListener('mouseenter', stop);
      viewport.addEventListener('mouseleave', start);
    }

    /* --- 탭 비활성 / 화면 밖이면 정지 --- */
    document.addEventListener('visibilitychange', () => {
      document.hidden ? stop() : start();
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((entries) => {
        inView = entries[0].isIntersecting;
        inView ? start() : stop();
      }, { threshold: 0.25 }).observe(viewport);
    }

    goTo(0);
    start();
  }

  /* ---------- 소식 게시판 미리보기 (홈) ---------- */
  loadNewsBoards();
  const albumsEl = document.getElementById('photo-albums');
  if (albumsEl) {
    albumsEl.innerHTML = window.PHOTO_ALBUMS.filter((a) => !(a.hideOnHome && 'home' in albumsEl.dataset)).map((a) => `<li><a href="${esc(window.PHOTO_ALBUM_URL)}?album=${esc(a.key)}">
      <img src="${esc(window.PHOTO_ALBUM_URL)}cover/${esc(a.key)}.jpg" data-fallback="${esc(a.cover)}" alt="" width="800" height="600" loading="lazy" decoding="async">
      <span class="gallery__name">${esc(a.label)} <span aria-hidden="true">›</span></span>
    </a></li>`).join('');
    albumsEl.querySelectorAll('img').forEach((img) => img.addEventListener('error', () => { img.src = img.dataset.fallback; }, { once: true }));
  }

  async function loadNewsBoards() {
    const box = document.getElementById('news-boards');
    if (!box) return;
    try {
      const res = await fetch('data/news.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error('manifest ' + res.status);
      const data = await res.json();
      const posts = Array.isArray(data.posts) ? data.posts : [];
      box.innerHTML = window.NEWS_BOARDS.map((b) => boardCard(b, posts)).join('');
    } catch {
      box.innerHTML =
        '<p class="news-teaser__state">소식을 불러오지 못했습니다. 아래 버튼으로 소식 페이지를 확인해 주세요.</p>';
    }
  }
  /* 게시판마다 가장 최근 글 하나를 보여주고, 누르면 그 게시판의 글 목록으로 이동 */
  function boardCard(board, posts) {
    const latest = posts
      .filter((p) => p.category === board.label)
      .sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
    const thumb = latest && latest.cover
      ? `<img class="news-teaser__thumb" src="${esc(latest.cover)}" alt="" loading="lazy" decoding="async">`
      : '<div class="news-teaser__thumb" aria-hidden="true"></div>';
    const preview = latest
      ? `<div class="news-teaser__meta"><span>${esc(formatDate(latest.date))}</span></div>
        <p class="news-teaser__title">${esc(latest.title || '')}</p>
        <p class="news-teaser__summary">${esc(latest.summary || '')}</p>`
      : '<p class="news-teaser__summary">곧 새로운 글로 찾아뵙겠습니다.</p>';
    return `<a class="news-teaser__card" href="news.html?board=${encodeURIComponent(board.key)}">
      <h3 class="news-boards__name">${esc(board.label)} <span aria-hidden="true">›</span></h3>
      ${thumb}
      <div class="news-teaser__body">${preview}</div>
    </a>`;
  }

  /* ---------- 복사 버튼 ---------- */
  document.querySelectorAll('[data-copy-target]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const sel = btn.getAttribute('data-copy-target');
      const target = sel ? document.querySelector(sel) : null;
      const label = btn.getAttribute('data-copy-label') || '내용';
      if (!target) return;

      const text = (target.textContent || '').trim();
      const ok = await copyToClipboard(text);

      if (ok) {
        showToast(`${label}를 복사했습니다.`);
        const labelEl = btn.querySelector('.btn__text');
        const original = labelEl ? labelEl.textContent : '';
        if (labelEl) labelEl.textContent = '복사됨 ✓';
        btn.classList.add('is-copied');
        setTimeout(() => {
          if (labelEl) labelEl.textContent = original;
          btn.classList.remove('is-copied');
        }, 1800);
      } else {
        showToast('복사에 실패했습니다. 길게 눌러 직접 복사해 주세요.');
      }
    });
  });

  async function copyToClipboard(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch { /* fall through */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }

  /* ---------- 오시는 길: 네이버 지도 ---------- */
  const mapEl = document.getElementById('naver-map');
  if (mapEl && window.SCHOOL_MAP.clientId) {
    const { clientId, lat, lng, name } = window.SCHOOL_MAP;
    const card = mapEl.innerHTML;
    // 인증에 실패하면 주소 카드로 되돌린다
    window.navermap_authFailure = () => {
      mapEl.className = 'map-placeholder';
      mapEl.removeAttribute('style');
      mapEl.innerHTML = card;
    };
    const drawMap = () => {
      const maps = window.naver?.maps;
      if (!maps) return;
      const position = new maps.LatLng(lat, lng);
      mapEl.className = 'contact__naver-map';
      mapEl.innerHTML = '';
      // 페이지를 스크롤할 때 지도가 확대되지 않게 휠 확대는 끈다
      const map = new maps.Map(mapEl, { center: position, zoom: 15, scrollWheel: false, zoomControl: true });
      const marker = new maps.Marker({ position, map, title: name });
      new maps.InfoWindow({ content: `<div class="map-label">${esc(name)}</div>` }).open(map, marker);
    };
    const s = document.createElement('script');
    s.src = `https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId=${encodeURIComponent(clientId)}`;
    s.onload = drawMap;   // callback 파라미터는 naver.maps 가 준비되기 전에 불려서 쓰지 않는다
    s.async = true;
    document.head.appendChild(s);
  }

  /* ---------- Toast ---------- */
  const toastEl = document.getElementById('toast');
  let toastTimer;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 2600);
  }
})();
