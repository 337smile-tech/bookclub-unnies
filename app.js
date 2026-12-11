/* ============================================================
   삶에반한 언니야들 — 앱 로직
   · 로그인 없음(이름만 저장) · 큰 글씨 · 말로 적기
   · 데모 모드(localStorage) ↔ 구글 시트(Apps Script) 자동 전환
   ============================================================ */
(function () {
  'use strict';

  const LS = {
    me: 'unnies_me_v1',
    state: 'unnies_state_v1',
    api: 'unnies_api_v1',
    code: 'unnies_code_v1',
    font: 'unnies_font_v1',
    pending: 'unnies_pending_v1',
    seed: 'unnies_seed_v1',
    videoSeed: 'unnies_video_seed_v1',
    zoom: 'unnies_zoom_v1'
  };

  const DEFAULT_ZOOM = {
    url: 'https://us06web.zoom.us/j/81848875113?pwd=GZ1KmZv9h9StpXBhlo2aa0xX0vmqOp.1',
    meetingId: '818 4887 5113'
  };

  const DAY = 24 * 60 * 60 * 1000;

  /* ---------- 기본 연결 주소 (구글 시트) ----------
     언니들이 아무 설정 없이도 바로 함께 쓰도록, 배포해 둔 웹 앱 주소를 미리 넣어 둡니다.
     ⚙️ 연결 설정에서 다른 주소를 넣으면 그 주소를 먼저 씁니다.
     주소 뒤에 ?demo=1 을 붙여 열면 시트 없이 이 폰에만 저장하는 모드로 열립니다(시험용). */
  const DEFAULT_API_URL = 'https://script.google.com/macros/s/AKfycbycp9P1HZsCoz_XI2YqlucxXeT2fNq2tdqTHHXhWeZ9FeMQXQrXzmPXIG3sGEHkuQ/exec';

  function wantsDemoMode() {
    return /[?&]demo=1(&|$)/.test(location.search);
  }

  /* 이 기기에 저장된 주소가 있으면 그것을, 없으면 미리 넣어 둔 모임 주소를 씁니다. */
  function savedApiUrl() {
    const saved = (lsGet(LS.api) || '').trim();
    if (saved) return saved;
    return wantsDemoMode() ? '' : DEFAULT_API_URL;
  }

  /* 기본 도서 목록(시드)이 바뀔 때마다 이 숫자를 올립니다.
     이미 데모 모드로 쓰던 기기도 새 순서·기간·제목을 한 번 받아 갑니다.
     (읽은 진도 progress·한 문장 oneLiner·내가 추가한 책은 그대로 둡니다) */
  const SEED_VERSION = 2;

  /* ---------- 초기 데이터 (2027년 확정 26권 + 지금 읽는 책) ---------- */
  const SEED_BOOKS = [
    { id: 'b00', order: 0, title: '불변의 법칙', author: '모건 하우절', category: '경제/경영', startDate: '2026-11-21', endDate: '2026-12-04', status: '읽고 있어요', oneLiner: '', oneLinerBy: '' },
    { id: 'b01', order: 1, title: '시추에이티드', author: '앤절라 더크워스', category: '자기 계발', startDate: '2027-01-01', endDate: '2027-01-14', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b02', order: 2, title: '머니 트렌드 2027', author: '정태익 외', category: '경제/경영', startDate: '2027-01-15', endDate: '2027-01-28', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b16', order: 3, title: '주의를 기울이는 법', author: '롭 워커', category: '인문교양', startDate: '2027-01-29', endDate: '2027-02-11', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b12', order: 4, title: 'AI 에이전트, 우리는 이렇게 씁니다', author: '서재오, 전용원', category: '경제/경영', startDate: '2027-02-12', endDate: '2027-02-25', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b06', order: 5, title: '트라이브즈', author: '세스 고딘', category: '경제/경영', startDate: '2027-02-26', endDate: '2027-03-11', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b03', order: 6, title: '나의 첫 번째 부동산 교과서', author: '송희구', category: '경제/경영', startDate: '2027-03-12', endDate: '2027-03-25', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b15', order: 7, title: '김경일의 마음 트래킹', author: '김경일', category: '인문교양', startDate: '2027-03-26', endDate: '2027-04-08', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b07', order: 8, title: '시대예보: 경량문명의 탄생', author: '송길영', category: '경제/경영', startDate: '2027-04-09', endDate: '2027-04-22', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b17', order: 9, title: '사고의 품격', author: '투리 문테', category: '인문교양', startDate: '2027-04-23', endDate: '2027-05-06', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b08', order: 10, title: '일의 감각', author: '조수용', category: '경제/경영', startDate: '2027-05-07', endDate: '2027-05-20', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b05', order: 11, title: '이 ETF는 꼭 사십시오!', author: '김범곤', category: '경제/경영', startDate: '2027-05-21', endDate: '2027-06-03', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b14', order: 12, title: '서늘한 대화', author: '정재승', category: '인문교양', startDate: '2027-06-04', endDate: '2027-06-17', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b11', order: 13, title: '자율주행경영', author: '신규섭', category: '경제/경영', startDate: '2027-06-18', endDate: '2027-07-01', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b21', order: 14, title: '마음의 어휘력', author: '조아란 외', category: '인문교양', startDate: '2027-07-02', endDate: '2027-07-15', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b09', order: 15, title: '마케팅 천재의 돈 버는 공식', author: '장문정', category: '경제/경영', startDate: '2027-07-16', endDate: '2027-07-29', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b23', order: 16, title: '뇌는 어떻게 의지를 만드는가', author: '가브리엘라 스반베리', category: '자기 계발', startDate: '2027-07-30', endDate: '2027-08-12', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b04', order: 17, title: '따라 하면 무조건 돈 버는 실전 부동산 경매: 수익실현편', author: '유근용', category: '경제/경영', startDate: '2027-08-13', endDate: '2027-08-26', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b18', order: 18, title: '색조로 읽는 마음', author: '정난희', category: '인문교양', startDate: '2027-08-27', endDate: '2027-09-09', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b13', order: 19, title: 'AI가 추천하는 브랜드의 비밀', author: '최재용 외', category: '경제/경영', startDate: '2027-09-10', endDate: '2027-09-23', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b19', order: 20, title: '어디에도 속하지 않을 권리', author: '최재목', category: '인문교양', startDate: '2027-09-24', endDate: '2027-10-07', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b10', order: 21, title: '이름값 경제학', author: '조연심', category: '경제/경영', startDate: '2027-10-08', endDate: '2027-10-21', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b24', order: 22, title: '나를 지키는 뇌과학', author: '여르미', category: '자기 계발', startDate: '2027-10-22', endDate: '2027-11-04', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b20', order: 23, title: '옥스브리지의 철학 수업', author: '고요엘', category: '인문교양', startDate: '2027-11-05', endDate: '2027-11-18', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b22', order: 24, title: '유혹하는 글쓰기', author: '스티븐 킹', category: '인문교양', startDate: '2027-11-19', endDate: '2027-12-02', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b25', order: 25, title: '나뭇잎 프레디 이야기', author: '레오 버스카글리아 · 엄유진', category: '인문교양', startDate: '2027-12-03', endDate: '2027-12-16', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b26', order: 26, title: '다정한 것이 살아남는다', author: '브라이언 헤어, 버네사 우즈', category: '인문교양', startDate: '2027-12-17', endDate: '2027-12-30', status: '시작 전', oneLiner: '', oneLinerBy: '' },
  ];

  /* ---------- 책 표지·교보문고 링크 (불변의 법칙 + 2027년 26권) ----------
     [ISBN, 교보문고 상품번호] — 표지는 ISBN으로 교보문고 이미지 주소를 만듭니다.
     시트(books 탭)에 cover·link 값이 있으면 그 값을 먼저 씁니다. */
  const KB_DETAIL = 'https://product.kyobobook.co.kr/detail/';
  const KB_COVER = 'https://contents.kyobobook.co.kr/sih/fit-in/300x0/pdt/';
  const BOOK_MEDIA = {
    b00: ['9791198517425', 'S000212321676'],
    b01: ['9791162545157', 'S000221663869'],
    b02: ['9791124038826', 'S000221075112'],
    b03: ['9791193904435', 'S000220119415'],
    b04: ['9791162544754', 'S000219881464'],
    b05: ['9791193732380', 'S000220093322'],
    b06: ['9791193262993', 'S000219488623'],
    b07: ['9791170613114', 'S000217421954'],
    b08: ['9791193383193', 'S000214758045'],
    b09: ['9791124070727', 'S000219489181'],
    b10: ['9791193110959', 'S000218964283'],
    b11: ['9791124272756', 'S000221237457'],
    b12: ['9791157848973', 'S000221189213'],
    b13: ['9791194548317', 'S000221573051'],
    b14: ['9791167743350', 'S000221565159'],
    b15: ['9791173578816', 'S000219522906'],
    b16: ['9791199849327', 'S000221284577'],
    b17: ['9791176612821', 'S000221231084'],
    b18: ['1400001282020', 'S000221982693'],
    b19: ['9791192952406', 'S000219081113'],
    b20: ['9791124248584', 'S000220923864'],
    b21: ['9791169852180', 'S000220636999'],
    b22: ['9791173324901', 'S000219570741'],
    b23: ['9791170614357', 'S000222089540'],
    b24: ['9791166572364', 'S000220525422'],
    b25: ['9791155819807', 'S000221728177'],
    b26: ['9791197413025', 'S000001986381']
  };

  const COVER_PLACEHOLDER = 'icons/cover-placeholder.svg';

  /* 이번 주 영상(시드). 주차 영상이 바뀌면 이 값과 VIDEO_SEED_VERSION 을 함께 올립니다.
     이미 데모 데이터를 저장해 둔 기기도 예전 예시 영상만 새 이번 주 영상으로 한 번 바꿔 줍니다.
     (사용자가 직접 올린 영상은 건드리지 않습니다) */
  const VIDEO_SEED_VERSION = 1;
  const SEED_VIDEO = {
    id: 'v_sample_01',
    week: '2026-11-28',
    title: '영어를 들으면 웃기만 했던 공무원이 글로벌 캠퍼스의 대표가 된 비결 | 변주영 인천글로벌캠퍼스운영재단 대표이사 | 연결 끈기 가능성 | 세바시 2165회',
    url: 'https://youtu.be/eQj7ClzdQA0?si=PvCOu0r-wfTUBfEA',
    videoId: 'eQj7ClzdQA0',
    presenter: 'Star',
    createdAt: '2026-11-28T05:45:00+09:00'
  };

  /* 예전 판에 들어 있던 예시 영상 — 저장된 기기에서 새 이번 주 영상으로 한 번 바꾼다 */
  const LEGACY_SEED_VIDEO_IDS = { v_sample_01: true };
  const LEGACY_SEED_VIDEO_KEY = 'qaSbN4QWcZY';

  function seedVideoRow() {
    return JSON.parse(JSON.stringify(SEED_VIDEO));
  }

  function isLegacySeedVideo(v) {
    if (!v) return false;
    if (LEGACY_SEED_VIDEO_IDS[v.id]) return true;
    return v.videoId === LEGACY_SEED_VIDEO_KEY && String(v.id || '').indexOf('v_sample') === 0;
  }

  /* 예전 예시 영상이 남아 있는 기기만 새 이번 주 영상으로 바꾼다. */
  function migrateSeedVideo(list) {
    const arr = (list || []).filter(Boolean);
    const i = arr.findIndex(isLegacySeedVideo);
    if (i < 0) return arr;
    const next = seedVideoRow();
    // 이미 고쳐 둔 주차·올린 사람은 살린다
    next.week = arr[i].week || next.week;
    next.presenter = arr[i].presenter || next.presenter;
    next.createdAt = arr[i].createdAt || next.createdAt;
    arr[i] = next;
    return arr;
  }

  const SEED_STATE = {
    books: SEED_BOOKS.map(b => ({ ...b, updatedAt: '2026-11-28T05:45:00+09:00' })),
    videos: [SEED_VIDEO],
    comments: [],
    progress: [{ bookId: 'b00', name: 'Star', status: '읽고 있어요', updatedAt: '2026-11-28T05:45:00+09:00' }],
    photos: []
  };

  /* ---------- 📸 우리 앨범 ----------
     예시 사진은 두지 않습니다. 앨범을 열면 오늘 날짜의 빈 자리 하나가 보이고,
     그 자리를 누르면 바로 사진을 골라 그 날짜로 넣을 수 있어요. */

  /* 예전 판(unnies-v4)에 들어 있던 예시 인증샷 — 저장된 기기에서 한 번 지운다 */
  const DEMO_PHOTO_IDS = { ph_sample_01: true, ph_sample_02: true };
  function dropDemoPhotos(list) {
    return (list || []).filter(p => p && !DEMO_PHOTO_IDS[p.id]);
  }

  /* ---------- 상태 ---------- */
  let seedMigrated = false;
  let state = loadState();
  let me = lsGet(LS.me) || '';
  let reorderMode = false; // ↕️ 순서 바꾸기 모드
  let apiUrl = savedApiUrl();
  let clubCode = lsGet(LS.code) || '';
  let pending = readJSON(LS.pending, []);
  let syncState = 'demo'; // demo | online | error | loading
  let zoomInfo = readJSON(LS.zoom, null) || DEFAULT_ZOOM;

  /* ---------- 작은 도우미 ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function readJSON(k, fallback) {
    try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? fallback : v; } catch (e) { return fallback; }
  }

  /* 받침에 맞춰 '이/가' 고르기 */
  function josa(word, withFinal, withoutFinal) {
    const s = String(word == null ? '' : word).trim();
    if (!s) return withFinal;
    const code = s.charCodeAt(s.length - 1);
    if (code < 0xAC00 || code > 0xD7A3) return withFinal;
    return ((code - 0xAC00) % 28) ? withFinal : withoutFinal;
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function todayStr(d) {
    const t = d || new Date();
    const y = t.getFullYear();
    const m = String(t.getMonth() + 1).padStart(2, '0');
    const dd = String(t.getDate()).padStart(2, '0');
    return `${y}-${m}-${dd}`;
  }

  function parseDay(s) {
    if (!s) return null;
    const str = String(s);
    /* 시트가 날짜를 ISO(예: 2026-11-27T15:00:00.000Z = 한국 시간 11월 28일)로 돌려주면
       우리 시간(한국) 기준 날짜로 읽습니다. 그대로 읽으면 하루 앞당겨 보입니다. */
    if (/T\d{2}:\d{2}/.test(str)) {
      const d = new Date(str);
      if (!isNaN(d.getTime())) {
        const zoned = /(Z|[+-]\d{2}:?\d{2})\s*$/.test(str);
        const base = zoned ? new Date(d.getTime() + 9 * 60 * 60 * 1000) : d;
        return zoned
          ? new Date(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate(), 12, 0, 0)
          : new Date(base.getFullYear(), base.getMonth(), base.getDate(), 12, 0, 0);
      }
    }
    const m = str.match(/(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return null;
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0);
  }

  function fmtDay(s) {
    const d = parseDay(s);
    if (!d) return '';
    const wd = ['일', '월', '화', '수', '목', '금', '토'][d.getDay()];
    return `${d.getMonth() + 1}월 ${d.getDate()}일 (${wd})`;
  }

  function fmtRange(a, b) {
    const d1 = parseDay(a), d2 = parseDay(b);
    if (!d1 || !d2) return '기간 미정';
    return `${d1.getMonth() + 1}/${d1.getDate()} ~ ${d2.getMonth() + 1}/${d2.getDate()}`;
  }

  function relTime(iso) {
    const t = new Date(iso).getTime();
    if (!t) return '';
    const diff = Date.now() - t;
    if (diff < 60 * 1000) return '방금 전';
    if (diff < 60 * 60 * 1000) return `${Math.floor(diff / 60000)}분 전`;
    if (diff < DAY) return `${Math.floor(diff / 3600000)}시간 전`;
    if (diff < 7 * DAY) return `${Math.floor(diff / DAY)}일 전`;
    const d = new Date(t);
    return `${d.getMonth() + 1}월 ${d.getDate()}일`;
  }

  function newId(prefix) {
    return prefix + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  let toastTimer = null;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 3200);
  }

  /* ---------- 저장/동기화 ---------- */
  /* 예전에 저장된 기록의 책 제목을 지금 제목으로 바로잡는다 */
  function fixBookTitles(list) {
    const TITLE_FIXES = {
      '다정함이 살아남는다': '다정한 것이 살아남는다'
    };
    (list || []).forEach(b => {
      if (!b) return;
      const fixed = TITLE_FIXES[String(b.title || '').trim()];
      if (fixed) b.title = fixed;
    });
    return list;
  }

  /* 책마다 표지·교보문고 링크를 채워 준다 (예전에 저장된 기록·시트에 없을 때) */
  function withBookMedia(list) {
    return (list || []).map(b => {
      if (!b) return b;
      const m = BOOK_MEDIA[b.id];
      if (!m) return b;
      const out = Object.assign({}, b);
      if (typeof out.cover === 'undefined') out.cover = KB_COVER + m[0] + '.jpg';
      if (typeof out.link === 'undefined') out.link = KB_DETAIL + m[1];
      return out;
    });
  }

  function coverOf(book) {
    if (!book) return COVER_PLACEHOLDER;
    if (book.cover) return book.cover;
    const m = BOOK_MEDIA[book.id];
    return m ? KB_COVER + m[0] + '.jpg' : COVER_PLACEHOLDER;
  }

  function kyoboSearch(title) {
    return 'https://search.kyobobook.co.kr/search?keyword=' + encodeURIComponent(String(title || '').trim());
  }

  function linkOf(book) {
    if (!book) return kyoboSearch('');
    if (book.link) return book.link;
    const m = BOOK_MEDIA[book.id];
    return m ? KB_DETAIL + m[1] : kyoboSearch(book.title);
  }

  function coverHTML(book, alt) {
    return '<img class="book-cover-img" src="' + esc(coverOf(book)) + '" alt="' + esc(alt || ((book && book.title) || '책') + ' 표지') +
      '" loading="lazy" onerror="this.onerror=null;this.src=\'' + COVER_PLACEHOLDER + '\';" />';
  }

  /* 기본 27권의 순서·읽는 기간·제목을 지금 시드 값으로 맞춘다.
     사용자가 직접 고친 책(custom)은 건드리지 않는다. force 면 그것도 되돌린다. */
  function applySeedBooks(list, opts) {
    const force = !!(opts && opts.force);
    const seedById = {};
    SEED_BOOKS.forEach(b => { seedById[b.id] = b; });
    const touched = [];
    (list || []).forEach(b => {
      if (!b) return;
      const s = seedById[b.id];
      if (!s) return;
      if (!force && b.custom) return;
      let changed = false;
      ['order', 'startDate', 'endDate', 'title'].forEach(k => {
        if (b[k] !== s[k]) { b[k] = s[k]; changed = true; }
      });
      if (changed) { b.updatedAt = new Date().toISOString(); touched.push(b); }
    });
    return touched;
  }

  function loadState() {
    const saved = readJSON(LS.state, null);
    if (!saved || !Array.isArray(saved.books) || !saved.books.length) {
      const fresh = JSON.parse(JSON.stringify(SEED_STATE));
      fresh.books = withBookMedia(fresh.books);
      lsSet(LS.seed, String(SEED_VERSION));
      lsSet(LS.videoSeed, String(VIDEO_SEED_VERSION));
      return fresh;
    }
    const books = fixBookTitles(withBookMedia(saved.books || []));
    // 예전 시드로 저장된 기기라면 새 도서 목록으로 한 번 갱신한다
    if (Number(lsGet(LS.seed) || 0) !== SEED_VERSION) {
      applySeedBooks(books);
      lsSet(LS.seed, String(SEED_VERSION));
      seedMigrated = true;
    }
    // 예전 시드로 저장된 기기라면 이번 주 예시 영상을 새 영상으로 한 번 바꾼다
    let videos = saved.videos || [];
    if (Number(lsGet(LS.videoSeed) || 0) !== VIDEO_SEED_VERSION) {
      videos = migrateSeedVideo(videos);
      lsSet(LS.videoSeed, String(VIDEO_SEED_VERSION));
    }
    return {
      books: books,
      videos: videos,
      comments: saved.comments || [],
      progress: saved.progress || [],
      photos: Array.isArray(saved.photos) ? dropDemoPhotos(saved.photos) : []
    };
  }

  function saveState() { lsSet(LS.state, JSON.stringify(state)); }
  function savePending() { lsSet(LS.pending, JSON.stringify(pending)); }

  function setSync(next, note) {
    syncState = next;
    const chip = $('#syncChip');
    chip.dataset.state = next;
    const labels = {
      demo: '데모 모드',
      loading: '연결 중…',
      online: '시트 연결됨',
      error: '저장 대기'
    };
    chip.textContent = note || labels[next] || labels.demo;
  }

  function apiEndpoint() {
    if (!apiUrl) return '';
    let u = apiUrl;
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    return u;
  }

  async function apiGetAll() {
    const base = apiEndpoint();
    const u = base + (base.indexOf('?') >= 0 ? '&' : '?') + 'action=all&code=' + encodeURIComponent(clubCode);
    const res = await fetch(u, { method: 'GET', cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    if (!data || data.ok === false) throw new Error((data && data.error) || '시트 응답 오류');
    return data;
  }

  async function apiPost(action, payload) {
    const base = apiEndpoint();
    const res = await fetch(base, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: action, payload: payload, code: clubCode })
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json().catch(() => ({ ok: true }));
    if (data && data.ok === false) throw new Error(data.error || '저장 실패');
    return data;
  }

  async function pullRemote(silent) {
    if (!apiUrl) { setSync('demo'); return; }
    if (!silent) setSync('loading');
    try {
      const data = await apiGetAll();
      if (Array.isArray(data.books) && data.books.length) state.books = fixBookTitles(withBookMedia(data.books));
      if (Array.isArray(data.videos) && data.videos.length) state.videos = data.videos;
      if (Array.isArray(data.comments)) state.comments = data.comments;
      if (Array.isArray(data.progress)) state.progress = data.progress;
      if (Array.isArray(data.photos) && data.photos.length) state.photos = dropDemoPhotos(data.photos);
      if (data.zoom && data.zoom.url) {
        zoomInfo = data.zoom;
        lsSet(LS.zoom, JSON.stringify(zoomInfo));
      }
      saveState();
      setSync('online');
      await flushPending(true);
      renderAll();
    } catch (e) {
      setSync('error');
      if (!silent) toast('구글 시트에 연결하지 못했어요. 이 폰에 저장해 두고 다시 시도할게요.');
    }
  }

  function queue(action, payload) {
    pending.push({ action: action, payload: payload, at: Date.now() });
    savePending();
  }

  async function push(action, payload) {
    if (!apiUrl) return;
    try {
      await apiPost(action, payload);
      setSync('online');
    } catch (e) {
      queue(action, payload);
      setSync('error');
    }
  }

  async function flushPending(quiet) {
    if (!apiUrl || !pending.length) return;
    const left = [];
    for (let i = 0; i < pending.length; i++) {
      try {
        await apiPost(pending[i].action, pending[i].payload);
      } catch (e) {
        left.push(pending[i]);
      }
    }
    pending = left;
    savePending();
    if (!quiet) {
      if (!pending.length) toast('밀린 기록까지 모두 저장했어요.');
      else toast('아직 저장하지 못한 기록이 남아 있어요.');
    }
  }

  /* ---------- 날짜 기준 책/영상 고르기 ---------- */
  function sortedBooks() {
    return state.books.slice().sort((a, b) => {
      const oa = Number(a.order);
      const ob = Number(b.order);
      if (!isNaN(oa) && !isNaN(ob) && oa !== ob) return oa - ob;
      const sa = (a.startDate || '').localeCompare(b.startDate || '');
      return sa || String(a.title).localeCompare(String(b.title), 'ko');
    });
  }

  function pickCurrentBook() {
    const list = sortedBooks();
    const today = todayStr();
    const now = parseDay(today).getTime();
    let current = null, next = null, lastPast = null;
    list.forEach(b => {
      const s = parseDay(b.startDate), e = parseDay(b.endDate);
      if (!s || !e) return;
      if (s.getTime() <= now && now <= e.getTime()) current = b;
      if (s.getTime() > now && (!next || s < parseDay(next.startDate))) next = b;
      if (e.getTime() < now && (!lastPast || e > parseDay(lastPast.endDate))) lastPast = b;
    });
    if (current) return { book: current, mode: 'current' };
    if (next) return { book: next, mode: 'next' };
    if (lastPast) return { book: lastPast, mode: 'past' };
    return { book: list[0] || null, mode: 'current' };
  }

  function timeOf(v) {
    if (v == null || v === '') return 0;
    var t = new Date(v).getTime();
    if (!isNaN(t)) return t;
    var d = parseDay(v);
    return d ? d.getTime() : 0;
  }

  function pickLatestVideo(list) {
    const arr = (list || []).slice().sort((a, b) => {
      const ka = timeOf(b.createdAt) || timeOf(b.week);
      const kb = timeOf(a.createdAt) || timeOf(a.week);
      return ka - kb;
    });
    return arr[0] || null;
  }

  function statusClass(s) {
    if (s === '다 읽었어요') return 'done';
    if (s === '읽고 있어요') return 'doing';
    return '';
  }

  function progressOf(bookId, name) {
    const row = state.progress.find(p => p.bookId === bookId && p.name === name);
    return row ? row.status : '';
  }

  function doneCount(bookId) {
    return state.progress.filter(p => p.bookId === bookId && p.status === '다 읽었어요').length;
  }

  /* ---------- 📚 내가 다 읽은 책장 ---------- */
  let pendingShelfId = null;   // 지금 날아와서 착지하기를 기다리는 책 (표지를 잠깐 감춤)
  let shelfPopId = null;       // 방금 꽂힌 책 (통통 튀는 pop + 반짝임)
  let shelfFlyEl = null;       // 날아가는 중인 표지 클론

  /* 내가 '다 읽었어요'로 표시한 책 — 꽂은 순서대로 */
  function myDoneBooks() {
    const byId = {};
    state.books.forEach(b => { byId[b.id] = b; });
    const seen = {};
    const out = [];
    state.progress
      .filter(p => p && p.status === '다 읽었어요' && me && p.name === me)
      .forEach(p => {
        const b = byId[p.bookId];
        if (!b || seen[b.id]) return;
        seen[b.id] = true;
        out.push({ book: b, at: timeOf(p.updatedAt) || 0 });
      });
    // 진도 기록이 없어도 책 자체가 '다 읽었어요'인 경우 (예전 기록·시트)
    if (!me) return out.map(x => x.book);
    sortedBooks().forEach(b => {
      if (seen[b.id]) return;
      if (b.status !== '다 읽었어요') return;
      if (state.progress.some(p => p && p.bookId === b.id && p.name === me)) return;
      out.push({ book: b, at: 0 });
    });
    out.sort((a, b) => (a.at - b.at) || String(a.book.title).localeCompare(String(b.book.title), 'ko'));
    return out.map(x => x.book);
  }

  function renderShelf() {
    const host = $('#shelfBooks');
    if (!host) return;
    const list = myDoneBooks();
    const badge = $('#shelfCount');
    if (badge) badge.textContent = list.length + '권';
    const note = $('#shelfNote');
    if (note) note.hidden = !list.length;

    if (!list.length) {
      host.innerHTML = '<p class="shelf-empty">아직 비어 있어요.<br />‘다 읽었어요’를 누르면 책이 여기에 쏙 꽂혀요!</p>';
      return;
    }

    host.innerHTML = list.map(b => {
      const cls = 'shelf-book' +
        (pendingShelfId === b.id ? ' is-pending' : '') +
        (shelfPopId === b.id ? ' is-pop' : '');
      return '<button class="' + cls + '" type="button" data-shelf-book="' + esc(b.id) + '"' +
        ' title="' + esc(b.title) + '"' +
        ' aria-label="' + esc('「' + b.title + '」 그 책으로 이동') + '">' +
        coverHTML(b, (b.title || '책') + ' 표지') +
        '</button>';
    }).join('');

    // 레일 끝(새로 꽂힌 책)까지 밀어 둔다
    const rail = $('#shelfRail');
    if (rail && !pendingShelfId) { try { rail.scrollLeft = rail.scrollWidth; } catch (e) {} }

    $$('[data-shelf-book]', host).forEach(btn => {
      btn.addEventListener('click', () => focusBook(btn.dataset.shelfBook));
    });
  }

  /* 책장의 표지를 누르면 그 책 카드로 이동해 펼쳐 준다 */
  function focusBook(bookId) {
    const book = state.books.find(b => b.id === bookId);
    if (!book) return;
    let target = null;
    try {
      target = document.querySelector('#bookList .book-item[data-book="' + String(bookId).replace(/"/g, '') + '"]');
    } catch (e) { target = null; }

    if (target) {
      const body = $('.book-body', target);
      const head = $('.book-head', target);
      if (body && body.hidden) {
        body.hidden = false;
        if (head) head.setAttribute('aria-expanded', 'true');
      }
    } else {
      target = $('#currentBook');
    }
    if (!target) return;

    try { target.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' }); }
    catch (e) { try { target.scrollIntoView(); } catch (e2) {} }

    target.classList.remove('is-flash');
    // 같은 카드를 다시 누를 때도 반짝이도록 한 프레임 쉬었다가 붙인다
    requestAnimationFrame(() => {
      target.classList.add('is-flash');
      setTimeout(() => target.classList.remove('is-flash'), 1500);
    });
  }

  function prefersReducedMotion() {
    try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
    catch (e) { return false; }
  }

  function rectOf(el) {
    if (!el || !el.getBoundingClientRect) return null;
    try {
      const r = el.getBoundingClientRect();
      if (!r || !r.width || !r.height) return null;
      return { left: r.left, top: r.top, width: r.width, height: r.height };
    } catch (e) { return null; }
  }

  /* 누른 버튼이 속한 카드의 표지 그림 */
  function coverNear(el) {
    if (!el) return null;
    let scope = null;
    try {
      scope = el.closest('#currentBook') || el.closest('.book-item') || el.closest('#bookList');
    } catch (e) { scope = null; }
    const root = scope || document;
    return root.querySelector('img.book-cover-img');
  }

  /* 페이지를 정해진 시간(dur)에 맞춰 부드럽게 스크롤 (모션과 같은 리듬) */
  let pageScrollRaf = 0;
  function scrollPageTo(y, dur) {
    if (!window.requestAnimationFrame) { try { window.scrollTo(0, y); } catch (e) {} return; }
    if (pageScrollRaf) cancelAnimationFrame(pageScrollRaf);
    const startY = window.scrollY;
    const dist = y - startY;
    if (Math.abs(dist) < 2) { pageScrollRaf = 0; return; }
    const t0 = (window.performance && performance.now) ? performance.now() : Date.now();
    const tick = now => {
      const p = Math.min(1, (now - t0) / (dur || 650));
      const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      window.scrollTo(0, startY + dist * e);
      if (p < 1) pageScrollRaf = requestAnimationFrame(tick);
      else pageScrollRaf = 0;
    };
    pageScrollRaf = requestAnimationFrame(tick);
  }

  /* 책장이 화면 밖이면 같이 스크롤할 목표 위치 (이미 보이면 null) — 꼭 필요한 만큼만 움직인다 */
  function shelfScrollTarget() {
    const sec = $('#shelfSection');
    if (!sec || !sec.getBoundingClientRect) return null;
    const r = sec.getBoundingClientRect();
    const vh = window.innerHeight || 800;
    const bar = $('.topbar'), tabs = $('.tabbar');
    const TOP = (bar ? Math.round(bar.getBoundingClientRect().height) : 56) + 10;
    const BOTTOM = vh - ((tabs ? Math.round(tabs.getBoundingClientRect().height) : 80) + 10);
    let delta = 0;
    if (r.bottom > BOTTOM) delta = r.bottom - BOTTOM;
    if (r.top - delta < TOP) delta = r.top - TOP;   // 책장이 너무 커서 다 못 들어오면 위를 맞춘다
    if (Math.abs(delta) < 2) return null;
    return Math.max(0, window.scrollY + delta);
  }

  /* 표지 클론이 포물선을 그리며 책장으로 날아가 꽂힌다 (약 650ms)
     화면이 같이 스크되도 목적지(책장 끝)를 따라가서 꼭 그 자리에 선다. */
  function flyCoverToShelf(book, from, to, onLand) {
    if (shelfFlyEl) { try { shelfFlyEl.remove(); } catch (e) {} shelfFlyEl = null; }

    const DUR = 650;
    const img = document.createElement('img');
    img.className = 'shelf-fly';
    img.src = coverOf(book);
    img.alt = '';
    img.setAttribute('aria-hidden', 'true');
    img.style.left = from.left + 'px';
    img.style.top = from.top + 'px';
    img.style.width = from.width + 'px';
    img.style.height = from.height + 'px';
    document.body.appendChild(img);
    shelfFlyEl = img;

    // 표지의 "아래 가운데"를 기준으로 날아가 선반에 선다
    const sx = from.left + from.width / 2;
    const sy = from.top + from.height;
    const tx = to.cx;
    const dy0 = (to.docBottom - window.scrollY) - sy;
    const arc = Math.min(220, Math.max(80, Math.abs(tx - sx) * 0.22 + Math.abs(dy0) * 0.28 + 70));
    const scaleEnd = Math.max(0.22, Math.min(1.1, to.width / Math.max(1, from.width)));
    const start = (window.performance && performance.now) ? performance.now() : Date.now();
    let ended = false;

    function ease(p) {
      return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
    }

    function finish() {
      if (ended) return;
      ended = true;
      try { img.remove(); } catch (e) {}
      if (shelfFlyEl === img) shelfFlyEl = null;
      if (typeof onLand === 'function') onLand();
    }

    function frame(now) {
      if (ended) return;
      const p = Math.min(1, (now - start) / DUR);
      const e = ease(p);
      // 목적지는 스크롤에 따라 움직인다
      const ey = (to.docBottom - window.scrollY) - sy;
      const x = (tx - sx) * e;
      const y = ey * e - arc * Math.sin(Math.PI * e);
      const s = 1 + (scaleEnd - 1) * e;
      const rot = -10 * Math.sin(Math.PI * e);
      img.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) rotate(' + rot.toFixed(2) + 'deg) scale(' + s.toFixed(3) + ')';
      if (p < 0.94) {
        img.style.opacity = '1';
      } else {
        img.style.opacity = String(Math.max(0, (1 - p) / 0.06 * 0.4));
      }
      if (p < 1) requestAnimationFrame(frame);
      else finish();
    }
    requestAnimationFrame(frame);

    // 어떤 이유로 프레임이 멈춰도 책장에는 반드시 꽂히게
    setTimeout(finish, DUR + 700);
  }

  /* 완독했을 때: 날아가 꽂히고 → 새 표지 pop → 토스트 */
  function flyToShelf(book, from) {
    const land = () => {
      pendingShelfId = null;
      shelfPopId = book.id;
      renderShelf();
      toast('📚 「' + book.title + '」' + josa(book.title, '이', '가') + ' 책장에 쏙 들어갔어요!');
      setTimeout(() => {
        if (shelfPopId === book.id) { shelfPopId = null; renderShelf(); }
      }, 1000);
    };

    let target = null;
    try {
      target = document.querySelector('#shelfBooks [data-shelf-book="' + String(book.id).replace(/"/g, '') + '"]');
    } catch (e) { target = null; }

    if (!from || !target || prefersReducedMotion()) { land(); return; }

    // 가로 레일은 먼저 끝까지 밀어 새 책 자리를 보이게 (즉시)
    const rail = $('#shelfRail');
    if (rail) { try { rail.scrollLeft = rail.scrollWidth; } catch (e) {} }

    const r = rectOf(target);
    if (!r) { land(); return; }

    // 책장이 화면 밖이면 모션과 같은 시간으로 같이 스크롤
    const scrollY = shelfScrollTarget();
    if (scrollY != null) scrollPageTo(scrollY, 650);

    flyCoverToShelf(book, from, {
      cx: r.left + r.width / 2,
      docBottom: r.top + r.height + window.scrollY,
      width: r.width
    }, land);
  }

  /* ---------- 유튜브 ---------- */
  function extractVideoId(url) {
    if (!url) return '';
    const s = String(url).trim();
    if (/^[\w-]{11}$/.test(s)) return s;
    let m = s.match(/(?:youtu\.be\/)([\w-]{11})/);
    if (m) return m[1];
    m = s.match(/[?&]v=([\w-]{11})/);
    if (m) return m[1];
    m = s.match(/(?:youtube\.com\/embed\/|youtube\.com\/shorts\/|youtube\.com\/live\/)([\w-]{11})/);
    if (m) return m[1];
    return '';
  }

  function thumbUrl(id) { return 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg'; }
  function watchUrl(id) { return 'https://www.youtube.com/watch?v=' + id; }

  /* ---------- 모달 ---------- */
  function openModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.hidden = false;
    document.body.style.overflow = 'hidden';
    const first = el.querySelector('input, textarea, select, button');
    if (first && window.innerWidth > 700) setTimeout(() => first.focus(), 60);
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.hidden = true;
    if (!document.querySelector('.modal:not([hidden])')) document.body.style.overflow = '';
  }

  function closeAllModals() {
    $$('.modal').forEach(m => { m.hidden = true; });
    document.body.style.overflow = '';
  }

  let confirmResolver = null;
  function askConfirm(text, yesLabel) {
    $('#confirmText').textContent = text;
    $('#confirmYes').textContent = yesLabel || '네, 좋아요';
    openModal('confirmModal');
    return new Promise(resolve => { confirmResolver = resolve; });
  }

  function answerConfirm(v) {
    closeModal('confirmModal');
    if (confirmResolver) { const r = confirmResolver; confirmResolver = null; r(v); }
  }

  /* ---------- 말로 적기 ---------- */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let recognizer = null;

  function setupMic(scope) {
    $$('[data-mic]', scope || document).forEach(btn => {
      if (!SR) { btn.hidden = true; return; }
      btn.addEventListener('click', () => startMic(btn));
    });
    if (!SR) {
      const help = $('.gate-help');
      if (help) help.textContent = '한 번 적은 이름은 이 기기에만 저장돼요. (이 브라우저는 말로 적기를 지원하지 않아요)';
    }
  }

  function startMic(btn) {
    const target = document.getElementById(btn.dataset.mic);
    if (!target) return;
    if (recognizer) { try { recognizer.stop(); } catch (e) {} recognizer = null; }
    const rec = new SR();
    recognizer = rec;
    rec.lang = 'ko-KR';
    rec.continuous = false;
    rec.interimResults = true;

    const base = target.value ? target.value.trim() + ' ' : '';
    btn.classList.add('is-listening');
    btn.setAttribute('aria-label', '듣고 있어요. 다시 누르면 멈춰요.');
    toast('🎤 듣고 있어요. 편하게 말씀하세요.');

    rec.onresult = ev => {
      let text = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) text += ev.results[i][0].transcript;
      target.value = base + text;
      target.dispatchEvent(new Event('input', { bubbles: true }));
    };
    rec.onerror = ev => {
      btn.classList.remove('is-listening');
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
        toast('마이크 사용을 허락해 주세요. 브라우저 설정에서 마이크를 켜면 돼요.');
      } else if (ev.error === 'no-speech') {
        toast('잘 듣지 못했어요. 한 번 더 눌러 주세요.');
      } else {
        toast('말로 적기를 잠시 쓸 수 없어요. 직접 적어 주세요.');
      }
    };
    rec.onend = () => {
      btn.classList.remove('is-listening');
      btn.setAttribute('aria-label', '말로 적기');
      recognizer = null;
    };
    try { rec.start(); } catch (e) { btn.classList.remove('is-listening'); }
  }

  /* ---------- Zoom 카드 ---------- */
  function renderZoomCard() {
    const z = zoomInfo || DEFAULT_ZOOM;
    const joinEl = $('#zoomJoin');
    const idEl = $('#zoomMeetingId');
    if (joinEl) joinEl.href = z.url || DEFAULT_ZOOM.url;
    if (idEl) idEl.textContent = z.meetingId || DEFAULT_ZOOM.meetingId;
  }

  function openZoomForm() {
    const z = zoomInfo || DEFAULT_ZOOM;
    $('#zUrl').value = z.url || DEFAULT_ZOOM.url;
    $('#zMeetingId').value = z.meetingId || DEFAULT_ZOOM.meetingId;
    $('#zUpdatedBy').value = me || '';
    openModal('zoomModal');
  }

  /* ---------- 마크다운 렌더러 (한 문장 / 모임 기록용) ---------- */
  function inlineMd(text) {
    return text
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>');
  }

  function renderMarkdown(text) {
    if (!text) return '';
    // Zoom AI 인용 마커([인용문], [1], [2]…) 제거
    var t = text.replace(/\[인용문\]/g, '').replace(/\[\d+\]/g, '').trim();
    var lines = t.split('\n');
    var out = [];
    var inList = false;
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (/^### /.test(line)) {
        if (inList) { out.push('</ul>'); inList = false; }
        out.push('<h4 class="note-h4">' + inlineMd(line.slice(4)) + '</h4>');
      } else if (/^## /.test(line)) {
        if (inList) { out.push('</ul>'); inList = false; }
        out.push('<h3 class="note-h3">' + inlineMd(line.slice(3)) + '</h3>');
      } else if (/^# /.test(line)) {
        if (inList) { out.push('</ul>'); inList = false; }
        out.push('<h2 class="note-h2">' + inlineMd(line.slice(2)) + '</h2>');
      } else if (/^[-*] /.test(line)) {
        if (!inList) { out.push('<ul class="note-list">'); inList = true; }
        out.push('<li>' + inlineMd(line.slice(2)) + '</li>');
      } else if (line === '') {
        if (inList) { out.push('</ul>'); inList = false; }
      } else {
        if (inList) { out.push('</ul>'); inList = false; }
        out.push('<p class="note-p">' + inlineMd(line) + '</p>');
      }
    }
    if (inList) out.push('</ul>');
    return out.join('');
  }

  /* ---------- 1주차·2주차 기록 ----------
     시트(books 탭)·Apps Script를 바꾸지 않으려고 oneLiner 한 칸 안에
     <!--WEEK1--> / <!--WEEK2--> 구분자로 두 주차를 합쳐 저장한다.
     구분자가 없는 예전 기록은 통째로 1주차로 본다. */
  const WEEK1_MARK = '<!--WEEK1-->';
  const WEEK2_MARK = '<!--WEEK2-->';

  function splitWeeks(text) {
    var t = String(text || '');
    var i1 = t.indexOf(WEEK1_MARK);
    var i2 = t.indexOf(WEEK2_MARK);
    if (i1 < 0 && i2 < 0) return { w1: t.trim(), w2: '' };
    var w1 = '', w2 = '';
    if (i2 >= 0) {
      w2 = t.slice(i2 + WEEK2_MARK.length);
      var head = t.slice(0, i2);
      w1 = i1 >= 0 ? head.slice(i1 + WEEK1_MARK.length) : head;
    } else {
      w1 = t.slice(i1 + WEEK1_MARK.length);
    }
    // 혹시 남은 구분자는 지워서 화면에 보이지 않게
    var clean = function (x) { return x.split(WEEK1_MARK).join('').split(WEEK2_MARK).join('').trim(); };
    return { w1: clean(w1), w2: clean(w2) };
  }

  function joinWeeks(w1, w2) {
    w1 = String(w1 || '').trim();
    w2 = String(w2 || '').trim();
    if (!w2) return w1;   // 2주차가 없으면 예전 모양 그대로 (구분자 없이)
    return WEEK1_MARK + '\n' + w1 + '\n' + WEEK2_MARK + '\n' + w2;
  }

  /* 오늘이 그 책의 몇 주차인지 (시작일부터 7일이 지나면 2주차) */
  function weekOfToday(b) {
    var start = parseDay(b && b.startDate);
    if (!start || isNaN(start)) return 1;
    var diff = Math.floor((parseDay(todayStr()) - start) / DAY);
    return diff >= 7 ? 2 : 1;
  }

  function isFormattedNote(text) {
    return text.includes('\n') || /^[#\-*]/.test(text.trim());
  }

  function weekBodyHTML(text) {
    return isFormattedNote(text)
      ? renderMarkdown(text)
      : '<p class="note-p week-quote">"' + esc(text) + '"</p>';
  }

  /* 주차별 접기/펼치기. openLatest면 내용이 있는 가장 최근 주차만 펼친다. */
  function renderWeekNotes(oneLiner, openLatest) {
    var w = splitWeeks(oneLiner);
    var weeks = [{ n: 1, text: w.w1 }, { n: 2, text: w.w2 }].filter(x => x.text);
    if (!weeks.length) return '';
    var latest = weeks[weeks.length - 1].n;
    return weeks.map(x =>
      '<details class="week-notes"' + (openLatest && x.n === latest ? ' open' : '') + '>' +
        '<summary class="week-toggle">' +
          '<span class="week-name">📖 ' + x.n + '주차 기록</span>' +
          '<span class="week-hint week-hint-closed">보기 ▼</span>' +
          '<span class="week-hint week-hint-open">접기 ▲</span>' +
        '</summary>' +
        '<div class="week-body">' + weekBodyHTML(x.text) + '</div>' +
      '</details>'
    ).join('');
  }

  function renderOneLiner(b, compact) {
    if (!b.oneLiner) return '';
    var notes = renderWeekNotes(b.oneLiner, !compact);
    if (!notes) return '';
    return '<div class="cb-line cb-notes cb-weeks">' + notes +
      '<p class="notes-by"><b>' + esc(b.oneLinerBy || '') + ' 님</b>' +
      (compact ? '' : ' · 모임 기록') + '</p></div>';
  }

  /* ---------- 화면 그리기 ---------- */
  function renderAll() {
    renderZoomCard();
    renderVideo();
    renderBooks();
    renderArchive();
    renderOneLiners();
    renderAlbum();
    renderMe();
  }

  function renderMe() {
    $('#meName').textContent = me || '이름 적기';
  }

  function renderVideo() {
    const card = $('#videoCard');
    const v = pickLatestVideo(state.videos);
    $('#meetingKicker').textContent = v && v.week ? `이번 주 모임 · ${fmtDay(v.week)}` : '이번 주 모임';

    if (!v) {
      card.innerHTML =
        '<div class="empty">아직 이번 주 영상이 없어요.<br />아래 <b>📺 이번 주 영상 올리기</b> 버튼으로<br />첫 영상을 올려 주세요.</div>';
      return;
    }

    card.innerHTML =
      '<span class="video-label">이번 주 세바시 영상</span>' +
      '<h1 class="video-title">' + esc(v.title || '이번 주 모임 영상') + '</h1>' +
      '<div class="video-head">' +
        '<p class="video-meta">' + (v.presenter ? esc(v.presenter) + ' 님이 올림' : '') +
          (v.week ? (v.presenter ? ' · ' : '') + fmtDay(v.week) : '') + '</p>' +
        '<button class="btn btn-ghost video-edit" type="button" data-edit-video="' + esc(v.id) + '"' +
          ' aria-label="' + esc((v.title || '이번 주 영상') + ' 링크 수정') + '">✏️ 수정</button>' +
      '</div>' +
      '<button class="thumb-wrap" type="button" id="thumbBtn" aria-label="영상 재생">' +
        '<img src="' + esc(thumbUrl(v.videoId || extractVideoId(v.url))) + '" alt="영상 미리보기" loading="lazy" />' +
        '<span class="thumb-play" aria-hidden="true">▶</span>' +
      '</button>' +
      '<div class="video-actions">' +
        '<a class="btn btn-primary btn-lg" href="' + esc(v.videoId ? watchUrl(v.videoId) : v.url) + '" target="_blank" rel="noopener">▶ 유튜브에서 보기</a>' +
        '<button class="btn btn-ghost btn-lg" type="button" id="playInline">여기서 보기</button>' +
      '</div>';

    function playHere() {
      const id = v.videoId || extractVideoId(v.url);
      if (!id) { window.open(v.url, '_blank'); return; }
      const target = $('#thumbBtn');
      if (!target) return;
      const wrap = document.createElement('div');
      wrap.className = 'embed-wrap';
      wrap.innerHTML = '<iframe src="https://www.youtube.com/embed/' + esc(id) + '?autoplay=1&rel=0" title="' +
        esc(v.title) + '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>';
      target.replaceWith(wrap);
    }
    const thumb = $('#thumbBtn');
    if (thumb) thumb.addEventListener('click', playHere);
    const inline = $('#playInline');
    if (inline) inline.addEventListener('click', playHere);
  }

  function renderBooks() {
    showBookViews(!reorderMode);
    if (reorderMode) { renderReorderList(); return; }
    renderShelf();

    const { book, mode } = pickCurrentBook();
    const host = $('#currentBook');

    if (!book) {
      host.innerHTML = '<div class="empty">아직 등록된 책이 없어요.<br />아래 <b>+ 새 책 추가</b>로 첫 책을 등록해 주세요.</div>';
    } else {
      const badge = mode === 'current' ? '지금 읽는 책' : (mode === 'next' ? '곧 읽을 책' : '지난 책');
      const myStatus = progressOf(book.id, me);
      const done = doneCount(book.id);
      const dLeft = (parseDay(book.endDate) - parseDay(todayStr())) / DAY;
      let dText = '';
      if (mode === 'current' && !isNaN(dLeft)) {
        const d = Math.ceil(dLeft);
        dText = d > 0 ? '마치는 날까지 ' + d + '일' : (d === 0 ? '오늘이 마치는 날이에요' : '마치는 날이 지났어요');
      }
      if (mode === 'next') {
        const d = Math.ceil((parseDay(book.startDate) - parseDay(todayStr())) / DAY);
        if (!isNaN(d) && d > 0) dText = d + '일 뒤에 시작해요';
      }

      host.innerHTML =
        '<span class="cb-badge">' + badge + '</span>' +
        '<div class="cb-main">' +
          '<div class="cb-cover">' + coverHTML(book) + '</div>' +
          '<div class="cb-info">' +
            '<h2 class="cb-title">' + esc(book.title) + '</h2>' +
            '<p class="cb-author">' + esc(book.author || '지은이 미정') + (book.category ? ' · ' + esc(book.category) : '') + '</p>' +
            '<button class="cb-period" type="button" data-edit="' + esc(book.id) + '" title="날짜 수정">' + fmtRange(book.startDate, book.endDate) + (dText ? ' · ' + dText : '') + '</button>' +
          '</div>' +
        '</div>' +
        '<a class="btn btn-primary btn-lg btn-block kb-btn" href="' + esc(linkOf(book)) + '" target="_blank" rel="noopener">📖 교보문고에서 보기</a>' +
        renderOneLiner(book, false) +
        '<div class="progress-buttons">' +
          '<button class="btn ' + (myStatus === '읽고 있어요' ? 'pbtn-on' : 'btn-ghost') + ' btn-lg" data-progress="' + esc(book.id) + '" data-status="읽고 있어요">읽고 있어요</button>' +
          '<button class="btn ' + (myStatus === '다 읽었어요' ? 'pbtn-on' : 'btn-ghost') + ' btn-lg" data-progress="' + esc(book.id) + '" data-status="다 읽었어요">다 읽었어요</button>' +
        '</div>' +
        '<div class="book-tools">' +
          '<button class="btn btn-accent btn-md" data-line="' + esc(book.id) + '">✍️ 한 문장 남기기</button>' +
          '<button class="btn btn-ghost btn-md" data-edit="' + esc(book.id) + '">✏️ 책 수정</button>' +
        '</div>' +
        '<p class="book-period-line">' + (done ? done + '명이 다 읽었어요 · ' : '') + '2주에 한 권씩 함께 읽어요</p>';

      bindBookActions(host);
    }

    // 나머지 책 목록 — 다 읽은 책은 하단으로
    const rest = sortedBooks().filter(b => !book || b.id !== book.id)
      .sort((a, b) => {
        const da = a.status === '다 읽었어요' ? 1 : 0;
        const db = b.status === '다 읽었어요' ? 1 : 0;
        return da - db;
      });
    const listHost = $('#bookList');
    if (!rest.length) {
      listHost.innerHTML = '<div class="empty">다음 책은 아직 없어요.</div>';
      return;
    }
    listHost.innerHTML = rest.map(b => {
      const myStatus = progressOf(b.id, me);
      const done = doneCount(b.id);
      return '<article class="book-item ' + (b.status === '다 읽었어요' ? 'is-done' : '') + '" data-book="' + esc(b.id) + '">' +
        '<button class="book-head" type="button" data-toggle="' + esc(b.id) + '" aria-expanded="false">' +
          '<span class="book-thumb">' + coverHTML(b, (b.title || '책') + ' 표지') + '</span>' +
          '<span class="book-headline"><span class="book-title">' + esc(b.title) + '</span>' +
            '<span class="book-sub">' + esc(b.author || '') + '</span></span>' +
          '<span class="status-dot ' + statusClass(b.status) + '">' + esc(b.status || '시작 전') + '</span>' +
        '</button>' +
        '<div class="book-body" hidden>' +
          '<p class="book-period-line">' + fmtRange(b.startDate, b.endDate) + (b.category ? ' · ' + esc(b.category) : '') + '</p>' +
          renderOneLiner(b, true) +
          '<a class="btn btn-primary btn-md btn-block kb-btn" href="' + esc(linkOf(b)) + '" target="_blank" rel="noopener">📖 교보문고에서 보기</a>' +
          '<div class="progress-buttons">' +
            '<button class="btn ' + (myStatus === '읽고 있어요' ? 'pbtn-on' : 'btn-ghost') + ' btn-lg" data-progress="' + esc(b.id) + '" data-status="읽고 있어요">읽고 있어요</button>' +
            '<button class="btn ' + (myStatus === '다 읽었어요' ? 'pbtn-on' : 'btn-ghost') + ' btn-lg" data-progress="' + esc(b.id) + '" data-status="다 읽었어요">다 읽었어요</button>' +
          '</div>' +
          '<div class="book-tools">' +
            '<button class="btn btn-accent btn-md" data-line="' + esc(b.id) + '">✍️ 한 문장 남기기</button>' +
            '<button class="btn btn-ghost btn-md" data-edit="' + esc(b.id) + '">✏️ 책 수정</button>' +
          '</div>' +
          (done ? '<p class="book-period-line">' + done + '명이 다 읽었어요</p>' : '') +
        '</div></article>';
    }).join('');

    $$('[data-toggle]', listHost).forEach(btn => {
      btn.addEventListener('click', () => {
        const item = btn.closest('.book-item');
        const body = $('.book-body', item);
        const open = body.hidden;
        body.hidden = !open;
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    });
    bindBookActions(listHost);
  }

  /* ---------- 동작: 책 순서 바꾸기 (⬆️ 위로 / ⬇️ 아래로) ---------- */

  /* 순서 바꾸기 모드에 맞춰 화면 조각을 보이고 감춘다 */
  function showBookViews(normal) {
    const show = (sel, on) => { const el = $(sel); if (el) el.hidden = !on; };
    show('#currentBook', normal);
    show('#shelfSection', normal);
    show('#bookList', normal);
    show('#listNote', normal);
    show('#reorderList', !normal);
    show('#reorderNote', !normal);
    show('#openBookForm', normal);

    const btn = $('#reorderToggle');
    if (btn) {
      btn.textContent = reorderMode ? '✅ 순서 저장(완료)' : '↕️ 순서 바꾸기';
      btn.setAttribute('aria-pressed', reorderMode ? 'true' : 'false');
      btn.classList.toggle('btn-primary', reorderMode);
      btn.classList.toggle('btn-ghost', !reorderMode);
      btn.title = reorderMode ? '바뀐 순서는 이미 저장됐어요. 눌러서 마쳐요.' : '책 순서를 위아래로 바꿔요';
    }
    const title = $('#booksListTitle');
    if (title) title.textContent = reorderMode ? '📚 책 순서 정하기' : '📚 이어서 읽을 책';
  }

  function setReorderMode(on) {
    reorderMode = !!on;
    renderBooks();
    if (reorderMode) {
      const first = $('#reorderList [data-move]');
      if (first) { try { first.focus({ preventScroll: true }); } catch (e) {} }
      toast('⬆️ 위로·⬇️ 아래로를 눌러 순서를 바꿔 보세요.');
    } else {
      toast('책 순서를 저장했어요.');
    }
  }

  function renderReorderList() {
    const host = $('#reorderList');
    const list = sortedBooks();
    if (!list.length) {
      host.innerHTML = '<div class="empty">아직 등록된 책이 없어요.<br />위의 <b>+ 새 책 추가</b>로 첫 책을 등록해 주세요.</div>';
      return;
    }

    const pick = pickCurrentBook();
    const cur = pick.book;
    const badge = pick.mode === 'next' ? '곧 읽을 책' : (pick.mode === 'past' ? '지난 책' : '지금 읽는 책');
    host.innerHTML = list.map((b, i) => {
      const isCur = !!(cur && cur.id === b.id);
      const first = i === 0, last = i === list.length - 1;
      return '<article class="book-item reorder-item' + (isCur ? ' is-current' : '') + '" data-reorder="' + esc(b.id) + '">' +
        '<div class="reorder-row">' +
          '<span class="book-num">' + (i + 1) + '</span>' +
          '<span class="reorder-thumb">' + coverHTML(b) + '</span>' +
          '<span class="reorder-info">' +
            (isCur ? '<span class="reorder-badge">' + badge + '</span>' : '') +
            '<span class="book-title">' + esc(b.title) + '</span>' +
            '<span class="book-sub">' + fmtRange(b.startDate, b.endDate) + (b.author ? ' · ' + esc(b.author) : '') + '</span>' +
          '</span>' +
        '</div>' +
        '<div class="reorder-actions">' +
          '<button class="btn btn-ghost reorder-btn" type="button" data-move="up" data-book="' + esc(b.id) + '"' +
            (first ? ' disabled' : '') + ' aria-label="' + esc(b.title) + ' 위로 옮기기">⬆️ 위로</button>' +
          '<button class="btn btn-ghost reorder-btn" type="button" data-move="down" data-book="' + esc(b.id) + '"' +
            (last ? ' disabled' : '') + ' aria-label="' + esc(b.title) + ' 아래로 옮기기">⬇️ 아래로</button>' +
        '</div>' +
      '</article>';
    }).join('');

    $$('[data-move]', host).forEach(btn => {
      btn.addEventListener('click', () => moveBook(btn.dataset.book, btn.dataset.move));
    });
  }

  /* 화면에 보이는 순서 그대로 0,1,2… 로 순번을 다시 매긴다 (순번이 없거나 겹칠 때만) */
  function renumberOrders() {
    const changed = [];
    sortedBooks().forEach((b, idx) => {
      if (Number(b.order) !== idx) {
        b.order = idx;
        b.updatedAt = new Date().toISOString();
        changed.push(b);
      }
    });
    return changed;
  }

  /* 이웃한 책과 순번·읽는 기간(startDate·endDate)을 맞바꾼다 */
  function moveBook(bookId, dir) {
    let list = sortedBooks();
    let i = list.findIndex(b => b.id === bookId);
    if (i < 0) return;
    let j = dir === 'up' ? i - 1 : i + 1;
    if (j < 0 || j >= list.length) return;

    let extra = [];
    let a = list[i], b = list[j];
    // 순번(order)이 없거나 겹쳐 있으면 두 책의 순번만 바꿔서는 자리가 그대로다 → 순번을 새로 매긴다
    if (!isFinite(Number(a.order)) || !isFinite(Number(b.order)) || Number(a.order) === Number(b.order)) {
      extra = renumberOrders();
      list = sortedBooks();
      i = list.findIndex(x => x.id === bookId);
      j = dir === 'up' ? i - 1 : i + 1;
      if (i < 0 || j < 0 || j >= list.length) return;
      a = list[i]; b = list[j];
    }

    const aOrder = a.order, bOrder = b.order;
    const aStart = a.startDate || '', aEnd = a.endDate || '';
    const bStart = b.startDate || '', bEnd = b.endDate || '';
    const now = new Date().toISOString();

    a.order = bOrder; a.updatedAt = now;
    b.order = aOrder; b.updatedAt = now;
    // 직접 손본 책은 [도서 목록 기본값] 갱신 때 건드리지 않는다
    a.custom = true; b.custom = true;
    // 읽는 기간은 두 책 모두 날짜가 있을 때만 맞바꾼다 (한쪽이라도 날짜가 없으면 순서만 바꿔 기간이 망가지지 않게)
    const bothDated = !!(aStart && aEnd && bStart && bEnd);
    if (bothDated) {
      a.startDate = bStart; a.endDate = bEnd;
      b.startDate = aStart; b.endDate = aEnd;
    }

    saveState();
    renderBooks();

    // 두 권의 순서·기간을 시트에도 저장 (그 밖에 순번을 새로 매긴 책이 있으면 함께)
    extra.forEach(x => {
      if (x.id === a.id || x.id === b.id) return;
      push('updateBook', { id: x.id, fields: { order: x.order } });
    });
    const fieldsA = { order: a.order };
    const fieldsB = { order: b.order };
    if (bothDated) {
      fieldsA.startDate = a.startDate; fieldsA.endDate = a.endDate;
      fieldsB.startDate = b.startDate; fieldsB.endDate = b.endDate;
    }
    push('updateBook', { id: a.id, fields: fieldsA });
    push('updateBook', { id: b.id, fields: fieldsB });

    toast('「' + a.title + '」 ↔ 「' + b.title + '」 순서를 바꿨어요.');

    // 같은 책의 같은 방향 버튼으로 초점을 되돌려 준다 (연달아 누르기 편하게)
    const again = $('#reorderList [data-book="' + a.id.replace(/"/g, '') + '"][data-move="' + dir + '"]');
    if (again && !again.disabled) { try { again.focus({ preventScroll: true }); } catch (e) {} }
  }

  function bindBookActions(scope) {
    $$('[data-progress]', scope).forEach(btn => {
      btn.addEventListener('click', () => setProgress(btn.dataset.progress, btn.dataset.status, btn));
    });
    $$('[data-line]', scope).forEach(btn => {
      btn.addEventListener('click', () => openLineModal(btn.dataset.line));
    });
    $$('[data-edit]', scope).forEach(btn => {
      btn.addEventListener('click', () => openBookForm(btn.dataset.edit));
    });
  }

  function renderArchive() {
    const host = $('#archiveList');
    const videos = (state.videos || []).slice().sort((a, b) =>
      (timeOf(b.week) || timeOf(b.createdAt)) - (timeOf(a.week) || timeOf(a.createdAt)));

    if (!videos.length) {
      host.innerHTML = '<div class="empty">아직 지난 이야기가 없어요.</div>';
      return;
    }

    host.innerHTML = videos.map(v => {
      const vid = v.videoId || extractVideoId(v.url);
      return '<details class="archive-item">' +
        '<summary>' +
          '<span class="archive-week">' + esc(fmtDay(v.week || v.createdAt)) + '</span>' +
          '<span class="archive-title">' + esc(v.title || '이번 주 모임 영상') + '</span>' +
          (v.presenter ? '<span class="archive-sub">' + esc(v.presenter) + ' 님이 올림</span>' : '') +
        '</summary>' +
        '<div class="archive-body">' +
          '<div class="archive-actions">' +
            '<a class="btn btn-ghost btn-lg btn-block" href="' + esc(vid ? watchUrl(vid) : v.url) + '" target="_blank" rel="noopener">▶ 그때 영상 다시 보기</a>' +
            '<button class="btn btn-ghost btn-lg btn-block archive-edit" type="button" data-edit-video="' + esc(v.id) + '"' +
              ' aria-label="' + esc('「' + (v.title || '영상') + '」 링크 수정') + '">✏️ 링크 수정</button>' +
          '</div>' +
        '</div></details>';
    }).join('');
  }

  function renderOneLiners() {
    const host = $('#oneLinerList');
    const rows = sortedBooks().filter(b => b.oneLiner);
    if (!rows.length) {
      host.innerHTML = '<div class="empty">아직 남긴 한 문장이 없어요.<br />도서실에서 <b>✍️ 한 문장 남기기</b>를 눌러 보세요.</div>';
      return;
    }
    host.innerHTML = rows.map(b =>
      '<div class="oneliner"><div class="ol-book">' + esc(b.title) + '</div>' +
        '<div class="ol-text ol-notes">' + renderWeekNotes(b.oneLiner, false) + '</div>' +
        '<div class="ol-by">' + esc(b.oneLinerBy || '') + ' 님</div></div>'
    ).join('');
  }

  /* ---------- 📸 우리 앨범 ---------- */
  const PHOTO_MAX_CHARS = 42000;   // 구글 시트 셀 50,000자 제한 안쪽
  const PHOTO_MAX_SIDE = 720;
  const PHOTO_QUALITIES = [0.75, 0.62, 0.55];

  let pickedPhoto = null;          // 올릴 준비가 끝난 사진 {url, width, height, chars}
  let photoSeq = 0;                // 사진을 다시 고르면 이전 작업 결과를 버린다
  let lastPhotoInfo = null;        // 검증용: 마지막으로 줄인 사진의 정보
  let lightboxId = null;           // 크게 보기 중인 사진

  function photoTime(p) {
    return timeOf(p && p.createdAt) || timeOf(p && p.date);
  }

  /* 최신 모임 날짜부터, 같은 날짜면 늦게 올린 것부터 */
  function sortedPhotos() {
    return (state.photos || []).slice().sort((a, b) => {
      const d = String(b.date || '').localeCompare(String(a.date || ''));
      if (d) return d;
      return photoTime(b) - photoTime(a);
    });
  }

  function renderAlbum() {
    const host = $('#photoGrid');
    if (!host) return;
    const list = sortedPhotos();
    const badge = $('#photoCount');
    if (badge) badge.textContent = list.length + '장';
    host.classList.toggle('photo-grid-single', !list.length);

    const today = todayStr();
    const hasToday = list.some(p => String(p.date || '').slice(0, 10) === today);

    let html = '';

    // 오늘 사진이 아직 없으면, 오늘 날짜의 빈 자리를 맨 앞에 하나 보여 준다.
    // 누르면 사진첩이 바로 열리고, 고른 사진이 그 날짜로 들어간다.
    if (!hasToday) {
      const day = fmtDay(today);
      html += '<article class="photo-card photo-card-empty" data-photo-empty="' + esc(today) + '">' +
        '<button class="photo-open photo-open-empty" type="button" data-photo-today="' + esc(today) + '"' +
          ' aria-label="' + esc((day || '오늘') + ' 사진 추가') + '">' +
          '<span class="photo-frame photo-frame-empty">' +
            '<span class="photo-empty-text"><span class="photo-add-plus" aria-hidden="true">+</span> 사진 추가</span>' +
          '</span>' +
          '<span class="photo-date">' + esc(day) + '</span>' +
        '</button></article>';
    }

    html += list.map(p => {
      const day = fmtDay(p.date);
      return '<article class="photo-card" data-photo-card="' + esc(p.id) + '">' +
        '<button class="photo-open" type="button" data-photo="' + esc(p.id) + '" aria-label="' + esc((day || '모임') + ' 인증샷 크게 보기') + '">' +
          '<span class="photo-frame"><img src="' + esc(p.photoUrl) + '" alt="' + esc((day || '모임') + ' 인증샷') + '" loading="lazy" /></span>' +
          (day ? '<span class="photo-date">' + esc(day) + '</span>' : '') +
        '</button></article>';
    }).join('');

    if (!html) {
      html = '<div class="empty photo-empty">아직 올린 인증샷이 없어요.<br />위의 <b>+ 오늘 인증샷 올리기</b>를 눌러<br />첫 사진을 올려 주세요.</div>';
    }
    host.innerHTML = html;

    $$('[data-photo-today]', host).forEach(btn => {
      btn.addEventListener('click', () => startQuickPhoto(btn.dataset.photoToday));
    });
    $$('[data-photo]', host).forEach(btn => {
      btn.addEventListener('click', () => openLightbox(btn.dataset.photo));
    });
  }

  /* ---------- 앨범 빈 자리에서 바로 사진 넣기 (창 없이 한 번에) ---------- */
  let quickPhotoDate = '';   // 지금 넣으려는 날짜

  function startQuickPhoto(dateStr) {
    quickPhotoDate = String(dateStr || todayStr()).slice(0, 10);
    const input = $('#quickPhotoFile');
    if (!input) return;
    try { input.value = ''; } catch (e) {}
    try { input.click(); }
    catch (e) { toast('사진첩을 열지 못했어요. 위의 「+ 오늘 인증샷 올리기」로 올려 주세요.'); }
  }

  async function onQuickPhotoPicked() {
    const input = $('#quickPhotoFile');
    const file = input && input.files && input.files[0];
    if (!file) return;
    const date = quickPhotoDate || todayStr();
    if (String(file.type || '').indexOf('image/') !== 0) {
      toast('사진 파일을 골라 주세요.');
      return;
    }

    toast('사진을 작게 줄이고 있어요…');
    try {
      const out = await compressPhoto(file);
      lastPhotoInfo = out;
      const row = {
        id: newId('ph'),
        date: date,
        caption: '',
        photoUrl: out.url,
        uploader: me || '',
        createdAt: new Date().toISOString()
      };
      state.photos.push(row);
      saveState();
      renderAlbum();
      toast('📸 ' + (fmtDay(date) || '오늘') + ' 사진을 넣었어요.');
      push('addPhoto', row);
    } catch (e) {
      toast('사진을 넣지 못했어요. 위의 「+ 오늘 인증샷 올리기」로 다시 시도해 주세요.');
    } finally {
      try { input.value = ''; } catch (e2) {}
      quickPhotoDate = '';
    }
  }

  /* ---------- 사진 줄이기 (긴 변 720px · JPEG 0.75→0.55 → 더 줄이기) ---------- */

  function loadPhotoFile(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => { try { URL.revokeObjectURL(url); } catch (e) {} resolve(img); };
      img.onerror = () => { try { URL.revokeObjectURL(url); } catch (e) {} reject(new Error('사진을 열지 못했어요.')); };
      img.src = url;
    });
  }

  /* 휴대폰 사진의 회전 정보를 살려서 읽는다 */
  async function decodePhoto(file) {
    if (window.createImageBitmap) {
      try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) {}
      try { return await createImageBitmap(file); } catch (e) {}
    }
    return await loadPhotoFile(file);
  }

  function drawPhotoJpeg(src, maxSide, quality) {
    const w0 = src.width || src.naturalWidth || PHOTO_MAX_SIDE;
    const h0 = src.height || src.naturalHeight || PHOTO_MAX_SIDE;
    const scale = Math.min(1, maxSide / Math.max(w0, h0));
    const w = Math.max(1, Math.round(w0 * scale));
    const h = Math.max(1, Math.round(h0 * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF';            // 투명 PNG도 하얀 종이 위 사진처럼
    ctx.fillRect(0, 0, w, h);
    if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, 0, 0, w, h);
    return { url: canvas.toDataURL('image/jpeg', quality), width: w, height: h, quality: quality };
  }

  /* 긴 변 720px에서 시작해 품질을 낮추고, 그래도 길면 한 번 더 줄인다.
     결과는 data:image/jpeg;base64,… 이고 길이가 반드시 PHOTO_MAX_CHARS 이하. */
  async function compressPhoto(file) {
    const src = await decodePhoto(file);
    let side = PHOTO_MAX_SIDE;
    let qi = 0;
    let out = null;
    let tries = 0;

    while (side >= 200) {
      out = drawPhotoJpeg(src, side, PHOTO_QUALITIES[qi]);
      tries++;
      if (out.url.length <= PHOTO_MAX_CHARS) break;
      if (qi < PHOTO_QUALITIES.length - 1) qi++;
      else side = Math.round(side * 0.82);
    }

    if (!out || out.url.length > PHOTO_MAX_CHARS) {
      out = drawPhotoJpeg(src, 160, 0.5);
      tries++;
    }
    try { if (src && typeof src.close === 'function') src.close(); } catch (e) {}

    if (!out || out.url.length > PHOTO_MAX_CHARS) throw new Error('사진을 충분히 줄이지 못했어요.');

    return {
      url: out.url,
      width: out.width,
      height: out.height,
      chars: out.url.length,
      side: Math.max(out.width, out.height),
      quality: out.quality,
      tries: tries
    };
  }

  function openPhotoForm() {
    const form = $('#photoForm');
    if (form) form.reset();
    pickedPhoto = null;
    photoSeq += 1;
    const wrap = $('#photoPreviewWrap');
    if (wrap) wrap.hidden = true;
    const prev = $('#photoPreview');
    if (prev) prev.removeAttribute('src');
    const pickText = $('#photoPickText');
    if (pickText) pickText.textContent = '사진첩에서 사진 고르기';
    const size = $('#photoSize');
    if (size) { size.textContent = ''; size.dataset.state = ''; }
    $('#pDate').value = todayStr();
    openModal('photoModal');
  }

  async function onPhotoPicked() {
    const input = $('#photoFile');
    const file = input && input.files && input.files[0];
    if (!file) return;
    const size = $('#photoSize');
    if (String(file.type || '').indexOf('image/') !== 0) {
      size.dataset.state = 'fail';
      size.textContent = '사진 파일을 골라 주세요.';
      return;
    }

    const seq = ++photoSeq;
    pickedPhoto = null;
    $('#photoPreviewWrap').hidden = true;
    $('#photoPickText').textContent = '다른 사진 고르기';
    size.dataset.state = 'busy';
    size.textContent = '사진을 작게 줄이고 있어요…';

    try {
      const out = await compressPhoto(file);
      if (seq !== photoSeq) return;
      pickedPhoto = out;
      lastPhotoInfo = out;
      $('#photoPreview').src = out.url;
      $('#photoPreviewWrap').hidden = false;
      size.dataset.state = 'ok';
      size.textContent = '사진 준비 완료 · ' + out.width + '×' + out.height + ' · ' + out.chars.toLocaleString() + '자';
    } catch (e) {
      if (seq !== photoSeq) return;
      pickedPhoto = null;
      $('#photoPreviewWrap').hidden = true;
      size.dataset.state = 'fail';
      size.textContent = '사진을 불러오지 못했어요. 다른 사진으로 다시 골라 주세요.';
    }
  }

  function submitPhoto(ev) {
    ev.preventDefault();
    if (!pickedPhoto) {
      toast('올릴 사진을 먼저 골라 주세요.');
      const input = $('#photoFile');
      if (input) { try { input.click(); } catch (e) {} }
      return;
    }
    const date = ($('#pDate').value || todayStr()).slice(0, 10);
    const row = {
      id: newId('ph'),
      date: date,
      caption: '',
      photoUrl: pickedPhoto.url,
      uploader: me || '',
      createdAt: new Date().toISOString()
    };
    state.photos.push(row);
    saveState();
    pickedPhoto = null;
    photoSeq += 1;
    closeModal('photoModal');
    switchTab('album');
    renderAlbum();
    toast('📸 인증샷을 올렸어요. 고맙습니다!');
    push('addPhoto', row);
  }

  function openLightbox(photoId) {
    const p = (state.photos || []).find(x => x.id === photoId);
    if (!p) return;
    lightboxId = photoId;
    const img = $('#lightboxImg');
    img.src = p.photoUrl;
    img.alt = ((fmtDay(p.date) || '모임') + ' 인증샷');
    $('#lightboxDate').textContent = fmtDay(p.date) || '';
    $('#lightboxDate').hidden = !fmtDay(p.date);
    openModal('lightbox');
  }

  async function deletePhoto() {
    if (!lightboxId) return;
    const p = (state.photos || []).find(x => x.id === lightboxId);
    if (!p) { closeModal('lightbox'); return; }
    const ok = await askConfirm('이 인증샷을 지울까요?\n지우면 되돌릴 수 없어요.', '네, 지울게요');
    if (!ok) return;
    state.photos = state.photos.filter(x => x.id !== lightboxId);
    saveState();
    lightboxId = null;
    closeModal('lightbox');
    renderAlbum();
    toast('인증샷을 지웠어요.');
    push('deletePhoto', { id: p.id });
  }

  /* ---------- 동작: 읽기 진도 ---------- */
  function setProgress(bookId, status, fromEl) {
    if (!me) { toast('먼저 이름을 적어 주세요.'); return; }
    const book = state.books.find(b => b.id === bookId);
    if (!book) return;

    const prevStatus = progressOf(bookId, me);
    const becomingDone = status === '다 읽었어요' && prevStatus !== '다 읽었어요';
    // 카드가 다시 그려지기 전에 표지 위치를 재 둔다 (책장으로 날아갈 출발점)
    const flyFrom = becomingDone ? rectOf(coverNear(fromEl)) : null;

    let row = state.progress.find(p => p.bookId === bookId && p.name === me);
    if (!row) { row = { bookId: bookId, name: me, status: status, updatedAt: new Date().toISOString() }; state.progress.push(row); }
    else { row.status = status; row.updatedAt = new Date().toISOString(); }

    book.status = status;
    book.updatedAt = new Date().toISOString();

    if (becomingDone) { pendingShelfId = bookId; shelfPopId = null; }
    saveState();
    renderBooks();

    push('setProgress', { bookId: bookId, name: me, status: status });
    push('updateBook', { id: bookId, fields: { status: status } });

    if (becomingDone) {
      flyToShelf(book, flyFrom);
    } else {
      toast(status === '다 읽었어요' ? '🎉 다 읽으셨네요! 수고하셨어요.' : '「' + book.title + '」 읽고 있어요로 표시했어요');
    }
  }

  /* ---------- 동작: 영상 올리기 (유튜브 링크 → 제목 자동) ---------- */
  let titleSeq = 0;
  let titleAfter = null;      // 제목을 받아 오는 중인 약속
  let pickedTitle = '';       // 지금 링크에서 받아 온 제목
  const titleCache = {};      // videoId → 제목 (한 번 받은 건 다시 안 물음)
  let editingVideoId = null;  // 링크를 고치는 중인 영상 (없으면 새로 올리기)

  /* 영상 올리기 창. videoId 를 주면 그 영상의 링크를 고치는 창으로 열립니다. */
  function openVideoForm(videoId) {
    const v = videoId ? state.videos.find(x => x && x.id === videoId) : null;
    editingVideoId = v ? v.id : null;

    const form = $('#videoForm');
    if (form) form.reset();
    $('#vPreview').hidden = true;
    $('#vPreview').innerHTML = '';
    $('#vPreviewTitle').hidden = true;
    $('#vPreviewTitle').textContent = '';
    $('#vPreviewTitle').dataset.state = '';
    pickedTitle = '';
    titleAfter = null;
    titleSeq += 1;

    const titleEl = $('#videoModalTitle');
    const submitEl = $('#videoSubmit');

    if (v) {
      if (titleEl) titleEl.textContent = '✏️ 영상 링크 수정';
      if (submitEl) submitEl.textContent = '고친 내용 저장';
      $('#vUrl').value = v.url || (v.videoId ? watchUrl(v.videoId) : '');
      $('#vPresenter').value = v.presenter || me || '';
      // 이미 아는 제목은 다시 물어보지 않는다 (그대로 저장하면 제목이 바뀌지 않게)
      const id = v.videoId || extractVideoId(v.url);
      if (id && v.title) titleCache[id] = v.title;
      updatePreview();
    } else {
      if (titleEl) titleEl.textContent = '📺 이번 주 영상 올리기';
      if (submitEl) submitEl.textContent = '올리기';
      $('#vPresenter').value = me || '';
    }
    openModal('videoModal');
  }

  /* 유튜브 oEmbed로 영상 제목을 가져온다. 안 되면 빈 값. */
  async function fetchVideoTitle(url, id) {
    const watch = watchUrl(id);
    const endpoints = [
      'https://noembed.com/embed?url=' + encodeURIComponent(watch),
      'https://www.youtube.com/oembed?url=' + encodeURIComponent(watch) + '&format=json'
    ];
    for (let i = 0; i < endpoints.length; i++) {
      try {
        const res = await fetch(endpoints[i], { cache: 'force-cache' });
        if (!res.ok) continue;
        const data = await res.json();
        const t = data && data.title ? String(data.title).trim() : '';
        if (t) return t;
      } catch (e) { /* CORS·오프라인 등 → 다음 방법 */ }
    }
    return '';
  }

  function updatePreview() {
    const url = $('#vUrl').value.trim();
    const id = extractVideoId(url);
    const box = $('#vPreview');
    const line = $('#vPreviewTitle');

    if (!id) {
      box.hidden = true;
      box.innerHTML = '';
      line.hidden = true;
      line.textContent = '';
      line.dataset.state = '';
      pickedTitle = '';
      titleAfter = null;
      titleSeq += 1;
      return;
    }

    box.hidden = false;
    box.innerHTML = '<img src="' + esc(thumbUrl(id)) + '" alt="영상 미리보기" />';
    line.hidden = false;

    if (titleCache[id]) {
      pickedTitle = titleCache[id];
      line.dataset.state = 'done';
      line.textContent = '「' + pickedTitle + '」';
      titleAfter = null;
      return;
    }

    pickedTitle = '';
    line.dataset.state = 'loading';
    line.textContent = '영상 제목을 가져오는 중…';
    const seq = ++titleSeq;
    titleAfter = fetchVideoTitle(url, id).then(title => {
      if (seq !== titleSeq) return title;
      if (title) {
        titleCache[id] = title;
        pickedTitle = title;
        line.dataset.state = 'done';
        line.textContent = '「' + title + '」';
      } else {
        line.dataset.state = 'fail';
        line.textContent = '제목을 찾지 못했어요. 「이번 주 모임 영상」으로 올라가요.';
      }
      return title;
    });
  }

  async function submitVideo(ev) {
    ev.preventDefault();
    const url = $('#vUrl').value.trim();
    const id = extractVideoId(url);
    if (!id) { toast('유튜브 주소를 다시 확인해 주세요. (youtu.be/… 또는 youtube.com/watch?v=…)'); $('#vUrl').focus(); return; }

    // 제목을 아직 받아 오는 중이면 잠깐(최대 5초) 기다렸다가 쓴다
    if (!pickedTitle && titleAfter) {
      try {
        await Promise.race([titleAfter, new Promise(done => setTimeout(done, 5000))]);
      } catch (e) { /* 그냥 기본 제목으로 */ }
    }

    const presenter = $('#vPresenter').value.trim() || me || '';

    // 링크 고치기 — 새 영상으로 갈아 끼우고 제목도 새로 가져온다
    if (editingVideoId) {
      const v = state.videos.find(x => x && x.id === editingVideoId);
      editingVideoId = null;
      if (!v) { closeModal('videoModal'); toast('고칠 영상을 찾지 못했어요.'); return; }
      const oldId = v.videoId || extractVideoId(v.url);
      v.url = url;
      v.videoId = id;
      v.title = pickedTitle || titleCache[id] || (id === oldId ? (v.title || '') : '') || '이번 주 모임 영상';
      v.presenter = presenter;
      v.updatedAt = new Date().toISOString();
      saveState();
      closeModal('videoModal');
      renderAll();
      if (!me && presenter) { me = presenter; lsSet(LS.me, me); renderMe(); }
      toast('✏️ 영상 링크를 고쳤어요.');
      push('updateVideo', { id: v.id, url: v.url, videoId: v.videoId, title: v.title, presenter: v.presenter });
      return;
    }

    const title = pickedTitle || titleCache[id] || '이번 주 모임 영상';

    const row = {
      id: newId('v'),
      week: todayStr(),
      title: title,
      url: url,
      videoId: id,
      presenter: presenter,
      questions: [],
      createdAt: new Date().toISOString()
    };
    state.videos.push(row);
    saveState();
    closeModal('videoModal');
    renderAll();
    window.scrollTo(0, 0);
    if (!me && presenter) { me = presenter; lsSet(LS.me, me); renderMe(); }
    toast('이번 주 영상을 올렸어요. 고맙습니다!');
    push('addVideo', row);
    openShareVideoModal(row);
  }

  let lastShareText = '';
  function buildShareText(v) {
    const who = v && v.presenter ? v.presenter + ' 님이 ' : '';
    const title = v && v.title ? v.title : '이번 주 모임 영상';
    return '🌸 삶에반한 언니야들\n' + who + '이번 주 영상을 올렸어요!\n\n📺 ' + title + '\n👉 https://337smile-tech.github.io/bookclub-unnies/';
  }

  function openShareVideoModal(v) {
    lastShareText = buildShareText(v);
    const box = $('#shareVideoText');
    if (box) box.textContent = lastShareText;
    const nativeBtn = $('#shareVideoNativeBtn');
    if (nativeBtn) nativeBtn.hidden = !navigator.share;
    openModal('shareVideoModal');
  }

  async function copyShareText() {
    if (!lastShareText) return;
    try {
      await navigator.clipboard.writeText(lastShareText);
      toast('📋 글이 복사됐어요! 단톡방에 붙여넣으세요.');
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = lastShareText;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      toast('📋 글이 복사됐어요! 단톡방에 붙여넣으세요.');
    }
  }

  /* ---------- 동작: 책 추가/수정 ---------- */
  let editingBookId = null;

  function openBookForm(bookId) {
    editingBookId = bookId || null;
    const form = $('#bookForm');
    form.reset();
    const del = $('#bookDeleteBtn');

    if (bookId) {
      const b = state.books.find(x => x.id === bookId);
      if (!b) return;
      $('#bookModalTitle').textContent = '✏️ 책 고치기';
      $('#bTitle').value = b.title || '';
      $('#bAuthor').value = b.author || '';
      $('#bCategory').value = b.category || '';
      $('#bStart').value = (b.startDate || '').slice(0, 10);
      $('#bEnd').value = (b.endDate || '').slice(0, 10);
      $('#bStatus').value = b.status || '시작 전';
      $('#bLink').value = b.link || '';
      const wk = splitWeeks(b.oneLiner);
      $('#bWeek1').value = wk.w1;
      $('#bWeek2').value = wk.w2;
      $('#bookSubmit').textContent = '고친 내용 저장';
      del.hidden = false;
    } else {
      $('#bookModalTitle').textContent = '📖 새 책 추가하기';
      const last = sortedBooks()[sortedBooks().length - 1];
      $('#bStatus').value = '시작 전';
      $('#bLink').value = '';
      $('#bWeek1').value = '';
      $('#bWeek2').value = '';
      if (last && last.endDate) {
        const s = new Date(parseDay(last.endDate).getTime() + DAY);
        const e = new Date(s.getTime() + 13 * DAY);
        $('#bStart').value = todayStr(s);
        $('#bEnd').value = todayStr(e);
      }
      $('#bookSubmit').textContent = '이 책 추가하기';
      del.hidden = true;
    }
    openModal('bookModal');
  }

  async function submitBook(ev) {
    ev.preventDefault();
    const title = $('#bTitle').value.trim();
    if (title.length < 1) { toast('책 제목을 적어 주세요.'); $('#bTitle').focus(); return; }
    const fields = {
      title: title,
      author: $('#bAuthor').value.trim(),
      category: $('#bCategory').value.trim(),
      startDate: $('#bStart').value,
      endDate: $('#bEnd').value,
      status: $('#bStatus').value,
      link: $('#bLink').value.trim()
    };
    const notes = joinWeeks($('#bWeek1').value, $('#bWeek2').value);

    if (editingBookId) {
      const b = state.books.find(x => x.id === editingBookId);
      if (!b) return;
      // 기록이 실제로 바뀌었을 때만 oneLiner를 보낸다 (다른 분 기록을 덮지 않게)
      if (notes !== joinWeeks(splitWeeks(b.oneLiner).w1, splitWeeks(b.oneLiner).w2)) {
        fields.oneLiner = notes;
        fields.oneLinerBy = notes ? (me || '언니') : '';
      }
      Object.assign(b, fields, { updatedAt: new Date().toISOString(), custom: true });
      saveState();
      closeModal('bookModal');
      renderBooks();
      renderOneLiners();
      toast('책 정보를 고쳤어요.');
      push('updateBook', { id: editingBookId, fields: fields });
    } else {
      const orders = state.books.map(x => Number(x.order) || 0);
      const row = {
        id: newId('b'),
        order: (orders.length ? Math.max.apply(null, orders) : 0) + 1,
        oneLiner: notes,
        oneLinerBy: notes ? (me || '언니') : '',
        cover: '',
        updatedAt: new Date().toISOString()
      };
      Object.assign(row, fields);
      state.books.push(row);
      saveState();
      closeModal('bookModal');
      renderBooks();
      toast('새 책을 추가했어요. 「' + row.title + '」');
      push('addBook', row);
    }
  }

  async function deleteBook() {
    if (!editingBookId) return;
    const b = state.books.find(x => x.id === editingBookId);
    if (!b) return;
    const ok = await askConfirm('「' + b.title + '」 책을 목록에서 지울까요?\n지우면 되돌릴 수 없어요.', '네, 지울게요');
    if (!ok) return;
    state.books = state.books.filter(x => x.id !== editingBookId);
    state.progress = state.progress.filter(p => p.bookId !== editingBookId);
    saveState();
    closeModal('bookModal');
    renderBooks();
    toast('책을 지웠어요.');
    push('updateBook', { id: b.id, fields: { deleted: true } });
  }

  /* ---------- 동작: 한 문장 ---------- */
  let lineBookId = null;
  let lineWeek = 1;

  function setLineWeek(n) {
    const b = state.books.find(x => x.id === lineBookId);
    lineWeek = n === 2 ? 2 : 1;
    $$('[data-line-week]').forEach(btn => {
      const on = Number(btn.dataset.lineWeek) === lineWeek;
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    const w = splitWeeks(b ? b.oneLiner : '');
    $('#lineText').value = lineWeek === 2 ? w.w2 : w.w1;
  }

  function openLineModal(bookId) {
    const b = state.books.find(x => x.id === bookId);
    if (!b) return;
    lineBookId = bookId;
    $('#lineBookTitle').textContent = '「' + b.title + '」';
    setLineWeek(weekOfToday(b));
    openModal('lineModal');
  }

  function saveLine() {
    const text = $('#lineText').value.trim();
    if (!text) { toast('한 문장을 적어 주세요.'); $('#lineText').focus(); return; }
    const b = state.books.find(x => x.id === lineBookId);
    if (!b) return;
    const w = splitWeeks(b.oneLiner);
    const merged = lineWeek === 2 ? joinWeeks(w.w1, text) : joinWeeks(text, w.w2);
    b.oneLiner = merged;
    b.oneLinerBy = me || '언니';
    b.updatedAt = new Date().toISOString();
    saveState();
    closeModal('lineModal');
    renderBooks();
    renderOneLiners();
    toast(lineWeek + '주차 ' + (text.includes('\n') ? '모임 기록을' : '한 문장을') + ' 남겼어요.');
    push('updateBook', { id: b.id, fields: { oneLiner: merged, oneLinerBy: b.oneLinerBy } });
  }

  /* ---------- 설정 ---------- */
  function openSettings() {
    $('#sApi').value = apiUrl || DEFAULT_API_URL;
    $('#sCode').value = clubCode;
    $('#sName').value = me;
    openModal('settingsModal');
  }

  async function saveSettings() {
    const typed = $('#sApi').value.trim();
    /* 비워 두면 미리 넣어 둔 모임 주소로 연결합니다 (예전에 빈 값으로 저장된 기기도 마찬가지) */
    apiUrl = typed || (wantsDemoMode() ? '' : DEFAULT_API_URL);
    clubCode = $('#sCode').value.trim();
    const nm = $('#sName').value.trim();
    if (nm && nm !== me) { me = nm; lsSet(LS.me, me); }
    lsSet(LS.api, apiUrl);
    lsSet(LS.code, clubCode);
    closeModal('settingsModal');
    renderAll();
    if (apiUrl) {
      toast('연결을 확인할게요…');
      await pullRemote(false);
      if (syncState === 'online') toast('구글 시트와 연결됐어요. 이제 언니들과 함께 저장돼요!');
    } else {
      setSync('demo');
      toast('데모 모드예요. 이 폰에만 저장돼요.');
    }
  }

  async function resetLocal() {
    const ok = await askConfirm('이 폰에 저장된 생각·진도·책 기록을 모두 지울까요?\n(구글 시트에 저장된 기록은 지워지지 않아요.)', '네, 지울게요');
    if (!ok) return;
    try {
      [LS.state, LS.pending].forEach(k => localStorage.removeItem(k));
    } catch (e) {}
    state = JSON.parse(JSON.stringify(SEED_STATE));
    pending = [];
    lsSet(LS.seed, String(SEED_VERSION));
    lsSet(LS.videoSeed, String(VIDEO_SEED_VERSION));
    saveState();
    savePending();
    closeModal('settingsModal');
    renderAll();
    toast('이 폰의 기록을 처음 상태로 되돌렸어요.');
  }

  /* 도서 목록만 처음 값(2027년 26권 교차 순서)으로 — 진도·한 문장은 보존 */
  async function refreshSeedBooks() {
    const ok = await askConfirm('도서 목록을 기본값(2027년 26권 순서)으로 되돌릴까요?\n읽은 진도와 한 문장, 내가 추가한 책은 그대로 남아요.', '네, 되돌릴게요');
    if (!ok) return;
    const touched = applySeedBooks(state.books, { force: true });
    lsSet(LS.seed, String(SEED_VERSION));
    saveState();
    closeModal('settingsModal');
    renderAll();
    toast(touched.length ? '도서 목록을 기본값으로 새로고침했어요.' : '이미 기본 목록이에요.');
    touched.forEach(b => push('updateBook', {
      id: b.id,
      fields: { order: b.order, startDate: b.startDate, endDate: b.endDate, title: b.title }
    }));
  }

  /* ---------- 이름 문 ---------- */
  function openGate() {
    $('#gateName').value = me || '';
    $('#nameGate').hidden = false;
    setTimeout(() => { const el = $('#gateName'); if (el && window.innerWidth > 700) el.focus(); }, 80);
  }

  function submitGate() {
    const v = $('#gateName').value.trim();
    if (!v) { toast('이름이나 별명을 적어 주세요.'); $('#gateName').focus(); return; }
    me = v;
    lsSet(LS.me, me);
    $('#nameGate').hidden = true;
    renderAll();
    toast(me + ' 님, 반가워요! 🌸');
  }

  /* ---------- 탭 ---------- */
  function switchTab(name) {
    $$('.tab-btn').forEach(b => {
      const on = b.dataset.tab === name;
      b.classList.toggle('is-active', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    $$('.panel').forEach(p => { p.hidden = p.dataset.panel !== name; });
    window.scrollTo(0, 0);
  }

  /* ---------- 글씨 크기 ---------- */
  function applyFont(large) {
    document.documentElement.dataset.font = large ? 'large' : 'normal';
    const btn = $('#fontToggle');
    btn.setAttribute('aria-pressed', large ? 'true' : 'false');
    btn.textContent = large ? '가− 원래 크기' : '가+ 크게 보기';
    lsSet(LS.font, large ? 'large' : 'normal');
  }

  /* ---------- 시작 ---------- */
  function bind() {
    $$('.tab-btn').forEach(b => b.addEventListener('click', () => switchTab(b.dataset.tab)));

    $('#fontToggle').addEventListener('click', () => {
      applyFont(document.documentElement.dataset.font !== 'large');
    });

    $('#meBtn').addEventListener('click', openSettings);
    $('#settingsBtn').addEventListener('click', openSettings);
    $('#settingsSave').addEventListener('click', saveSettings);
    $('#resetLocal').addEventListener('click', resetLocal);
    $('#refreshSeed').addEventListener('click', refreshSeedBooks);

    $('#gateGo').addEventListener('click', submitGate);
    $('#gateName').addEventListener('keydown', e => { if (e.key === 'Enter') submitGate(); });

    $('#openVideoForm').addEventListener('click', () => openVideoForm(null));
    $('#openPhotoForm').addEventListener('click', openPhotoForm);
    $('#photoFile').addEventListener('change', onPhotoPicked);
    const quickInput = $('#quickPhotoFile');
    if (quickInput) quickInput.addEventListener('change', onQuickPhotoPicked);
    $('#photoForm').addEventListener('submit', submitPhoto);
    $('#lightboxDelete').addEventListener('click', deletePhoto);
    $('#reorderToggle').addEventListener('click', () => setReorderMode(!reorderMode));
    $('#openBookForm').addEventListener('click', () => openBookForm(null));
    $('#videoForm').addEventListener('submit', submitVideo);
    $('#bookForm').addEventListener('submit', submitBook);
    $('#bookDeleteBtn').addEventListener('click', deleteBook);
    $('#lineSave').addEventListener('click', saveLine);
    $$('[data-line-week]').forEach(btn => {
      btn.addEventListener('click', () => setLineWeek(Number(btn.dataset.lineWeek)));
    });

    // 링크를 붙여넣으면 잠깐 기다렸다가 제목을 가져온다 (붙여넣기 직후 중복 요청 막기)
    let previewTimer = null;
    const schedulePreview = () => {
      clearTimeout(previewTimer);
      previewTimer = setTimeout(updatePreview, 300);
    };
    $('#vUrl').addEventListener('input', schedulePreview);
    $('#vUrl').addEventListener('paste', schedulePreview);
    $('#vUrl').addEventListener('blur', updatePreview);

    // Zoom 링크 수정
    $('#zoomEditBtn').addEventListener('click', openZoomForm);
    $('#zoomForm').addEventListener('submit', e => {
      e.preventDefault();
      const url = $('#zUrl').value.trim();
      const meetingId = $('#zMeetingId').value.trim();
      const updatedBy = $('#zUpdatedBy').value.trim() || me || '';
      if (!url) { toast('Zoom 링크를 입력해 주세요.'); return; }
      zoomInfo = { url, meetingId, updatedBy, updatedAt: new Date().toISOString() };
      lsSet(LS.zoom, JSON.stringify(zoomInfo));
      renderZoomCard();
      closeModal('zoomModal');
      toast('Zoom 링크를 저장했어요.');
      push('setZoom', zoomInfo);
    });

    // 영상 카드·지난 이야기의 「✏️ 링크 수정」
    document.addEventListener('click', e => {
      const hit = e.target && e.target.closest ? e.target.closest('[data-edit-video]') : null;
      if (!hit) return;
      e.preventDefault();
      openVideoForm(hit.dataset.editVideo);
    });

    $('#confirmYes').addEventListener('click', () => answerConfirm(true));
    $('#confirmNo').addEventListener('click', () => answerConfirm(false));

    $('#shareVideoCopyBtn').addEventListener('click', copyShareText);
    $('#shareVideoNativeBtn').addEventListener('click', async () => {
      if (!navigator.share) { copyShareText(); return; }
      try {
        await navigator.share({ title: '삶에반한 언니야들', text: lastShareText });
        closeModal('shareVideoModal');
      } catch (e) {
        if (e && e.name !== 'AbortError') copyShareText();
      }
    });

    $$('[data-close]').forEach(btn => {
      btn.addEventListener('click', () => closeModal(btn.dataset.close));
    });

    $$('.modal').forEach(m => {
      m.addEventListener('click', e => { if (e.target === m) closeModal(m.id); });
    });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        const open = $('.modal:not([hidden])');
        if (open) {
          if (open.id === 'confirmModal') answerConfirm(false);
          else closeModal(open.id);
        }
      }
    });

    window.addEventListener('online', () => { if (apiUrl) { toast('인터넷이 다시 연결됐어요. 저장할게요.'); flushPending(false); } });
  }

  function init() {
    // 글씨 크기
    applyFont(lsGet(LS.font) === 'large');

    // 저장된 상태
    if (!readJSON(LS.state, null) || seedMigrated) saveState();

    bind();
    setupMic(document);
    renderAll();

    if (apiUrl) {
      setSync('loading');
      pullRemote(false);
    } else {
      setSync('demo');
    }

    // 서비스 워커 (오프라인에서도 열리게)
    if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  // 테스트용 (브라우저 검증에서 상태를 들여다보기 위함)
  window.__unnies = {
    get state() { return state; },
    get me() { return me; },
    get pickedTitle() { return pickedTitle; },
    get reorderMode() { return reorderMode; },
    get seedVersion() { return SEED_VERSION; },
    get apiUrl() { return apiUrl; },
    get defaultApiUrl() { return DEFAULT_API_URL; },
    get photos() { return state.photos || []; },
    get lastPhoto() { return lastPhotoInfo; },
    get editingVideoId() { return editingVideoId; },
    linkOf, coverOf, setProgress, switchTab, applyFont, moveBook, setReorderMode, openVideoForm,
    renderShelf, myDoneBooks, focusBook, refreshSeedBooks,
    renderAlbum, compressPhoto, openLightbox, openPhotoForm, deletePhoto, sortedPhotos, startQuickPhoto
  };
})();
