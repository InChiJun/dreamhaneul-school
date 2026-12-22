/* =========================================================
   miniMarkdown - 가벼운 마크다운 → HTML 변환기
   외부 라이브러리 의존 없음. 게시물 본문 렌더링용.
   지원: 제목, 문단, 굵게/기울임, 링크, 이미지, 목록(순서/비순서),
        인용문, 구분선, 코드(인라인/블록)
   사용: window.miniMarkdown(markdownText, { headingShift: 1 })
   - headingShift: 마크다운 제목 레벨을 n단계 내림 (예: 1 → '#'가 <h2>)
   ========================================================= */

(() => {
  'use strict';

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // 안전한 URL만 허용 (javascript: 등 위험 스킴 차단)
  function safeUrl(url) {
    const u = String(url).trim();
    if (/^(https?:|mailto:|tel:)/i.test(u)) return u;   // 허용 스킴
    if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return '#';     // 그 외 스킴 차단
    return u;                                            // 상대경로 / #앵커
  }

  // 인라인 요소 처리 (입력은 먼저 HTML 이스케이프됨)
  function inline(text) {
    let t = escapeHtml(text);

    // 이미지 ![alt](src "title")
    t = t.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;([^&]*)&quot;)?\)/g,
      (_m, alt, src, title) => {
        const s = safeUrl(src);
        return `<img src="${s}" alt="${alt}"${title ? ` title="${title}"` : ''} loading="lazy" decoding="async">`;
      });

    // 링크 [text](url "title")
    t = t.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+&quot;([^&]*)&quot;)?\)/g,
      (_m, txt, url, title) => {
        const u = safeUrl(url);
        const ext = /^https?:/i.test(u);
        return `<a href="${u}"${title ? ` title="${title}"` : ''}` +
               `${ext ? ' target="_blank" rel="noopener noreferrer"' : ''}>${txt}` +
               `${ext ? '<span class="sr-only"> (새 창)</span>' : ''}</a>`;
      });

    // 굵게 **text**
    t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    // 기울임 *text*
    t = t.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
    // 인라인 코드 `code`
    t = t.replace(/`([^`]+)`/g, '<code>$1</code>');

    return t;
  }

  const isBlank   = (l) => /^\s*$/.test(l);
  const isHeading = (l) => /^#{1,6}\s+/.test(l);
  const isFence   = (l) => /^```/.test(l);
  const isQuote   = (l) => /^>\s?/.test(l);
  const isUl      = (l) => /^\s*[-*+]\s+/.test(l);
  const isOl      = (l) => /^\s*\d+\.\s+/.test(l);
  const isHr      = (l) => /^\s*([-*_])\s*(\1\s*){2,}$/.test(l);

  function parse(md, opts) {
    const shift = (opts && Number(opts.headingShift)) || 0;
    const lines = String(md).replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
    let html = '';
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];

      // 코드 블록
      if (isFence(line)) {
        const buf = [];
        i++;
        while (i < lines.length && !isFence(lines[i])) { buf.push(lines[i]); i++; }
        i++; // 닫는 펜스 건너뜀
        html += `<pre><code>${escapeHtml(buf.join('\n'))}</code></pre>`;
        continue;
      }

      // 제목 (headingShift 적용, 최대 h6)
      const h = /^(#{1,6})\s+(.*)$/.exec(line);
      if (h) {
        const lv = Math.min(6, h[1].length + shift);
        html += `<h${lv}>${inline(h[2].trim())}</h${lv}>`;
        i++;
        continue;
      }

      // 구분선
      if (isHr(line)) { html += '<hr>'; i++; continue; }

      // 인용문
      if (isQuote(line)) {
        const buf = [];
        while (i < lines.length && isQuote(lines[i])) {
          buf.push(lines[i].replace(/^>\s?/, ''));
          i++;
        }
        html += `<blockquote>${parse(buf.join('\n'), opts)}</blockquote>`;
        continue;
      }

      // 비순서 목록
      if (isUl(line)) {
        const buf = [];
        while (i < lines.length && isUl(lines[i])) {
          buf.push(lines[i].replace(/^\s*[-*+]\s+/, ''));
          i++;
        }
        html += '<ul>' + buf.map((b) => `<li>${inline(b)}</li>`).join('') + '</ul>';
        continue;
      }

      // 순서 목록
      if (isOl(line)) {
        const buf = [];
        while (i < lines.length && isOl(lines[i])) {
          buf.push(lines[i].replace(/^\s*\d+\.\s+/, ''));
          i++;
        }
        html += '<ol>' + buf.map((b) => `<li>${inline(b)}</li>`).join('') + '</ol>';
        continue;
      }

      // 빈 줄
      if (isBlank(line)) { i++; continue; }

      // 문단
      const buf = [line];
      i++;
      while (i < lines.length && !isBlank(lines[i]) &&
             !isHeading(lines[i]) && !isFence(lines[i]) && !isQuote(lines[i]) &&
             !isUl(lines[i]) && !isOl(lines[i]) && !isHr(lines[i])) {
        buf.push(lines[i]);
        i++;
      }
      html += '<p>' + buf.map((b) => inline(b)).join('<br>') + '</p>';
    }

    return html;
  }

  window.miniMarkdown = parse;
})();
