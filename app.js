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
    pending: 'unnies_pending_v1'
  };

  const DAY = 24 * 60 * 60 * 1000;

  /* ---------- 초기 데이터 (2027년 확정 26권 + 지금 읽는 책) ---------- */
  const SEED_BOOKS = [
    { id: 'b00', order: 0, title: '불변의 법칙', author: '모건 하우절', category: '경제/경영', startDate: '2026-11-21', endDate: '2026-12-04', status: '읽고 있어요', oneLiner: '', oneLinerBy: '' },
    { id: 'b01', order: 1, title: '시추에이티드', author: '앤절라 더크워스', category: '자기 계발', startDate: '2027-01-01', endDate: '2027-01-14', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b02', order: 2, title: '머니 트렌드 2027', author: '정태익 외', category: '경제/경영', startDate: '2027-01-15', endDate: '2027-01-28', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b03', order: 3, title: '나의 첫 번째 부동산 교과서', author: '송희구', category: '경제/경영', startDate: '2027-01-29', endDate: '2027-02-11', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b04', order: 4, title: '따라 하면 무조건 돈 버는 실전 부동산 경매: 수익실현편', author: '유근용', category: '경제/경영', startDate: '2027-02-12', endDate: '2027-02-25', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b05', order: 5, title: '이 ETF는 꼭 사십시오!', author: '김범곤', category: '경제/경영', startDate: '2027-02-26', endDate: '2027-03-11', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b06', order: 6, title: '트라이브즈', author: '세스 고딘', category: '경제/경영', startDate: '2027-03-12', endDate: '2027-03-25', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b07', order: 7, title: '시대예보: 경량문명의 탄생', author: '송길영', category: '경제/경영', startDate: '2027-03-26', endDate: '2027-04-08', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b08', order: 8, title: '일의 감각', author: '조수용', category: '경제/경영', startDate: '2027-04-09', endDate: '2027-04-22', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b09', order: 9, title: '마케팅 천재의 돈 버는 공식', author: '장문정', category: '경제/경영', startDate: '2027-04-23', endDate: '2027-05-06', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b10', order: 10, title: '이름값 경제학', author: '조연심', category: '경제/경영', startDate: '2027-05-07', endDate: '2027-05-20', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b11', order: 11, title: '자율주행경영', author: '신규섭', category: '경제/경영', startDate: '2027-05-21', endDate: '2027-06-03', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b12', order: 12, title: 'AI 에이전트, 우리는 이렇게 씁니다', author: '서재오, 전용원', category: '경제/경영', startDate: '2027-06-04', endDate: '2027-06-17', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b13', order: 13, title: 'AI가 추천하는 브랜드의 비밀', author: '최재용 외', category: '경제/경영', startDate: '2027-06-18', endDate: '2027-07-01', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b14', order: 14, title: '서늘한 대화', author: '정재승', category: '인문교양', startDate: '2027-07-02', endDate: '2027-07-15', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b15', order: 15, title: '김경일의 마음 트래킹', author: '김경일', category: '인문교양', startDate: '2027-07-16', endDate: '2027-07-29', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b16', order: 16, title: '주의를 기울이는 법', author: '롭 워커', category: '인문교양', startDate: '2027-07-30', endDate: '2027-08-12', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b17', order: 17, title: '사고의 품격', author: '투리 문테', category: '인문교양', startDate: '2027-08-13', endDate: '2027-08-26', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b18', order: 18, title: '색조로 읽는 마음', author: '정난희', category: '인문교양', startDate: '2027-08-27', endDate: '2027-09-09', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b19', order: 19, title: '어디에도 속하지 않을 권리', author: '최재목', category: '인문교양', startDate: '2027-09-10', endDate: '2027-09-23', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b20', order: 20, title: '옥스브리지의 철학 수업', author: '고요엘', category: '인문교양', startDate: '2027-09-24', endDate: '2027-10-07', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b21', order: 21, title: '마음의 어휘력', author: '조아란 외', category: '인문교양', startDate: '2027-10-08', endDate: '2027-10-21', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b22', order: 22, title: '유혹하는 글쓰기', author: '스티븐 킹', category: '인문교양', startDate: '2027-10-22', endDate: '2027-11-04', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b23', order: 23, title: '뇌는 어떻게 의지를 만드는가', author: '가브리엘라 스반베리', category: '자기 계발', startDate: '2027-11-05', endDate: '2027-11-18', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b24', order: 24, title: '나를 지키는 뇌과학', author: '여르미', category: '자기 계발', startDate: '2027-11-19', endDate: '2027-12-02', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b25', order: 25, title: '나뭇잎 프레디 이야기', author: '레오 버스카글리아 · 엄유진', category: '인문교양', startDate: '2027-12-03', endDate: '2027-12-16', status: '시작 전', oneLiner: '', oneLinerBy: '' },
    { id: 'b26', order: 26, title: '다정함이 살아남는다', author: '브라이언 헤어, 버네사 우즈', category: '인문교양', startDate: '2027-12-17', endDate: '2027-12-30', status: '시작 전', oneLiner: '', oneLinerBy: '' }
  ];

  const SEED_VIDEO = {
    id: 'v_sample_01',
    week: '2026-11-28',
    title: '인생의 중요한 갈림길에서 후회 없는 선택을 내리는 심리학적 방법 | 이동귀 교수 | 세바시 인생질문 346회',
    url: 'https://www.youtube.com/watch?v=qaSbN4QWcZY',
    videoId: 'qaSbN4QWcZY',
    presenter: 'Star',
    questions: [
      '이 영상에서 가장 마음에 남은 한 문장은 무엇인가요?',
      '내 인생의 갈림길에서, 그때의 선택을 지금은 어떻게 이해하시나요?'
    ],
    createdAt: '2026-11-28T05:45:00+09:00'
  };

  const SEED_STATE = {
    books: SEED_BOOKS.map(b => ({ ...b, updatedAt: '2026-11-28T05:45:00+09:00' })),
    videos: [SEED_VIDEO],
    comments: [
      {
        id: 'c_sample_01',
        videoId: 'v_sample_01',
        name: 'Star',
        text: '저는 "결정을 미루는 동안 나에 대한 신뢰가 조금씩 줄어든다"는 말이 오래 남았어요. 51 대 49에서 멈추지 말고, 고른 쪽을 100으로 만들어 가는 게 중요하다는 것도요.',
        createdAt: '2026-11-28T06:20:00+09:00',
        likes: ['순희']
      }
    ],
    progress: [{ bookId: 'b00', name: 'Star', status: '읽고 있어요', updatedAt: '2026-11-28T05:45:00+09:00' }]
  };

  /* ---------- 상태 ---------- */
  let state = loadState();
  let me = lsGet(LS.me) || '';
  let apiUrl = (lsGet(LS.api) || '').trim();
  let clubCode = lsGet(LS.code) || '';
  let pending = readJSON(LS.pending, []);
  let syncState = 'demo'; // demo | online | error | loading

  /* ---------- 작은 도우미 ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function readJSON(k, fallback) {
    try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? fallback : v; } catch (e) { return fallback; }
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
    const m = String(s).match(/(\d{4})-(\d{2})-(\d{2})/);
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
  function loadState() {
    const saved = readJSON(LS.state, null);
    if (!saved || !Array.isArray(saved.books) || !saved.books.length) {
      return JSON.parse(JSON.stringify(SEED_STATE));
    }
    return {
      books: saved.books || [],
      videos: saved.videos || [],
      comments: saved.comments || [],
      progress: saved.progress || []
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
      if (Array.isArray(data.books) && data.books.length) state.books = data.books;
      if (Array.isArray(data.videos) && data.videos.length) state.videos = data.videos;
      if (Array.isArray(data.comments)) state.comments = data.comments;
      if (Array.isArray(data.progress)) state.progress = data.progress;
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

  /* ---------- 화면 그리기 ---------- */
  function renderAll() {
    renderVideo();
    renderComments();
    renderBooks();
    renderArchive();
    renderOneLiners();
    renderMe();
  }

  function renderMe() {
    $('#meName').textContent = me || '이름';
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

    const qs = Array.isArray(v.questions) ? v.questions.filter(Boolean)
      : String(v.questions || '').split('\n').map(s => s.trim()).filter(Boolean);

    card.innerHTML =
      '<span class="video-label">이번 주 세바시 영상</span>' +
      '<h1 class="video-title">' + esc(v.title || '제목 없는 영상') + '</h1>' +
      '<p class="video-meta">' + (v.presenter ? esc(v.presenter) + ' 님이 올림' : '') +
        (v.week ? ' · ' + fmtDay(v.week) : '') + '</p>' +
      '<button class="thumb-wrap" type="button" id="thumbBtn" aria-label="영상 재생">' +
        '<img src="' + esc(thumbUrl(v.videoId || extractVideoId(v.url))) + '" alt="영상 미리보기" loading="lazy" />' +
        '<span class="thumb-play" aria-hidden="true">▶</span>' +
      '</button>' +
      '<div class="video-actions">' +
        '<a class="btn btn-primary btn-lg" href="' + esc(v.videoId ? watchUrl(v.videoId) : v.url) + '" target="_blank" rel="noopener">▶ 유튜브에서 보기</a>' +
        '<button class="btn btn-ghost btn-lg" type="button" id="playInline">여기서 보기</button>' +
      '</div>' +
      (qs.length
        ? '<div class="questions"><h3>함께 나눌 하브루타 질문</h3>' +
          qs.map((q, i) => '<div class="question-item"><span class="num">' + (i + 1) + '</span><span>' + esc(q) + '</span></div>').join('') +
          '</div>'
        : '');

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

    const help = $('#thoughtHelp');
    if (help) help.innerHTML = '이번 주 영상 <b>' + esc(shortTitle(v.title)) + '</b>를 보고 든 생각을 적어 주세요.';
  }

  function shortTitle(t) {
    const s = String(t || '');
    return s.length > 22 ? s.slice(0, 22) + '…' : s;
  }

  function currentVideoId() {
    const v = pickLatestVideo(state.videos);
    return v ? v.id : '';
  }

  function renderComments() {
    const list = $('#commentList');
    const vid = currentVideoId();
    const rows = state.comments
      .filter(c => c.videoId === vid)
      .sort((a, b) => timeOf(b.createdAt) - timeOf(a.createdAt));

    $('#commentCount').textContent = String(rows.length);

    if (!rows.length) {
      list.innerHTML = '<div class="empty">아직 남긴 생각이 없어요.<br />첫 번째 생각을 남겨 보실래요?</div>';
      return;
    }

    list.innerHTML = rows.map(c => {
      const likes = Array.isArray(c.likes) ? c.likes : String(c.likes || '').split(',').map(s => s.trim()).filter(Boolean);
      const liked = me && likes.indexOf(me) >= 0;
      return '<article class="comment" data-id="' + esc(c.id) + '">' +
        '<div class="comment-head"><span class="comment-name">' + esc(c.name || '이름 없음') + '</span>' +
        '<span class="comment-time">' + esc(relTime(c.createdAt)) + '</span></div>' +
        '<p class="comment-text">' + esc(c.text) + '</p>' +
        '<button class="like-btn ' + (liked ? 'is-liked' : '') + '" type="button" data-like="' + esc(c.id) + '" ' +
          'aria-pressed="' + (liked ? 'true' : 'false') + '">' +
          (liked ? '❤️ 공감했어요' : '🤍 공감해요') +
          (likes.length ? ' <b>' + likes.length + '</b>' : '') +
        '</button></article>';
    }).join('');

    $$('[data-like]', list).forEach(btn => {
      btn.addEventListener('click', () => toggleLike(btn.dataset.like));
    });
  }

  function renderBooks() {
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
        '<h2 class="cb-title">' + esc(book.title) + '</h2>' +
        '<p class="cb-author">' + esc(book.author || '지은이 미정') + (book.category ? ' · ' + esc(book.category) : '') + '</p>' +
        '<span class="cb-period">' + fmtRange(book.startDate, book.endDate) + (dText ? ' · ' + dText : '') + '</span>' +
        (book.oneLiner
          ? '<div class="cb-line">“' + esc(book.oneLiner) + '”<br /><b>' + esc(book.oneLinerBy || '') + ' 님의 한 문장</b></div>'
          : '') +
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

    // 나머지 책 목록
    const rest = sortedBooks().filter(b => !book || b.id !== book.id);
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
          '<span class="book-num">' + (Number(b.order) || '·') + '</span>' +
          '<span class="book-headline"><span class="book-title">' + esc(b.title) + '</span>' +
            '<span class="book-sub">' + esc(b.author || '') + '</span></span>' +
          '<span class="status-dot ' + statusClass(b.status) + '">' + esc(b.status || '시작 전') + '</span>' +
        '</button>' +
        '<div class="book-body" hidden>' +
          '<p class="book-period-line">' + fmtRange(b.startDate, b.endDate) + (b.category ? ' · ' + esc(b.category) : '') + '</p>' +
          (b.oneLiner ? '<div class="cb-line">“' + esc(b.oneLiner) + '”<br /><b>' + esc(b.oneLinerBy || '') + ' 님</b></div>' : '') +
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

  function bindBookActions(scope) {
    $$('[data-progress]', scope).forEach(btn => {
      btn.addEventListener('click', () => setProgress(btn.dataset.progress, btn.dataset.status));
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
      const cs = state.comments.filter(c => c.videoId === v.id)
        .sort((a, b) => timeOf(a.createdAt) - timeOf(b.createdAt));
      const qs = Array.isArray(v.questions) ? v.questions.filter(Boolean)
        : String(v.questions || '').split('\n').map(s => s.trim()).filter(Boolean);
      const vid = v.videoId || extractVideoId(v.url);
      return '<details class="archive-item">' +
        '<summary>' +
          '<span class="archive-week">' + esc(fmtDay(v.week || v.createdAt)) + '</span>' +
          '<span class="archive-title">' + esc(v.title || '제목 없는 영상') + '</span>' +
          '<span class="archive-sub">' + (v.presenter ? esc(v.presenter) + ' 님 · ' : '') + '생각 ' + cs.length + '개</span>' +
        '</summary>' +
        '<div class="archive-body">' +
          (qs.length ? '<div class="questions" style="margin-top:12px">' +
            qs.map((q, i) => '<div class="question-item"><span class="num">' + (i + 1) + '</span><span>' + esc(q) + '</span></div>').join('') +
            '</div>' : '') +
          (vid ? '<a class="btn btn-ghost btn-md btn-block" style="margin-top:10px" href="' + esc(watchUrl(vid)) + '" target="_blank" rel="noopener">▶ 그때 영상 다시 보기</a>' : '') +
          (cs.length
            ? '<div class="comment-list" style="margin-top:12px">' + cs.map(c =>
                '<article class="comment"><div class="comment-head"><span class="comment-name">' + esc(c.name) + '</span>' +
                '<span class="comment-time">' + esc(relTime(c.createdAt)) + '</span></div>' +
                '<p class="comment-text">' + esc(c.text) + '</p></article>').join('') + '</div>'
            : '<p class="book-period-line">이 주에 남긴 생각은 아직 없어요.</p>') +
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
      '<div class="ol-text">“' + esc(b.oneLiner) + '”</div>' +
      '<div class="ol-by">' + esc(b.oneLinerBy || '') + ' 님</div></div>').join('');
  }

  /* ---------- 동작: 생각 남기기 ---------- */
  async function saveThought() {
    const ta = $('#thoughtText');
    const text = ta.value.trim();
    if (!me) { toast('먼저 이름을 적어 주세요.'); return; }
    if (text.length < 2) { toast('한두 글자보다는 조금 더 적어 주세요.'); ta.focus(); return; }
    const vid = currentVideoId();
    if (!vid) { toast('이번 주 영상이 아직 없어요. 영상을 먼저 올려 주세요.'); return; }

    const row = {
      id: newId('c'),
      videoId: vid,
      name: me,
      text: text,
      createdAt: new Date().toISOString(),
      likes: []
    };
    state.comments.push(row);
    saveState();
    ta.value = '';
    renderComments();
    document.getElementById('commentList').scrollIntoView({ block: 'center' });
    toast('생각을 남겼어요. 고맙습니다!');
    push('addComment', row);
  }

  /* ---------- 동작: 공감 ---------- */
  function toggleLike(commentId) {
    if (!me) { toast('먼저 이름을 적어 주세요.'); return; }
    const c = state.comments.find(x => x.id === commentId);
    if (!c) return;
    const likes = Array.isArray(c.likes) ? c.likes.slice() : String(c.likes || '').split(',').map(s => s.trim()).filter(Boolean);
    const i = likes.indexOf(me);
    const liked = i < 0;
    if (liked) likes.push(me); else likes.splice(i, 1);
    c.likes = likes;
    saveState();
    renderComments();
    toast(liked ? '❤️ 공감을 남겼어요' : '공감을 취소했어요');
    push('toggleLike', { commentId: commentId, name: me, liked: liked });
  }

  /* ---------- 동작: 읽기 진도 ---------- */
  function setProgress(bookId, status) {
    if (!me) { toast('먼저 이름을 적어 주세요.'); return; }
    const book = state.books.find(b => b.id === bookId);
    if (!book) return;

    let row = state.progress.find(p => p.bookId === bookId && p.name === me);
    if (!row) { row = { bookId: bookId, name: me, status: status, updatedAt: new Date().toISOString() }; state.progress.push(row); }
    else { row.status = status; row.updatedAt = new Date().toISOString(); }

    book.status = status;
    book.updatedAt = new Date().toISOString();
    saveState();
    renderBooks();
    toast(status === '다 읽었어요' ? '🎉 다 읽으셨네요! 수고하셨어요.' : '「' + book.title + '」 읽고 있어요로 표시했어요');
    push('setProgress', { bookId: bookId, name: me, status: status });
    push('updateBook', { id: bookId, fields: { status: status } });
  }

  /* ---------- 동작: 영상 올리기 ---------- */
  function openVideoForm() {
    $('#videoForm').reset();
    $('#vPreview').hidden = true;
    const v = pickLatestVideo(state.videos);
    $('#vPresenter').value = me || '';
    if (v && v.presenter) $('#vPresenter').value = me || v.presenter;
    openModal('videoModal');
  }

  function updatePreview() {
    const id = extractVideoId($('#vUrl').value);
    const box = $('#vPreview');
    if (!id) { box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    box.innerHTML = '<img src="' + esc(thumbUrl(id)) + '" alt="영상 미리보기" />';
  }

  async function submitVideo(ev) {
    ev.preventDefault();
    const url = $('#vUrl').value.trim();
    const id = extractVideoId(url);
    if (!id) { toast('유튜브 주소를 다시 확인해 주세요. (youtu.be/… 또는 youtube.com/watch?v=…)'); $('#vUrl').focus(); return; }
    const title = $('#vTitle').value.trim() || '이번 주 세바시 영상';
    const presenter = $('#vPresenter').value.trim() || me || '';
    const qs = [$('#vQ1').value.trim(), $('#vQ2').value.trim()].filter(Boolean);

    const row = {
      id: newId('v'),
      week: todayStr(),
      title: title,
      url: url,
      videoId: id,
      presenter: presenter,
      questions: qs.length ? qs : ['이 영상을 보고 든 생각을 나눠 주세요.'],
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
      $('#bookSubmit').textContent = '고친 내용 저장';
      del.hidden = false;
    } else {
      $('#bookModalTitle').textContent = '📖 새 책 추가하기';
      const last = sortedBooks()[sortedBooks().length - 1];
      $('#bStatus').value = '시작 전';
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
      status: $('#bStatus').value
    };

    if (editingBookId) {
      const b = state.books.find(x => x.id === editingBookId);
      if (!b) return;
      Object.assign(b, fields, { updatedAt: new Date().toISOString() });
      saveState();
      closeModal('bookModal');
      renderBooks();
      toast('책 정보를 고쳤어요.');
      push('updateBook', { id: editingBookId, fields: fields });
    } else {
      const orders = state.books.map(x => Number(x.order) || 0);
      const row = {
        id: newId('b'),
        order: (orders.length ? Math.max.apply(null, orders) : 0) + 1,
        oneLiner: '',
        oneLinerBy: '',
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

  function openLineModal(bookId) {
    const b = state.books.find(x => x.id === bookId);
    if (!b) return;
    lineBookId = bookId;
    $('#lineBookTitle').textContent = '「' + b.title + '」';
    $('#lineText').value = b.oneLiner || '';
    openModal('lineModal');
  }

  function saveLine() {
    const text = $('#lineText').value.trim();
    if (!text) { toast('한 문장을 적어 주세요.'); $('#lineText').focus(); return; }
    const b = state.books.find(x => x.id === lineBookId);
    if (!b) return;
    b.oneLiner = text;
    b.oneLinerBy = me || '언니';
    b.updatedAt = new Date().toISOString();
    saveState();
    closeModal('lineModal');
    renderBooks();
    renderOneLiners();
    toast('한 문장을 남겼어요.');
    push('updateBook', { id: b.id, fields: { oneLiner: text, oneLinerBy: b.oneLinerBy } });
  }

  /* ---------- 설정 ---------- */
  function openSettings() {
    $('#sApi').value = apiUrl;
    $('#sCode').value = clubCode;
    $('#sName').value = me;
    openModal('settingsModal');
  }

  async function saveSettings() {
    apiUrl = $('#sApi').value.trim();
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
    saveState();
    savePending();
    closeModal('settingsModal');
    renderAll();
    toast('이 폰의 기록을 처음 상태로 되돌렸어요.');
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

    $('#gateGo').addEventListener('click', submitGate);
    $('#gateName').addEventListener('keydown', e => { if (e.key === 'Enter') submitGate(); });

    $('#thoughtSave').addEventListener('click', saveThought);
    $('#openVideoForm').addEventListener('click', openVideoForm);
    $('#openBookForm').addEventListener('click', () => openBookForm(null));
    $('#videoForm').addEventListener('submit', submitVideo);
    $('#bookForm').addEventListener('submit', submitBook);
    $('#bookDeleteBtn').addEventListener('click', deleteBook);
    $('#lineSave').addEventListener('click', saveLine);
    $('#vUrl').addEventListener('input', updatePreview);
    $('#vUrl').addEventListener('change', updatePreview);

    $('#confirmYes').addEventListener('click', () => answerConfirm(true));
    $('#confirmNo').addEventListener('click', () => answerConfirm(false));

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
    if (!readJSON(LS.state, null)) saveState();

    bind();
    setupMic(document);
    renderAll();

    if (!me) openGate();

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
    setProgress, toggleLike, saveThought, switchTab, applyFont
  };
})();
