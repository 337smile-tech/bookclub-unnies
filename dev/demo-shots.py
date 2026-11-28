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
    try:
        b = pw.chromium.launch()
    except Exception:
        b = pw.chromium.launch(executable_path='/workspace/.cache/puppeteer/chrome-headless-shell/linux-158.0.8127.88/chrome-headless-shell-linux64/chrome-headless-shell')
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2,
                        is_mobile=True, has_touch=True, locale='ko-KR', timezone_id='Asia/Seoul',
                        service_workers='block')
    p = ctx.new_page()
    p.goto(f'http://127.0.0.1:{PORT}/index.html?demo=1', wait_until='load')
    p.wait_for_timeout(700)
    shot(p, '01-이름입력')

    p.fill('#gateName', 'Star')
    p.click('#gateGo')
    p.wait_for_timeout(600)
    shot(p, '02-이번주모임')

    # 이번 주 영상 링크 수정 창 (기존 링크·올린 사람이 채워진 모습)
    p.click('#videoCard [data-edit-video]')
    p.wait_for_timeout(700)
    shot(p, '02b-이번주영상수정')
    p.click('[data-close="videoModal"]')
    p.wait_for_timeout(300)

    p.click('#fontToggle')
    p.wait_for_timeout(400)
    shot(p, '03-큰글씨')
    p.click('#fontToggle')
    p.wait_for_timeout(300)

    # 영상 올리기 창 (당번이 쓰는 화면) — 링크와 올린 사람 두 칸
    p.route('**noembed.com/**', lambda route: route.fulfill(
        status=200, content_type='application/json', body='{"title": "영어를 들으면 웃기만 했던 공무원이 글로벌 캠퍼스의 대표가 된 비결 | 변주영 인천글로벌캠퍼스운영재단 대표이사 | 연결 끈기 가능성 | 세바시 2165회"}'))
    p.click('#openVideoForm')
    p.wait_for_timeout(400)
    p.fill('#vUrl', 'https://youtu.be/eQj7ClzdQA0')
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

    # 📸 우리 앨범 — 오늘의 빈 자리
    p.click('.tab-btn[data-tab="album"]')
    p.wait_for_timeout(700)
    shot(p, '14-우리앨범')

    # 크게 보기·올리기 화면을 위해 따뜻한 예시 그림을 한 장 만든다 (앱에는 들어가지 않음)
    sample = '/workspace/tmp/album-sample.png'
    os.makedirs('/workspace/tmp', exist_ok=True)
    pic = ctx.new_page()
    pic.set_viewport_size({'width': 720, 'height': 720})
    pic.set_content(
        '<meta name="viewport" content="width=device-width, initial-scale=1" />'
        '<body style="margin:0;background:#FAF6F0">'
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 720" width="720" height="720">'
        '<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">'
        '<stop offset="0" stop-color="#FFFBF4"/><stop offset="1" stop-color="#F4E3CE"/></linearGradient></defs>'
        '<rect width="720" height="720" fill="url(#g)"/>'
        '<circle cx="566" cy="146" r="78" fill="#F6DFB6" opacity="0.55"/>'
        '<rect x="0" y="474" width="720" height="246" fill="#C08C5F"/>'
        '<rect x="0" y="474" width="720" height="10" fill="#D3A075"/>'
        '<rect x="104" y="418" width="268" height="40" rx="5" fill="#A64B2A"/>'
        '<rect x="120" y="378" width="236" height="40" rx="5" fill="#1F6B4A"/>'
        '<rect x="136" y="338" width="204" height="40" rx="5" fill="#3D2C2E"/>'
        '<rect x="158" y="353" width="76" height="6" rx="3" fill="#F6E4D8" opacity="0.85"/>'
        '<path d="M452 402 h116 a12 12 0 0 1 12 12 v30 a46 46 0 0 1 -46 46 h-48 a46 46 0 0 1 -46 -46 v-30 a12 12 0 0 1 12 -12 z" '
        'fill="#FFFDF8" stroke="#C9986F" stroke-width="5"/>'
        '<path d="M580 418 q32 8 32 28 q0 22 -32 28" fill="none" stroke="#C9986F" stroke-width="6" stroke-linecap="round"/>'
        '<path d="M486 372 q12 -16 0 -32" fill="none" stroke="#E3CBB0" stroke-width="5" stroke-linecap="round"/>'
        '<path d="M516 376 q14 -18 0 -36" fill="none" stroke="#E3CBB0" stroke-width="5" stroke-linecap="round"/>'
        '<path d="M604 606 q40 -54 96 -58 q-40 54 -96 58 z" fill="#8FAE8B" opacity="0.9"/>'
        '<path d="M604 606 q34 -34 74 -34 q-34 34 -74 34 z" fill="#A8C0A2"/>'
        '<path d="M604 606 l-56 -8" fill="none" stroke="#8FAE8B" stroke-width="4" stroke-linecap="round"/>'
        '</svg></body>'
    )
    pic.wait_for_timeout(300)
    pic.screenshot(path=sample)
    pic.close()

    # 오늘 빈 자리를 눌러 사진 넣기 (창 없이 바로)
    with p.expect_file_chooser() as fc:
        p.click('#photoGrid .photo-open-empty')
    fc.value.set_files(sample)
    p.wait_for_function('window.__unnies.photos.length === 1', timeout=25000)
    p.wait_for_timeout(900)
    shot(p, '14b-우리앨범-사진넣은뒤')

    # 크게 보기
    p.locator('.photo-open').first.click()
    p.wait_for_timeout(800)
    shot(p, '15-우리앨범-크게보기')
    p.click('#lightboxClose')
    p.wait_for_timeout(400)

    # 인증샷 올리기 창 — 고른 사진이 미리보기로 뜬 모습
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
