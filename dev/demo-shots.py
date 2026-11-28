#!/usr/bin/env python3
"""README에 넣을 화면 캡처 (배포되는 초기 데이터 그대로, 테스트 흔적 없이)"""
import http.server, socketserver, threading, functools, os

ROOT = '/workspace/bookclub-unnies'
OUT = os.path.join(ROOT, 'screenshots')
os.makedirs(OUT, exist_ok=True)
PORT = 8810

class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.TCPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT))
threading.Thread(target=httpd.serve_forever, daemon=True).start()

from playwright.sync_api import sync_playwright

def shot(page, name):
    try:
        if page.locator('#toast').is_visible():
            page.wait_for_selector('#toast[hidden]', timeout=6000)
    except Exception:
        pass
    page.wait_for_timeout(250)
    page.screenshot(path=os.path.join(OUT, name + '.png'))

with sync_playwright() as pw:
    b = pw.chromium.launch()
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2,
                        is_mobile=True, has_touch=True, locale='ko-KR', timezone_id='Asia/Seoul',
                        service_workers='block')
    p = ctx.new_page()
    p.goto(f'http://127.0.0.1:{PORT}/index.html', wait_until='load')
    p.wait_for_timeout(700)
    shot(p, '01-이름입력')

    p.fill('#gateName', 'Star')
    p.click('#gateGo')
    p.wait_for_timeout(600)
    shot(p, '02-이번주모임')

    p.click('#fontToggle')
    p.wait_for_timeout(400)
    shot(p, '03-큰글씨')
    p.click('#fontToggle')
    p.wait_for_timeout(300)

    # 영상 올리기 창 (당번이 쓰는 화면) — 링크와 올린 사람 두 칸
    p.route('**noembed.com/**', lambda route: route.fulfill(
        status=200, content_type='application/json', body='{"title": "인생의 중요한 갈림길에서 후회 없는 선택을 내리는 심리학적 방법 | 이동귀 교수 | 세바시 인생질문 346회"}'))
    p.click('#openVideoForm')
    p.wait_for_timeout(400)
    p.fill('#vUrl', 'https://youtu.be/qaSbN4QWcZY')
    p.wait_for_timeout(1200)
    shot(p, '05-영상올리기')
    p.click('[data-close="videoModal"]')
    p.wait_for_timeout(300)
    p.unroute('**noembed.com/**')

    p.click('.tab-btn[data-tab="books"]')
    p.wait_for_timeout(500)
    shot(p, '04-도서실')

    # ↕️ 순서 바꾸기 모드
    p.click('#reorderToggle')
    p.wait_for_timeout(700)
    shot(p, '10-순서바꾸기')
    p.click('#reorderToggle')
    p.wait_for_timeout(500)

    p.locator('#bookList .book-head').first.click()
    p.wait_for_timeout(300)
    shot(p, '06-도서실-펼침')
    p.locator('#bookList [data-edit]').first.click()
    p.wait_for_timeout(500)
    shot(p, '07-책수정')
    p.click('[data-close="bookModal"]')
    p.wait_for_timeout(300)

    p.click('.tab-btn[data-tab="archive"]')
    p.wait_for_timeout(500)
    shot(p, '08-지난이야기')

    # 📸 우리 앨범 — 인증샷 갤러리
    p.click('.tab-btn[data-tab="album"]')
    p.wait_for_timeout(700)
    shot(p, '14-우리앨범')

    # 크게 보기
    p.locator('.photo-open').first.click()
    p.wait_for_timeout(700)
    shot(p, '15-우리앨범-크게보기')
    p.click('#lightboxClose')
    p.wait_for_timeout(400)

    # 인증샷 올리기 창 — 예시 그림을 '고른 사진'처럼 넣어 미리보기까지
    sample = '/workspace/tmp/album-sample.png'
    os.makedirs('/workspace/tmp', exist_ok=True)
    p.locator('.photo-card .photo-frame').first.screenshot(path=sample)
    p.click('#openPhotoForm')
    p.wait_for_timeout(500)
    p.set_input_files('#photoFile', sample)
    p.wait_for_selector('#photoSize[data-state="ok"]', timeout=20000)
    p.wait_for_timeout(300)
    shot(p, '16-우리앨범-올리기')
    p.click('[data-close="photoModal"]')
    p.wait_for_timeout(300)

    p.click('#settingsBtn')
    p.wait_for_timeout(500)
    shot(p, '09-연결설정')
    p.click('[data-close="settingsModal"]')
    p.wait_for_timeout(200)

    b.close()

httpd.shutdown()
print('saved:', sorted(os.listdir(OUT)))
