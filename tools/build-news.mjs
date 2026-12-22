/* =========================================================
   build-news.mjs
   content/news/ 안의 마크다운 게시물을 스캔해서
   data/news.json (목록 매니페스트) 를 생성합니다.

   실행:  node tools/build-news.mjs
   - `_` 로 시작하는 파일과 README.md 는 제외합니다.
   - 정렬: 고정(pinned) 글 먼저 → 날짜 내림차순 → id 순(결정적).
   외부 의존성 없음 (Node 내장 모듈만 사용).
   ========================================================= */

import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const NEWS_DIR = join(ROOT, 'content', 'news');
const OUT_FILE = join(ROOT, 'data', 'news.json');
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** 매우 단순한 YAML 스타일 frontmatter 파서 (key: value 한 줄씩) */
function parseFrontmatter(raw) {
  const m = /^---\s*\n([\s\S]*?)\n---\s*(?:\n|$)/.exec(raw);
  if (!m) return { data: {}, body: raw };

  const data = {};
  for (const line of m[1].split('\n')) {
    if (!line.trim() || /^\s*#/.test(line)) continue;
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    let val = line.slice(idx + 1).trim();

    // 따옴표 제거
    if ((val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    // 불리언 변환 (대소문자/yes·no 허용)
    if (/^(true|yes)$/i.test(val)) val = true;
    else if (/^(false|no)$/i.test(val)) val = false;

    data[key] = val;
  }
  return { data, body: raw.slice(m[0].length) };
}

/** 본문에서 요약 자동 생성 (summary 미지정 시 대비) */
function autoSummary(body) {
  const text = body
    .replace(/^#{1,6}\s+.*$/gm, '')       // 제목 제거
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '') // 이미지 제거
    .replace(/[*_`>#-]/g, '')             // 마크다운 기호 제거
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > 100 ? text.slice(0, 100) + '…' : text;
}

async function build() {
  let files;
  try {
    files = await readdir(NEWS_DIR);
  } catch {
    console.error(`[build-news] content/news 폴더를 찾을 수 없습니다: ${NEWS_DIR}`);
    process.exit(1);
  }

  const mdFiles = files.filter(
    (f) => f.endsWith('.md') && !f.startsWith('_') && f.toLowerCase() !== 'readme.md'
  );

  const posts = [];
  for (const file of mdFiles) {
    const id = file.replace(/\.md$/, '');
    const raw = await readFile(join(NEWS_DIR, file), 'utf8');
    const { data, body } = parseFrontmatter(raw);

    if (!data.title || !data.date) {
      console.warn(`[build-news] 건너뜀(필수 항목 누락 title/date): ${file}`);
      continue;
    }
    if (!DATE_RE.test(String(data.date))) {
      console.warn(`[build-news] 건너뜀(date 형식 오류, YYYY-MM-DD 필요): ${file} → "${data.date}"`);
      continue;
    }

    posts.push({
      id,
      title: String(data.title),
      date: String(data.date),
      category: data.category ? String(data.category) : '소식',
      cover: data.cover ? String(data.cover) : '',
      summary: data.summary ? String(data.summary) : autoSummary(body),
      pinned: data.pinned === true,
    });
  }

  // 정렬: 고정 글 먼저 → 날짜 내림차순 → id 순 (CI에서도 결정적)
  posts.sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    const d = b.date.localeCompare(a.date);
    return d !== 0 ? d : a.id.localeCompare(b.id);
  });

  // generatedAt 같은 매번 바뀌는 값은 넣지 않음 →
  // 게시물이 실제로 바뀔 때만 news.json 이 변경되어 불필요한 커밋이 생기지 않음
  const manifest = {
    count: posts.length,
    posts,
  };

  await mkdir(dirname(OUT_FILE), { recursive: true });
  await writeFile(OUT_FILE, JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  console.log(`[build-news] 게시물 ${posts.length}건 → data/news.json 생성 완료`);
  posts.forEach((p) =>
    console.log(`  - ${p.pinned ? '📌 ' : '   '}${p.date}  [${p.category}]  ${p.title}`)
  );
}

build().catch((e) => {
  console.error('[build-news] 오류:', e);
  process.exit(1);
});
