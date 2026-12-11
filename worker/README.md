# 포캣 AI 중간 서버 (Cloudflare Workers)

사이트(GitHub Pages)는 API 키를 숨길 수 없으므로, Claude API 키는 이 서버에만 보관한다.
사이트는 사용자의 문장을 이 서버로 보내고, 서버는 Claude가 이해한 결과를 JSON으로 돌려준다.

- **AI가 맡는 일:** 자유로운 문장을 이해해 의도(코스 짜기, 조건 변경, 예약, 정보 질문 등)와 조건(시간, 출발지, 인원, 음식 등)을 뽑고, 짧은 대답을 만든다.
- **AI가 맡지 않는 일:** 코스 계산, 영업시간 확인, 예약 승인과 진행. 이 일들은 사이트의 정해진 코드가 처리하며, 되돌릴 수 없는 일은 반드시 사용자 승인을 거친다.
- **서버가 응답하지 않으면** 사이트가 자동으로 규칙 방식으로 전환되어 대화가 끊기지 않는다.

## 처음 한 번 배포하기

준비물은 다음 세 가지다.
- Node.js: `brew install node`
- Cloudflare 계정: 무료
- Anthropic Console의 API 키: https://platform.claude.com 에서 결제 수단을 등록하고, **월 사용 한도(spend limit)를 먼저 설정한 뒤** 키를 발급한다.

```bash
cd worker
npm install
npx wrangler login                          # 브라우저에서 Cloudflare 로그인
npx wrangler secret put ANTHROPIC_API_KEY   # 프롬프트에 API 키를 붙여 넣는다 (파일에 저장되지 않음)
npx wrangler deploy                         # 끝나면 https://pocat-ai.<계정>.workers.dev 주소가 나온다
```

마지막으로 나온 주소를 `../src/index.html`의 `window.POCAT_AI=""` 따옴표 안에 넣고, 상위 폴더에서 `python3 build.py`를 실행한 뒤 사이트를 다시 올린다.

## 설정 바꾸기 (`wrangler.toml`)

- `MODEL`: 기본값은 `claude-haiku-5-5` (가장 저렴). 더 정확한 이해가 필요하면 `claude-opus-5-5`로 바꾼다.
- `ALLOWED_ORIGINS`: 이 주소에서 온 요청만 받는다. 다른 사이트가 이 서버를 함부로 쓰지 못하게 막는 장치다.

## 보안 메모

- API 키는 `wrangler secret`으로만 저장하고, 코드나 Git에 절대 넣지 않는다.
- 한 번에 받는 글자 수는 300자, 앞 대화는 6개까지로 제한해 비용 폭주를 막는다.
- 추가 안전장치로 Anthropic Console에서 월 사용 한도를 걸어 둔다.
