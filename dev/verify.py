#!/usr/bin/env python3
"""삶에반한 언니야들 웹앱 — 로컬 검증 스크립트 (모바일 뷰포트 390x844)"""
import http.server, socketserver, threading, functools, subprocess, json, os, sys, time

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

# --- 정적 서버 ---
handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
handler = functools.partial(Quiet, directory=ROOT)
socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.TCPServer(('127.0.0.1', STATIC_PORT), handler)
threading.Thread(target=httpd.serve_forever, daemon=True).start()

# --- 목 API 서버 (구글 시트 대신) ---
mock = subprocess.Popen(
    ['/workspace/.node/node-v22.20.0-linux-x64/bin/node', os.path.join(ROOT, 'dev/mock-server.js'), str(API_PORT)],
    stdout=subprocess.PIPE, stderr=subprocess.PIPE)
time.sleep(1.2)

from playwright.sync_api import sync_playwright

console_errors = []
third_party_errors = []
page_errors = []
failed_requests = []

def shot(page, name):
    # 알림(toast)이 사라진 뒤에 찍어 화면 가림을 피한다
    try:
        if page.locator('#toast').is_visible():
            page.wait_for_selector('#toast[hidden]', timeout=6000)
    except Exception:
        pass
    page.wait_for_timeout(200)
    p = os.path.join(OUT, name + '.png')
    page.screenshot(path=p, full_page=False)
    return p

