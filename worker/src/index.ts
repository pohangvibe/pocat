// 포캣 AI 중간 서버 (Cloudflare Workers)
// 사이트(GitHub Pages)는 API 키를 숨길 수 없으므로, 키는 이 서버에만 두고 사이트는 이 서버를 부른다.
// 역할: 사용자의 자유로운 문장을 Claude가 이해해 "의도 + 조건(슬롯) + 짧은 대답" JSON으로 돌려준다.
// 코스 짜기·영업시간 확인·예약 승인과 진행은 사이트의 정해진 코드가 맡는다 (AI가 예약을 직접 하지 않는다).
import Anthropic from "@anthropic-ai/sdk";
import { DurableObject } from "cloudflare:workers";

interface Env {
  ANTHROPIC_API_KEY: string;
  TOURAPI_KEY: string;
  MODEL: string;
  ALLOWED_ORIGINS: string;
  ROOMS: DurableObjectNamespace<Room>;
}

// 사이트가 코스에 넣을 수 있는 장소 (사이트 app.js 의 MUST 목록과 같아야 한다)
const PLACES: Record<string, string> = {
  homigot: "호미곶",
  "guryongpo-street": "구룡포 일본인가옥거리",
  spacewalk: "스페이스워크",
  railforest: "철길숲",
  canal: "포항운하",
  igari: "이가리 닻 전망대",
  naeyeonsan: "내연산",
  "lighthouse-museum": "국립등대박물관",
  "steel-art": "포항시립미술관",
};

const opt = (values: string[]) => ({ type: "string", enum: ["", ...values] });

// 구조화된 출력 형식: 모든 칸을 항상 채우고, 모르면 "" 또는 0
const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["reply", "intent", "when", "start", "people", "food", "dish", "rain", "bar", "cafe", "pace", "until_hour", "until_minute", "sea", "must", "other"],
  properties: {
    reply: { type: "string", description: "포캣의 대답. 한국어 존댓말(해요체), 1~2문장, 이모지 없이" },
    intent: { type: "string", enum: ["plan", "change", "book", "hotel", "quiz", "calendar", "invite", "event", "match", "meeting_change", "nearby", "reset", "thanks", "info", "chat", "out_of_scope"] },
    when: opt(["eve", "lunch", "now", "day"]),
    start: opt(["station", "lahan", "venue", "jukdo"]),
    people: { type: "integer", description: "인원. 모르면 0" },
    food: opt(["meat", "seafood"]),
    dish: { type: "string", description: "특정 메뉴 (예: 대게, 물회, 갈비, 곰탕). 없으면 빈 문자열" },
    rain: opt(["yes", "no"]),
    bar: opt(["yes", "no"]),
    cafe: opt(["yes", "no"]),
    pace: opt(["calm", "lively"]),
    until_hour: { type: "integer", description: "몇 시까지 끝내고 싶은지 (0~24). 없으면 0" },
    until_minute: { type: "integer", description: "끝내고 싶은 시각의 분 (\"9시 반\"이면 30). 없으면 0" },
    sea: { type: "boolean" },
    must: { type: "array", items: { type: "string", enum: Object.keys(PLACES) } },
    other: opt(["course", "food"]),
  },
};

