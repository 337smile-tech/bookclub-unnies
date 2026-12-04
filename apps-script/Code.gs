/**
 * 삶에반한 언니야들 — 구글 시트 연동 (Google Apps Script)
 * ------------------------------------------------------------
 * 준비
 *  1) 구글 시트 「삶에반한-언니야들-독서모임-DB」를 엽니다.
 *     (탭: videos / comments / books / progress / photos)
 *  2) 확장 프로그램 → Apps Script 를 열고 이 파일 내용을 모두 붙여넣습니다.
 *  3) SHEET_ID 는 아래에 이미 들어 있습니다. (다른 시트를 쓸 때만 바꾸세요)
 *  4) 배포 → 새 배포 → 유형: 웹 앱
 *       - 설명: 언니야들 웹앱
 *       - 다음 사용자로 실행: 나
 *       - 액세스 권한: 모든 사용자 (익명)   ← 이게 꼭 필요해요
 *     → 배포 → 나온 웹 앱 URL(.../exec)을 복사
 *  5) 웹앱의 ⚙️ 연결 설정에 그 URL을 붙여넣으면 끝.
 *
 * 입장 코드를 쓰고 싶으면 CLUB_CODE 에 값을 넣으세요. 비워 두면 바로 통과합니다.
 */

var SHEET_ID = '18s8ePnSvXESpWfGmutPMMU4U6nGP-H0Nx1fHYq9eoVE';
var CLUB_CODE = '';   // 예: '2027'  (비워 두면 입장 코드 없음)

var SCHEMA = {
  videos:   ['id', 'week', 'title', 'url', 'videoId', 'presenter', 'questions', 'createdAt'],
  comments: ['id', 'videoId', 'name', 'text', 'createdAt', 'likes'],
  books:    ['id', 'order', 'title', 'author', 'category', 'startDate', 'endDate', 'status', 'oneLiner', 'oneLinerBy', 'updatedAt', 'cover', 'link'],
  progress: ['bookId', 'name', 'status', 'updatedAt'],
  photos:   ['id', 'date', 'caption', 'photoUrl', 'uploader', 'createdAt'],
  settings: ['key', 'value', 'updatedAt', 'updatedBy']
};

/* 사진 한 칸에 들어갈 수 있는 글자 수 (구글 시트 셀 제한 50,000자보다 조금 적게) */
var PHOTO_MAX_CHARS = 49000;

var DATE_COLS = ['startDate', 'endDate'];

/* ───────────── 들어오는 요청 ───────────── */

