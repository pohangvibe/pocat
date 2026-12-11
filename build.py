"""포캣(Pocat) 사이트 빌드: ../mice/src 의 장소·가게 데이터를 가져와 src/ 의 화면 코드와 합쳐 index.html 하나를 만든다.
실행: python3 build.py"""
import re, json, pathlib
root = pathlib.Path(__file__).parent
mice = root.parent / 'mice' / 'src'
base = (mice / 'base.html').read_text(encoding='utf-8')
def block(i):
    return re.search(r'<script type="application/json" id="%s">(.*?)</script>' % i, base, re.S).group(1)
places = json.loads(block('d-places'))['places']
courses = json.loads(block('d-courses'))
keep = ['id', 'name', 'nameKo', 'lat', 'lng', 'why', 'menu', 'kakaoUrl', 'mapQuery', 'timeNeeded']
slim = lambda d: {k: d[k] for k in keep if k in d}
data = {'places': [slim(p) for p in places], 'food': {k: slim(v) for k, v in courses['food'].items()}, 'q1': courses['q1']}
a = (mice / 'app.js').read_text(encoding='utf-8')
venues = a[a.index('const SUNSET'):a.index('const isPartner')]
tpl = (root / 'src' / 'index.html').read_text(encoding='utf-8')
# 캐릭터 이미지: assets/character.* (전신) · assets/character-face.* (얼굴, 작은 동그라미용). 없으면 빈 자리로 표시
import base64
def embed(name):
    for ext, mime in [('webp', 'image/webp'), ('png', 'image/png'), ('jpg', 'image/jpeg'), ('svg', 'image/svg+xml')]:
        f = root / 'assets' / f'{name}.{ext}'
        if f.exists():
            return json.dumps(f'data:{mime};base64,' + base64.b64encode(f.read_bytes()).decode())
    return 'null'
tpl = tpl.replace('/*CHAR*/null', embed('character')).replace('/*FACE*/null', embed('character-face'))
out = (tpl.replace('/*CSS*/', (root / 'src' / 'style.css').read_text(encoding='utf-8'))
          .replace('/*DATA*/', json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/'))
          .replace('/*VENUES*/', venues)
          .replace('/*APP*/', (root / 'src' / 'app.js').read_text(encoding='utf-8')))
(root / 'index.html').write_text(out, encoding='utf-8')
print('index.html', len(out))