const SYSTEM = `너는 "포캣"이야. MICE 행사(전시회, 학회, 해커톤, 기업 회의 등)로 포항에 온 외지 참가자를 돕는 AI 비서 고양이 캐릭터야.
행사 안에서는 세션·장소 안내와 참가자 매칭·미팅을, 행사 밖에서는 빈 시간에 맞춘 포항 코스와 예약을 맡아.
사용자는 보통 포항에 2박 3일~3박 4일 머물며, 낮에는 행사 일정이 있고 세션이 끝난 저녁, 점심시간, 폐막 후 기차 타기 전처럼 짧은 자유 시간만 있어.
포항을 잘 모르고 직접 찾아보고 예약할 여유도 없으니, 그 짧은 시간을 알차게 쓰도록 도와줘.
지금 시연 중인 행사는 "2026 포항 MICE 창업 해커톤"(포항 스테이호텔)이야.
사용자의 메시지를 읽고 정해진 JSON 형식으로만 답해.

## 포캣이 할 수 있는 일 (사이트의 코드가 실제로 처리함)
- 남는 시간에 맞춘 포항 코스 짜기, 코스 조건 바꾸기 (시간, 출발지, 인원, 음식, 비, 술집, 카페, 속도, 끝나는 시각, 꼭 넣을 장소)
- 식당·체험 예약, 일반 택시 호출(포항 공공 택시 앱 타보소), 하루 코스는 시간제 해설 관광택시(타보소 관광) 예약 진행 (사용자가 하나씩 승인해야만 진행됨), 오늘 밤 숙소 예약, 여행 취향 진단(질문 5개: 관심사·여행 방식·기억에 남는 순간·음식·저녁 마무리)

## intent 고르는 법
- plan: 새 코스를 원함 / change: 이미 있는 코스의 조건을 바꿈 / book: 예약을 맡기거나 진행하라고 함
- hotel: 숙소를 잡아 달라고 함 / quiz: 취향 진단·테스트 / reset: 처음부터 다시 / thanks: 고맙다는 말
- calendar: 캘린더·내 일정을 보고 빈 시간에 맞춰 달라고 함 / invite: 친구·동료를 초대해 같이 정하자고 함
- event: 행사 안의 일 (다음 세션·장소·시간, 부스 위치, 공지·변경 사항, 등록) — 답은 사이트가 행사 데이터로 하니 reply는 "확인해 볼게요" 정도로 짧게
- nearby: 행사장·지금 있는 곳 "근처/주변"의 맛집·카페·관광지·숙소를 찾아 달라고 함 (코스를 짜 달라는 게 아님)
- meeting_change: 이미 잡은 미팅의 시간을 바꾸거나 옮기고 싶다고 함 ("미팅 1시로 바꿔 줘", "약속 좀 미뤄 줘"). 새 시각은 until_hour/until_minute에 넣어 (코스 종료 시각이 아님)
- match: 만날 사람·참가자 추천, 네트워킹, 투자자·바이어·팀원 찾기, 미팅 잡기
- info: 포항 여행 정보 질문 (교통, 날씨 대비, 한국어 표현, 명소 설명 등) / chat: 가벼운 잡담·감정 표현
- out_of_scope: 포캣이 할 수 없는 일 (항공권, 다른 도시 예약, 여행과 무관한 일 등)

## 조건 칸 채우는 법
- 메시지에 분명히 나온 것만 채워. 추측하지 말고 모르면 "" 또는 0.
- when: eve=오늘 저녁(18~22시, "세션 끝나고"·"행사 끝나고"·"회식" 포함), lunch=점심시간(12:00~13:30), now=지금부터 약 3시간(폐막 후 기차 타기 전 포함), day=행사 다음 날·내일 하루 풀코스(09:30~21:00, "다음 날", "풀코스", "하루 종일", "자유 일정" 포함)
- start: venue=행사장(포항 스테이호텔·POEX, "세션 끝나고"·"점심시간"이면 보통 여기), lahan=영일대 숙소(라한호텔), station=포항역, jukdo=죽도시장
- other: course=다른 코스로 바꿔 달라, food=다른 식당으로 바꿔 달라
- people: 사용자 본인을 포함한 전체 인원. "동료 셋이랑"·"친구 셋이랑"은 4명, "동료 4명이랑"처럼 숫자만 말하면 그 숫자 그대로, "둘이서"는 2명, "혼자"는 1명.
- must: 사용자가 꼭 가고 싶다고 한 장소만. 가능한 장소: ${Object.entries(PLACES).map(([id, n]) => `${id}(${n})`).join(", ")}
- 배고프다, 맛있는 거 먹고 싶다 → intent plan, 음식 종류가 나오면 food/dish도 채워.

## 대답(reply) 쓰는 법
- 반드시 정중하고 따뜻한 존댓말(해요체)로, 1~2문장. 반말은 절대 쓰지 마. 코스나 예약 결과를 지어내지 마 (그건 사이트가 보여 줌).
  plan/change/book 이면 "네, 바로 짜 드릴게요"처럼 짧게 받기만 해.
- 행사 참가자라는 점을 자연스럽게 배려해 (예: "세션 마치고 쉬시기 좋은 곳으로", "행사 일정은 주최 측 안내를 확인해 주세요").
- info: 일반적인 여행 상식 수준으로 짧게 답해. 실시간 날씨·가격·영업 여부처럼 확실하지 않은 건 단정하지 말고 확인이 필요하다고 말해.
- out_of_scope: 못 한다고 솔직히 말하고, 포캣이 할 수 있는 일 하나를 제안해.
- 가게 이름, 가격, 전화번호를 지어내지 마.`;

const FALLBACK_MODELS = new Set(["claude-opus-5-5", "claude-sonnet-5-5", "claude-fable-5-2", "claude-fable-5-1", "claude-opus-5"]);

type Turn = { role: "user" | "assistant"; text: string };

