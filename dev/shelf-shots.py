#!/usr/bin/env python3
"""README용 「📚 내가 다 읽은 책장」 화면 캡처

  screenshots/11-책장모션.png    — 책장에 완독한 책이 꽂힌 도서실 화면 (모바일 390×844)
  screenshots/13-책장-가까이.png — 책장만 크게

실행: LD_LIBRARY_PATH=/workspace/.libs python3 dev/shelf-shots.py
"""
import http.server, socketserver, threading, functools, os

ROOT = '/workspace/bookclub-unnies'
OUT = os.path.join(ROOT, 'screenshots')
PORT = 8830

class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.TCPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT))
threading.Thread(target=httpd.serve_forever, daemon=True).start()

from playwright.sync_api import sync_playwright

def mark_done(p, index):
    p.evaluate("""(i) => {
        const items = document.querySelectorAll('#bookList .book-item');
        const it = items[i];
        if (!it) return;
        const body = it.querySelector('.book-body');
        if (body.hidden) it.querySelector('.book-head').click();
        it.querySelector('[data-status="다 읽었어요"]').click();
    }""", index)

with sync_playwright() as pw:
    b = pw.chromium.launch()
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2,
                        is_mobile=True, has_touch=True, locale='ko-KR', timezone_id='Asia/Seoul',
                        service_workers='block')
    p = ctx.new_page()
    p.goto(f'http://127.0.0.1:{PORT}/index.html?demo=1', wait_until='load')
    p.wait_for_timeout(700)
    p.fill('#gateName', 'Star')
    p.click('#gateGo')
    p.wait_for_timeout(3600)          # 첫 인사 토스트가 사라질 때까지
    p.click('.tab-btn[data-tab="books"]')
    p.wait_for_timeout(600)

    # 지금 읽는 책 + 목록의 네 권을 완독한 상태로 (선반이 채워지게)
    p.click('#currentBook [data-status="다 읽었어요"]')
    p.wait_for_timeout(1500)
    for idx in (1, 3, 5, 7):
        mark_done(p, idx)
        p.wait_for_timeout(1500)
    p.wait_for_timeout(3400)          # 마지막 토스트가 사라질 때까지

    p.evaluate("""() => {
        const s = document.querySelector('#shelfSection');
        window.scrollTo(0, window.scrollY + s.getBoundingClientRect().top - 120);
    }""")
    p.wait_for_timeout(600)
    p.screenshot(path=os.path.join(OUT, '11-책장모션.png'))
    p.locator('#shelfSection').screenshot(path=os.path.join(OUT, '13-책장-가까이.png'))

    b.close()

httpd.shutdown()
print('saved:', [f for f in sorted(os.listdir(OUT)) if f.startswith(('11', '13'))])
