/* =========================================================
   news.js - 학교 소식 목록 / 상세 페이지
   - 목록 페이지: data/news.json 을 읽어 카드 렌더 + 분류 필터 + 더 보기
   - 상세 페이지: ?id= 의 마크다운을 읽어 본문 렌더 + 이전/다음 글
   ========================================================= */

(() => {
  'use strict';

  /* ---------- 유틸 ---------- */
  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  const fmtDot = (iso) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
    return m ? `${m[1]}.${m[2]}.${m[3]}` : String(iso || '');
  };
  const fmtKo = (iso) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
    return m ? `${m[1]}년 ${+m[2]}월 ${+m[3]}일` : String(iso || '');
  };

  const PAGE_SIZE = 9;

  async function fetchManifest() {
    const res = await fetch('data/news.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error('manifest ' + res.status);
    return res.json();
  }

  const listEl = document.getElementById('news-list');
  const articleEl = document.getElementById('post-article');
  if (listEl) initList();
  if (articleEl) initDetail();

  /* ============================================================
     목록 페이지
     ============================================================ */
  async function initList() {
    const filterEl = document.getElementById('news-filter');
    const moreWrap = document.getElementById('news-more-wrap');
    const moreBtn = document.getElementById('news-more');

    let posts = [];
    try {
      const data = await fetchManifest();
      posts = Array.isArray(data.posts) ? data.posts : [];
    } catch {
      listEl.innerHTML =
        '<div class="news-empty">소식 목록을 불러오지 못했습니다.' +
        '<button type="button" class="btn btn--ghost btn--inline news-retry">다시 시도</button></div>';
      listEl.querySelector('.news-retry')?.addEventListener('click', () => location.reload());
      return;
    }

    if (posts.length === 0) {
      listEl.innerHTML = '<p class="news-empty">아직 등록된 소식이 없습니다.</p>';
      return;
    }

    // 주소의 ?board= 로 처음 보여줄 게시판을 정한다
    const boards = window.NEWS_BOARDS;
    const wanted = new URLSearchParams(location.search).get('board');
    let filter = boards.find((b) => b.key === wanted)?.label || '전체';
    let shown = PAGE_SIZE;

    // 분류 필터 칩
    const categories = ['전체', ...new Set([...boards.map((b) => b.label), ...posts.map((p) => p.category || '소식')])];
    if (filterEl) {
      filterEl.innerHTML = categories.map((c) =>
        `<button type="button" class="news-chip${c === filter ? ' is-active' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`
      ).join('');
      filterEl.addEventListener('click', (e) => {
        const btn = e.target.closest('.news-chip');
        if (!btn) return;
        filter = btn.dataset.cat;
        shown = PAGE_SIZE;
        const key = boards.find((b) => b.label === filter)?.key;
        history.replaceState(null, '', key ? `news.html?board=${key}` : 'news.html');
        filterEl.querySelectorAll('.news-chip').forEach((b) =>
          b.classList.toggle('is-active', b === btn));
        render();
      });
    }

    if (moreBtn) {
      moreBtn.addEventListener('click', () => { shown += PAGE_SIZE; render(); });
    }

    function render() {
      const filtered = filter === '전체'
        ? posts
        : posts.filter((p) => (p.category || '소식') === filter);

      if (filtered.length === 0) {
        listEl.innerHTML = '<p class="news-empty">아직 등록된 글이 없습니다.</p>';
        if (moreWrap) moreWrap.hidden = true;
        return;
      }

      listEl.innerHTML = filtered.slice(0, shown).map(cardHtml).join('');
      if (moreWrap) moreWrap.hidden = shown >= filtered.length;
    }

    render();
  }

  function cardHtml(p) {
    const href = 'news-post.html?id=' + encodeURIComponent(p.id || '');
    const thumb = p.cover
      ? `<img class="news-card__thumb" src="${esc(p.cover)}" alt="" loading="lazy" decoding="async">`
      : '<div class="news-card__thumb news-card__thumb--empty" aria-hidden="true"></div>';
    const pin = p.pinned ? '<span class="news-card__pin">📌 고정</span>' : '';
    return `<a class="news-card" href="${esc(href)}">
      <div class="news-card__thumb-wrap">${thumb}${pin}</div>
      <div class="news-card__body">
        <div class="news-card__meta">
          <span class="news-card__badge">${esc(p.category || '소식')}</span>
          <span class="news-card__date">${esc(fmtDot(p.date))}</span>
        </div>
        <h2 class="news-card__title">${esc(p.title || '')}</h2>
        <p class="news-card__summary">${esc(p.summary || '')}</p>
      </div>
    </a>`;
  }

  /* ============================================================
     상세 페이지
     ============================================================ */
  async function initDetail() {
    const id = new URLSearchParams(location.search).get('id');

    if (!id) {
      showDetailError('게시물 주소가 올바르지 않습니다.');
      return;
    }

    let manifest;
    try {
      manifest = await fetchManifest();
    } catch {
      showDetailError('소식 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.');
      return;
    }

    const posts = Array.isArray(manifest.posts) ? manifest.posts : [];
    const post = posts.find((p) => p.id === id);
    if (!post) {
      showDetailError('요청하신 게시물을 찾을 수 없습니다. 삭제되었거나 주소가 변경되었을 수 있습니다.');
      return;
    }

    // 본문 마크다운 로드
    let bodyMd;
    try {
      const res = await fetch('content/news/' + encodeURIComponent(id) + '.md', { cache: 'no-cache' });
      if (!res.ok) throw new Error('md ' + res.status);
      bodyMd = await res.text();
    } catch {
      showDetailError('게시물 본문을 불러오지 못했습니다.');
      return;
    }

    // frontmatter 제거 후 마크다운 → HTML (제목은 게시물 제목 h1 아래로 1단계 내림)
    bodyMd = bodyMd.replace(/^---\s*\n[\s\S]*?\n---\s*(?:\n|$)/, '');
    const bodyHtml = typeof window.miniMarkdown === 'function'
      ? window.miniMarkdown(bodyMd, { headingShift: 1 })
      : '<p>' + esc(bodyMd) + '</p>';

    // 문서 제목 / 메타
    document.title = `${post.title} | 드림하늘학교 소식`;
    const crumb = document.getElementById('crumb-current');
    if (crumb) crumb.textContent = post.title;

    // 표지(cover) 이미지는 목록 카드 썸네일 전용. 상세 페이지에서는 표시하지 않음.
    // 본문에 이미지가 필요하면 마크다운 안에서 직접 ![alt](경로) 로 넣는다.
    articleEl.innerHTML = `
      <header class="post-header">
        <div class="post-header__meta">
          <span class="post-badge">${esc(post.category || '소식')}</span>
          <time datetime="${esc(post.date)}">${esc(fmtKo(post.date))}</time>
        </div>
        <h1 class="post-title" tabindex="-1">${esc(post.title)}</h1>
      </header>
      <div class="post-body">${bodyHtml}</div>
    `;

    // 새 글로 이동 시 제목으로 포커스 이동 (스크린리더 안내)
    // 페이지 진입 시 제목으로 포커스 이동은 하지 않음
    // (포커스 링이 시각적으로 강조되어 부자연스럽게 보였음)

    renderPrevNext(posts, id);
  }

  function renderPrevNext(posts, id) {
    const wrap = document.getElementById('post-nav');
    if (!wrap) return;

    // 날짜 기준 정렬(고정 무시)으로 이전/다음을 일관되게 계산
    const byDate = [...posts].sort((a, b) =>
      b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
    const di = byDate.findIndex((p) => p.id === id);
    const older = byDate[di + 1]; // 이전 글 (더 오래된)
    const newer = byDate[di - 1]; // 다음 글 (더 최신)

    const link = (p, label, dir) => p
      ? `<a class="post-nav__link post-nav__link--${dir}" href="news-post.html?id=${encodeURIComponent(p.id)}">
           <span class="post-nav__label">${label}</span>
           <span class="post-nav__title">${esc(p.title)}</span>
         </a>`
      : `<span class="post-nav__link post-nav__link--${dir} is-disabled">
           <span class="post-nav__label">${label}</span>
           <span class="post-nav__title">없음</span>
         </span>`;

    wrap.hidden = false;
    wrap.innerHTML = link(older, '이전 글', 'prev') + link(newer, '다음 글', 'next');
  }

  function showDetailError(msg) {
    document.title = '게시물을 열 수 없습니다 | 드림하늘학교 소식';
    const crumb = document.getElementById('crumb-current');
    if (crumb) crumb.textContent = '오류';

    articleEl.innerHTML = `
      <header class="post-header">
        <h1 class="post-title" tabindex="-1">게시물을 열 수 없습니다</h1>
      </header>
      <div class="post-error">
        <p class="post-error__icon" aria-hidden="true">😕</p>
        <p class="post-error__msg">${esc(msg)}</p>
        <div class="post-error__actions">
          <button type="button" class="btn btn--ghost btn--inline news-retry">다시 시도</button>
          <a class="btn btn--primary btn--inline" href="news.html">소식 목록으로</a>
        </div>
      </div>`;
    articleEl.querySelector('.news-retry')?.addEventListener('click', () => location.reload());
    // 페이지 진입 시 제목으로 포커스 이동은 하지 않음
    // (포커스 링이 시각적으로 강조되어 부자연스럽게 보였음)
    const postNav = document.getElementById('post-nav');
    if (postNav) postNav.hidden = true;
  }
})();