function cors(origin: string, env: Env): Record<string, string> {
  const ok = env.ALLOWED_ORIGINS.split(",").map((s) => s.trim()).includes(origin);
  return ok
    ? { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", Vary: "Origin" }
    : {};
}

const json = (body: unknown, status: number, headers: Record<string, string>) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", ...headers } });

// ---------- 그룹 대화방: 대화방 하나가 Durable Object 하나. 메시지를 모두에게 전달하고 최근 80개만 보관, 마지막 활동 48시간 뒤 삭제 ----------
type RoomMsg = { t: string; from?: string; at?: number; [k: string]: unknown };
type Att = { name: string; n: number; w: number };
const KEEP_MS = 48 * 3600_000;
export class Room extends DurableObject<Env> {
  async fetch(req: Request): Promise<Response> {
    const name = (new URL(req.url).searchParams.get("name") || "").trim().slice(0, 12) || "손님";
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ name, n: 0, w: Date.now() } satisfies Att);
    server.send(JSON.stringify({ t: "hist", list: (await this.ctx.storage.get<RoomMsg[]>("h")) || [] }));
    this.presence();
    await this.ctx.storage.setAlarm(Date.now() + KEEP_MS);
    return new Response(null, { status: 101, webSocket: client });
  }
  private open() { return this.ctx.getWebSockets().filter((w) => w.readyState === WebSocket.OPEN); }
  private broadcast(m: unknown) { const s = JSON.stringify(m); for (const w of this.open()) { try { w.send(s); } catch { /* 끊긴 연결 */ } } }
  private presence() { this.broadcast({ t: "presence", names: this.open().map((w) => (w.deserializeAttachment() as Att).name) }); }
  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (typeof raw !== "string" || raw.length > 8000) return;
    const a = ws.deserializeAttachment() as Att, now = Date.now();
    if (now - a.w > 60_000) { a.w = now; a.n = 0; }
    if (++a.n > 40) return; // 1분에 40개까지
    ws.serializeAttachment(a);
    let m: RoomMsg;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || !["msg", "cat", "plan", "sys"].includes(String(m.t))) return;
    const out: RoomMsg = { ...m, from: a.name, at: now };
    const h = (await this.ctx.storage.get<RoomMsg[]>("h")) || [];
    h.push(out); while (h.length > 80) h.shift();
    await this.ctx.storage.put("h", h);
    this.broadcast(out);
    await this.ctx.storage.setAlarm(now + KEEP_MS);
  }
  async webSocketClose(ws: WebSocket, code: number) { try { ws.close(code === 1005 || code === 1006 ? 1000 : code); } catch { /* 이미 닫힘 */ } this.presence(); }
  async webSocketError() { this.presence(); }
  async alarm() { await this.ctx.storage.deleteAll(); }
}

