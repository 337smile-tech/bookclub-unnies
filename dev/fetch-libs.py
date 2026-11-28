#!/usr/bin/env python3
"""chromium 실행에 필요한 라이브러리를 .deb에서 풀어 .libs에 모읍니다 (root 없이)."""
import urllib.request, lzma, tarfile, io, os, re, sys, shutil

OUT = '/workspace/.libs'
os.makedirs(OUT, exist_ok=True)
PKGS = ['libnspr4', 'libnss3', 'libatk1.0-0t64', 'libatk-bridge2.0-0t64',
        'libatspi2.0-0t64', 'libdbus-1-3', 'libxcomposite1', 'libxdamage1',
        'libxfixes3', 'libxrandr2', 'libasound2t64', 'libxkbcommon0', 'libxi6', 'libxrender1']

def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'lib-fetch'})
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read()

print('Packages.xz 내려받는 중...')
raw = get('http://deb.debian.org/debian/dists/trixie/main/binary-amd64/Packages.xz')
print('압축 풀기...', len(raw))
text = lzma.decompress(raw).decode('utf-8', 'replace')

entries = {}
for block in text.split('\n\n'):
    m = re.search(r'^Package: (.+)$', block, re.M)
    if not m:
        continue
    name = m.group(1).strip()
    if name in PKGS and name not in entries:
        f = re.search(r'^Filename: (.+)$', block, re.M)
        v = re.search(r'^Version: (.+)$', block, re.M)
        entries[name] = (f.group(1).strip(), v.group(1).strip() if v else '')

print('찾은 패키지:', sorted(entries))

for name in PKGS:
    if name not in entries:
        print('!! 못 찾음:', name)
        continue
    path, ver = entries[name]
    url = 'http://deb.debian.org/debian/' + path
    deb = get(url)
    print('+', name, ver, len(deb))
    # ar 파싱
    if not deb.startswith(b'!<arch>\n'):
        print('  ar 형식 아님'); continue
    pos = 8
    data = None
    while pos < len(deb):
        hdr = deb[pos:pos+60]
        if len(hdr) < 60: break
        fname = hdr[0:16].decode().strip()
        size = int(hdr[48:58].decode().strip())
        body = deb[pos+60:pos+60+size]
        if fname.startswith('data.tar'):
            data = body
            if fname.endswith('.xz'):
                data = lzma.decompress(body)
            elif fname.endswith('.gz'):
                import gzip; data = gzip.decompress(body)
            break
        pos += 60 + size + (size % 2)
    if data is None:
        print('  data.tar 없음'); continue
    with tarfile.open(fileobj=io.BytesIO(data)) as tf:
        for m in tf.getmembers():
            if '/lib/' not in m.name:
                continue
            base = os.path.basename(m.name)
            if not (base.endswith('.so') or '.so.' in base):
                continue
            dest = os.path.join(OUT, base)
            if m.issym():
                target = os.path.basename(m.linkname)
                if os.path.lexists(dest):
                    os.remove(dest)
                os.symlink(target, dest)
            elif m.isfile():
                if os.path.lexists(dest):
                    os.remove(dest)
                with tf.extractfile(m) as f:
                    with open(dest, 'wb') as out:
                        shutil.copyfileobj(f, out)
                os.chmod(dest, 0o755)

print('완료:', len(os.listdir(OUT)), '개 라이브러리 →', OUT)