try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        ctx = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2,
                                  is_mobile=True, has_touch=True, locale='ko-KR',
                                  timezone_id='Asia/Seoul')
        page = ctx.new_page()
        def on_console(m):
            if m.type != 'error':
                return
            # 유튜브 임베드 플레이어가 스스로 남기는 안내는 우리 앱 오류가 아니므로 따로 센다
            loc = (m.location or {}).get('url', '') if isinstance(m.location, dict) else ''
            if 'youtube' in loc or 'compute-pressure' in m.text:
                third_party_errors.append(m.text)
            else:
                console_errors.append(m.text)
        page.on('console', on_console)
        page.on('pageerror', lambda e: page_errors.append(str(e)))
        page.on('requestfailed', lambda r: failed_requests.append(r.url))

        page.goto(BASE + '/index.html', wait_until='load')
        page.wait_for_timeout(700)

        # 1) 이름 입력 화면
        gate = page.locator('#nameGate')
        check('첫 화면: 이름 입력창이 뜬다', gate.is_visible())
        shot(page, '01-이름입력')
        page.fill('#gateName', '순희')
        page.click('#gateGo')
        page.wait_for_timeout(400)
        check('이름 입력 후 바로 들어간다 (로그인 없음)', not gate.is_visible())
        check('상단에 내 이름이 보인다', '순희' in page.inner_text('#meName'), page.inner_text('#meName'))

        # 2) 메인 화면: 이번 주 영상 + 질문
        vt = page.inner_text('.video-title')
        check('이번 주 영상 카드에 제목이 있다', '세바시' in vt or '인생질문' in vt, vt[:60])
        qs = page.locator('.question-item').count()
        check('하브루타 질문이 2개 보인다', qs >= 2, f'질문 {qs}개')
        shot(page, '02-이번주모임')

        # 3) 큰 글씨 기준 (18px 본문 / 48px 이상 버튼)
        fs = page.evaluate("getComputedStyle(document.body).fontSize")
        bh = page.evaluate("document.querySelector('#thoughtSave').getBoundingClientRect().height")
        tabh = page.evaluate("document.querySelector('.tab-btn').getBoundingClientRect().height")
        check('본문 글씨 18px 이상', float(fs.replace('px', '')) >= 18, fs)
        check('저장 버튼 높이 48px 이상', bh >= 48, f'{bh:.0f}px')
        check('하단 탭 높이 48px 이상', tabh >= 48, f'{tabh:.0f}px')

        header_h = page.evaluate("document.querySelector('.topbar').getBoundingClientRect().height")
        check('상단 바가 두 줄 안에 들어간다 (높이 130px 이하)', header_h <= 130, f'{header_h:.0f}px')
        deco = page.evaluate("getComputedStyle(document.querySelector('#playInline')).textDecorationLine")
        check('버튼 글자에 밑줄이 없다', deco == 'none', deco)
        check('「여기서 보기」 버튼이 있다', page.locator('#playInline').count() == 1)
        page.click('#playInline')
        page.wait_for_timeout(700)
        check('「여기서 보기」를 누르면 그 자리에서 재생된다', page.locator('.embed-wrap iframe').count() == 1)
        shot(page, '02b-여기서보기')
        page.reload(wait_until='load')
        page.wait_for_timeout(900)

        # 4) 가+ 크게 보기 토글
        page.click('#fontToggle')
        page.wait_for_timeout(300)
        fs2 = page.evaluate("getComputedStyle(document.body).fontSize")
        pressed = page.get_attribute('#fontToggle', 'aria-pressed')
        check('가+ 크게 보기 → 글씨가 22px로 커진다', float(fs2.replace('px', '')) >= 22, fs2)
        check('토글 버튼 상태가 표시된다', pressed == 'true', pressed)
        shot(page, '03-큰글씨')
        page.click('#fontToggle')
        page.wait_for_timeout(200)
        fs3 = page.evaluate("getComputedStyle(document.body).fontSize")
        check('다시 누르면 원래 크기(18px)로 돌아온다', float(fs3.replace('px', '')) == 18, fs3)

        # 5) 내 생각 남기기
        before = page.locator('#commentList .comment').count()
        page.fill('#thoughtText', '테스트로 남기는 생각입니다. 영상이 참 좋았어요.')
        page.click('#thoughtSave')
        page.wait_for_timeout(500)
        after = page.locator('#commentList .comment').count()
        check('생각을 남기면 목록에 바로 올라온다', after == before + 1, f'{before} → {after}')
        check('남긴 글이 화면에 보인다', '테스트로 남기는 생각입니다' in page.inner_text('#commentList'))
        check('입력창이 비워진다', page.input_value('#thoughtText') == '')

        # 6) 공감 버튼
        first_like = page.locator('#commentList .like-btn').first
        p0 = first_like.get_attribute('aria-pressed')
        t0 = first_like.inner_text()
        first_like.click()
        page.wait_for_timeout(400)
        p1 = page.locator('#commentList .like-btn').first.get_attribute('aria-pressed')
        t1 = page.locator('#commentList .like-btn').first.inner_text()
        check('공감 버튼을 누르면 상태가 바뀐다', p1 != p0, f'{t0} → {t1}')
        page.locator('#commentList .like-btn').first.click()
        page.wait_for_timeout(300)
        p2 = page.locator('#commentList .like-btn').first.get_attribute('aria-pressed')
        check('다시 누르면 공감이 되돌아간다', p2 == p0, f'{p0} → {p1} → {p2}')

        # 7) 도서실: 지금 읽는 책
        page.click('.tab-btn[data-tab="books"]')
        page.wait_for_timeout(400)
        cur = page.inner_text('#currentBook .cb-title')
        badge = page.inner_text('#currentBook .cb-badge')
        check('「지금 읽는 책」이 불변의 법칙으로 강조된다', cur.strip() == '불변의 법칙', cur)
        check('현재 책 배지가 표시된다', '지금 읽는 책' in badge, badge)
        n_books = page.locator('#bookList .book-item').count()
        check('2027년 도서 목록이 채워져 있다 (26권 이상)', n_books >= 26, f'{n_books}권')
        shot(page, '04-도서실')

        # 8) 읽고 있어요 / 다 읽었어요
        page.click('#currentBook [data-status="다 읽었어요"]')
        page.wait_for_timeout(500)
        st = page.evaluate("window.__unnies.state.progress.find(p => p.bookId==='b00' && p.name==='순희')?.status")
        check('「다 읽었어요」가 내 진도로 저장된다', st == '다 읽었어요', st)
        cls = page.get_attribute('#currentBook [data-status="다 읽었어요"]', 'class')
        check('「다 읽었어요」 버튼이 켜진 모양이 된다', 'pbtn-on' in cls, cls)

        # 9) 책 펼치기
        page.locator('#bookList .book-head').first.click()
        page.wait_for_timeout(300)
        body_visible = page.locator('#bookList .book-body').first.is_visible()
        check('책을 누르면 상세가 펼쳐진다', body_visible)

        # 10) 책 수정
        page.locator('#bookList [data-edit]').first.click()
        page.wait_for_timeout(400)
        modal_open = page.locator('#bookModal').is_visible()
        check('✏️ 책 수정 창이 열린다', modal_open)
        old_title = page.input_value('#bTitle')
        page.fill('#bTitle', old_title + ' (고침)')
        page.click('#bookSubmit')
        page.wait_for_timeout(500)
        check('책 제목 수정이 반영된다', ('(고침)' in page.inner_text('#bookList')), old_title)
        shot(page, '05-책수정')

        # 11) 삭제 확인창 (실수 방지)
        page.locator('#bookList .book-head').first.click()
        page.wait_for_timeout(300)
        page.locator('#bookList [data-edit]').first.click()
        page.wait_for_timeout(300)
        page.click('#bookDeleteBtn')
        page.wait_for_timeout(300)
        check('지우기 전에 확인창이 한 번 더 묻는다', page.locator('#confirmModal').is_visible())
        shot(page, '06-삭제확인창')
        page.click('#confirmNo')
        page.wait_for_timeout(300)
        check('취소하면 책이 그대로 남는다', page.locator('#bookList .book-item').count() >= 26)
        page.locator('[data-close="bookModal"]').first.click()

        # 12) 새 책 추가
        page.click('#openBookForm')
        page.wait_for_timeout(300)
        page.fill('#bTitle', '테스트 새 책')
        page.fill('#bAuthor', '테스트 지은이')
        page.click('#bookSubmit')
        page.wait_for_timeout(500)
        check('새 책이 추가된다', '테스트 새 책' in page.inner_text('#bookList'))

        # 13) 한 문장 남기기
        page.click('#openBookForm')
        page.wait_for_timeout(200)
        page.locator('[data-close="bookModal"]').first.click()
        page.locator('#currentBook [data-line]').click()
        page.wait_for_timeout(300)
        page.fill('#lineText', '부는 운이 아니라 태도의 문제라는 말이 남았습니다.')
        page.click('#lineSave')
        page.wait_for_timeout(400)
        check('한 문장이 현재 책에 보인다', '부는 운이 아니라' in page.inner_text('#currentBook'))

        # 14) 영상 올리기 (유튜브 링크 → videoId 자동 추출)
        page.click('.tab-btn[data-tab="meeting"]')
        page.wait_for_timeout(300)
        page.click('#openVideoForm')
        page.wait_for_timeout(300)
        page.fill('#vUrl', 'https://youtu.be/dQw4w9WgXcQ?si=abc')
        page.wait_for_timeout(600)
        preview = page.locator('#vPreview').is_visible()
        check('링크를 넣으면 미리보기 썸네일이 뜬다', preview)
        page.fill('#vTitle', '테스트로 올린 이번 주 영상')
        page.fill('#vQ1', '첫 번째 질문입니다')
        page.fill('#vQ2', '두 번째 질문입니다')
        page.click('#videoForm button[type="submit"]')
        page.wait_for_timeout(700)
        nt = page.inner_text('.video-title')
        check('영상이 올라가 첫 화면에 보인다', '테스트로 올린' in nt, nt[:50])
        vid = page.evaluate("window.__unnies.state.videos[window.__unnies.state.videos.length-1].videoId")
        check('유튜브 URL에서 videoId를 자동으로 뽑는다', vid == 'dQw4w9WgXcQ', vid)
        shot(page, '07-영상올리기')

        # 15) 지난 이야기
        page.click('.tab-btn[data-tab="archive"]')
        page.wait_for_timeout(400)
        n_arc = page.locator('#archiveList .archive-item').count()
        check('지난 이야기에 지난 영상이 쌓인다', n_arc >= 2, f'{n_arc}개')
        page.locator('#archiveList summary').first.click()
        page.wait_for_timeout(300)
        check('지난 영상을 펼치면 질문·생각이 보인다', page.locator('#archiveList .archive-body').first.is_visible())
        check('책 한 문장 모아보기가 있다', page.locator('#oneLinerList .oneliner').count() >= 1)
        shot(page, '08-지난이야기')

        # 16) 연결 설정 → 시트 모드
        page.click('#settingsBtn')
        page.wait_for_timeout(300)
        page.fill('#sApi', f'http://127.0.0.1:{API_PORT}/exec')
        page.click('#settingsSave')
        page.wait_for_timeout(1500)
        chip = page.get_attribute('#syncChip', 'data-state')
        check('구글 시트 주소를 넣으면 연결 상태가 바뀐다', chip == 'online', chip)
        shot(page, '09-시트연결')

        # 17) 새로고침 후에도 유지
        page.reload(wait_until='load')
        page.wait_for_timeout(1200)
        check('새로고침해도 이름이 유지된다', page.inner_text('#meName') == '순희')
        check('새로고침 후에도 시트 연결이 유지된다', page.get_attribute('#syncChip', 'data-state') == 'online')
        shot(page, '10-새로고침후')

        # 18) 콘솔 오류
        check('브라우저 콘솔 오류 0건 (우리 코드 기준)', len(console_errors) == 0, console_errors[:3])
        if third_party_errors:
            print('  (참고) 유튜브 임베드가 남긴 안내:', third_party_errors[:2])
        check('자바스크립트 예외 0건', len(page_errors) == 0, page_errors[:3])

        # 데스크톱 폭에서도 한 번 확인
        ctx2 = browser.new_context(viewport={'width': 1024, 'height': 800}, locale='ko-KR')
        p2 = ctx2.new_page()
        p2.goto(BASE + '/index.html', wait_until='load')
        p2.wait_for_timeout(500)
        if p2.locator('#nameGate').is_visible():
            p2.fill('#gateName', '순희'); p2.click('#gateGo'); p2.wait_for_timeout(400)
        p2.screenshot(path=os.path.join(OUT, '11-데스크톱.png'))
        check('넓은 화면에서도 레이아웃이 무너지지 않는다',
              p2.evaluate("document.querySelector('main').getBoundingClientRect().width") <= 760)

        browser.close()
finally:
    mock.terminate()
    httpd.shutdown()

ok = sum(1 for r in results if r['ok'])
print(f'\n총 {len(results)}개 검사 · 통과 {ok} · 실패 {len(results)-ok}')
print('실패 목록:', [r['name'] for r in results if not r['ok']])
json.dump({'results': results, 'console_errors': console_errors, 'third_party_errors': third_party_errors, 'page_errors': page_errors,
           'failed_requests': failed_requests[:10]},
          open('/workspace/tmp/verify.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