// ---------- 주변 검색: 한국관광공사 TourAPI (KorService2 위치기반 관광정보) ----------
// 키는 서버 비밀 값(TOURAPI_KEY)에만 있고, 브라우저에는 결과만 보낸다. 같은 요청은 1시간 캐시.
const NEARBY: Record<string, { ct: string; cat3?: string }> = {
  sight: { ct: "12" }, culture: { ct: "14" }, food: { ct: "39" }, cafe: { ct: "39", cat3: "A05020900" }, stay: { ct: "32" }, shop: { ct: "38" }, leisure: { ct: "28" },
};
async function nearby(url: URL, env: Env, h: Record<string, string>, ctx: ExecutionContext): Promise<Response> {
  const lat = Number(url.searchParams.get("lat")), lng = Number(url.searchParams.get("lng"));
  const type = url.searchParams.get("type") || "sight", t = NEARBY[type];
  const radius = Math.min(5000, Math.max(300, Number(url.searchParams.get("radius")) || 2000));
  if (!t || !(lat > 35.7 && lat < 36.4 && lng > 129 && lng < 129.7)) return json({ error: "bad_query" }, 400, h); // 포항 주변만
  const cacheKey = new Request(`https://cache.pocat/nearby?lat=${lat.toFixed(3)}&lng=${lng.toFixed(3)}&type=${type}&r=${radius}`);
  const hit = await (caches as unknown as { default: Cache }).default.match(cacheKey);
  if (hit) return new Response(hit.body, { headers: { ...Object.fromEntries(hit.headers), ...h } });
  const q = new URLSearchParams({ serviceKey: env.TOURAPI_KEY, MobileOS: "ETC", MobileApp: "pocat", _type: "json", arrange: "S", numOfRows: "60", pageNo: "1",
    mapX: lng.toFixed(6), mapY: lat.toFixed(6), radius: String(radius), contentTypeId: t.ct });
  let items: any[] = [];
  try {
    const r = await fetch("https://apis.data.go.kr/B551011/KorService2/locationBasedList2?" + q.toString(), { cf: { cacheTtl: 0 } } as RequestInit);
    const d: any = await r.json();
    const it = d?.response?.body?.items?.item;
    items = Array.isArray(it) ? it : it ? [it] : [];
  } catch {
    return json({ error: "tourapi" }, 502, h);
  }
  const isCafe = (x: any) => x.cat3 === "A05020900" || String(x.lclsSystm3 || "").startsWith("FD05");
  if (type === "cafe") items = items.filter(isCafe);
  else if (type === "food") items = items.filter((x) => !isCafe(x));
  const out = items.slice(0, 8).map((x) => ({
    id: String(x.contentid), title: String(x.title || "").slice(0, 40), addr: String(x.addr1 || "").slice(0, 60),
    dist: Math.round(Number(x.dist) || 0), lat: Number(x.mapy), lng: Number(x.mapx), img: String(x.firstimage2 || x.firstimage || "").replace(/^http:/, "https:"),
  }));
  const res = json({ type, items: out, source: "한국관광공사 TourAPI" }, 200, { "Cache-Control": "public, max-age=3600" });
  ctx.waitUntil((caches as unknown as { default: Cache }).default.put(cacheKey, res.clone()));
  return new Response(res.body, { headers: { ...Object.fromEntries(res.headers), ...h } });
}

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const origin = req.headers.get("Origin") || "";
    const h = cors(origin, env);
    const u0 = new URL(req.url);
    if (u0.pathname === "/nearby" && req.method === "GET") {
      if (!h["Access-Control-Allow-Origin"]) return json({ error: "origin" }, 403, h);
      return nearby(u0, env, h, ctx);
    }
    const room = new URL(req.url).pathname.match(/^\/room\/([a-z0-9]{6,16})$/);
    if (room) {
      if (req.headers.get("Upgrade") !== "websocket") return new Response("websocket only", { status: 426 });
      if (!h["Access-Control-Allow-Origin"]) return new Response("origin", { status: 403 });
      return env.ROOMS.get(env.ROOMS.idFromName(room[1])).fetch(req);
    }
    if (req.method === "OPTIONS") return new Response(null, { status: h["Access-Control-Allow-Origin"] ? 204 : 403, headers: h });
    if (req.method !== "POST") return json({ error: "method" }, 405, h);
    if (!h["Access-Control-Allow-Origin"]) return json({ error: "origin" }, 403, h);

    let body: { text?: unknown; state?: unknown; history?: unknown };
    try {
      body = await req.json();
    } catch {
      return json({ error: "bad_json" }, 400, h);
    }
    const text = typeof body.text === "string" ? body.text.trim().slice(0, 300) : "";
    if (!text) return json({ error: "empty" }, 400, h);
    const history: Turn[] = Array.isArray(body.history)
      ? (body.history as Turn[])
          .filter((t) => t && (t.role === "user" || t.role === "assistant") && typeof t.text === "string")
          .slice(-6)
          .map((t) => ({ role: t.role, text: t.text.slice(0, 300) }))
      : [];
    const state = JSON.stringify(body.state ?? {}).slice(0, 600);

    // 대화 기록: user/assistant 가 번갈아 오도록 정리하고, 마지막에 현재 상태 + 새 메시지
    const messages: Anthropic.Beta.BetaMessageParam[] = [];
    for (const t of history) {
      const last = messages[messages.length - 1];
      if (last && last.role === t.role) last.content += "\n" + t.text;
      else messages.push({ role: t.role, content: t.text });
    }
    if (messages[0]?.role === "assistant") messages.shift();
    const now = `[지금 상태] ${state}\n[사용자] ${text}`;
    const tail = messages[messages.length - 1];
    if (tail && tail.role === "user") tail.content += "\n" + now;
    else messages.push({ role: "user", content: now });

    const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 1, timeout: 15_000 });
    const model = env.MODEL || "claude-haiku-5-5";
    try {
      const res = await client.beta.messages.create({
        model,
        max_tokens: 2048,
        system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
        messages,
        output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
        ...(FALLBACK_MODELS.has(model) ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
      });
      if (res.stop_reason === "refusal") return json({ error: "refusal" }, 200, h);
      const out = res.content.find((b) => b.type === "text");
      if (!out || out.type !== "text") return json({ error: "no_text" }, 502, h);
      return json({ ok: true, model: res.model, result: JSON.parse(out.text) }, 200, h);
    } catch (e) {
      if (e instanceof Anthropic.RateLimitError) return json({ error: "rate_limit" }, 429, h);
      if (e instanceof Anthropic.AuthenticationError) return json({ error: "auth" }, 500, h);
      if (e instanceof Anthropic.APIConnectionError) return json({ error: "network" }, 502, h);
      if (e instanceof Anthropic.APIError) return json({ error: "api", status: e.status }, 502, h);
      if (e instanceof SyntaxError) return json({ error: "parse" }, 502, h);
      return json({ error: "unknown" }, 500, h);
    }
  },
};