function doGet(e) {
  try {
    var p = (e && e.parameter) || {};
    if (!checkCode(p.code)) return json({ ok: false, error: '입장 코드가 맞지 않아요.' });
    var action = p.action || 'all';
    if (action === 'all') return json(readAll());
    if (action === 'ping') return json({ ok: true, at: new Date().toISOString() });
    return json({ ok: false, error: '알 수 없는 요청: ' + action });
  } catch (err) {
    return json({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var body = {};
    if (e && e.postData && e.postData.contents) body = JSON.parse(e.postData.contents);
    if (!checkCode(body.code)) return json({ ok: false, error: '입장 코드가 맞지 않아요.' });

    lock.waitLock(20000);
    var action = body.action;
    var p = body.payload || {};
    var result;

    switch (action) {
      case 'addVideo':    result = addVideo(p); break;
      case 'updateVideo': result = updateVideo(p); break;
      case 'addComment':  result = addComment(p); break;
      case 'toggleLike':  result = toggleLike(p); break;
      case 'updateBook':  result = updateBook(p); break;
      case 'addBook':     result = addBook(p); break;
      case 'setProgress': result = setProgress(p); break;
      case 'addPhoto':    result = addPhoto(p); break;
      case 'deletePhoto': result = deletePhoto(p); break;
      case 'setZoom':     result = setZoomSetting(p); break;
      default: return json({ ok: false, error: '알 수 없는 요청: ' + action });
    }
    return json(result && result.ok === false ? result : { ok: true, data: result });
  } catch (err) {
    return json({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (ignore) {}
  }
}

function checkCode(code) {
  if (!CLUB_CODE) return true;
  return String(code || '').trim() === String(CLUB_CODE);
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/* ───────────── 읽기 ───────────── */

function readAll() {
  return {
    ok: true,
    videos: readSheet('videos').map(function (r) {
      r.questions = splitLines(r.questions);
      return r;
    }),
    comments: readSheet('comments').map(function (r) {
      r.likes = splitList(r.likes);
      return r;
    }),
    books: readSheet('books'),
    progress: readSheet('progress'),
    photos: readSheet('photos'),
    zoom: readSetting('zoom'),
    updatedAt: new Date().toISOString()
  };
}

function sh(name) {
  var ss = SpreadsheetApp.openById(SHEET_ID);
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  ensureHeader(sheet, SCHEMA[name]);
  return sheet;
}

function ensureHeader(sheet, cols) {
  var first = sheet.getRange(1, 1, 1, cols.length).getValues()[0];
  var missing = false;
  for (var i = 0; i < cols.length; i++) {
    if (String(first[i] || '').trim() !== cols[i]) { missing = true; break; }
  }
  if (!missing) return;

  // 이미 머리글이 있는 시트라면 빈 칸만 채운다 (새 열을 뒤에 붙일 때 기존 데이터를 지우지 않도록)
  var hasAny = first.join('') !== '';
  if (!hasAny) {
    sheet.getRange(1, 1, 1, cols.length).setValues([cols]);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, cols.length).setFontWeight('bold');
    return;
  }
  var patch = [];
  var need = false;
  for (var c = 0; c < cols.length; c++) {
    var cur = String(first[c] || '').trim();
    patch.push(cur === '' ? cols[c] : cur);
    if (cur === '') need = true;
  }
  if (need) {
    sheet.getRange(1, 1, 1, cols.length).setValues([patch]);
    sheet.getRange(1, 1, 1, cols.length).setFontWeight('bold');
  }
}

function readSheet(name) {
  var sheet = sh(name);
  var cols = SCHEMA[name];
  var last = sheet.getLastRow();
  if (last < 2) return [];
  var values = sheet.getRange(2, 1, last - 1, cols.length).getValues();
  var out = [];
  for (var i = 0; i < values.length; i++) {
    var row = {};
    var blank = true;
    for (var c = 0; c < cols.length; c++) {
      var v = values[i][c];
      if (v instanceof Date) {
        v = Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
      }
      if (v !== '' && v !== null) blank = false;
      row[cols[c]] = v === null ? '' : v;
    }
    if (!blank) out.push(row);
  }
  return out;
}

function splitLines(v) {
  if (Array.isArray(v)) return v;
  return String(v || '').split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
}

function splitList(v) {
  if (Array.isArray(v)) return v;
  return String(v || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean);
}

/* ───────────── 쓰기 ───────────── */

function appendRow(name, obj) {
  var sheet = sh(name);
  var cols = SCHEMA[name];
  var row = cols.map(function (c) {
    var v = obj[c];
    if (v === undefined || v === null) return '';
    if (Array.isArray(v)) return v.join('\n');
    return v;
  });
  sheet.appendRow(row);
  return obj;
}

function findRow(name, field, value) {
  var sheet = sh(name);
  var cols = SCHEMA[name];
  var idx = cols.indexOf(field);
  if (idx < 0) return -1;
  var last = sheet.getLastRow();
  if (last < 2) return -1;
  var col = sheet.getRange(2, idx + 1, last - 1, 1).getValues();
  for (var i = 0; i < col.length; i++) {
    if (String(col[i][0]) === String(value)) return i + 2; // 실제 행 번호
  }
  return -1;
}

function updateRowValues(name, rowIndex, fields) {
  var sheet = sh(name);
  var cols = SCHEMA[name];
  Object.keys(fields).forEach(function (k) {
    var c = cols.indexOf(k);
    if (c < 0) return;
    var v = fields[k];
    if (v === undefined || v === null) v = '';
    if (Array.isArray(v)) v = v.join('\n');
    sheet.getRange(rowIndex, c + 1).setValue(v);
  });
}

/* ───────────── 기능들 ───────────── */

function addVideo(p) {
  if (!p.id || !p.videoId) return { ok: false, error: '영상 정보가 부족해요.' };
  if (findRow('videos', 'id', p.id) > 0) return { ok: true }; // 같은 요청이 두 번 와도 하나만
  appendRow('videos', {
    id: p.id,
    week: p.week || '',
    title: p.title || '',
    url: p.url || '',
    videoId: p.videoId || '',
    presenter: p.presenter || '',
    questions: p.questions || [],
    createdAt: p.createdAt || new Date().toISOString()
  });
  return { ok: true };
}

/* 영상 링크 고치기 — id 로 행을 찾아 url·videoId·title·presenter 만 바꾼다.
   (week·createdAt 은 건드리지 않아 오래된 영상을 고쳐도 '이번 주' 자리가 흔들리지 않는다) */
function updateVideo(p) {
  if (!p.id) return { ok: false, error: '어느 영상인지 알 수 없어요.' };
  var rowIndex = findRow('videos', 'id', p.id);
  if (rowIndex < 0) return { ok: false, error: '영상을 찾지 못했어요.' };
  var fields = {};
  ['url', 'videoId', 'title', 'presenter'].forEach(function (k) {
    if (typeof p[k] !== 'undefined' && p[k] !== null) fields[k] = p[k];
  });
  updateRowValues('videos', rowIndex, fields);
  return { ok: true };
}

function addComment(p) {
  if (!p.id || !p.text) return { ok: false, error: '내용이 비어 있어요.' };
  if (findRow('comments', 'id', p.id) > 0) return { ok: true };
  appendRow('comments', {
    id: p.id,
    videoId: p.videoId || '',
    name: p.name || '',
    text: p.text || '',
    createdAt: p.createdAt || new Date().toISOString(),
    likes: ''
  });
  return { ok: true };
}

function toggleLike(p) {
  if (!p.commentId) return { ok: false, error: '어느 글인지 알 수 없어요.' };
  var rowIndex = findRow('comments', 'id', p.commentId);
  if (rowIndex < 0) return { ok: false, error: '글을 찾지 못했어요.' };
  var sheet = sh('comments');
  var col = SCHEMA.comments.indexOf('likes') + 1;
  var likes = splitList(sheet.getRange(rowIndex, col).getValue());
  var name = String(p.name || '');
  var has = likes.indexOf(name) >= 0;
  var want = (typeof p.liked === 'boolean') ? p.liked : !has;
  if (want && !has) likes.push(name);
  if (!want && has) likes = likes.filter(function (n) { return n !== name; });
  sheet.getRange(rowIndex, col).setValue(likes.join(','));
  return { ok: true, likes: likes };
}

function updateBook(p) {
  if (!p.id) return { ok: false, error: '어느 책인지 알 수 없어요.' };
  var rowIndex = findRow('books', 'id', p.id);
  if (rowIndex < 0) return { ok: false, error: '책을 찾지 못했어요.' };
  var fields = p.fields || {};

  if (fields.deleted) {
    sh('books').deleteRow(rowIndex);
    // 진도 기록도 함께 정리
    var sheet = sh('progress');
    var last = sheet.getLastRow();
    if (last >= 2) {
      var vals = sheet.getRange(2, 1, last - 1, 1).getValues();
      for (var i = vals.length - 1; i >= 0; i--) {
        if (String(vals[i][0]) === String(p.id)) sheet.deleteRow(i + 2);
      }
    }
    return { ok: true };
  }

  fields.updatedAt = new Date().toISOString();
  updateRowValues('books', rowIndex, fields);
  return { ok: true };
}

function addBook(p) {
  if (!p.id || !p.title) return { ok: false, error: '책 제목이 필요해요.' };
  if (findRow('books', 'id', p.id) > 0) return { ok: true };
  appendRow('books', {
    id: p.id,
    order: p.order || '',
    title: p.title,
    author: p.author || '',
    category: p.category || '',
    startDate: p.startDate || '',
    endDate: p.endDate || '',
    status: p.status || '시작 전',
    oneLiner: p.oneLiner || '',
    oneLinerBy: p.oneLinerBy || '',
    updatedAt: p.updatedAt || new Date().toISOString(),
    cover: p.cover || '',
    link: p.link || ''
  });
  return { ok: true };
}

function setProgress(p) {
  if (!p.bookId || !p.name) return { ok: false, error: '책과 이름이 필요해요.' };
  var now = new Date().toISOString();
  var sheet = sh('progress');
  var cols = SCHEMA.progress;
  var last = sheet.getLastRow();
  if (last >= 2) {
    var vals = sheet.getRange(2, 1, last - 1, cols.length).getValues();
    for (var i = 0; i < vals.length; i++) {
      if (String(vals[i][0]) === String(p.bookId) && String(vals[i][1]) === String(p.name)) {
        updateRowValues('progress', i + 2, { status: p.status || '', updatedAt: now });
        return { ok: true };
      }
    }
  }
  appendRow('progress', { bookId: p.bookId, name: p.name, status: p.status || '', updatedAt: now });
  return { ok: true };
}

/* ───────────── 📸 우리 앨범 (인증샷) ───────────── */

function addPhoto(p) {
  if (!p.id || !p.photoUrl) return { ok: false, error: '사진 정보가 부족해요.' };
  if (String(p.photoUrl).length > PHOTO_MAX_CHARS) {
    return { ok: false, error: '사진이 너무 커요. 앱에서 다시 줄여 올려 주세요.' };
  }
  if (findRow('photos', 'id', p.id) > 0) return { ok: true };   // 같은 요청이 두 번 와도 하나만
  appendRow('photos', {
    id: p.id,
    date: p.date || '',
    caption: p.caption || '',
    photoUrl: p.photoUrl,
    uploader: p.uploader || '',
    createdAt: p.createdAt || new Date().toISOString()
  });
  return { ok: true };
}

function deletePhoto(p) {
  if (!p.id) return { ok: false, error: '어느 사진인지 알 수 없어요.' };
  var rowIndex = findRow('photos', 'id', p.id);
  if (rowIndex < 0) return { ok: true };   // 이미 지워졌으면 그대로 성공
  sh('photos').deleteRow(rowIndex);
  return { ok: true };
}

/* ───────────── 설정(settings 시트) ───────────── */

function readSetting(key) {
  var sheet = sh('settings');
  var last = sheet.getLastRow();
  if (last < 2) return null;
  var values = sheet.getRange(2, 1, last - 1, 2).getValues();
  for (var i = 0; i < values.length; i++) {
    if (String(values[i][0] || '').trim() === key) {
      try { return JSON.parse(values[i][1]); } catch (e) { return String(values[i][1]); }
    }
  }
  return null;
}

function setZoomSetting(p) {
  if (!p.url) return { ok: false, error: 'url이 필요해요.' };
  var sheet = sh('settings');
  var last = sheet.getLastRow();
  var val = JSON.stringify({ url: p.url, meetingId: p.meetingId || '', updatedBy: p.updatedBy || '' });
  var row = ['zoom', val, new Date().toISOString(), p.updatedBy || ''];
  if (last >= 2) {
    var keys = sheet.getRange(2, 1, last - 1, 1).getValues();
    for (var i = 0; i < keys.length; i++) {
      if (String(keys[i][0] || '').trim() === 'zoom') {
        sheet.getRange(i + 2, 1, 1, 4).setValues([row]);
        return { ok: true };
      }
    }
  }
  sheet.appendRow(row);
  return { ok: true };
}

/* ───────────── 관리용(스크립트 편집기에서 직접 실행) ───────────── */

/** 시트 탭 5개와 머리글을 만들고, 비어 있으면 2027년 26권을 채웁니다. */function setupSheet() {
  Object.keys(SCHEMA).forEach(function (name) { sh(name); });
  var books = sh('books');
  if (books.getLastRow() < 2) {
    var seed = [
      ['b00', 0, '불변의 법칙', '모건 하우절', '경제/경영', '2026-11-21', '2026-12-04', '읽고 있어요', '', ''],
      ['b01', 1, '시추에이티드', '앤절라 더크워스', '자기 계발', '2027-01-01', '2027-01-14', '시작 전', '', ''],
      ['b02', 2, '머니 트렌드 2027', '정태익 외', '경제/경영', '2027-01-15', '2027-01-28', '시작 전', '', ''],
      ['b16', 3, '주의를 기울이는 법', '롭 워커', '인문교양', '2027-01-29', '2027-02-11', '시작 전', '', ''],
      ['b12', 4, 'AI 에이전트, 우리는 이렇게 씁니다', '서재오, 전용원', '경제/경영', '2027-02-12', '2027-02-25', '시작 전', '', ''],
      ['b06', 5, '트라이브즈', '세스 고딘', '경제/경영', '2027-02-26', '2027-03-11', '시작 전', '', ''],
      ['b03', 6, '나의 첫 번째 부동산 교과서', '송희구', '경제/경영', '2027-03-12', '2027-03-25', '시작 전', '', ''],
      ['b15', 7, '김경일의 마음 트래킹', '김경일', '인문교양', '2027-03-26', '2027-04-08', '시작 전', '', ''],
      ['b07', 8, '시대예보: 경량문명의 탄생', '송길영', '경제/경영', '2027-04-09', '2027-04-22', '시작 전', '', ''],
      ['b17', 9, '사고의 품격', '투리 문테', '인문교양', '2027-04-23', '2027-05-06', '시작 전', '', ''],
      ['b08', 10, '일의 감각', '조수용', '경제/경영', '2027-05-07', '2027-05-20', '시작 전', '', ''],
      ['b05', 11, '이 ETF는 꼭 사십시오!', '김범곤', '경제/경영', '2027-05-21', '2027-06-03', '시작 전', '', ''],
      ['b14', 12, '서늘한 대화', '정재승', '인문교양', '2027-06-04', '2027-06-17', '시작 전', '', ''],
      ['b11', 13, '자율주행경영', '신규섭', '경제/경영', '2027-06-18', '2027-07-01', '시작 전', '', ''],
      ['b21', 14, '마음의 어휘력', '조아란 외', '인문교양', '2027-07-02', '2027-07-15', '시작 전', '', ''],
      ['b09', 15, '마케팅 천재의 돈 버는 공식', '장문정', '경제/경영', '2027-07-16', '2027-07-29', '시작 전', '', ''],
      ['b23', 16, '뇌는 어떻게 의지를 만드는가', '가브리엘라 스반베리', '자기 계발', '2027-07-30', '2027-08-12', '시작 전', '', ''],
      ['b04', 17, '따라 하면 무조건 돈 버는 실전 부동산 경매: 수익실현편', '유근용', '경제/경영', '2027-08-13', '2027-08-26', '시작 전', '', ''],
      ['b18', 18, '색조로 읽는 마음', '정난희', '인문교양', '2027-08-27', '2027-09-09', '시작 전', '', ''],
      ['b13', 19, 'AI가 추천하는 브랜드의 비밀', '최재용 외', '경제/경영', '2027-09-10', '2027-09-23', '시작 전', '', ''],
      ['b19', 20, '어디에도 속하지 않을 권리', '최재목', '인문교양', '2027-09-24', '2027-10-07', '시작 전', '', ''],
      ['b10', 21, '이름값 경제학', '조연심', '경제/경영', '2027-10-08', '2027-10-21', '시작 전', '', ''],
      ['b24', 22, '나를 지키는 뇌과학', '여르미', '자기 계발', '2027-10-22', '2027-11-04', '시작 전', '', ''],
      ['b20', 23, '옥스브리지의 철학 수업', '고요엘', '인문교양', '2027-11-05', '2027-11-18', '시작 전', '', ''],
      ['b22', 24, '유혹하는 글쓰기', '스티븐 킹', '인문교양', '2027-11-19', '2027-12-02', '시작 전', '', ''],
      ['b25', 25, '나뭇잎 프레디 이야기', '레오 버스카글리아 · 엄유진', '인문교양', '2027-12-03', '2027-12-16', '시작 전', '', ''],
      ['b26', 26, '다정한 것이 살아남는다', '브라이언 헤어, 버네사 우즈', '인문교양', '2027-12-17', '2027-12-30', '시작 전', '', ''],
    ];
    var now = new Date().toISOString();
    books.getRange(2, 1, seed.length, 11).setValues(seed.map(function (r) {
      return r.concat([now]);   // 10개 항목 + updatedAt = 11칸
    }));
    applyBookMedia(books);
  }
  return '준비 완료';
}

/* ───────────── 책 표지·교보문고 링크 (불변의 법칙 + 2027년 26권) ───────────── */

var BOOK_MEDIA = {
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

/** books 탭의 빈 표지·링크 칸만 채운다 (이미 값이 있으면 그대로 둔다). */
function applyBookMedia(sheet) {
  var cols = SCHEMA.books;
  var idCol = cols.indexOf('id') + 1;
  var coverCol = cols.indexOf('cover') + 1;
  var linkCol = cols.indexOf('link') + 1;
  var last = sheet.getLastRow();
  if (last < 2) return;
  var ids = sheet.getRange(2, idCol, last - 1, 1).getValues();
  var covers = sheet.getRange(2, coverCol, last - 1, 1).getValues();
  var links = sheet.getRange(2, linkCol, last - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) {
    var m = BOOK_MEDIA[String(ids[i][0]).trim()];
    if (!m) continue;
    if (!String(covers[i][0] || '').trim()) {
      covers[i][0] = 'https://contents.kyobobook.co.kr/sih/fit-in/300x0/pdt/' + m[0] + '.jpg';
    }
    if (!String(links[i][0] || '').trim()) {
      links[i][0] = 'https://product.kyobobook.co.kr/detail/' + m[1];
    }
  }
  sheet.getRange(2, coverCol, last - 1, 1).setValues(covers);
  sheet.getRange(2, linkCol, last - 1, 1).setValues(links);
}

/** 스크립트 편집기에서 직접 실행: 지금 시트의 책 27권에 표지·교보문고 링크를 채웁니다. */
function fillBookMedia() {
  applyBookMedia(sh('books'));
  return '표지·교보문고 링크 채움';
}
