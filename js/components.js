/* =========================================================
   드림하늘학교 · 사이트 공통 컴포넌트 (Web Components)
   ─────────────────────────────────────────────────────────
   각 페이지에 중복되던 헤더·푸터·플로팅 UI 를 한 곳에 모은다.
   메뉴·브랜드 정보는 아래 데이터 객체에서만 관리하면 된다.

   사용:
     <site-header active="home"></site-header>   ← index.html
     <site-header active="gallery"></site-header> ← gallery.html
     <site-header active="news"></site-header>   ← news.html, news-post.html
     <site-footer></site-footer>
     <site-overlay></site-overlay>

   이 파일은 동기(sync) 스크립트로 <head> 에서 로드해 본문 파싱 전에
   define() 이 실행되도록 한다. 그래야 FOUC 없이 즉시 업그레이드된다.
   ========================================================= */

(() => {
  'use strict';

  /* ── 사이트 데이터: 이 두 객체만 고치면 전 페이지에 반영 ── */

  /** 메뉴 항목 (모두 페이지 단위 링크 — 해시 앵커 없음) */
  const NAV_ITEMS = [
    { key: 'intro', label: '학교 소개', href: './' },
    { key: 'gallery', label: '학교 생활', href: 'gallery.html' },
    { key: 'news',  label: '학교 소식', href: 'news.html' },
  ];

  /** 학교 소식 게시판 — key 는 주소(news.html?board=key), label 은 게시물의 category 값과 같아야 한다 */
  window.NEWS_BOARDS = [
    { key: 'events', label: '학교 행사 및 일정' },
    { key: 'works',  label: '학생 작품' },
  ];

  /** 학교 생활 사진 분류 — 누르면 사진 앨범(PHOTO_ALBUM_URL?album=key)이 열린다.
      대표 사진은 앨범의 첫 사진(cover/key.jpg)을 불러오고, 못 불러오면 cover 그림을 보여준다.
      학생 사진은 앨범에만 두고 이 저장소에는 넣지 않는다. */
  window.PHOTO_ALBUM_URL = 'https://album.dreamhaneul-school.com/';
  window.PHOTO_ALBUMS = [
    { key: 'events',   label: '전체 행사 사진', cover: 'images/gallery/1.svg' },
    { key: 'disciple', label: '제자스쿨',       cover: 'images/gallery/2.svg' },
    { key: 'shema',    label: '쉐마스쿨',       cover: 'images/gallery/3.svg' },
    { key: 'ice',      label: '아이스쿨',       cover: 'images/gallery/4.svg' },
    { key: 'etc',      label: '기타',           cover: 'images/gallery/5.svg', albumOnly: true },  // 홈페이지에는 안 보이고 앨범에만 있음
  ];

  /** 오시는 길 지도. clientId 는 네이버 클라우드 Maps 의 Client ID (공개되는 값, 등록한 도메인에서만 동작).
      Client Secret 은 절대 넣지 않는다. 비어 있으면 지도 대신 주소 카드가 보인다. */
  window.SCHOOL_MAP = { clientId: 'zxtfjyc220', lat: 37.9623932, lng: 127.3432475, name: '드림하늘학교' };

  /** 브랜드/단체 정보 */
  const BRAND = {
    school:      '드림하늘학교',
    affiliation: '사단법인 하늘교육선교회 부설 대안교육기관',
    org:         '하늘교육선교회',
    orgLegal:    '사단법인 하늘교육선교회',
    address:     '경기 포천시 일동면 사기막길 130',
    phone:       '02-974-8135',
  };

  const esc = (s) => String(s ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  /* ── <site-header active="..."> ── */
  class SiteHeader extends HTMLElement {
    connectedCallback() {
      const active = this.getAttribute('active') || 'home';
      const isHome = active === 'home';

      const navHtml = NAV_ITEMS.map((it) => {
        const cls = it.key === active ? ' class="is-active" aria-current="page"' : '';
        return `<li><a href="${esc(it.href)}"${cls}>${esc(it.label)}</a></li>`;
      }).join('');

      const homeHref = './';

      this.innerHTML = `
        <a href="#main" class="skip-link">본문 바로가기</a>
        <header class="site-header">
          <div class="container header-inner">
            <a href="${esc(homeHref)}" class="brand" aria-label="${esc(BRAND.school)} 홈">
              <img src="images/brand/logo.png" alt="" class="brand__logo" width="44" height="44">
              <span class="brand__text">
                <span class="brand__name">${esc(BRAND.school)}</span>
                <span class="brand__sub">${esc(BRAND.affiliation)}</span>
              </span>
            </a>
            <button class="nav-toggle" aria-expanded="false" aria-controls="primary-nav" aria-label="메뉴 열기">
              <span></span><span></span><span></span>
            </button>
            <nav id="primary-nav" class="primary-nav" aria-label="주요 메뉴">
              <ul>${navHtml}</ul>
            </nav>
          </div>
        </header>
      `;
    }
  }

  /* ── <site-footer> ── */
  class SiteFooter extends HTMLElement {
    connectedCallback() {
      const year = new Date().getFullYear();
      this.innerHTML = `
        <footer class="site-footer">
          <div class="container footer-inner">
            <div>
              <p class="footer__brand">${esc(BRAND.school)} · ${esc(BRAND.org)}</p>
              <p class="footer__address">${esc(BRAND.address)} · ${esc(BRAND.phone)}</p>
            </div>
            <p class="footer__copy">© <span id="year">${year}</span> ${esc(BRAND.orgLegal)}. All rights reserved.</p>
          </div>
        </footer>
      `;
    }
  }

  /* ── <site-overlay>: 맨위로 버튼 + 토스트 ── */
  class SiteOverlay extends HTMLElement {
    connectedCallback() {
      this.innerHTML = `
        <button class="to-top" type="button" aria-label="맨 위로 이동" hidden>↑</button>
        <div id="toast" class="toast" role="status" aria-live="polite"></div>
      `;
    }
  }

  customElements.define('site-header', SiteHeader);
  customElements.define('site-footer', SiteFooter);
  customElements.define('site-overlay', SiteOverlay);
})();
