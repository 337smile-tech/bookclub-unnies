#!/usr/bin/env python3
"""삶에반한 언니야들 웹앱 — 로컬 검증 스크립트 (모바일 뷰포트 390x844)

이번 검증의 초점
  · 이번 주 모임 화면은 영상 카드 + 영상 올리기 버튼만 (질문·생각·공감 없음)
  · 영상 올리기 창은 '유튜브 링크 + 올린 사람' 두 칸, 제목은 oEmbed로 자동
  · 도서실 책마다 표지 + '교보문고에서 보기' 링크
  · ↕️ 순서 바꾸기 — ⬆️/⬇️로 이웃한 책과 순서·기간이 맞바뀌고 새로고침해도 유지
  · 📚 내가 다 읽은 책장 — '다 읽었어요'를 누르면 표지가 원목 선반으로 날아가 꽂힌다
  · 📸 우리 앨범 — 카드엔 사진+날짜만, 오늘 빈 자리를 누르면 창 없이 바로 사진이 들어간다(42,000자 이하 축소)·크게 보기·삭제·새로고침 유지
  · 🎬 이번 주 영상(eQj7ClzdQA0) 교체·예전 예시 영상 한 번 갱신
  · ✏️ 영상 링크 수정 — 이번 주 모임·지난 이야기에서 열어 새 링크로 고치면 제목까지 새로,
    데모는 localStorage·시트 모드는 updateVideo 로 저장
  · 🎥 매주 토요일 Zoom 모임 카드 — 「이번 주 모임」 맨 위에서 바로 입장(회의 818 4887 5113),
    52px+ 버튼·정확한 초대 주소·가로 넘침 0건
  · 🔗 미리 넣어 둔 모임 시트(DEFAULT_API_URL) — 저장값이 없는 새 기기도 설정 없이 바로 연결·
    「데모 모드」가 아니라 「시트 연결됨」, ?demo=1 로 열면 연결하지 않는 시험 모드
  · 시트가 날짜를 ISO(2026-11-27T15:00Z)로 돌려줘도 한국 날짜(11월 28일 토)로 읽는다
"""
import http.server, socketserver, threading, functools, subprocess, json, os, time, urllib.parse, urllib.request, struct, zlib
from datetime import date

ROOT = '/workspace/bookclub-unnies'
OUT = os.path.join(ROOT, 'dev/verify-shots')
os.makedirs(OUT, exist_ok=True)
STATIC_PORT = 8800
API_PORT = 8801
BASE = f'http://127.0.0.1:{STATIC_PORT}'

results = []
def check(name, ok, detail=''):
    results.append({'name': name, 'ok': bool(ok), 'detail': str(detail)[:400]})
    print(('PASS ' if ok else 'FAIL ') + name + (' — ' + str(detail)[:200] if detail else ''))

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.TCPServer(('127.0.0.1', STATIC_PORT), functools.partial(Quiet, directory=ROOT))
threading.Thread(target=httpd.serve_forever, daemon=True).start()

mock = subprocess.Popen(
    ['/workspace/.node/node-v22.20.0-linux-x64/bin/node', os.path.join(ROOT, 'dev/mock-server.js'), str(API_PORT)],
    stdout=subprocess.PIPE, stderr=subprocess.PIPE)
time.sleep(1.2)

from playwright.sync_api import sync_playwright


def launch_browser(pw):
    """이 컴퓨터의 크로미움으로 띄운다. 기본 설치본이 없으면 다른 크로미움을 찾아 쓴다."""
    forced = os.environ.get('UNNIES_CHROMIUM')
    if forced:
        return pw.chromium.launch(executable_path=forced)
    try:
        return pw.chromium.launch()
    except Exception:
        for alt in [
            '/workspace/.cache/puppeteer/chrome-headless-shell/linux-158.0.8127.88/chrome-headless-shell-linux64/chrome-headless-shell',
            '/workspace/.cache/puppeteer/chrome/linux-158.0.8127.88/chrome-linux64/chrome',
        ]:
            if os.path.exists(alt):
                return pw.chromium.launch(executable_path=alt)
        raise

console_errors = []
third_party_errors = []
page_errors = []
failed_requests = []

def shot(page, name):
    try:
        if page.locator('#toast').is_visible():
            page.wait_for_selector('#toast[hidden]', timeout=6000)
    except Exception:
        pass
    page.wait_for_timeout(250)
    p = os.path.join(OUT, name + '.png')
    page.screenshot(path=p, full_page=False)
    return p


def overflow_report(page, selector='#tab-meeting'):
    """화면 안에 다 들어가는지 — 문서 폭과 넘친 요소를 센다."""
    return page.evaluate("""(sel) => {
        const vw = window.innerWidth;
        const bad = [];
        document.querySelectorAll(sel + ' *').forEach((el) => {
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.height > 0 && (r.right > vw + 1 || r.left < -1)) {
            bad.push((el.id ? '#' + el.id : el.tagName.toLowerCase()) + '.' + String(el.className || ''));
          }
        });
        return {vw: vw, pageW: document.documentElement.scrollWidth,
                count: bad.length, items: bad.slice(0, 6)};
    }""", selector)


def make_test_photo(path, w=1280, h=960):
    """앨범 시험용 사진(PNG)을 라이브러리 없이 만든다. 줄이기 전에는 42,000자보다 훨씬 크다."""
    rows = []
    for y in range(h):
        row = bytearray([0])
        for x in range(w):
            row += bytes(((x * 5 + y * 3) % 256, (x * 2 + 40) % 256, (y * 4 + 90) % 256))
        rows.append(bytes(row))

    def chunk(tag, data):
        return (struct.pack('>I', len(data)) + tag + data
                + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff))

    png = b'\x89PNG\r\n\x1a\n'
    png += chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0))
    png += chunk(b'IDAT', zlib.compress(b''.join(rows), 1))
    png += chunk(b'IEND', b'')
    with open(path, 'wb') as f:
        f.write(png)
    return path


TEST_PHOTO = '/workspace/tmp/album-test-photo.png'
os.makedirs('/workspace/tmp', exist_ok=True)
TODAY = date.today().strftime('%Y-%m-%d')

B00_LINK = 'https://product.kyobobook.co.kr/detail/S000212321676'
B00_COVER = 'https://contents.kyobobook.co.kr/sih/fit-in/300x0/pdt/9791198517425.jpg'
kb_search = 'https://search.kyobobook.co.kr/search?keyword=' + urllib.parse.quote('불변의 법칙')

