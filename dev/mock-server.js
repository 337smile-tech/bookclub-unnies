#!/usr/bin/env node
/**
 * 로컬 확인용 임시 서버 (개발/테스트 전용)
 * - bookclub-unnies 폴더를 그대로 웹으로 열어 줍니다.
 * - /exec 주소는 apps-script/Code.gs 와 같은 약속(JSON)으로 동작합니다.
 *
 *   node dev/mock-server.js 8080
 *   → http://localhost:8080/index.html
 *   → 연결 설정에 http://localhost:8080/exec 를 넣으면 '구글 시트 연결' 모드도 시험할 수 있어요.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.argv[2] || 8080);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

// 시트 대신 메모리에 담아 두는 저장소
const db = {
  videos: [
    {
      id: 'v_sample_01',
      week: '2026-11-28',
      title: '영어를 들으면 웃기만 했던 공무원이 글로벌 캠퍼스의 대표가 된 비결 | 변주영 인천글로벌캠퍼스운영재단 대표이사 | 연결 끈기 가능성 | 세바시 2165회',
      url: 'https://youtu.be/eQj7ClzdQA0?si=PvCOu0r-wfTUBfEA',
      videoId: 'eQj7ClzdQA0',
      presenter: 'Star',
      questions: ['이 영상에서 가장 마음에 남은 한 문장은 무엇인가요?', '내 인생의 갈림길에서, 그때의 선택을 지금은 어떻게 이해하시나요?'],
      createdAt: '2026-11-28T05:45:00+09:00'
    },
    {
      id: 'v_sample_00',
      week: '2026-11-21',
      title: '돈의 심리학 — 부는 어떻게 만들어지는가 | 세바시 인생질문',
      url: 'https://www.youtube.com/watch?v=M7lc1UVf-VE',
      videoId: 'M7lc1UVf-VE',
      presenter: '순희',
      questions: ['돈을 대하는 나만의 규칙이 있다면?'],
      createdAt: '2026-11-21T05:45:00+09:00'
    }
  ],
  comments: [
    { id: 'c_sample_01', videoId: 'v_sample_01', name: 'Star', text: '저는 "결정을 미루는 동안 나에 대한 신뢰가 조금씩 줄어든다"는 말이 오래 남았어요.', createdAt: '2026-11-28T06:20:00+09:00', likes: ['순희'] },
    { id: 'c_sample_02', videoId: 'v_sample_01', name: '순희', text: '51 대 49에서 멈추지 말고, 고른 쪽을 100으로 만들어 가는 게 중요하다는 말이 좋았습니다.', createdAt: '2026-11-28T06:35:00+09:00', likes: [] }
  ],
  books: [],
  progress: [{ bookId: 'b00', name: 'Star', status: '읽고 있어요', updatedAt: '2026-11-28T05:45:00+09:00' }],
  photos: []
};

// 기본 책 목록은 앱의 초기 데이터와 같게 맞춰 둡니다.
const seedBooks = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
const m = seedBooks.match(/const SEED_BOOKS = (\[[\s\S]*?\]);/);
if (m) {
  try {
    // app.js의 SEED_BOOKS는 따옴표 없는 키를 쓰므로 코드로 읽어 온다 (개발용 파일)
    db.books = (new Function('return ' + m[1]))().map(b => Object.assign({ updatedAt: '2026-11-28T05:45:00+09:00' }, b));
  } catch (e) {
    console.error('SEED_BOOKS 읽기 실패', e.message);
  }
}

function json(res, obj, code = 200) {
  const body = JSON.stringify(obj);
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function all() {
  return {
    ok: true,
    videos: db.videos,
    comments: db.comments,
    books: db.books,
    progress: db.progress,
    photos: db.photos,
    updatedAt: new Date().toISOString()
  };
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': '*',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS'
    });
    return res.end();
  }

  if (url.pathname === '/exec') {
    if (req.method === 'GET') return json(res, all());

    let body = '';
    req.on('data', c => { body += c; });
    req.on('end', () => {
      let msg = {};
      try { msg = JSON.parse(body || '{}'); } catch (e) { return json(res, { ok: false, error: 'JSON 오류' }); }
      const p = msg.payload || {};
      switch (msg.action) {
        case 'addVideo':
          if (!db.videos.some(v => v.id === p.id)) db.videos.push(p);
          return json(res, { ok: true });
        case 'updateVideo': {
          const v = db.videos.find(x => x.id === p.id);
          if (!v) return json(res, { ok: false, error: '영상 없음' });
          ['url', 'videoId', 'title', 'presenter'].forEach(k => {
            if (typeof p[k] !== 'undefined' && p[k] !== null) v[k] = p[k];
          });
          return json(res, { ok: true });
        }
        case 'addComment':
          if (!db.comments.some(c => c.id === p.id)) db.comments.push(Object.assign({ likes: [] }, p));
          return json(res, { ok: true });
        case 'toggleLike': {
          const c = db.comments.find(x => x.id === p.commentId);
          if (!c) return json(res, { ok: false, error: '글 없음' });
          const likes = Array.isArray(c.likes) ? c.likes.slice() : [];
          const has = likes.indexOf(p.name) >= 0;
          const want = typeof p.liked === 'boolean' ? p.liked : !has;
          if (want && !has) likes.push(p.name);
          if (!want && has) likes.splice(likes.indexOf(p.name), 1);
          c.likes = likes;
          return json(res, { ok: true, likes });
        }
        case 'updateBook': {
          const b = db.books.find(x => x.id === p.id);
          if (!b) return json(res, { ok: false, error: '책 없음' });
          if (p.fields && p.fields.deleted) {
            db.books = db.books.filter(x => x.id !== p.id);
            db.progress = db.progress.filter(x => x.bookId !== p.id);
            return json(res, { ok: true });
          }
          Object.assign(b, p.fields || {}, { updatedAt: new Date().toISOString() });
          return json(res, { ok: true });
        }
        case 'addBook':
          if (!db.books.some(b => b.id === p.id)) db.books.push(p);
          return json(res, { ok: true });
        case 'setProgress': {
          let row = db.progress.find(x => x.bookId === p.bookId && x.name === p.name);
          if (!row) { row = { bookId: p.bookId, name: p.name, status: p.status, updatedAt: new Date().toISOString() }; db.progress.push(row); }
          else { row.status = p.status; row.updatedAt = new Date().toISOString(); }
          return json(res, { ok: true });
        }
        case 'addPhoto':
          if (!p.id || !p.photoUrl) return json(res, { ok: false, error: '사진 정보 부족' });
          if (String(p.photoUrl).length > 49000) return json(res, { ok: false, error: '사진이 너무 큼' });
          if (!db.photos.some(x => x.id === p.id)) db.photos.push(p);
          return json(res, { ok: true });
        case 'deletePhoto': {
          const before = db.photos.length;
          db.photos = db.photos.filter(x => x.id !== p.id);
          return json(res, { ok: true, removed: before - db.photos.length });
        }
        default:
          return json(res, { ok: false, error: '알 수 없는 요청' });
      }
    });
    return;
  }

  // 정적 파일
  let p = decodeURIComponent(url.pathname);
  if (p === '/') p = '/index.html';
  const file = path.join(ROOT, path.normalize(p).replace(/^([/\\])+/, ''));
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end('forbidden'); }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('찾을 수 없음'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(buf);
  });
});

server.listen(PORT, () => console.log(`삶에반한 언니야들 로컬 서버: http://localhost:${PORT}/index.html (API: /exec)`));