try:
    with sync_playwright() as pw:
        browser = launch_browser(pw)

        # ───── 0) 새 기기 — 아무 설정 없이도 미리 넣어 둔 모임 시트로 바로 연결된다 ─────
        DEFAULT_API = ('https://script.google.com/macros/s/AKfycbycp9P1HZsCoz_XI2YqlucxXeT2fNq2tdqTHHXhWeZ9FeMQXQrXzmPXIG3sGEHkuQ/exec')
        NAME = '순희'

        def mock_all_json():
            return urllib.request.urlopen(f'http://127.0.0.1:{API_PORT}/exec', timeout=5).read().decode('utf-8')

        ctx0 = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2,
                                   is_mobile=True, has_touch=True, locale='ko-KR',
                                   timezone_id='Asia/Seoul', service_workers='block')
        p0 = ctx0.new_page()
        err0 = []
        p0.on('pageerror', lambda e: err0.append(str(e)))
        sheets_hits = []

        def route_sheet(route):
            sheets_hits.append(route.request.url)
            route.fulfill(status=200, content_type='application/json',
                         headers={'access-control-allow-origin': '*'},
                         body=mock_all_json())
        # 진짜 모임 시트 대신 모의 서버 응답을 돌려준다 (시트를 건드리지 않으려고)
        ctx0.route('https://script.google.com/**', route_sheet)

        p0.goto(BASE + '/index.html', wait_until='load')
        p0.wait_for_timeout(1600)
        check('앱에 미리 넣어 둔 모임 시트 주소가 배포한 주소 그대로다',
              p0.evaluate('window.__unnies.defaultApiUrl') == DEFAULT_API,
              p0.evaluate('window.__unnies.defaultApiUrl'))
        check('저장값이 없는 새 기기도 모임 시트 주소를 그대로 쓴다',
              p0.evaluate('window.__unnies.apiUrl') == DEFAULT_API,
              p0.evaluate('window.__unnies.apiUrl'))
        check('새 기기가 설정 없이 바로 모임 시트로 요청한다 (action=all)',
              bool(sheets_hits) and sheets_hits[0].startswith(DEFAULT_API) and 'action=all' in sheets_hits[0],
              sheets_hits[:1])
        check('새 기기의 표시가 「데모 모드」가 아니라 「시트 연결됨」이다',
              p0.inner_text('#syncChip').strip() == '시트 연결됨'
              and p0.get_attribute('#syncChip', 'data-state') == 'online',
              p0.inner_text('#syncChip'))
        if p0.locator('#nameGate').is_visible():
            p0.fill('#gateName', NAME)
            p0.click('#gateGo')
            p0.wait_for_timeout(500)
        p0.click('.tab-btn[data-tab="books"]')
        p0.wait_for_timeout(600)
        n0 = p0.locator('#bookList .book-item').count()
        check('시트에서 받은 책 목록이 새 기기에 그대로 보인다 (26권 이상)', n0 >= 26, f'{n0}권')
        check('시트의 이번 주 영상이 새 기기에 보인다',
              'eQj7ClzdQA0' in (p0.get_attribute('#videoCard .thumb-wrap img', 'src') or '')
              or '변주영' in p0.inner_text('.video-title'),
              p0.inner_text('.video-title')[:50])
        p0.click('.tab-btn[data-tab="meeting"]')
        p0.wait_for_timeout(400)
        check('시트가 돌려준 날짜(2026-11-27T15:00Z)를 한국 날짜 11월 28일 (토)로 읽는다',
              '11월 28일 (토)' in p0.inner_text('#meetingKicker'), p0.inner_text('#meetingKicker'))
        shot(p0, '00-새기기-기본연결')
        check('새 기기 화면에서 자바스크립트 예외가 없다', len(err0) == 0, err0[:2])

        # ?demo=1 로 열면 시트에 연결하지 않는다 (앱을 고칠 때 쓰는 시험 모드)
        hits_before = len(sheets_hits)
        p0d = ctx0.new_page()
        p0d.goto(BASE + '/index.html?demo=1', wait_until='load')
        p0d.wait_for_timeout(1200)
        check('?demo=1 로 열면 시트에 요청을 보내지 않는다', len(sheets_hits) == hits_before, sheets_hits[hits_before:])
        check('?demo=1 로 열면 표시가 「데모 모드」다', p0d.inner_text('#syncChip').strip() == '데모 모드',
              p0d.inner_text('#syncChip'))
        ctx0.close()

        ctx = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2,
                                  is_mobile=True, has_touch=True, locale='ko-KR',
                                  timezone_id='Asia/Seoul', service_workers='block')
        page = ctx.new_page()

        def on_console(m):
            if m.type != 'error':
                return
            loc = (m.location or {}).get('url', '') if isinstance(m.location, dict) else ''
            text = m.text or ''
            if ('youtube' in loc or 'noembed' in loc or 'compute-pressure' in text
                    or 'ERR_FAILED' in text or 'ERR_ABORTED' in text):
                third_party_errors.append(text + ' @ ' + loc)
            else:
                console_errors.append(text)
        page.on('console', on_console)
        page.on('pageerror', lambda e: page_errors.append(str(e)))
        page.on('requestfailed', lambda r: failed_requests.append(r.url))

        # oEmbed 응답을 미리 정해 두어 검사가 흔들리지 않게 한다
        page.route('**noembed.com/**', lambda route: route.fulfill(
            status=200, content_type='application/json',
            body=json.dumps({'title': '자동으로 가져온 영상 제목입니다'}, ensure_ascii=False)))

        page.goto(BASE + '/index.html?demo=1', wait_until='load')
        page.wait_for_timeout(700)

        # 1) 이름 입력
        gate = page.locator('#nameGate')
        check('첫 화면: 이름 입력창이 뜬다', gate.is_visible())
        shot(page, '01-이름입력')
        page.fill('#gateName', '순희')
        page.click('#gateGo')
        page.wait_for_timeout(400)
        check('이름 입력 후 바로 들어간다 (로그인 없음)', not gate.is_visible())
        check('상단에 내 이름이 보인다', '순희' in page.inner_text('#meName'), page.inner_text('#meName'))

        # 2) 이번 주 모임 — 영상 카드 + 올리기 버튼만
        vt = page.inner_text('.video-title')
        check('이번 주 영상 카드에 제목이 있다', '세바시' in vt or '인생질문' in vt, vt[:60])
        check('하브루타 질문 상자가 없다', page.locator('.question-item').count() == 0,
              f"질문 {page.locator('.question-item').count()}개")
        check('「내 생각 남기기」 입력칸이 없다', page.locator('#thoughtText').count() == 0)
        check('댓글·공감 목록이 없다', page.locator('#commentList').count() == 0)
        check('「이번 주 영상 올리기」 큰 버튼이 있다', page.locator('#openVideoForm').is_visible())
        btn_h = page.evaluate("document.querySelector('#openVideoForm').getBoundingClientRect().height")
        check('올리기 버튼이 크다 (높이 56px 이상)', btn_h >= 56, f'{btn_h:.0f}px')

        # 2a) 🎥 매주 토요일 Zoom 모임 — 「이번 주 모임」 맨 위에서 바로 입장
        ZOOM_URL = ('https://us06web.zoom.us/j/81848875113'
                    '?pwd=GZ1KmZv9h9StpXBhlo2aa0xX0vmqOp.1')
        zoom_txt = page.inner_text('#zoomCard')
        check('「이번 주 모임」 맨 위에 매주 토요일 Zoom 안내 카드가 있다',
              page.locator('#zoomCard').is_visible() and '매주 토요일' in zoom_txt, zoom_txt[:80])
        zbox = page.locator('#zoomCard').bounding_box()
        vbox = page.locator('#videoCard').bounding_box()
        check('Zoom 안내가 세바시 영상 카드보다 위에 있다 (제목 바로 아래)',
              zbox['y'] < vbox['y'], f"zoom y={zbox['y']:.0f} / video y={vbox['y']:.0f}")
        check('매주 토요일 시간(오전 5:50 ~ 8:00)이 적혀 있다',
              '5:50' in zoom_txt and '8:00' in zoom_txt, zoom_txt[:80])
        check('「Zoom 모임 바로 들어가기」 버튼이 있다', page.locator('#zoomJoin').is_visible())
        check('「Zoom 모임 바로 들어가기」 이름이 맞다', 'Zoom 모임 바로 들어가기' in page.inner_text('#zoomJoin'),
              page.inner_text('#zoomJoin'))
        join_href = page.get_attribute('#zoomJoin', 'href')
        check('Zoom 입장 버튼 href 가 초대 주소와 정확히 같다', join_href == ZOOM_URL, join_href)
        check('Zoom 링크는 새 창으로 연다 (target=_blank · rel=noopener noreferrer)',
              page.get_attribute('#zoomJoin', 'target') == '_blank'
              and 'noopener' in (page.get_attribute('#zoomJoin', 'rel') or '')
              and 'noreferrer' in (page.get_attribute('#zoomJoin', 'rel') or ''),
              f"target={page.get_attribute('#zoomJoin', 'target')} rel={page.get_attribute('#zoomJoin', 'rel')}")
        join_h = page.evaluate("document.querySelector('#zoomJoin').getBoundingClientRect().height")
        check('Zoom 입장 버튼 높이 52px 이상 (설계 56px+)', join_h >= 52, f'{join_h:.0f}px')
        join_w = page.evaluate("document.querySelector('#zoomJoin').getBoundingClientRect().width")
        check('Zoom 입장 버튼이 카드 폭을 꽉 채운다 (누르기 쉽게)', join_w >= 300, f'{join_w:.0f}px')
        check('회의 ID 818 4887 5113 이 작게 적혀 있다', '818 4887 5113' in zoom_txt, zoom_txt[:120])
        check('Zoom 버튼 글씨가 잘리지 않는다', page.evaluate(
              "document.querySelector('#zoomJoin').scrollWidth <= document.querySelector('#zoomJoin').clientWidth + 1"))
        ov = overflow_report(page)
        check('이번 주 모임 화면 가로 넘침 0건', ov['count'] == 0 and ov['pageW'] <= ov['vw'], ov)
        shot(page, '02-이번주모임')

        # 2b) 이번 주 영상이 새 영상(eQj7ClzdQA0)으로 바뀌었는지 + 「링크 수정」 버튼
        new_thumb = page.get_attribute('#videoCard .thumb-wrap img', 'src')
        check('이번 주 영상 썸네일이 새 영상(eQj7ClzdQA0)이다', 'eQj7ClzdQA0' in (new_thumb or ''), new_thumb)
        watch_href = page.get_attribute('#videoCard .video-actions a', 'href')
        check('「▶ 유튜브에서 보기」가 새 영상 주소로 연결된다',
              watch_href == 'https://www.youtube.com/watch?v=eQj7ClzdQA0', watch_href)
        vtitle = page.inner_text('.video-title')
        check('이번 주 영상 제목이 변주영 대표 영상이다', '변주영' in vtitle and '세바시 2165회' in vtitle, vtitle[:80])
        seeded = page.evaluate("window.__unnies.state.videos.find(v => v.id === 'v_sample_01')")
        check('시드 영상의 videoId·url 이 새 영상이다',
              bool(seeded) and seeded['videoId'] == 'eQj7ClzdQA0' and 'eQj7ClzdQA0' in seeded['url'], seeded)
        check('이번 주 영상 카드에 「✏️ 영상 링크 수정」 버튼이 있다',
              page.locator('#videoCard [data-edit-video]').is_visible())
        edit_h = page.evaluate("document.querySelector('#videoCard [data-edit-video]').getBoundingClientRect().height")
        check('「영상 링크 수정」 버튼 높이 52px 이상', edit_h >= 52, f'{edit_h:.0f}px')

        # 3) 큰 글씨
        fs = page.evaluate("getComputedStyle(document.body).fontSize")
        tabh = page.evaluate("document.querySelector('.tab-btn').getBoundingClientRect().height")
        check('본문 글씨 18px 이상', float(fs.replace('px', '')) >= 18, fs)
        check('하단 탭 높이 48px 이상', tabh >= 48, f'{tabh:.0f}px')
        page.click('#fontToggle')
        page.wait_for_timeout(300)
        fs2 = page.evaluate("getComputedStyle(document.body).fontSize")
        check('가+ 크게 보기 → 글씨가 22px로 커진다', float(fs2.replace('px', '')) >= 22, fs2)
        ov_big = overflow_report(page)
        check('가+ 큰 글씨에서도 이번 주 모임 화면 가로 넘침 0건',
              ov_big['count'] == 0 and ov_big['pageW'] <= ov_big['vw'], ov_big)
        check('가+ 큰 글씨에서도 Zoom 버튼 글씨가 잘리지 않는다', page.evaluate(
              "document.querySelector('#zoomJoin').scrollWidth <= document.querySelector('#zoomJoin').clientWidth + 1"))
        shot(page, '03-큰글씨')
        page.click('#fontToggle')
        page.wait_for_timeout(200)
        check('다시 누르면 원래 크기(18px)로 돌아온다',
              float(page.evaluate("getComputedStyle(document.body).fontSize").replace('px', '')) == 18)

        # 4) 여기서 보기
        page.click('#playInline')
        page.wait_for_timeout(700)
        check('「여기서 보기」를 누르면 그 자리에서 재생된다', page.locator('.embed-wrap iframe').count() == 1)
        shot(page, '02b-여기서보기')
        page.reload(wait_until='load')
        page.wait_for_timeout(900)

        # 4b) ✏️ 영상 링크 수정 — 기존 링크·올린 사람이 채워진 창에서 새 링크로
        page.click('#videoCard [data-edit-video]')
        page.wait_for_timeout(500)
        check('「링크 수정」을 누르면 영상 창이 수정 모드로 열린다',
              page.locator('#videoModal').is_visible() and '수정' in page.inner_text('#videoModalTitle'),
              page.inner_text('#videoModalTitle'))
        check('수정 창에 기존 유튜브 링크가 채워져 있다', 'eQj7ClzdQA0' in page.input_value('#vUrl'),
              page.input_value('#vUrl'))
        check('수정 창에 기존 올린 사람이 채워져 있다', page.input_value('#vPresenter') == 'Star',
              page.input_value('#vPresenter'))
        check('수정 창에 기존 영상 제목이 그대로 보인다', '변주영' in page.inner_text('#vPreviewTitle'),
              page.inner_text('#vPreviewTitle')[:80])
        check('수정 창의 저장 버튼 이름이 「고친 내용 저장」이다', '고친 내용' in page.inner_text('#videoSubmit'),
              page.inner_text('#videoSubmit'))
        shot(page, '02c-영상링크수정')
        page.fill('#vUrl', 'https://youtu.be/3JZ_D3ELwOQ?si=edit')
        page.wait_for_timeout(900)
        check('새 링크를 넣으면 제목을 새로 가져온다', '자동으로 가져온 영상 제목' in page.inner_text('#vPreviewTitle'),
              page.inner_text('#vPreviewTitle'))
        page.click('#videoSubmit')
        page.wait_for_timeout(800)
        check('고쳐도 영상이 새로 추가되지 않고 그대로 1건이다',
              page.evaluate('window.__unnies.state.videos.length') == 1,
              page.evaluate('window.__unnies.state.videos.length'))
        check('고치면 카드 제목이 새 제목으로 바뀐다', '자동으로 가져온 영상 제목' in page.inner_text('.video-title'),
              page.inner_text('.video-title')[:60])
        check('고치면 썸네일이 새 영상으로 바뀐다',
              '3JZ_D3ELwOQ' in (page.get_attribute('#videoCard .thumb-wrap img', 'src') or ''),
              page.get_attribute('#videoCard .thumb-wrap img', 'src'))
        check('고치면 「유튜브에서 보기」도 새 영상으로 바뀐다',
              page.get_attribute('#videoCard .video-actions a', 'href') == 'https://www.youtube.com/watch?v=3JZ_D3ELwOQ',
              page.get_attribute('#videoCard .video-actions a', 'href'))
        saved_v = page.evaluate("JSON.parse(localStorage.getItem('unnies_state_v1')).videos[0]")
        check('데모 모드: 고친 링크가 이 폰(localStorage)에 저장된다',
              saved_v['videoId'] == '3JZ_D3ELwOQ' and saved_v['title'] == '자동으로 가져온 영상 제목입니다', saved_v)
        check('고친 뒤에도 영상 id·주차는 그대로다',
              saved_v['id'] == 'v_sample_01' and saved_v['week'] == '2026-11-28', saved_v)
        page.reload(wait_until='load')
        page.wait_for_timeout(1000)
        check('새로고침해도 고친 영상 링크가 그대로다',
              '3JZ_D3ELwOQ' in (page.get_attribute('#videoCard .thumb-wrap img', 'src') or ''),
              page.get_attribute('#videoCard .thumb-wrap img', 'src'))

        # 5) 도서실 — 표지 + 교보문고
        page.click('.tab-btn[data-tab="books"]')
        page.wait_for_timeout(500)
        cur = page.inner_text('#currentBook .cb-title')
        check('「지금 읽는 책」이 불변의 법칙으로 강조된다', cur.strip() == '불변의 법칙', cur)
        src = page.get_attribute('#currentBook img.book-cover-img', 'src')
        check('지금 읽는 책에 교보문고 표지가 붙는다', src == B00_COVER, src)
        page.wait_for_timeout(900)
        nat = page.evaluate("document.querySelector('#currentBook img.book-cover-img').naturalWidth")
        check('표지 이미지가 실제로 그려진다', nat and nat > 50, f'naturalWidth={nat}')
        href = page.get_attribute('#currentBook .kb-btn', 'href')
        check('「📖 교보문고에서 보기」가 상품 주소로 연결된다', href == B00_LINK, href)
        check('교보문고 버튼이 새 창으로 열린다', page.get_attribute('#currentBook .kb-btn', 'target') == '_blank')
        kb_h = page.evaluate("document.querySelector('#currentBook .kb-btn').getBoundingClientRect().height")
        check('교보문고 버튼이 크다 (높이 56px 이상)', kb_h >= 56, f'{kb_h:.0f}px')

        n_books = page.locator('#bookList .book-item').count()
        check('2027년 도서 목록이 채워져 있다 (26권 이상)', n_books >= 26, f'{n_books}권')
        n_thumbs = page.locator('#bookList .book-thumb img').count()
        check('목록의 책마다 표지가 있다', n_thumbs == n_books, f'표지 {n_thumbs} / 책 {n_books}')
        all_kb = page.evaluate("""Array.from(document.querySelectorAll('#bookList .book-item')).every(
            el => !!el.querySelector('.kb-btn'))""")
        # 펼치기 전에는 본문이 hidden 이므로 DOM 존재만 확인
        check('목록의 책마다 교보문고 링크 버튼이 있다', all_kb)
        shot(page, '04-도서실')

        # ───────── 📚 내가 다 읽은 책장 (0권) ─────────
        check('도서실에 「📚 내가 다 읽은 책장」 섹션이 있다', page.locator('#shelfSection').is_visible())
        shelf_title = page.inner_text('#shelfTitle')
        check('책장 제목에 내가 읽은 권수가 보인다 (0권)', '0권' in shelf_title, shelf_title)
        pos = page.evaluate("""() => {
            const c = document.querySelector('#currentBook').getBoundingClientRect();
            const s = document.querySelector('#shelfSection').getBoundingClientRect();
            const l = document.querySelector('#booksListTitle').getBoundingClientRect();
            return {cb: c.bottom, st: s.top, sb: s.bottom, lt: l.top};
        }""")
        check('책장은 「지금 읽는 책」 바로 아래, 「이어서 읽을 책」 위에 있다',
              pos['cb'] <= pos['st'] + 2 and pos['sb'] <= pos['lt'] + 2, pos)
        empty_txt = page.inner_text('#shelfBooks')
        check('완독 0권이면 빈 선반에 안내가 나온다',
              '아직 비어 있어요' in empty_txt and '쏙 꽂혀요' in empty_txt, empty_txt)
        check('빈 책장에는 꽂힌 표지가 없다', page.locator('#shelfBooks .shelf-book').count() == 0)
        check('빈 책장 안내는 읽기 좋은 크기다 (15px 이상)',
              page.evaluate("parseFloat(getComputedStyle(document.querySelector('.shelf-empty')).fontSize)") >= 15)
        check('선반 판(원목 나무결)이 그려진다',
              page.evaluate("""(() => {
                  const b = document.querySelector('.shelf-board');
                  const s = document.querySelector('.shelf');
                  return !!b && getComputedStyle(b).backgroundImage.indexOf('gradient') >= 0
                      && getComputedStyle(s).backgroundImage.indexOf('gradient') >= 0;
              })()"""))
        check('책장 안내문은 책이 없을 때만 나온다', not page.locator('#shelfNote').is_visible())

        # 6) 읽고 있어요 / 다 읽었어요 → 표지가 책장으로 날아가 꽂힌다
        page.click('#currentBook [data-status="다 읽었어요"]')
        page.wait_for_timeout(120)
        n_fly = page.locator('.shelf-fly').count()
        check('「다 읽었어요」를 누르면 표지 클론이 떠서 날아간다', n_fly == 1, f'클론 {n_fly}개')
        if n_fly:
            fly_st = page.evaluate("""(() => {
                const el = document.querySelector('.shelf-fly');
                const cs = getComputedStyle(el);
                const r = el.getBoundingClientRect();
                return {pos: cs.position, z: cs.zIndex, w: r.width, h: r.height};
            })()""")
            check('날아가는 표지는 position: fixed · z-index: 9999',
                  fly_st['pos'] == 'fixed' and fly_st['z'] == '9999', fly_st)
            check('날아가는 표지는 책 표지 크기에서 출발한다 (폭 92px)',
                  abs(fly_st['w'] - 92) < 4 and abs(fly_st['h'] - 128) < 4, fly_st)
            page.screenshot(path=os.path.join(OUT, '11-책장-날아가는중.png'))
        # 착지할 때까지 기다리며 pop 모션을 잡는다 (순간이라 몇 번 확인)
        pop = ''
        for _ in range(24):
            pop = page.evaluate("""(() => {
                const el = document.querySelector('#shelfBooks .shelf-book:not(.is-pending)');
                return el ? getComputedStyle(el).animationName : '';
            })()""")
            if 'shelfPop' in pop:
                break
            page.wait_for_timeout(70)
        check('책장에 꽂힌 표지가 통통 튀는 pop 모션을 한다', 'shelfPop' in pop, pop)
        try:
            page.wait_for_selector('#shelfBooks .shelf-book:not(.is-pending)', timeout=4000)
        except Exception:
            pass
        page.wait_for_timeout(200)
        n_shelf = page.locator('#shelfBooks .shelf-book').count()
        check('날아간 책이 책장에 꽂힌다 (1권)', n_shelf == 1, f'{n_shelf}권')
        check('책장 권수 표시가 1권으로 바뀐다', '1권' in page.inner_text('#shelfTitle'), page.inner_text('#shelfTitle'))
        shelf_src = page.get_attribute('#shelfBooks .shelf-book img', 'src')
        check('책장에 꽂힌 표지는 그 책 표지다', shelf_src == B00_COVER, shelf_src)
        check('착지 뒤 토스트로 알려 준다',
              '📚' in page.inner_text('#toast') and '책장에 쏙 들어갔어요' in page.inner_text('#toast'),
              page.inner_text('#toast'))
        check('날아간 표지 클론은 착지 뒤 사라진다', page.locator('.shelf-fly').count() == 0)
        check('책이 꽂히면 안내문이 나온다', page.locator('#shelfNote').is_visible())
        check('책장 표지를 누를 수 있는 버튼으로 만든다',
              page.evaluate("document.querySelector('#shelfBooks .shelf-book').tagName") == 'BUTTON')
        page.locator('#shelfSection').screenshot(path=os.path.join(OUT, '11-책장.png'))

        st = page.evaluate("window.__unnies.state.progress.find(p => p.bookId==='b00' && p.name==='순희')?.status")
        check('「다 읽었어요」가 내 진도로 저장된다', st == '다 읽었어요', st)

        # 7) 책 펼치기 + 교보문고 링크
        page.locator('#bookList .book-head').first.click()
        page.wait_for_timeout(300)
        body = page.locator('#bookList .book-body').first
        check('책을 누르면 상세가 펼쳐진다', body.is_visible())
        b1_href = page.locator('#bookList .book-body .kb-btn').first.get_attribute('href')
        check('펼친 책에도 교보문고 링크가 있다', b1_href and b1_href.startswith('https://product.kyobobook.co.kr/detail/'), b1_href)
        shot(page, '06-도서실-펼침')

        # 8) 책 수정 창의 교보문고 링크 칸
        def open_first_edit():
            page.evaluate("""(() => {
                const it = document.querySelectorAll('#bookList .book-item')[0];
                const body = it.querySelector('.book-body');
                if (body.hidden) it.querySelector('.book-head').click();
            })()""")
            page.wait_for_timeout(250)
            page.locator('#bookList [data-edit]').first.click()
            page.wait_for_timeout(400)

        open_first_edit()
        check('✏️ 책 수정 창이 열린다', page.locator('#bookModal').is_visible())
        link_val = page.input_value('#bLink')
        check('책 수정 창에 교보문고 링크가 채워져 있다', link_val.startswith('https://product.kyobobook.co.kr/'), link_val)
        shot(page, '07-책수정')
        page.fill('#bLink', 'https://product.kyobobook.co.kr/detail/S000221663869')
        page.click('#bookSubmit')
        page.wait_for_timeout(500)
        b1_href2 = page.evaluate("""(() => {
            const it = document.querySelectorAll('#bookList .book-item')[0];
            return it.querySelector('.kb-btn').getAttribute('href');
        })()""")
        check('수정 창에서 넣은 링크가 버튼에 반영된다', b1_href2 == 'https://product.kyobobook.co.kr/detail/S000221663869', b1_href2)

        # 9) 새 책 추가 (링크 없이 → 자동 검색 주소 + 기본 표지)
        page.click('#openBookForm')
        page.wait_for_timeout(300)
        page.fill('#bTitle', '테스트 새 책')
        page.fill('#bAuthor', '테스트 지은이')
        page.click('#bookSubmit')
        page.wait_for_timeout(500)
        check('새 책이 추가된다', '테스트 새 책' in page.inner_text('#bookList'))
        new_thumb = page.evaluate("""(() => {
            const items = Array.from(document.querySelectorAll('#bookList .book-item'));
            const it = items.find(el => el.innerText.indexOf('테스트 새 책') >= 0);
            if (!it) return null;
            return it.querySelector('.book-thumb img').getAttribute('src');
        })()""")
        check('새 책은 기본 표지로 안전하게 나온다', new_thumb and new_thumb.endswith('icons/cover-placeholder.svg'), new_thumb)
        page.evaluate("""(() => {
            const items = Array.from(document.querySelectorAll('#bookList .book-item'));
            const it = items.find(el => el.innerText.indexOf('테스트 새 책') >= 0);
            it.querySelector('.book-head').click();
        })()""")
        page.wait_for_timeout(300)
        new_kb = page.evaluate("""(() => {
            const items = Array.from(document.querySelectorAll('#bookList .book-item'));
            const it = items.find(el => el.innerText.indexOf('테스트 새 책') >= 0);
            return it.querySelector('.kb-btn').getAttribute('href');
        })()""")
        check('링크 없는 새 책은 제목으로 교보문고에서 찾아 준다',
              new_kb.startswith('https://search.kyobobook.co.kr/search?keyword='), new_kb)

        # 10) 한 문장 남기기
        page.locator('#currentBook [data-line]').click()
        page.wait_for_timeout(300)
        page.fill('#lineText', '부는 운이 아니라 태도의 문제라는 말이 남았습니다.')
        page.click('#lineSave')
        page.wait_for_timeout(400)
        check('한 문장이 현재 책에 보인다', '부는 운이 아니라' in page.inner_text('#currentBook'))

        # 11) 영상 올리기 창 — 링크 + 올린 사람 두 칸, 제목 자동
        page.click('.tab-btn[data-tab="meeting"]')
        page.wait_for_timeout(300)
        page.click('#openVideoForm')
        page.wait_for_timeout(300)
        n_inputs = page.evaluate("""(() => {
            const f = document.querySelector('#videoForm');
            return f.querySelectorAll('input[type=text], textarea').length;
        })()""")
        check('영상 올리기 창의 입력칸이 2개뿐이다 (링크·올린 사람)', n_inputs == 2, f'{n_inputs}개')
        check('「영상 제목」 입력칸이 없다', page.locator('#vTitle').count() == 0)
        check('「질문」 입력칸이 없다', page.locator('#vQ1').count() == 0 and page.locator('#vQ2').count() == 0)
        page.fill('#vUrl', 'https://youtu.be/dQw4w9WgXcQ?si=abc')
        page.wait_for_timeout(900)
        check('링크를 넣으면 미리보기 썸네일이 뜬다', page.locator('#vPreview').is_visible())
        auto = page.inner_text('#vPreviewTitle')
        check('링크에서 영상 제목을 자동으로 가져와 보여 준다', '자동으로 가져온 영상 제목' in auto, auto)
        shot(page, '05-영상올리기')
        page.click('#videoForm button[type="submit"]')
        page.wait_for_timeout(700)
        nt = page.inner_text('.video-title')
        check('올린 영상 제목이 자동으로 채워져 저장된다', '자동으로 가져온 영상 제목' in nt, nt[:60])
        vid = page.evaluate("window.__unnies.state.videos[window.__unnies.state.videos.length-1].videoId")
        check('유튜브 URL에서 videoId를 자동으로 뽑는다', vid == 'dQw4w9WgXcQ', vid)

        # 12) 제목을 못 가져오면 기본 제목으로
        page.unroute('**noembed.com/**')
        page.route('**noembed.com/**', lambda route: route.abort())
        page.route('**youtube.com/oembed**', lambda route: route.abort())
        page.click('#openVideoForm')
        page.wait_for_timeout(300)
        page.fill('#vUrl', 'https://youtu.be/aqz-KE-bpKQ')
        page.wait_for_timeout(1200)
        fail_msg = page.inner_text('#vPreviewTitle')
        check('제목을 못 가져오면 안내 문구가 나온다', '이번 주 모임 영상' in fail_msg, fail_msg)
        page.click('#videoForm button[type="submit"]')
        page.wait_for_timeout(900)
        last_title = page.evaluate("window.__unnies.state.videos[window.__unnies.state.videos.length-1].title")
        check('제목을 못 가져와도 기본 제목으로 올라간다', last_title == '이번 주 모임 영상', last_title)

        # 13) 지난 이야기 — 영상 아카이브 + 책 한 문장
        page.click('.tab-btn[data-tab="archive"]')
        page.wait_for_timeout(400)
        n_arc = page.locator('#archiveList .archive-item').count()
        check('지난 이야기에 지난 영상이 쌓인다', n_arc >= 3, f'{n_arc}개')
        check('지난 이야기에 질문·생각 섹션이 없다',
              page.locator('#archiveList .question-item').count() == 0 and
              page.locator('#archiveList .comment').count() == 0)
        page.locator('#archiveList summary').first.click()
        page.wait_for_timeout(300)
        check('지난 영상을 펼치면 다시 보기 버튼이 있다',
              page.locator('#archiveList .archive-body .btn').first.is_visible())

        # 지난 영상에도 「✏️ 링크 수정」 버튼
        n_arc_edit = page.locator('#archiveList [data-edit-video]').count()
        check('지난 이야기 영상마다 「링크 수정」 버튼이 있다', n_arc_edit == n_arc, f'{n_arc_edit}개 / 영상 {n_arc}개')
        arc_h = page.evaluate("""(() => {
            const bs = Array.from(document.querySelectorAll('#archiveList .archive-body .btn'));
            return bs.length ? Math.min.apply(null, bs.map(b => b.getBoundingClientRect().height)) : 0;
        })()""")
        check('지난 이야기의 버튼(다시 보기·링크 수정) 높이 52px 이상', arc_h >= 52, f'{arc_h:.0f}px')

        page.locator('#archiveList .archive-item').nth(1).locator('summary').click()
        page.wait_for_timeout(300)
        page.locator('#archiveList .archive-item').nth(1).locator('[data-edit-video]').click()
        page.wait_for_timeout(400)
        check('지난 영상의 「링크 수정」을 누르면 그 영상 링크가 채워진 창이 열린다',
              page.locator('#videoModal').is_visible() and page.input_value('#vUrl') != '',
              page.input_value('#vUrl'))
        page.fill('#vUrl', 'https://www.youtube.com/watch?v=9bZkp7q19f0')
        page.wait_for_timeout(900)
        page.click('#videoSubmit')
        page.wait_for_timeout(700)
        check('지난 영상 링크를 고치면 그 영상만 바뀐다',
              page.evaluate('window.__unnies.state.videos[1].videoId') == '9bZkp7q19f0',
              page.evaluate('window.__unnies.state.videos[1].videoId'))
        check('제목을 못 가져오면 「이번 주 모임 영상」으로 안전하게 저장된다',
              page.evaluate('window.__unnies.state.videos[1].title') == '이번 주 모임 영상',
              page.evaluate('window.__unnies.state.videos[1].title'))
        check('지난 영상을 고쳐도 이번 주 영상은 그대로다',
              page.evaluate('window.__unnies.state.videos[0].videoId') == '3JZ_D3ELwOQ',
              page.evaluate('window.__unnies.state.videos[0].videoId'))
        check('지난 영상을 고쳐도 영상 수는 그대로다',
              page.evaluate('window.__unnies.state.videos.length') == n_arc,
              page.evaluate('window.__unnies.state.videos.length'))
        check('책 한 문장 모아보기가 있다', page.locator('#oneLinerList .oneliner').count() >= 1)
        shot(page, '08-지난이야기')

        # 14) 연결 설정 → 시트 모드
        page.click('#settingsBtn')
        page.wait_for_timeout(300)
        check('연결 설정 창에 미리 넣어 둔 모임 주소가 채워져 있다',
              page.input_value('#sApi') == DEFAULT_API, page.input_value('#sApi')[:60])
        page.fill('#sApi', f'http://127.0.0.1:{API_PORT}/exec')
        page.click('#settingsSave')
        page.wait_for_timeout(1600)
        chip = page.get_attribute('#syncChip', 'data-state')
        check('구글 시트 주소를 넣으면 연결 상태가 바뀐다', chip == 'online', chip)
        shot(page, '09-시트연결')

        # 15) 새로고침 후에도 유지 + 시트에 표지/링크 칸이 없어도 표지가 나온다
        page.reload(wait_until='load')
        page.wait_for_timeout(1400)
        check('새로고침해도 이름이 유지된다', page.inner_text('#meName') == '순희')
        check('새로고침 후에도 시트 연결이 유지된다', page.get_attribute('#syncChip', 'data-state') == 'online')
        page.click('.tab-btn[data-tab="books"]')
        page.wait_for_timeout(500)
        src2 = page.get_attribute('#currentBook img.book-cover-img', 'src')
        check('시트 모드에서도 표지가 그대로 보인다', src2 == B00_COVER, src2)
        href2 = page.get_attribute('#currentBook .kb-btn', 'href')
        check('시트 모드에서도 교보문고 링크가 살아 있다', href2 == B00_LINK, href2)
        shot(page, '10-새로고침후')

        # 15b) 시트 연결 모드 — 링크 수정이 시트(모의 서버)에도 저장된다 (updateVideo)
        page.click('.tab-btn[data-tab="meeting"]')
        page.wait_for_timeout(400)
        check('시트 모드에서도 이번 주 영상이 새 영상(eQj7ClzdQA0)이다',
              'eQj7ClzdQA0' in (page.get_attribute('#videoCard .thumb-wrap img', 'src') or ''),
              page.get_attribute('#videoCard .thumb-wrap img', 'src'))
        page.click('#videoCard [data-edit-video]')
        page.wait_for_timeout(400)
        page.fill('#vUrl', 'https://youtu.be/ScMzIvxBSi4')
        page.wait_for_timeout(900)
        page.click('#videoSubmit')
        page.wait_for_timeout(1300)
        try:
            remote = json.loads(urllib.request.urlopen(f'http://127.0.0.1:{API_PORT}/exec', timeout=5).read().decode('utf-8'))
            rv = {v['id']: v for v in remote.get('videos', [])}
            got = rv.get('v_sample_01') or {}
            check('시트(모의 서버)에 updateVideo 로 고친 링크가 저장된다',
                  got.get('videoId') == 'ScMzIvxBSi4' and 'ScMzIvxBSi4' in str(got.get('url')),
                  {k: got.get(k) for k in ('id', 'url', 'videoId', 'title')})
        except Exception as e:
            check('시트(모의 서버)에 updateVideo 로 고친 링크가 저장된다', False, e)
        check('시트 모드에서 고쳐도 영상이 늘어나지 않는다',
              page.evaluate('window.__unnies.state.videos.length') == 2,
              page.evaluate('window.__unnies.state.videos.length'))
        page.click('.tab-btn[data-tab="books"]')
        page.wait_for_timeout(400)

        # ───────── ↕️ 책 순서 바꾸기 ─────────
        page.click('#reorderToggle')
        page.wait_for_timeout(500)
        check('「↕️ 순서 바꾸기」를 켜면 순서 목록이 나온다', page.locator('#reorderList').is_visible())
        check('순서를 바꾸는 동안 「지금 읽는 책」 카드는 감춘다', not page.locator('#currentBook').is_visible())
        check('순서 바꾸는 동안 「+ 새 책 추가」는 감춘다', not page.locator('#openBookForm').is_visible())
        check('순서 바꾸는 동안 책장은 깔끔히 감춘다', not page.locator('#shelfSection').is_visible())
        t_txt = page.inner_text('#reorderToggle')
        check('상단 버튼이 「✅ 순서 저장(완료)」로 바뀐다', '순서 저장' in t_txt, t_txt)

        n_state = page.evaluate("window.__unnies.state.books.length")
        n_items = page.locator('#reorderList .book-item').count()
        check('전체 책이 한 목록에 나온다 (지금 읽는 책 포함)', n_items == n_state, f'목록 {n_items} / 책 {n_state}')
        cur_badge = page.evaluate("""(() => {
            const it = document.querySelector('#reorderList .book-item.is-current');
            return it ? it.querySelector('.book-title').textContent.trim() : '';
        })()""")
        check('목록에서도 「지금 읽는 책」이 표시된다', cur_badge == '불변의 법칙', cur_badge)
        n_move = page.locator('#reorderList [data-move]').count()
        check('책마다 ⬆️ 위로·⬇️ 아래로 버튼이 있다', n_move == n_items * 2, f'{n_move}개')
        move_h = page.evaluate("""(() => {
            const bs = Array.from(document.querySelectorAll('#reorderList [data-move]'));
            return Math.min.apply(null, bs.map(b => b.getBoundingClientRect().height));
        })()""")
        check('⬆️/⬇️ 버튼 터치 영역이 48px 이상', move_h >= 48, f'{move_h:.0f}px')
        check('맨 위 책의 ⬆️는 누를 수 없다', page.locator('#reorderList .book-item').first.locator('[data-move="up"]').is_disabled())
        check('맨 아래 책의 ⬇️는 누를 수 없다', page.locator('#reorderList .book-item').last.locator('[data-move="down"]').is_disabled())

        def book_state(title):
            return page.evaluate("""(t) => {
                const b = window.__unnies.state.books.find(x => x.title === t);
                return b ? { order: b.order, start: b.startDate || '', end: b.endDate || '' } : null;
            }""", title)

        def order_titles(n=3):
            return page.evaluate("""(n) => Array.from(document.querySelectorAll('#reorderList .book-item'))
                .slice(0, n).map(it => it.querySelector('.book-title').textContent.trim())""", n)

        shot(page, '13-순서바꾸기')
        before_titles = order_titles(2)
        b_before = book_state(before_titles[0])
        n_before = book_state(before_titles[1])
        check('처음 두 책은 불변의 법칙 → 시추에이티드',
              before_titles == ['불변의 법칙', '시추에이티드'], before_titles)

        page.click('#reorderList .book-item:nth-child(1) [data-move="down"]')
        page.wait_for_timeout(600)
        after_titles = order_titles(2)
        check('⬇️를 누르면 이웃한 두 책의 자리가 실제로 바뀐다',
              after_titles == [before_titles[1], before_titles[0]], after_titles)
        b_after = book_state(before_titles[0])
        n_after = book_state(before_titles[1])
        check('불변의 법칙이 이웃 책의 순번·시작일·마치는 날을 받는다',
              b_after == n_before, f'{b_before} → {b_after} / 이웃 {n_before}')
        check('시추에이티드가 불변의 법칙의 순번·기간을 받는다',
              n_after == b_before, f'{n_before} → {n_after} / 이웃 {b_before}')
        check('순서를 바꾸면 「지금 읽는 책」 표시도 옮겨 간다',
              page.evaluate("""(() => {
                  const it = document.querySelector('#reorderList .book-item.is-current');
                  return it ? it.querySelector('.book-title').textContent.trim() : '';
              })()""") == '시추에이티드')
        saved = page.evaluate("""(() => {
            const st = JSON.parse(localStorage.getItem('unnies_state_v1'));
            const a = st.books.find(b => b.title === '시추에이티드');
            return { order: a.order, start: a.startDate, end: a.endDate };
        })()""")
        check('바꾼 순서가 이 기기에 먼저 저장된다', saved == b_before, saved)

        # 시트(Apps Script)에도 두 건이 저장됐는지 — 모의 서버에 남은 값으로 확인
        try:
            remote = json.loads(urllib.request.urlopen(f'http://127.0.0.1:{API_PORT}/exec', timeout=5).read().decode('utf-8'))
            r_books = {b['title']: b for b in remote.get('books', [])}
            rb = r_books.get('불변의 법칙') or {}
            rn = r_books.get('시추에이티드') or {}
            check('시트에도 두 책의 순서·기간이 저장된다 (updateBook 2건)',
                  str(rb.get('order')) == str(n_before['order']) and str(rb.get('startDate')) == n_before['start']
                  and str(rn.get('order')) == str(b_before['order']) and str(rn.get('startDate')) == b_before['start'],
                  f"{rb.get('title')}={rb.get('order')},{rb.get('startDate')} / {rn.get('title')}={rn.get('order')},{rn.get('startDate')}")
        except Exception as e:
            check('시트에도 두 책의 순서·기간이 저장된다 (updateBook 2건)', False, e)

        # ⬇️를 한 번 더 눌러 제자리로 되돌리기
        page.click('#reorderList .book-item:nth-child(1) [data-move="down"]')
        page.wait_for_timeout(600)
        check('한 번 더 누르면 제자리로 돌아온다', order_titles(2) == before_titles, order_titles(2))

        # 마무리: 순서 저장(완료) → 원래 화면으로
        page.click('#reorderToggle')
        page.wait_for_timeout(600)
        check('「✅ 순서 저장(완료)」를 누르면 원래 도서실 화면으로 돌아온다',
              page.locator('#currentBook').is_visible() and not page.locator('#reorderList').is_visible())
        check('버튼 이름이 「↕️ 순서 바꾸기」로 돌아온다', '순서 바꾸기' in page.inner_text('#reorderToggle'))
        check('완료 뒤 「지금 읽는 책」이 다시 불변의 법칙이다', page.inner_text('#currentBook .cb-title').strip() == '불변의 법칙')

        # 새로고침해도 유지되는지 (한 번 더 바꾸고 새로고침)
        page.click('#reorderToggle')
        page.wait_for_timeout(400)
        page.click('#reorderList .book-item:nth-child(1) [data-move="down"]')
        page.wait_for_timeout(900)
        page.reload(wait_until='load')
        page.wait_for_timeout(1500)
        page.click('.tab-btn[data-tab="books"]')
        page.wait_for_timeout(500)
        check('새로고침해도 바꾼 순서가 그대로다',
              page.inner_text('#currentBook .cb-title').strip() == '시추에이티드',
              page.inner_text('#currentBook .cb-title'))
        check('새로고침 뒤에도 「지금 읽는 책」이 오늘 날짜로 올바르게 표시된다',
              '마치는 날까지' in page.inner_text('#currentBook'), page.inner_text('#currentBook .cb-period'))
        check('새로고침 뒤 「이어서 읽을 책」 1번은 불변의 법칙이다',
              page.inner_text('#bookList .book-item:nth-child(1) .book-title').strip() == '불변의 법칙',
              page.inner_text('#bookList .book-item:nth-child(1) .book-title'))
        shot(page, '14-순서바꾼뒤')

        # 원래대로 되돌려 두기 (다음 검사에 영향 없게)
        page.evaluate("window.__unnies.setReorderMode(false)")
        page.wait_for_timeout(300)

        # 16) 콘솔 오류
        check('브라우저 콘솔 오류 0건 (우리 코드 기준)', len(console_errors) == 0, console_errors[:3])
        check('자바스크립트 예외 0건', len(page_errors) == 0, page_errors[:3])
        if third_party_errors:
            print('  (참고) 외부/차단 요청 관련 메시지:', third_party_errors[:3])

        # 17) 넓은 화면
        ctx2 = browser.new_context(viewport={'width': 1024, 'height': 800}, locale='ko-KR')
        p2 = ctx2.new_page()
        p2.goto(BASE + '/index.html?demo=1', wait_until='load')
        p2.wait_for_timeout(600)
        if p2.locator('#nameGate').is_visible():
            p2.fill('#gateName', '순희'); p2.click('#gateGo'); p2.wait_for_timeout(400)
        p2.screenshot(path=os.path.join(OUT, '11-데스크톱.png'))
        check('넓은 화면에서도 레이아웃이 무너지지 않는다',
              p2.evaluate("document.querySelector('main').getBoundingClientRect().width") <= 760)
        p2.click('.tab-btn[data-tab="books"]')
        p2.wait_for_timeout(400)
        p2.screenshot(path=os.path.join(OUT, '12-데스크톱-도서실.png'))

        p2.click('.tab-btn[data-tab="album"]')
        p2.wait_for_timeout(400)
        wide = p2.evaluate("""(() => {
            const c = document.querySelector('.photo-card-empty').getBoundingClientRect();
            const m = document.querySelector('main').getBoundingClientRect();
            return {card: Math.round(c.width), main: Math.round(m.width),
                    cols: getComputedStyle(document.querySelector('#photoGrid')).gridTemplateColumns};
        })()""")
        check('넓은 화면에서도 오늘 빈 자리는 한 칸 전체로 넓게 나온다',
              wide['card'] >= wide['main'] - 30, wide)
        p2.screenshot(path=os.path.join(OUT, '12b-데스크톱-앨범.png'))

        # 18) 순번·날짜가 없는 책도 안전하게 움직이는지 (별도 기기 상태에서)
        ctx3 = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True,
                                   locale='ko-KR', timezone_id='Asia/Seoul', service_workers='block')
        p3 = ctx3.new_page()
        err3 = []
        p3.on('pageerror', lambda e: err3.append(str(e)))
        p3.goto(BASE + '/index.html?demo=1', wait_until='load')
        p3.wait_for_timeout(600)
        if p3.locator('#nameGate').is_visible():
            p3.fill('#gateName', '순희'); p3.click('#gateGo'); p3.wait_for_timeout(400)
        p3.click('.tab-btn[data-tab="books"]')
        p3.wait_for_timeout(400)
        p3.evaluate("""(() => {
            const st = window.__unnies.state;
            st.books.push({ id: 'bx_nodate', title: '날짜 없는 시험책', author: '', status: '시작 전', startDate: '', endDate: '' });
            window.__unnies.setReorderMode(true);
        })()""")
        p3.wait_for_timeout(400)
        titles3 = p3.evaluate("""Array.from(document.querySelectorAll('#reorderList .book-item')).map(it => it.querySelector('.book-title').textContent.trim())""")
        idx3 = titles3.index('날짜 없는 시험책') if '날짜 없는 시험책' in titles3 else -1
        check('순번·날짜가 없는 책도 목록에 나온다', idx3 >= 0, f'{idx3 + 1}번째 / {len(titles3)}권')
        if 0 <= idx3 < len(titles3) - 1:
            p3.click(f'#reorderList .book-item:nth-child({idx3 + 1}) [data-move="down"]')
            p3.wait_for_timeout(500)
            titles4 = p3.evaluate("""Array.from(document.querySelectorAll('#reorderList .book-item')).map(it => it.querySelector('.book-title').textContent.trim())""")
            check('순번·날짜가 없어도 ⬇️로 이웃 책과 자리가 바뀐다',
                  titles4.index('날짜 없는 시험책') == idx3 + 1, f'{idx3 + 1} → {titles4.index("날짜 없는 시험책") + 1}')
        else:
            check('순번·날짜가 없어도 ⬇️로 이웃 책과 자리가 바뀐다', False, '맨 아래라 이동할 수 없음')
        keep3 = p3.evaluate("""(() => {
            const s = window.__unnies.state.books;
            const n = s.find(x => x.id === 'bx_nodate');
            const o = s.find(x => x.id === 'b00');
            return { n: [n.startDate || '', n.endDate || ''], o: [o.startDate || '', o.endDate || ''] };
        })()""")
        check('날짜가 없는 책을 옮겨도 다른 책의 읽는 기간은 그대로다',
              keep3['o'] == ['2026-11-21', '2026-12-04'] and keep3['n'] == ['', ''], keep3)
        check('순번·날짜가 없는 책을 옮겨도 자바스크립트 예외가 없다', len(err3) == 0, err3[:2])
        ctx3.close()

        # 19) 모션 줄이기(prefers-reduced-motion) — 날지 않고 바로 꽂힌다
        ctx4 = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True,
                                   locale='ko-KR', timezone_id='Asia/Seoul', service_workers='block',
                                   reduced_motion='reduce')
        p4 = ctx4.new_page()
        err4 = []
        p4.on('pageerror', lambda e: err4.append(str(e)))
        p4.goto(BASE + '/index.html?demo=1', wait_until='load')
        p4.wait_for_timeout(600)
        if p4.locator('#nameGate').is_visible():
            p4.fill('#gateName', '순희'); p4.click('#gateGo'); p4.wait_for_timeout(400)
        p4.click('.tab-btn[data-tab="books"]')
        p4.wait_for_timeout(400)
        p4.click('#currentBook [data-status="다 읽었어요"]')
        p4.wait_for_timeout(120)
        check('모션 줄이기를 켜 두면 표지가 날아가지 않는다', p4.locator('.shelf-fly').count() == 0,
              p4.locator('.shelf-fly').count())
        check('모션 줄이기를 켜 두면 바로 책장에 꽂힌다',
              p4.locator('#shelfBooks .shelf-book').count() == 1 and '1권' in p4.inner_text('#shelfTitle'),
              p4.inner_text('#shelfTitle'))
        check('모션 줄이기에서도 자바스크립트 예외가 없다', len(err4) == 0, err4[:2])
        ctx4.close()

        # 20) 목록의 책 완독 · 표지 좌표가 없어도 · 책장 표지를 누르면 그 책으로
        ctx5 = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True,
                                   locale='ko-KR', timezone_id='Asia/Seoul', service_workers='block')
        p5 = ctx5.new_page()
        err5 = []
        p5.on('pageerror', lambda e: err5.append(str(e)))
        p5.goto(BASE + '/index.html?demo=1', wait_until='load')
        p5.wait_for_timeout(600)
        if p5.locator('#nameGate').is_visible():
            p5.fill('#gateName', '순희'); p5.click('#gateGo'); p5.wait_for_timeout(400)
        p5.click('.tab-btn[data-tab="books"]')
        p5.wait_for_timeout(400)
        p5.locator('#bookList .book-head').first.click()
        p5.wait_for_timeout(300)
        p5.locator('#bookList .book-item').first.locator('[data-status="다 읽었어요"]').click()
        p5.wait_for_timeout(1200)
        check('목록에서 완독해도 책장에 꽂힌다',
              '1권' in p5.inner_text('#shelfTitle') and p5.locator('#shelfBooks .shelf-book').count() == 1,
              p5.inner_text('#shelfTitle'))
        p5.evaluate("window.__unnies.setProgress('b02', '다 읽었어요')")
        p5.wait_for_timeout(600)
        check('표지 위치를 못 구해도 책장에 안전하게 꽂힌다',
              '2권' in p5.inner_text('#shelfTitle') and p5.locator('.shelf-fly').count() == 0,
              p5.inner_text('#shelfTitle'))

        p5.evaluate("window.scrollTo(0, 0)")
        p5.wait_for_timeout(400)
        p5.click('#shelfBooks [data-shelf-book="b01"]')
        p5.wait_for_timeout(900)
        focus = p5.evaluate("""(() => {
            const it = document.querySelector('#bookList .book-item[data-book="b01"]');
            if (!it) return null;
            const body = it.querySelector('.book-body');
            const r = it.getBoundingClientRect();
            return {open: !body.hidden, top: Math.round(r.top), bottom: Math.round(r.bottom),
                    vh: window.innerHeight, flash: it.className.indexOf('is-flash') >= 0};
        })()""")
        check('책장의 표지를 누르면 그 책이 펼쳐진다', bool(focus and focus['open']), focus)
        check('책장의 표지를 누르면 그 책 카드로 스크롤된다',
              bool(focus and focus['top'] < focus['vh'] and focus['bottom'] > 0), focus)
        check('찾은 책 카드가 반짝 표시된다', bool(focus and focus['flash']), focus)
        check('책장 이동에서 자바스크립트 예외가 없다', len(err5) == 0, err5[:2])
        ctx5.close()

        # 21) 예전 데모 기기의 도서 목록을 새 시드(2027년 교차 배치)로 갱신
        ctx6 = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True,
                                   locale='ko-KR', timezone_id='Asia/Seoul', service_workers='block')
        p6 = ctx6.new_page()
        err6 = []
        p6.on('pageerror', lambda e: err6.append(str(e)))
        p6.goto(BASE + '/index.html?demo=1', wait_until='load')
        p6.wait_for_timeout(700)
        if p6.locator('#nameGate').is_visible():
            p6.fill('#gateName', '순희'); p6.click('#gateGo'); p6.wait_for_timeout(400)
        p6.evaluate("""() => {
            const st = JSON.parse(localStorage.getItem('unnies_state_v1'));
            const a = st.books.find(b => b.id === 'b00');
            const b = st.books.find(b => b.id === 'b01');
            const oa = a.order, sa = a.startDate, ea = a.endDate;
            a.order = b.order; a.startDate = b.startDate; a.endDate = b.endDate;
            a.title = '불변의 법칙 (내 낙서)';
            b.order = oa; b.startDate = sa; b.endDate = ea;
            a.oneLiner = '내가 남긴 한 문장'; a.oneLinerBy = '순희';
            st.progress = st.progress.filter(x => x.name !== '순희');
            st.progress.push({bookId: 'b01', name: '순희', status: '다 읽었어요', updatedAt: '2026-11-20T10:00:00+09:00'});
            st.books.push({id: 'b_my', order: 99, title: '내가 추가한 책', author: '나', status: '시작 전', startDate: '', endDate: ''});
            localStorage.setItem('unnies_state_v1', JSON.stringify(st));
            localStorage.removeItem('unnies_seed_v1');
        }""")
        p6.reload(wait_until='load')
        p6.wait_for_timeout(1200)
        p6.click('.tab-btn[data-tab="books"]')
        p6.wait_for_timeout(500)
        seed = p6.evaluate("""(() => {
            const st = window.__unnies.state;
            const pick = id => { const b = st.books.find(x => x.id === id); return b ? {title: b.title, order: b.order, start: b.startDate, end: b.endDate} : null; };
            const prog = st.progress.find(p => p.bookId === 'b01' && p.name === '순희');
            return {b00: pick('b00'), b01: pick('b01'),
                    my: !!st.books.find(x => x.id === 'b_my'),
                    oneLiner: st.books.find(x => x.id === 'b00').oneLiner,
                    prog: prog ? prog.status : null,
                    version: localStorage.getItem('unnies_seed_v1')};
        })()""")
        check('예전 기기의 기본 책 순서가 새 시드로 갱신된다',
              seed['b00']['order'] == 0 and seed['b01']['order'] == 1, seed['b00'])
        check('예전 기기의 기본 책 제목·읽는 기간도 새 시드로 갱신된다',
              seed['b00']['title'] == '불변의 법칙' and seed['b00']['start'] == '2026-11-21'
              and seed['b00']['end'] == '2026-12-04', seed['b00'])
        check('시드 갱신 뒤에도 내가 추가한 책은 그대로다', seed['my'])
        check('시드 갱신 뒤에도 한 문장은 그대로다', seed['oneLiner'] == '내가 남긴 한 문장', seed['oneLiner'])
        check('시드 갱신 뒤에도 읽은 진도는 그대로다', seed['prog'] == '다 읽었어요', seed['prog'])
        check('시드 버전이 기기에 기록된다', str(seed['version']) == '2', seed['version'])
        check('시드 갱신 기기에서도 책장에 완독한 책이 보인다',
              '1권' in p6.inner_text('#shelfTitle'), p6.inner_text('#shelfTitle'))

        p6.evaluate("""() => {
            const st = JSON.parse(localStorage.getItem('unnies_state_v1'));
            const b = st.books.find(x => x.id === 'b02');
            b.title = '내가 고쳐 부른 제목';
            b.custom = true;
            localStorage.setItem('unnies_state_v1', JSON.stringify(st));
            localStorage.removeItem('unnies_seed_v1');
        }""")
        p6.reload(wait_until='load')
        p6.wait_for_timeout(1200)
        keep = p6.evaluate("""(() => {
            const b = window.__unnies.state.books.find(x => x.id === 'b02');
            return b ? b.title : null;
        })()""")
        check('내가 직접 고친 책 제목은 시드 갱신이 덮어쓰지 않는다', keep == '내가 고쳐 부른 제목', keep)

        p6.click('#settingsBtn')
        p6.wait_for_timeout(300)
        check('⚙️ 연결 설정에 「도서 목록 기본값으로 새로고침」이 있다', p6.locator('#refreshSeed').is_visible())
        p6.click('#refreshSeed')
        p6.wait_for_timeout(400)
        check('도서 목록 기본값 새로고침은 한 번 더 물어본다', p6.locator('#confirmModal').is_visible())
        p6.click('#confirmYes')
        p6.wait_for_timeout(700)
        fixed = p6.evaluate("""(() => {
            const st = window.__unnies.state;
            const b = st.books.find(x => x.id === 'b02');
            const a = st.books.find(x => x.id === 'b00');
            const prog = st.progress.find(p => p.bookId === 'b01' && p.name === '순희');
            return {title: b ? b.title : null, oneLiner: a.oneLiner, prog: prog ? prog.status : null};
        })()""")
        check('기본값 새로고침을 누르면 책 제목이 기본값으로 돌아간다', fixed['title'] == '머니 트렌드 2027', fixed['title'])
        check('기본값 새로고침 뒤에도 한 문장·읽은 진도는 남는다',
              fixed['oneLiner'] == '내가 남긴 한 문장' and fixed['prog'] == '다 읽었어요', fixed)
        check('시드 갱신·새로고침에서 자바스크립트 예외가 없다', len(err6) == 0, err6[:2])
        ctx6.close()

        # 22) 📸 우리 앨범 — 오늘 빈 자리 · 바로 사진 넣기 · 사진+날짜만 · 크게 보기 · 삭제 · 새로고침 유지
        ctx7 = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True,
                                   locale='ko-KR', timezone_id='Asia/Seoul', service_workers='block')
        p7 = ctx7.new_page()
        err7, con7 = [], []
        p7.on('pageerror', lambda e: err7.append(str(e)))

        def on_console7(m):
            if m.type != 'error':
                return
            text = m.text or ''
            if 'youtube' in text or 'noembed' in text or 'ERR_FAILED' in text or 'ERR_ABORTED' in text:
                return
            con7.append(text)
        p7.on('console', on_console7)

        p7.goto(BASE + '/index.html?demo=1', wait_until='load')
        p7.wait_for_timeout(700)
        if p7.locator('#nameGate').is_visible():
            p7.fill('#gateName', '순희'); p7.click('#gateGo'); p7.wait_for_timeout(400)

        tabinfo = p7.evaluate("""Array.from(document.querySelectorAll('.tab-btn')).map(b => ({
            tab: b.dataset.tab, label: b.querySelector('.tab-label').textContent.trim()}))""")
        check('하단 탭이 4개다 (이번 주 모임·도서실·지난 이야기·우리 앨범)',
              [t['tab'] for t in tabinfo] == ['meeting', 'books', 'archive', 'album'], tabinfo)
        check('넷째 탭 이름이 「우리 앨범」이다', tabinfo[-1]['label'] == '우리 앨범', tabinfo[-1]['label'])

        layout_js = """(() => {
            const bar = document.querySelector('.tabbar').getBoundingClientRect();
            const btns = Array.from(document.querySelectorAll('.tab-btn')).map(b => {
              const r = b.getBoundingClientRect();
              const l = b.querySelector('.tab-label');
              return {left: Math.round(r.left), right: Math.round(r.right), h: Math.round(r.height),
                      labW: l.scrollWidth, labBox: Math.round(l.getBoundingClientRect().width)};
            });
            return {vw: window.innerWidth, barW: Math.round(bar.width),
                    pageW: document.documentElement.scrollWidth, btns};
        })()"""
        lay = p7.evaluate(layout_js)
        check('390px 화면에서 탭 4개가 화면 안에 나란히 들어간다',
              lay['barW'] <= lay['vw'] and all(b['left'] >= 0 and b['right'] <= lay['vw'] for b in lay['btns']),
              f"탭바 {lay['barW']}px / 화면 {lay['vw']}px")
        check('탭 이름이 잘리지 않는다 (4개 모두)',
              all(b['labW'] <= b['labBox'] + 1 for b in lay['btns']),
              [(b['labW'], b['labBox']) for b in lay['btns']])
        check('탭 버튼 높이 48px 이상', min(b['h'] for b in lay['btns']) >= 48, [b['h'] for b in lay['btns']])
        check('앨범 탭이 생겨도 가로로 넘치는 부분이 없다', lay['pageW'] <= 390, f"{lay['pageW']}px")

        p7.click('#fontToggle')
        p7.wait_for_timeout(400)
        lay2 = p7.evaluate(layout_js)
        check('가+ 크게 보기에서도 탭 4개가 한 줄로 깔끔히 들어간다',
              all(b['left'] >= 0 and b['right'] <= lay2['vw'] for b in lay2['btns'])
              and all(b['labW'] <= b['labBox'] + 1 for b in lay2['btns']), lay2['btns'])
        check('가+ 크게 보기에서도 가로로 넘치지 않는다', lay2['pageW'] <= 390, f"{lay2['pageW']}px")
        shot(p7, '20-우리앨범-큰글씨')
        p7.click('#fontToggle')
        p7.wait_for_timeout(300)

        p7.click('.tab-btn[data-tab="album"]')
        p7.wait_for_timeout(500)
        check('우리 앨범 탭 상단에 「+ 오늘 인증샷 올리기」 버튼이 있다', p7.locator('#openPhotoForm').is_visible())
        add_h = p7.evaluate("document.querySelector('#openPhotoForm').getBoundingClientRect().height")
        check('인증샷 올리기 버튼이 크다 (높이 56px 이상)', add_h >= 56, f'{add_h:.0f}px')

        grid_txt = p7.inner_text('#photoGrid')
        check('예시 인증샷(11월 21일·11월 14일)이 없다',
              '11월 21일' not in grid_txt and '11월 14일' not in grid_txt, grid_txt)
        check('앨범에 미리 들어 있는 사진이 없다 (0장)',
              p7.evaluate('window.__unnies.photos.length') == 0,
              p7.evaluate('window.__unnies.photos.length'))
        check('오늘 날짜의 빈 자리 1개만 보인다',
              p7.locator('.photo-card').count() == 1 and p7.locator('.photo-card-empty').count() == 1,
              f"카드 {p7.locator('.photo-card').count()} / 빈 자리 {p7.locator('.photo-card-empty').count()}")
        today_card = p7.locator('.photo-card-empty')
        check('빈 자리의 날짜가 오늘(11월 28일 (토))이다',
              today_card.locator('.photo-date').inner_text().strip() == '11월 28일 (토)',
              today_card.locator('.photo-date').inner_text())
        check('빈 자리에 「+ 사진 추가」 안내가 있다',
              '사진 추가' in today_card.inner_text(), today_card.inner_text())
        check('빈 자리는 카드 전체가 누를 수 있는 버튼이다',
              p7.evaluate("document.querySelector('.photo-card-empty .photo-open').tagName") == 'BUTTON')
        check('카드에 한 줄 메모·올린 사람 자리가 없다',
              p7.locator('.photo-caption').count() == 0 and p7.locator('.photo-by').count() == 0)
        check('오늘 자리 카드가 가로로 넘치지 않는다',
              p7.evaluate("document.querySelector('.photo-card-empty').getBoundingClientRect().right") <= 390)
        shot(p7, '14-우리앨범')

        make_test_photo(TEST_PHOTO)
        p7.click('#openPhotoForm')
        p7.wait_for_timeout(400)
        check('올리기 창에는 사진 고르기와 모임 날짜만 있다',
              p7.locator('#photoFile').count() == 1 and p7.locator('#pDate').is_visible())
        check('올리기 창에 한 줄 메모·올린 사람 입력칸이 없다',
              p7.locator('#pCaption').count() == 0 and p7.locator('#pUploader').count() == 0)
        check('모임 날짜 기본값이 오늘이다', p7.input_value('#pDate') == TODAY, p7.input_value('#pDate'))
        p7.fill('#pDate', '2026-11-27')
        p7.set_input_files('#photoFile', TEST_PHOTO)
        p7.wait_for_selector('#photoSize[data-state="ok"]', timeout=25000)
        info = p7.evaluate('window.__unnies.lastPhoto')
        check('고른 사진이 바로 미리보기로 뜬다',
              p7.evaluate("(() => { const i = document.getElementById('photoPreview'); return i.naturalWidth > 0 && !document.getElementById('photoPreviewWrap').hidden; })()"),
              p7.inner_text('#photoSize'))
        check('사진을 긴 변 720px 이하로 줄인다', info['side'] <= 720, f"{info['width']}×{info['height']}")
        check('사진이 42,000자 이하로 줄어든다', info['chars'] <= 42000, f"{info['chars']:,}자")
        check('줄인 사진이 JPEG(base64)다', info['url'].startswith('data:image/jpeg;base64,'), info['url'][:30])
        shot(p7, '21-인증샷-올리기')
        p7.click('#photoSubmit')
        p7.wait_for_timeout(1000)
        check('올리면 앨범에 사진이 1장 생긴다',
              p7.locator('.photo-card:not(.photo-card-empty)').count() == 1,
              p7.locator('.photo-card:not(.photo-card-empty)').count())
        check('올린 사진의 날짜가 「11월 27일 (금)」로 보인다',
              p7.locator('.photo-card:not(.photo-card-empty) .photo-date').first.inner_text().strip() == '11월 27일 (금)',
              p7.locator('.photo-card:not(.photo-card-empty) .photo-date').first.inner_text())
        check('카드에는 날짜만 있고 메모·올린 사람은 안 보인다',
              p7.evaluate("""(() => {
                  const c = document.querySelector('.photo-card:not(.photo-card-empty)');
                  return c.querySelectorAll('.photo-caption, .photo-by').length === 0
                      && c.innerText.trim() === '11월 27일 (금)';
              })()"""),
              p7.evaluate("document.querySelector('.photo-card:not(.photo-card-empty)').innerText"))
        check('다른 날 사진을 올려도 오늘 빈 자리는 그대로 있다',
              p7.locator('.photo-card-empty').count() == 1)

        # 오늘 빈 자리를 눌러 창 없이 바로 사진 넣기
        with p7.expect_file_chooser(timeout=8000) as fc:
            p7.click('#photoGrid .photo-open-empty')
        check('빈 자리를 누르면 사진첩(파일 고르기)이 바로 열린다', True, fc.value is not None)
        fc.value.set_files(TEST_PHOTO)
        p7.wait_for_function('window.__unnies.photos.length === 2', timeout=25000)
        p7.wait_for_timeout(700)
        check('고른 사진이 오늘 날짜로 바로 들어간다',
              p7.locator('.photo-card:not(.photo-card-empty)').count() == 2,
              p7.locator('.photo-card:not(.photo-card-empty)').count())
        check('사진이 들어가면 오늘 빈 자리는 사라진다', p7.locator('.photo-card-empty').count() == 0)
        top_date = p7.evaluate("document.querySelector('.photo-card .photo-date').textContent.trim()")
        check('맨 앞 카드가 오늘 날짜(11월 28일 (토))다', top_date == '11월 28일 (토)', top_date)
        rows7 = p7.evaluate("window.__unnies.photos.map(p => ({date: p.date, caption: p.caption, uploader: p.uploader, len: String(p.photoUrl || '').length}))")
        quick = [r for r in rows7 if r['date'] == TODAY]
        check('빈 자리로 넣은 사진은 오늘(2026-11-28) 날짜로 저장된다', len(quick) == 1, rows7)
        check('빈 자리로 넣은 사진은 메모 없이(빈 값) 저장된다', bool(quick) and quick[0]['caption'] == '',
              quick[0] if quick else None)
        check('빈 자리로 넣은 사진도 42,000자 이하로 줄어 저장된다',
              all(r['len'] <= 42000 for r in rows7), [r['len'] for r in rows7])
        check('빈 자리로 넣어도 올린 사람 이름은 내부에 남는다',
              bool(quick) and quick[0]['uploader'] == '순희', quick[0] if quick else None)
        shot(p7, '22-빈자리로-사진넣기')

        p7.reload(wait_until='load')
        p7.wait_for_timeout(1000)
        p7.click('.tab-btn[data-tab="album"]')
        p7.wait_for_timeout(500)
        check('새로고침해도 넣은 사진 2장이 그대로 남는다',
              p7.locator('.photo-card:not(.photo-card-empty)').count() == 2,
              p7.locator('.photo-card:not(.photo-card-empty)').count())
        check('새로고침해도 오늘 빈 자리가 다시 생기지 않는다', p7.locator('.photo-card-empty').count() == 0)

        p7.locator('.photo-open').first.click()
        p7.wait_for_timeout(700)
        check('사진을 누르면 크게 보기가 열린다', p7.locator('#lightbox').is_visible())
        lb = p7.evaluate("""(() => {
            const img = document.getElementById('lightboxImg');
            const r = img.getBoundingClientRect();
            const c = document.getElementById('lightboxClose').getBoundingClientRect();
            const d = document.getElementById('lightboxDelete').getBoundingClientRect();
            return {w: img.naturalWidth, h: img.naturalHeight, boxH: Math.round(r.height),
                    closeH: Math.round(c.height), delH: Math.round(d.height),
                    info: document.querySelector('.lightbox-info').innerText.trim(),
                    extra: document.querySelectorAll('#lightboxCaption, #lightboxBy').length};
        })()""")
        check('크게 보기 사진이 화면에 크게 그려진다',
              lb['w'] > 100 and lb['boxH'] >= 240, f"{lb['w']}×{lb['h']} / {lb['boxH']}px")
        check('크게 보기에는 날짜만 보인다', lb['info'] == '11월 28일 (토)', lb['info'])
        check('크게 보기에 한 줄 메모·올린 사람 자리가 없다', lb['extra'] == 0, lb['extra'])
        check('크게 보기의 닫기·삭제 버튼이 크다 (높이 52px 이상)',
              lb['closeH'] >= 52 and lb['delH'] >= 52, f"{lb['closeH']}px / {lb['delH']}px")
        shot(p7, '15-우리앨범-크게보기')
        p7.click('#lightboxClose')
        p7.wait_for_timeout(500)
        check('닫기 버튼을 누르면 크게 보기가 닫힌다', not p7.locator('#lightbox').is_visible())

        p7.locator('.photo-open').first.click()
        p7.wait_for_timeout(500)
        check('상단 닫기 버튼도 있다', p7.locator('#lightbox [data-close="lightbox"]').first.is_visible())
        p7.click('#lightboxDelete')
        p7.wait_for_timeout(500)
        check('삭제는 한 번 더 확인한다', p7.locator('#confirmModal').is_visible())
        p7.click('#confirmYes')
        p7.wait_for_timeout(800)
        check('지우면 앨범에서 바로 사라진다',
              p7.locator('.photo-card:not(.photo-card-empty)').count() == 1,
              p7.locator('.photo-card:not(.photo-card-empty)').count())
        check('오늘 사진을 지우면 오늘 빈 자리가 다시 나온다', p7.locator('.photo-card-empty').count() == 1)
        check('삭제한 뒤 크게 보기도 닫힌다', not p7.locator('#lightbox').is_visible())
        p7.reload(wait_until='load')
        p7.wait_for_timeout(1000)
        p7.click('.tab-btn[data-tab="album"]')
        p7.wait_for_timeout(500)
        check('새로고침해도 지운 사진은 돌아오지 않는다',
              p7.locator('.photo-card:not(.photo-card-empty)').count() == 1
              and p7.locator('.photo-card-empty').count() == 1,
              [p7.locator('.photo-card:not(.photo-card-empty)').count(), p7.locator('.photo-card-empty').count()])

        # 시트 연결 모드에서도 빈 자리로 넣기·지우기가 시트(모의 서버)에 저장되는지
        p7.evaluate(f"localStorage.setItem('unnies_api_v1', 'http://127.0.0.1:{API_PORT}/exec')")
        p7.reload(wait_until='load')
        p7.wait_for_timeout(1800)
        p7.click('.tab-btn[data-tab="album"]')
        p7.wait_for_timeout(500)
        check('시트 연결 모드에서도 앨범이 열린다',
              p7.inner_text('#syncChip') == '시트 연결됨'
              and p7.locator('.photo-card:not(.photo-card-empty)').count() == 1,
              p7.inner_text('#syncChip'))
        with p7.expect_file_chooser(timeout=8000) as fc2:
            p7.click('#photoGrid .photo-open-empty')
        fc2.value.set_files(TEST_PHOTO)
        p7.wait_for_function('window.__unnies.photos.length === 2', timeout=25000)
        p7.wait_for_timeout(1800)
        try:
            remote = json.loads(urllib.request.urlopen(f'http://127.0.0.1:{API_PORT}/exec', timeout=5).read().decode('utf-8'))
            rp = remote.get('photos') or []
            check('시트(모의 서버)에 addPhoto로 사진이 저장된다',
                  len(rp) == 1 and rp[0].get('caption') == '' and str(rp[0].get('uploader')) == '순희'
                  and str(rp[0].get('date')) == TODAY and len(str(rp[0].get('photoUrl'))) <= 42000,
                  [{k: (str(v)[:20] if k == 'photoUrl' else v) for k, v in (rp[0] if rp else {}).items()}])
            live_id = rp[0].get('id') if rp else ''
        except Exception as e:
            live_id = ''
            check('시트(모의 서버)에 addPhoto로 사진이 저장된다', False, e)
        p7.locator('.photo-open').first.click()
        p7.wait_for_timeout(500)
        p7.click('#lightboxDelete')
        p7.wait_for_timeout(500)
        p7.click('#confirmYes')
        p7.wait_for_timeout(1500)
        try:
            remote2 = json.loads(urllib.request.urlopen(f'http://127.0.0.1:{API_PORT}/exec', timeout=5).read().decode('utf-8'))
            left = [r for r in (remote2.get('photos') or []) if r.get('id') == live_id]
            check('시트 연결 모드에서 지우면 시트에서도 사라진다 (deletePhoto)', not left, left)
        except Exception as e:
            check('시트 연결 모드에서 지우면 시트에서도 사라진다 (deletePhoto)', False, e)

        check('앨범 화면에서 자바스크립트 예외가 없다', len(err7) == 0, err7[:2])
        check('앨범 화면에서 콘솔 오류 0건', len(con7) == 0, con7[:2])
        ctx7.close()

        # 23) 예전 예시 영상만 새 이번 주 영상으로 한 번 바뀐다 (사용자가 올린 영상은 그대로)
        ctx8 = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True,
                                   locale='ko-KR', timezone_id='Asia/Seoul', service_workers='block')
        p8 = ctx8.new_page()
        err8 = []
        p8.on('pageerror', lambda e: err8.append(str(e)))
        p8.goto(BASE + '/index.html?demo=1', wait_until='load')
        p8.wait_for_timeout(700)
        if p8.locator('#nameGate').is_visible():
            p8.fill('#gateName', '순희'); p8.click('#gateGo'); p8.wait_for_timeout(400)

        old_video = {
            'id': 'v_sample_01', 'week': '2026-11-28',
            'title': '인생의 중요한 갈림길에서 후회 없는 선택을 내리는 심리학적 방법 | 이동귀 교수 | 세바시 인생질문 346회',
            'url': 'https://www.youtube.com/watch?v=qaSbN4QWcZY', 'videoId': 'qaSbN4QWcZY',
            'presenter': 'Star', 'createdAt': '2026-11-28T05:45:00+09:00'
        }
        p8.evaluate("""(old) => {
            const st = JSON.parse(localStorage.getItem('unnies_state_v1'));
            st.videos = [old];
            localStorage.setItem('unnies_state_v1', JSON.stringify(st));
            localStorage.removeItem('unnies_video_seed_v1');
            localStorage.removeItem('unnies_api_v1');
        }""", old_video)
        p8.reload(wait_until='load')
        p8.wait_for_timeout(1200)
        mig = p8.evaluate('window.__unnies.state.videos')
        check('예전 예시 영상이 저장된 기기도 새 이번 주 영상으로 바뀐다',
              len(mig) == 1 and mig[0]['videoId'] == 'eQj7ClzdQA0' and '변주영' in mig[0]['title'], mig)
        check('바꿀 때 올린 사람·주차는 그대로 둔다',
              mig[0]['presenter'] == 'Star' and mig[0]['week'] == '2026-11-28', mig[0])
        check('한 번 바꾼 뒤에는 다시 바뀌지 않는다 (기기에 표시가 남는다)',
              p8.evaluate("localStorage.getItem('unnies_video_seed_v1')") == '1')
        check('바뀐 영상이 화면에도 보인다', 'eQj7ClzdQA0' in (p8.get_attribute('#videoCard .thumb-wrap img', 'src') or ''))

        p8.evaluate("""(old) => {
            const st = JSON.parse(localStorage.getItem('unnies_state_v1'));
            st.videos = [old, {id: 'v_mine', week: '2026-11-28', title: '내가 직접 올린 영상',
                               url: 'https://youtu.be/aaaaaaaaaaa', videoId: 'aaaaaaaaaaa',
                               presenter: '순희', createdAt: '2026-11-28T16:00:00+09:00'}];
            localStorage.setItem('unnies_state_v1', JSON.stringify(st));
            localStorage.removeItem('unnies_video_seed_v1');
        }""", old_video)
        p8.reload(wait_until='load')
        p8.wait_for_timeout(1200)
        mig2 = p8.evaluate('window.__unnies.state.videos')
        mine = [v for v in mig2 if v['id'] == 'v_mine']
        seed_row = [v for v in mig2 if v['id'] == 'v_sample_01']
        check('내가 직접 올린 영상은 그대로 둔다',
              len(mine) == 1 and mine[0]['videoId'] == 'aaaaaaaaaaa' and mine[0]['title'] == '내가 직접 올린 영상', mine)
        check('예전 예시 영상만 새 이번 주 영상으로 바뀐다',
              len(seed_row) == 1 and seed_row[0]['videoId'] == 'eQj7ClzdQA0', seed_row)
        check('영상 시드 갱신에서 자바스크립트 예외가 없다', len(err8) == 0, err8[:2])
        ctx8.close()

        browser.close()
finally:
    mock.terminate()
    httpd.shutdown()

ok = sum(1 for r in results if r['ok'])
print(f'\n총 {len(results)}개 검사 · 통과 {ok} · 실패 {len(results)-ok}')
print('실패 목록:', [r['name'] for r in results if not r['ok']])
os.makedirs('/workspace/tmp', exist_ok=True)
json.dump({'results': results, 'console_errors': console_errors, 'third_party_errors': third_party_errors,
           'page_errors': page_errors, 'failed_requests': failed_requests[:10]},
          open('/workspace/tmp/verify.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
