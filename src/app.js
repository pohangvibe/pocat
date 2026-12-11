// ============================================================
// 포캣 (Pocat) · 주머니 속 여행 비서 — 시연 버전
// 흐름: 맡길 일 고르기(제안 카드) → 꼭 필요한 것만 물어보기 → 일정표 카드 → 예약마다 승인 카드 → 대신 처리(시연) → 내 여행·아이디어 탭
// 장소·가게 데이터는 기존 Pohang Vibe(mice) 사이트에서 가져옴. 예약·호출·혜택은 시연용 예시이며 실제로 실행되지 않음.
// ============================================================
const app=document.getElementById('app');
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const hm=t=>{t=((Math.round(t)%1440)+1440)%1440; return String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');};
const won=n=>`${(Math.round(n/100)*100).toLocaleString('ko-KR')}원`;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const rnd=a=>a[Math.floor(Math.random()*a.length)];

// ---------- 여행 취향 (5문항, 기존 Pohang Vibe 테스트 구조를 따름) ----------
// Q1 관심사 → 결과 유형(장소 점수 가중치) / Q2 여행 방식 → 속도·체험·걷기 / Q3 기억에 남는 순간 → 풍경·이야기·발견·고요
// Q4 먹고 싶은 것 → 식당 종류·카페 / Q5 행사 끝난 저녁 마무리 → 술집·야경·일찍 마무리
// 장소 점수 v=[바다, 맛, 이야기, 자연]에 유형 가중치 w를 곱하고, 나머지 답은 score()에서 직접 더하거나 뺀다.
const TYPES={
  coastal:{em:'🌊',name:'바다 힐링형',line:'일정이 끝나면 바다를 보며 숨을 돌리는 사람',w:[3,0.6,0.6,1.2],why:'포항은 바다가 도심 바로 옆이라, 세션이 끝나고 30분이면 바닷가에 닿아요.'},
  taste:{em:'🍜',name:'로컬 미식형',line:'그 도시의 진짜 맛을 찾아다니는 사람',w:[0.4,3,1,0],why:'포항은 해산물의 도시예요. 죽도시장 물회와 대게는 꼭 맛보세요.'},
  story:{em:'🏛',name:'이야기 탐험형',line:'장소에 담긴 이야기를 알 때 즐거운 사람',w:[0.5,0.6,3,0.5],why:'철강 도시의 역사, 드라마 촬영지, 오래된 골목까지 포항엔 이야기가 많아요.'},
  nature:{em:'🌿',name:'자연 산책형',line:'초록과 바람 속에서 머리를 비우는 사람',w:[1.2,0,0.6,3],why:'폐철길을 숲으로 바꾼 철길숲처럼, 도심 안에서도 걷기 좋은 길이 많아요.'}
};
const STYLE={walk:'골목 산책파',hands:'직접 체험파',landmarks:'명소 정복파',slow:'느긋한 여유파'};
const Q=[
  {k:'type',q:'포항에서 가장 해 보고 싶은 건 뭐예요?',o:[['🌊','바다 보기','바다와 해안 풍경','coastal'],['🍲','현지 음식 먹기','시장과 지역 음식','taste'],['🏛','이야기 있는 곳 가기','역사와 지역 이야기','story'],['🌿','자연 즐기기','숲길과 탁 트인 풍경','nature']]},
  {k:'style',q:'여행지에서는 보통 어떻게 다니세요?',o:[['🚶','걸으면서 구석구석','골목을 걸어 다니는 게 좋아요','walk'],['🎨','직접 해 보기','보는 것보다 해 보는 게 좋아요','hands'],['📸','명소 여러 곳','짧게라도 많이 보고 싶어요','landmarks'],['☕','한 곳에서 오래','적게 가도 여유 있게','slow']]},
  {k:'value',q:'여행이 기억에 남는 건 언제예요?',o:[['🌅','멋진 풍경을 볼 때','잊지 못할 장면','view'],['📖','이야기를 알게 될 때','장소에 담긴 사연','story'],['✨','뜻밖의 발견','계획에 없던 곳','discovery'],['🍃','조용히 쉴 때','혼자만의 시간','peace']]},
  {k:'eat',q:'포항에서 뭘 먹어 보고 싶으세요?',o:[['🐟','신선한 해산물','동해에서 바로 온 것','seafood'],['🍢','시장 먹거리','현지 사람들이 먹는 곳','market'],['☕','바다 보이는 카페','오션뷰 커피 한 잔','oceancafe'],['🍚','익숙하고 편한 음식','부담 없는 한 끼','familiar']]},
  {k:'night',q:'마지막 질문이에요. 행사 끝난 저녁, 어떻게 마무리하고 싶으세요?',o:[['🍻','동료와 한잔','하루를 이야기하며','bar'],['🌃','야경 보며 산책','바다 위 불빛 구경','nightview'],['🛏','일찍 들어가 쉬기','내일 일정을 위해','early'],['🎲','상관없어요','포캣이 알아서','any']]}
];
const TASTE_TEXT={value:{view:'풍경',story:'이야기',discovery:'뜻밖의 발견',peace:'고요한 시간'},eat:{seafood:'해산물',market:'시장 먹거리',oceancafe:'오션뷰 카페',familiar:'편한 한 끼'},night:{bar:'동료와 한잔',nightview:'야경 산책',early:'일찍 마무리',any:''}};

// ---------- 출발지 ----------
const STARTS={
  venue:{name:'행사장 (포항 스테이호텔)',em:'🏢',lat:36.0249,lng:129.3676},
  lahan:{name:'영일대 숙소 (라한호텔)',em:'🏨',lat:36.0616,lng:129.3786},
  station:{name:'포항역',em:'🚉',lat:36.0712,lng:129.3406},
  jukdo:{name:'죽도시장',em:'🐟',lat:base.jukdo.lat,lng:base.jukdo.lng}
};

// ---------- 참가 중인 행사 (시연용: 2026 포항 MICE 창업 해커톤) ----------
const EVENT={name:'2026 포항 MICE 창업 해커톤',venue:'포항 스테이호텔',dates:'12/11(금) – 12/12(토)'};

// ---------- 장소 도우미 ----------
const vname=v=>(v.name&&v.name.ko)||KONAME[v.id]||(v.b&&(v.b.nameKo||v.b.name))||v.id;
const vmenu=v=>(v.menu&&v.menu.ko)||(v.ko&&v.ko.menu)||'';
const vwhy=v=>(v.why&&v.why.ko)||(v.ko&&v.ko.why)||'';
const vlink=v=>v.kakao?`https://place.map.kakao.com/${v.kakao}`:(v.b&&v.b.kakaoUrl)?v.b.kakaoUrl.replace('http://','https://'):`https://map.kakao.com/?q=${encodeURIComponent(vname(v))}`;
const KEM={sight:'📍',food:'🍽',cafe:'☕',bar:'🍻',shop:'🛍',exp:'🎨'};
const vem=v=>v.emoji||KEM[v.kind]||'📍';
const perkOf=v=>null; // 가게 제휴는 하지 않기로 함 (영업 비용이 제휴 수익보다 큼)
const OUTDOOR=new Set(['yeongildae','spacewalk','canal','railforest','homigot','guryongpo-port','jusangjeolli','yeonorang','damupo','igari','naeyeonsan','songdo','guryongpo-street','gongjin-market','r-yacht']);
const needsBooking=v=>v.kind==='exp'&&/예약/.test(vmenu(v));
const ALL=VENUES.filter(v=>v.lat&&v.lng);

const km=(a,b)=>{const R=6371,r=x=>x*Math.PI/180,dl=r(b.lat-a.lat),dn=r(b.lng-a.lng);
  const h=Math.sin(dl/2)**2+Math.cos(r(a.lat))*Math.cos(r(b.lat))*Math.sin(dn/2)**2; return 2*R*Math.asin(Math.sqrt(h));};
function move(a,b){ const d=km(a,b)*1.3;
  if(d<=1.2) return {mode:'walk',min:Math.max(3,Math.round(d/4.5*60)),km:d};
  return {mode:'taxi',min:Math.round(5+d/24*60),km:d,cost:4800+Math.max(0,d-1.6)*760}; }
const today=()=>{const d=new Date(); return {dow:d.getDay(),month:d.getMonth()+1,day:d.getDate()};};
const tomorrow=()=>{const d=new Date(); d.setDate(d.getDate()+1); return {dow:d.getDay(),month:d.getMonth()+1,day:d.getDate()};};

// ---------- 코스 짜기 ----------
function stayOf(v,pace){ const s=v.stay||{food:60,cafe:40,bar:70,sight:50,shop:25,exp:60}[v.kind]||45;
  return Math.max(20,Math.round(s*(pace==='calm'?1.15:0.85)/5)*5); }
function openAt(v,t,d){ if(v.closed&&v.closed(d)) return null; const w=(v.win?v.win(d):[[0,1800]]);
  for(const [s,e] of w){ if(t>=s&&t<=e) return t; if(t<s&&s-t<=20) return s; } return null; }
function score(v,o){
  const W=o.type&&TYPES[o.type]?TYPES[o.type].w:[1.5,1.5,1.5,1.5], vv=v.v||[0,0,0,0], T=o.taste||{}, F=v.food||[];
  let s=(W[0]*vv[0]+W[1]*vv[1]+W[2]*vv[2]+W[3]*vv[3])/3;
  s+={sight:2,exp:0.8,shop:0.6,food:1,cafe:1,bar:1}[v.kind]||0;
  if(v.mood===o.pace) s+=1; else if(v.mood&&v.mood!=='any') s-=0.6;
  if(o.people>1&&v.group) s+=0.8;
  if(o.people===1&&v.group&&v.kind==='food') s-=2;
  // Q1 유형
  if(o.type==='coastal'&&(v.ocean||vv[0]>=2)) s+=1.2;
  if(o.type==='taste'&&(v.kind==='food'||['jukdo','gongjin-market'].includes(v.id))) s+=1.5;
  if(o.type==='story'&&(vv[2]>=2||['steel-art','warship','lighthouse-museum','guryongpo-street'].includes(v.id))) s+=1.2;
  if(o.type==='nature'&&(vv[3]>=1||['railforest','songdo','naeyeonsan'].includes(v.id))) s+=1.5;
  // Q2 여행 방식
  if(T.style==='hands'&&v.kind==='exp') s+=3;
  if(T.style==='landmarks'&&v.kind==='sight') s+=1;
  if(T.style==='slow'&&(v.kind==='cafe'||v.mood==='calm')) s+=0.8;
  if(T.style==='walk'&&(v.kind==='shop'||['jukdo','guryongpo-street','railforest'].includes(v.id))) s+=1;
  // Q3 기억에 남는 순간
  if(T.value==='view') s+=vv[0]*0.7+(v.ocean||v.night?1.2:0);
  if(T.value==='story') s+=vv[2]*0.8;
  if(T.value==='discovery'&&(v.kind==='shop'||v.kind==='exp')) s+=1.5;
  if(T.value==='peace') s+=(v.mood==='calm'?1:v.mood==='lively'?-1:0)+vv[3]*0.6;
  // Q4 먹고 싶은 것
  if(v.kind==='food'&&T.eat){ if(T.eat==='oceancafe') s+=0; else s+=F.includes(T.eat)?3.5:-1; }
  if(T.eat==='market'&&['jukdo','gongjin-market'].includes(v.id)) s+=2;
  if(T.eat==='oceancafe'&&v.kind==='cafe') s+=v.ocean?3.5:-0.5;
  // Q5 저녁 마무리
  if(T.night==='nightview'&&v.night) s+=4+(o.from>=1020?1:0);
  if(T.night==='early'&&v.mood==='lively') s-=0.8;
  if(PERKS[v.id]) s+=0.4;
  if(o.rain){ if(OUTDOOR.has(v.id)) return -99; if(v.kind==='sight'||v.kind==='exp') s+=1; }
  if(v.kind==='food'&&o.food){ s+=(v.food||[]).includes(o.food)?3:-1.5; }
  if(v.kind==='food'&&o.dish) s+=vmenu(v).includes(o.dish)?4:0;
  if(o.sea) s+=vv[0]*1.2+(v.ocean?1:0);
  if(o.must&&o.must.includes(v.id)) s+=9;
  if(o.famous&&FAMOUS.includes(v.id)) s+=4;
  if(v.night&&o.from>=1080) s+=0.6;
  return s+Math.random()*0.35;
}
function plan(o){
  const d=(o.dayTrip||o.tomorrow)?tomorrow():today(), seq=[], used=new Set(), cnt={};
  let t=o.from, pos=o.start;
  const full=o.dayTrip&&o.until-o.from>=480, foodCap=full?2:1, ate=[false,false];
  const maxStops=full?(o.pace==='calm'?9:11)+(o.bar?1:0):(o.pace==='calm'?3:5)+(o.dayTrip?2:0)+(o.bar?1:0), maxMove=o.maxMove||(o.dayTrip?60:30);
  const MEALS=full?[[690,810],[1090,1200]]:[[690,810],[1050,1200]];
  const pool=ALL.filter(v=>!o.ex.has(v.id)&&(o.dayTrip||!v.day));
  let guard=0;
  while(seq.length<maxStops&&guard++<60){
    const has=k=>cnt[k]||0;
    // 하루 풀코스: 저녁과 야경 자리는 남겨 두고, 자리가 부족하면 그 사이는 자유 시간으로
    if(full&&!ate[1]&&t<1050&&seq.length>=maxStops-2){ t=1050; continue; }
    const mealDue=full?MEALS.some(([s,e],i)=>!ate[i]&&t>=s-40&&t<=e):!has('food')&&MEALS.some(([s,e])=>t>=s-40&&t<=e);
    let tiers;
    if(mealDue) tiers=[['food']];
    else if(o.bar&&!has('bar')&&t>=Math.max(1140,o.until-160)) tiers=[['bar'],['sight','exp']];
    else if(full&&ate[1]&&t>=1110) tiers=o.bar&&!has('bar')?[['bar'],['sight']]:[['sight'],['bar','cafe']];
    else if((o.cafe||(o.taste&&o.taste.eat==='oceancafe'&&o.cafe!==false))&&!has('cafe')&&has('food')) tiers=[['cafe'],['sight','exp','shop']];
    else if(has('food')&&!has('cafe')&&o.cafe!==false&&o.pace==='calm') tiers=[['cafe','sight','exp']];
    else if(has('food')&&t>=Math.max(1170,o.until-110)&&o.pace==='lively'&&!has('bar')&&o.bar!==false) tiers=[['bar','sight']];
    else tiers=[['sight','exp','shop'],['cafe']];
    let best=null;
    for(const kinds of tiers){
      for(const v of pool){
        if(used.has(v.id)||!kinds.includes(v.kind)) continue;
        if((v.kind==='sight'&&has('sight')>=(full?5:3))||(v.kind==='food'&&has('food')>=foodCap)||(v.kind==='cafe'&&has('cafe')>=(full?2:1))||(['shop','exp','bar'].includes(v.kind)&&has(v.kind)>=1)) continue;
        if(full&&v.kind==='cafe'&&seq.length&&seq[seq.length-1].v.kind==='cafe') continue;
        if(full&&v.kind==='food'&&!mealDue) continue;
        const mv=move(pos,v); if(mv.min>maxMove&&!(full&&mv.min<=80&&((o.must&&o.must.includes(v.id))||(o.famous&&FAMOUS.includes(v.id))))) continue;
        const a=openAt(v,t+mv.min,d); if(a==null) continue;
        const st=Math.round(stayOf(v,o.pace)*(full&&['sight','exp','shop'].includes(v.kind)?1.3:1)); if(a+st>o.until) continue;
        const sc=score(v,o)-mv.min*0.11-(a-t-mv.min)*0.03-(o.taste&&o.taste.style==='walk'&&mv.mode==='taxi'?1.2:0)+(full&&v.night&&a>=1110?5:0)-(full&&v.night&&a<1050?6:0);
        if(sc>-50&&(!best||sc>best.sc)) best={v,mv,arr:a,dep:a+st,sc};
      }
      if(best) break;
    }
    if(!best){ if(full&&t<o.until-90){ t+=30; continue; } break; }
    if(best.v.kind==='food') MEALS.forEach(([s,e],i)=>{ if(best.arr>=s-60&&best.arr<=e) ate[i]=true; });
    seq.push(best); used.add(best.v.id); cnt[best.v.kind]=(cnt[best.v.kind]||0)+1; t=best.dep; pos=best.v;
  }
  return seq;
}


// ============================================================
// 화면 (피클·뮤즈의 원칙: 대화로 시작 · 지금 하는 일을 보여 줌 · 결과는 카드로 · 되돌릴 수 없는 일만 승인받기)
// ============================================================
const CHAR=window.POCAT_CHAR||null, FACE=window.POCAT_FACE||CHAR; // 캐릭터 이미지 (build.py가 assets/에서 넣어 줌). 없으면 빈 자리 표시
const avatar=(cls='')=>{ const big=/xl|lg/.test(cls);
  if(big&&CHAR) return `<span class="hero ${cls}"><img src="${CHAR}" alt="포캣"></span>`;
  return FACE?`<span class="av ${cls}"><img src="${FACE}" alt="포캣"></span>`:`<span class="av ph ${cls}" aria-label="포캣 캐릭터 자리"></span>`; };
const nowHM=()=>{const d=new Date(); return hm(d.getHours()*60+d.getMinutes());};

const S={tab:'chat',type:null,taste:null,pace:'calm',people:null,when:null,start:null,from:0,until:0,dayTrip:false,
  food:null,rain:false,bar:null,cafe:null,ex:new Set(),seq:[],books:[],log:[],busy:false,wantBook:false,started:false};
let viewEl, chatEl, logEl, quickEl, statusEl;

// ---------- 뼈대 ----------
function shell(){
  app.innerHTML=`<div class="sbar" aria-hidden="true"><time id="clk"></time><span class="sb-ic"><svg viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg><svg viewBox="0 0 16 12"><path d="M8 11.5l2.4-2.9a3.6 3.6 0 0 0-4.8 0zM3.4 6.3a7 7 0 0 1 9.2 0l1.6-1.9a9.6 9.6 0 0 0-12.4 0zM.2 2.6l1.6 1.9a11.6 11.6 0 0 1 12.4 0l1.6-1.9a14.2 14.2 0 0 0-15.6 0z"/></svg><i class="bat"><i></i></i></span></div>
    <header class="hdr"><span class="hdr-sp"></span><button class="me" id="hav" aria-label="포캣 활동 보기">${avatar()}
      <span class="hname">포캣</span><span class="hst" id="hst"><i></i><span>무엇이든 맡겨 주세요</span></span></button>
      <button class="hbtn" id="hnew" aria-label="새 대화"><svg viewBox="0 0 24 24"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg></button></header>
    <main class="view" id="view"></main>
    <nav class="tabs" id="tabs">
      <button data-t="chat" class="on"><svg viewBox="0 0 24 24"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4h0A1.5 1.5 0 0 1 4 14.5z"/></svg>대화</button>
      <button data-t="event"><svg viewBox="0 0 24 24"><path d="M4 7.5A1.5 1.5 0 0 1 5.5 6h13A1.5 1.5 0 0 1 20 7.5V10a2 2 0 0 0 0 4v2.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 16.5V14a2 2 0 0 0 0-4z"/><path d="M14 6v12" stroke-dasharray="2 2"/></svg>행사</button>
      <button data-t="trip"><svg viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>내 여행<b class="dot" id="tdot"></b></button>
      <button data-t="ideas"><svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/></svg>아이디어</button>
    </nav><div class="sheet-wrap" id="sheet"></div><div class="toast" id="toast" role="status"></div>
    <div class="splash" id="splash">${avatar('xl')}<b>포캣</b><span>MICE 참가자 비서</span></div>`;
  const clk=()=>{ const d=new Date(); document.getElementById('clk').textContent=d.getHours()+':'+String(d.getMinutes()).padStart(2,'0'); }; clk(); setInterval(clk,20000);
  setTimeout(()=>{ const sp=document.getElementById('splash'); sp.classList.add('out'); setTimeout(()=>sp.remove(),450); }, /nosplash/.test(location.search)?0:1100);
  document.getElementById('hnew').onclick=()=>{ if(S.busy) return; logEl.innerHTML=''; resetAll(); S.log=[]; go('chat'); };
  viewEl=document.getElementById('view'); statusEl=document.getElementById('hst');
  document.getElementById('hav').onclick=()=>go('trip');
  document.querySelectorAll('#tabs button').forEach(b=>b.onclick=()=>go(b.dataset.t));
  chatEl=document.createElement('section'); chatEl.className='chat';
  chatEl.innerHTML=`<div class="log" id="log" aria-live="polite"></div>
    <div class="dock"><div class="quick" id="quick"></div>
      <form class="inp" id="frm"><input id="txt" placeholder="포캣에게 맡길 일을 말씀해 주세요" autocomplete="off" aria-label="포캣에게 보낼 메시지">
      <button aria-label="보내기"><svg viewBox="0 0 24 24"><path d="M12 19V5M5 12l7-7 7 7"/></svg></button></form></div>`;
  logEl=chatEl.querySelector('#log'); quickEl=chatEl.querySelector('#quick');
  const ti=chatEl.querySelector('#txt'), sb=chatEl.querySelector('#frm button'); const sync=()=>sb.classList.toggle('on',!!ti.value.trim()); ti.oninput=sync;
  chatEl.querySelector('#frm').onsubmit=e=>{ setTimeout(sync);  e.preventDefault(); const i=chatEl.querySelector('#txt'); const v=i.value.trim(); if(!v||S.busy) return; i.value=''; if(G.open&&!/포캣|@/.test(v)){ me(v); return; } request(v); };
  S.prof=loadProfile(); if(S.prof) G.name=S.prof.name;
  welcome(); go('chat');
  if(!S.prof&&!/[?&]room=/.test(location.search)) setTimeout(()=>onboarding(),/nosplash/.test(location.search)?0:1150);
}
function go(t){
  S.tab=t; document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.t===t));
  app.dataset.tab=t; viewEl.innerHTML=''; if(t==='chat'){ viewEl.appendChild(chatEl); scroll(); } else if(t==='trip') renderTrip(); else if(t==='event') renderEvent(); else renderIdeas();
  if(t==='trip') document.getElementById('tdot').classList.remove('on');
  const pg=viewEl.querySelector('.page'); if(pg){ const ttl=pg.querySelector('.pg-t'); const bar=document.createElement('div'); bar.className='nbar'; bar.textContent=ttl?ttl.textContent:''; viewEl.prepend(bar);
    pg.onscroll=()=>bar.classList.toggle('on',pg.scrollTop>36); }
}
function status(text,busy){ if(!busy&&text==='무엇이든 맡겨 주세요'&&G.open) text=groupLabel(); statusEl.innerHTML=`<i></i><span>${esc(text)}</span>`; statusEl.classList.toggle('busy',!!busy); }
function addLog(text){ S.log.unshift({t:nowHM(),text}); }
function scroll(){ requestAnimationFrame(()=>{ logEl.scrollTop=logEl.scrollHeight; }); }

// ---------- 대화 ----------
function row(html,who){ const r=document.createElement('div'); r.className='msg '+who;
  if(who==='cat'){ const p=logEl.lastElementChild, cont=p&&p.classList.contains('cat')&&!p.classList.contains('wide'); r.innerHTML=(cont?'<span class="av-sp"></span>':avatar('sm'))+html; if(cont) p.classList.add('grp'); }
  else r.innerHTML=html;
  logEl.appendChild(r); scroll(); return r; }
const HIST=[]; const remember=(role,html)=>{ HIST.push({role,text:String(html).replace(/<br\s*\/?>/g,' ').replace(/<[^>]+>/g,'').slice(0,300)}); if(HIST.length>8) HIST.shift(); };
function me(text){ clearWelcome(); remember('user',text); row(`<div class="bub">${esc(text)}</div>`,'me'); gsend({t:'msg',text}); }
async function say(html,wait){ clearWelcome(); remember('assistant',html); const r=row('<div class="bub"><span class="typing"><i></i><i></i><i></i></span></div>','cat');
  await sleep(wait!=null?wait:Math.min(850,300+html.length*5)); r.querySelector('.bub').innerHTML=html; scroll(); gsend({t:'cat',html}); return r; }
function card(html){ clearWelcome(); return row(html,'cat wide'); }
function quick(list){ quickEl.innerHTML=''; for(const c of list){ const b=document.createElement('button'); b.className='qk'; b.textContent=c.label; b.onclick=()=>{ if(S.busy) return; c.fn?c.fn():request(c.say||c.label); }; quickEl.appendChild(b); } }

const SUGG=[
  {t:'다음 세션 어디예요?',d:'행사장 안내 · 장소 변경 알림',ic:'📍'},
  {t:'나와 맞는 사람 추천해 줘',d:'관심 분야 매칭 · 미팅 요청까지',ic:'🤝'},
  {t:'캘린더 보고 빈 시간에 코스 짜 줘',d:'세션 사이·끝난 뒤 포항 코스',ic:'📅'},
  {t:'행사 다음 날 포항 하루 풀코스 짜 줘',d:'아침 바다부터 저녁 야경까지',ic:'🌅'}
];
function welcome(){
  if(ROOM_IN&&!G.id){ joinScreen(); return; }
  logEl.innerHTML=`<div class="hello" id="hello">${avatar('xl')}
    <span class="evt">🎫 ${EVENT.name} 참가자 비서</span>
    <h2>${S.prof?`안녕하세요, ${esc(S.prof.name)}님`:'안녕하세요, 포캣이에요'}</h2><p>세션과 미팅부터 행사가 끝난 뒤 포항까지,<br>행사 안팎의 시간을 맡아 드릴게요.</p>
    <div class="sugg">${SUGG.map((s,i)=>`<button data-i="${i}"><span class="ic">${s.ic}</span><span><b>${s.t}</b><small>${s.d}</small></span></button>`).join('')}</div>
    <button class="quiz-link" id="qz">먼저 내 여행 취향부터 알아볼래요 →</button></div>`;
  logEl.querySelectorAll('.sugg button').forEach(b=>b.onclick=()=>request(SUGG[+b.dataset.i].t));
  logEl.querySelector('#qz').onclick=()=>{ me('내 여행 취향부터 알아볼래'); quiz(); };
  quick([]);
}
function clearWelcome(){ const h=document.getElementById('hello'); if(h) h.remove(); S.started=true; }

// ---------- 말 이해하기 (규칙 기반 시연) ----------
function parse(t){
  const u={}, neg=/빼|말고|없이|싫/.test(t);
  if(/다음 ?날|풀 ?코스|하루 ?종일|하루 ?코스|종일|온종일/.test(t)) u.when='day'; else if(/점심/.test(t)) u.when='lunch'; else if(/지금|바로|기차|ktx|3시간|세 시간|폐막/i.test(t)) u.when='now'; else if(/내일|하루|자유 일정/.test(t)) u.when='day'; else if(/저녁|오늘 밤|밤에|야경|세션 끝|행사 끝|일정 끝|끝나고|퇴근|회식/.test(t)) u.when='eve';
  if(/포항역|기차|ktx|역에서/i.test(t)) u.start='station'; else if(/영일대|숙소|라한/.test(t)) u.start='lahan'; else if(/행사장|스테이|컨벤션|poex|세션|점심/i.test(t)) u.start='venue'; else if(/죽도/.test(t)) u.start='jukdo';
  const pm=t.match(/(\d+)\s*명|(둘|셋|넷|다섯)이서/); if(/혼자/.test(t)) u.people=1; else if(pm) u.people=pm[1]?Math.min(10,+pm[1]):{둘:2,셋:3,넷:4,다섯:5}[pm[2]];
  if(/고기|갈비|삼겹/.test(t)) u.food='meat'; else if(/대게|해산물|물회|횟집|생선|회 먹|회를|회랑|바다 음식/.test(t)) u.food='seafood';
  const dm=t.match(/대게|물회|갈비|곰탕|짬뽕|초밥/); if(dm) u.dish=dm[0];
  if(/비\s*(그쳤|안 와|멈)|맑/.test(t)) u.rain=false; else if(/비\s*(가|와|오|올|소식|내리|맞)|우산|소나기|비 오는/.test(t)) u.rain=true;
  if(/술|맥주|칵테일|하이볼|한잔/.test(t)) u.bar=!neg;
  if(/카페|커피|디저트/.test(t)) u.cafe=!neg;
  if(/느긋|천천|피곤|쉬고|여유/.test(t)) u.pace='calm'; else if(/알차|많이|빡/.test(t)) u.pace='lively';
  const um=t.match(/(\d{1,2})\s*시\s*(반|\d{1,2}\s*분)?\s*(?:까지|전|에는|안에)/); if(um) u.untilH=+um[1]+(um[2]?(um[2]==='반'?0.5:parseInt(um[2])/60):0);
  if(/예약|잡아|맡겨|맡길게|진행/.test(t)) u.book=true;
  if(/(식당|밥집).*(바꿔|다른)|다른\s*(식당|밥집)/.test(t)) u.otherFood=true; else if(/다른 코스|다른 데|바꿔/.test(t)) u.other=true;
  if(/바다|해변|해안|오션/.test(t)) u.sea=true;
  const MUST={호미곶:'homigot',구룡포:'guryongpo-street',스페이스워크:'spacewalk',철길숲:'railforest',운하:'canal',이가리:'igari',내연산:'naeyeonsan',등대:'lighthouse-museum',미술관:'steel-art'};
  const mu=Object.keys(MUST).filter(k=>t.includes(k)).map(k=>MUST[k]); if(mu.length) u.must=mu;
  if(/숙소.*(잡|예약)|호텔.*(잡|예약)|묵을/.test(t)) u.hotel=true;
  if(/취향|진단|성향 테스트|여행 테스트/.test(t)) u.quiz=true;
  if(/캘린더|달력|내 일정|일정 보고|빈 시간/.test(t)) u.calendar=true;
  if(/만날 (사람|분)|매칭|네트워킹|미팅|투자자|바이어|명함|팀원|맞는 사람/.test(t)) u.match=true;
  else if(/세션|발표|다음 일정|부스|몇 층|어디서 해|등록|프로그램|행사 일정|공지|기조/.test(t)) u.event=true;
  if(/친구.*(초대|같이|부르)|같이 정하|그룹/.test(t)) u.invite=true;
  if(/배고|뭐 먹|뭘 먹|맛집|먹을 (데|곳)|놀 (데|곳)|갈 (데|곳)|어디 갈|어디 가|볼 거|구경|심심|코스|일정|여행 (짜|계획)/.test(t)) u.plan=true;
  if(/처음|리셋|다시 시작/.test(t)) u.reset=true;
  if(/고마|감사|최고/.test(t)&&t.length<14) u.thanks=true;
  return u;
}
// ---------- AI로 이해하기 (서버가 있으면), 실패하면 규칙으로 ----------
const AI_URL=(()=>{ try{ return localStorage.getItem('pocatAI')||window.POCAT_AI||''; }catch(e){ return window.POCAT_AI||''; } })();
const MUST_IDS=['homigot','guryongpo-street','spacewalk','railforest','canal','igari','naeyeonsan','lighthouse-museum','steel-art'];
async function askAI(t){
  const ctl=new AbortController(), tm=setTimeout(()=>ctl.abort(),9000);
  try{
    const r=await fetch(AI_URL,{method:'POST',headers:{'Content-Type':'application/json'},signal:ctl.signal,
      body:JSON.stringify({text:t,history:HIST.slice(0,-1),state:{hasPlan:S.seq.length>0,when:S.when,start:S.start,people:S.people,food:S.food,rain:S.rain,type:S.type}})});
    const j=await r.json(); if(!j.ok||!j.result) throw new Error(j.error||'ai'); return j.result;
  } finally { clearTimeout(tm); }
}
function fromAI(a){
  const u={ai:true,intent:a.intent,reply:a.reply};
  const yn=v=>v==='yes'?true:v==='no'?false:undefined;
  if(a.intent==='reset') u.reset=true; if(a.intent==='thanks') u.thanks=true; if(a.intent==='quiz') u.quiz=true; if(a.intent==='hotel') u.hotel=true; if(a.intent==='book') u.book=true; if(a.intent==='plan') u.plan=true; if(a.intent==='calendar') u.calendar=true; if(a.intent==='invite') u.invite=true; if(a.intent==='match') u.match=true; if(a.intent==='event') u.event=true; if(a.intent==='meeting_change') u.resched=true; if(a.intent==='nearby') u.near=true;
  if(a.when) u.when=a.when; if(a.start&&STARTS[a.start]) u.start=a.start; if(a.people>0) u.people=Math.min(10,a.people);
  if(a.food) u.food=a.food; if(a.dish) u.dish=String(a.dish).slice(0,10);
  const rn=yn(a.rain); if(rn!==undefined) u.rain=rn; const br=yn(a.bar); if(br!==undefined) u.bar=br; const cf=yn(a.cafe); if(cf!==undefined) u.cafe=cf;
  if(a.pace) u.pace=a.pace; if(a.until_hour>0&&a.until_hour<=24) u.untilH=a.until_hour+(a.until_minute>0&&a.until_minute<60?a.until_minute/60:0); if(a.sea) u.sea=true;
  const mu=(a.must||[]).filter(id=>MUST_IDS.includes(id)&&V[id]); if(mu.length) u.must=mu;
  if(a.other==='food') u.otherFood=true; else if(a.other==='course') u.other=true;
  return u;
}
async function understand(t){
  if(AI_URL){ status('포캣이 생각하는 중',true); S.busy=true;
    try{ const u=fromAI(await askAI(t)); return u; }
    catch(e){ /* 서버가 없거나 느리면 규칙으로 */ }
    finally{ S.busy=false; status('무엇이든 맡겨 주세요'); } }
  return parse(t);
}
// AI가 없을 때도 자주 나올 질문에는 답하기
const ASK=(...l)=>l.map(x=>({label:x}));
const FAQ=[
  {pre:1,re:/^(안녕|하이|hi|hello|ㅎㅇ|반가)/i, a:()=>`안녕하세요, 포캣이에요. ${EVENT.name} 일정 사이 남는 시간만 알려 주시면 코스부터 예약까지 맡아 드릴게요.`, q:ASK('오늘 세션 끝나고 저녁 코스 짜 줘','점심시간에 행사장 근처 맛집 가고 싶어')},
  {pre:1,re:/너 (누구|뭐야)|넌 누구|뭘 할 수|뭐 할 수|할 수 있는|기능|어떻게 써|사용법/, a:()=>'저는 MICE 행사 참가자 비서 포캣이에요.<br>· 다음 세션·장소 안내와 변경 알림<br>· 관심 분야가 맞는 참가자 추천과 미팅 요청<br>· 세션 사이·끝난 뒤 빈 시간에 맞춘 포항 코스<br>· 식당·택시·관광택시·숙소 예약 (하나씩 승인받고 진행해요)<br>· 비 오면 실내로, 다른 식당으로 같은 변경<br>무엇부터 맡겨 보시겠어요?', q:ASK('오늘 세션 끝나고 저녁 코스 짜 줘','동료 4명이랑 대게 회식 예약해 줘')},
  {re:/회식|단체|동료|팀원|일행|거래처|손님 (모시|접대)/, a:()=>'동료분들과 함께라면 인원만 알려 주세요. 단체 자리가 있는 식당 위주로 코스를 짜고 예약까지 맡아 드릴게요.', q:ASK('동료 4명이랑 대게 회식 예약해 줘','6명이서 고기 회식 예약해 줘')},
  {re:/영수증|법인카드|정산|출장비/, a:()=>'결제는 가게에서 직접 하시니까, 영수증도 그 자리에서 받으시면 돼요. 정산에 필요한 사항은 소속 기관 규정을 확인해 주세요.'},
  {re:/날씨|기온|춥|더워|덥|바람/, a:()=>'실시간 날씨는 아직 볼 수 없어서, 기상청 앱으로 한 번 확인해 주세요. 포항은 바닷바람이 세서 저녁엔 겉옷을 챙기시는 게 좋아요. 비 소식이 있으면 실내 코스로 바꿔 드릴게요.', q:ASK('비 오면 실내로 바꿔 줘','오늘 세션 끝나고 저녁 코스 짜 줘')},
  {re:/버스|지하철|교통|어떻게 가|가는 법|이동|택시 (타|불러)|ktx|srt|공항/i, a:()=>'포항 시내는 택시가 가장 편해요. 기본요금은 4,800원 정도이고, 코스를 짜면 구간마다 걸어갈지 택시를 탈지와 예상 요금을 함께 알려 드려요. 포항역(KTX)에서 행사장까지는 택시로 20분 정도예요.', q:ASK('폐막하고 기차 타기 전 3시간 놀래','오늘 세션 끝나고 저녁 코스 짜 줘')},
  {re:/한국어|말 (어떻게|뭐라)|영어|외국인|번역|english/i, a:()=>'식당에서 바로 쓰는 말 몇 가지 알려 드릴게요.<br>· 몇 명이에요 → "네 명이요" (ne myeong-iyo)<br>· 이거 주세요 → "igeo juseyo"<br>· 계산해 주세요 → "gyesan-hae juseyo"<br>예약 전화는 포캣이 대신 걸어 드릴게요.'},
  {re:/사진|포토|인스타|감성|야경/, a:()=>'사진이라면 스페이스워크(밤 조명), 영일대 해상누각, 구룡포 일본인가옥거리가 좋아요. 저녁 코스로 묶어 드릴까요?', q:ASK('스페이스워크 꼭 넣어서 저녁 코스 짜 줘','오늘 세션 끝나고 저녁 코스 짜 줘')},
  {re:/혼자|혼밥|1인/, a:()=>'혼자 오셨어도 괜찮아요. 1인 식사가 편한 곳 위주로 짜 드릴게요. 언제 시간이 되세요?', q:ASK('혼자 오늘 저녁 코스 짜 줘','혼자 기차 타기 전 3시간')},
  {re:/아이|애기|아기|가족|부모님|어르신/, a:()=>'가족과 함께라면 걷는 거리가 짧고 쉬어 갈 곳이 있는 코스가 좋아요. "느긋하게"라고 말씀해 주시면 장소 수를 줄여서 짜 드릴게요.', q:ASK('느긋하게 오늘 저녁 코스 짜 줘','내일 하루 느긋하게')},
  {re:/얼마|가격|비용|돈|예산/, a:()=>'코스를 짜면 구간마다 택시비 예상값을 보여 드려요. 식당 가격은 가게마다 달라서 지도 링크에서 확인해 주세요.'},
  {pre:1,re:/서울|부산|경주|대구|제주|비행기|항공|기차표|ktx 예매|표 (끊|예매)/i, a:()=>'죄송해요, 그건 아직 제가 도와드릴 수 없어요. 지금은 포항 안에서 코스 짜기와 식당·택시·숙소 예약을 도와드릴 수 있어요.', q:ASK('오늘 세션 끝나고 저녁 코스 짜 줘','숙소도 잡아 줘')},
  {pre:1,re:/피곤|힘들|지쳤|졸려/, a:()=>'오늘 행사 일정 소화하시느라 고생 많으셨어요. 많이 걷지 않는 느긋한 저녁 코스로 짜 드릴까요?', q:ASK('느긋하게 오늘 저녁 코스 짜 줘','괜찮아')},
  {re:/^(응|ㅇㅇ|좋아|오케이|ok|그래|네|넵)$/i, a:()=>'좋아요! 무엇을 맡기실지 말씀해 주세요.'},
  {re:/^(아니|괜찮아|됐어|ㄴㄴ|아니요|괜찮아요)$/, a:()=>'알겠어요. 필요하시면 언제든 불러 주세요!'},
];
function faq(t,pre){ for(const f of FAQ) if((!pre||f.pre)&&f.re.test(t)) return {a:f.a(),q:f.q}; return null; }
async function request(t,shown){
  if(!shown) me(t); quick([]); t=t.replace(/^@?포캣(아|야|님)?[,\s]*/,'')||t;
  if(wantsReschedule(t)){ await reschedule(t); return; }
  if(/(유명한|대표|가 ?볼 ?만한|추천).{0,6}(관광지|명소|곳|데)/.test(t)&&!/코스|짜/.test(t)&&!(S.seq.length&&(swapReq(t).avoid||/가 ?보고 ?싶|위주|넣어|바꿔|다시|보다|말고|대신/.test(t)))){ await famousChat(); return; }
  if(/연결(된|한)? ?앱|앱 연(결|동)|연동|커넥터|connector/i.test(t)){ await appsChat(); return; }
  if(isNextQ(t)){ await eventAnswer(t); return; }
  if(isNearQ(t)){ await nearby(nearType(t),{here:/내 ?위치|여기|지금 (있는|계신) ?(곳|데)/.test(t)}); return; }
  { const sw=swapReq(t); if(S.seq.length&&(sw.avoid||sw.famous)){ await applySwap(sw); return; } if(sw.famous) S.famous=true; }
  const u=await understand(t);
  if(!u.ai&&!S.seq.length){ const f=faq(t,true); if(f){ await say(f.a); if(f.q) quick(f.q); else nextQuick(); return; } }
  if(u.ai&&['info','chat','out_of_scope'].includes(u.intent)){ await say(esc(u.reply)); nextQuick(); return; }
  if(u.reset){ resetAll(); return; }
  if(u.thanks){ await say(u.reply?esc(u.reply):rnd(['천만에요, 언제든 불러 주세요.','별말씀을요! 남은 행사 일정도 잘 마치세요.'])); nextQuick(); return; }
  if(u.quiz){ quiz(); return; }
  if(u.calendar){ calendar(); return; }
  if(u.invite){ invite(); return; }
  if(u.near){ await nearby(nearType(t)||'food',{here:/내 ?위치|여기/.test(t)}); return; }
  if(u.resched){ if(S.meets.length) await reschedule(t); else { await say('아직 잡힌 미팅이 없어요. 먼저 만날 사람을 추천받아 볼까요?'); quick([{label:'나와 맞는 사람 추천해 줘'}]); } return; }
  if(u.match){ match(); return; }
  if(u.event){ await eventAnswer(t); return; }
  if(u.hotel){ hotel(); return; }
  const had=S.seq.length>0, ch=[];
  if(u.when&&u.when!==S.when){ setWhen(u.when); if(had) ch.push({eve:'오늘 저녁으로',day:'내일 하루로',lunch:'점심시간으로',now:'지금부터 3시간으로'}[u.when]); }
  if(u.start&&u.start!==S.start){ S.start=u.start; if(had) ch.push(`${STARTS[u.start].name} 출발로`); }
  if(u.people&&u.people!==S.people){ S.people=u.people; if(had) ch.push(`${u.people}명으로`); }
  if(u.dish&&u.dish!==S.dish){ S.dish=u.dish; if(had&&!u.food) ch.push(`${u.dish} 먹을 수 있게`); }
  if(u.sea&&!S.sea){ S.sea=true; if(had) ch.push('바다가 보이는 곳 위주로'); }
  if(u.must){ S.must=u.must; if(had) ch.push(`${u.must.map(id=>vname(V[id])).join('·')} 꼭 넣어서`); }
  if(u.food&&u.food!==S.food){ S.food=u.food; if(had) ch.push(u.food==='meat'?'식사는 고기로':'식사는 해산물로'); }
  if(u.rain!=null&&u.rain!==S.rain){ S.rain=u.rain; if(had) ch.push(u.rain?'비 와도 괜찮게 실내 위주로':'바깥 코스도 다시 넣어서'); }
  if(u.bar!=null&&u.bar!==S.bar){ S.bar=u.bar; if(had) ch.push(u.bar?'마지막에 한잔할 곳 넣어서':'술집은 빼고'); }
  if(u.cafe!=null&&u.cafe!==S.cafe){ S.cafe=u.cafe; if(had) ch.push(u.cafe?'카페 하나 넣어서':'카페는 빼고'); }
  if(u.pace&&u.pace!==S.pace){ S.pace=u.pace; if(had) ch.push(u.pace==='calm'?'조금 더 여유 있게':'더 많이 둘러보게'); }
  if(u.untilH&&S.when){ let h=u.untilH; if(h<12&&h*60<=S.from) h+=12; if(h*60>S.from+60){ S.until=Math.min(Math.round(h*60),1440); if(had) ch.push(`${hm(S.until)}까지 끝나게`); } }
  if(u.otherFood&&had){ S.seq.filter(x=>x.v.kind==='food').forEach(x=>S.ex.add(x.v.id)); ch.push('다른 식당으로'); }
  else if(u.other&&had&&!ch.length){ S.seq.forEach(x=>{ if(x.v.kind!=='food') S.ex.add(x.v.id); }); ch.push('다른 곳들로'); }
  if(u.book) S.wantBook=true;
  if(had&&ch.length){ await say(`네, ${ch.join(', ')} 다시 짤게요.`); await makePlan(); return; }
  if(had&&u.book){ approvals(); return; }
  const got=['when','start','people','food','dish','rain','sea','must','book','plan','pace','bar','cafe','untilH'].some(k=>u[k]!==undefined);
  if(!had&&got){ await flow(); return; }
  if(u.ai&&u.reply){ await say(esc(u.reply)); nextQuick(); return; }
  const pending=!had&&S.flowing;
  const f=faq(t); if(f){ await say(f.a); if(pending) await flow(); else if(f.q) quick(f.q); else nextQuick(); return; }
  await say(rnd([`죄송해요, "${esc(t.slice(0,20))}${t.length>20?'…':''}"는 제가 아직 잘 모르겠어요.`,'죄송해요, 그건 제가 잘 못 알아들었어요.'])+(pending?'':' 대신 이런 건 바로 할 수 있어요.<br>· "세션 끝나고 저녁 코스 짜 줘"<br>· "동료 4명 대게집 예약해 줘"<br>· "비 오면 실내로 바꿔 줘"<br>· "9시까지 끝내 줘"'));
  if(pending) await flow(); else nextQuick();
}
// 코스에 꼭 필요한 정보만 물어보기
async function flow(){
  S.flowing=true;
  if(!S.when){ await say(S.food==='seafood'&&S.people?`${S.people}분이서 해산물, 좋아요! 언제 시간이 되세요?`:'좋아요! 언제 시간이 되세요?');
    quick([{label:'📅 캘린더 보고 정하기',fn:()=>{me('캘린더 보고 정할래');calendar();}},{label:'세션 끝나고 18–22시',fn:()=>{me('세션 끝나고 저녁');setWhen('eve');flow();}},{label:'점심시간 12:00–13:30',fn:()=>{me('점심시간');setWhen('lunch');flow();}},{label:'지금부터 3시간',fn:()=>{me('지금부터 3시간');setWhen('now');flow();}},{label:'🌅 행사 다음 날 하루 풀코스',fn:()=>{me('행사 다음 날 하루 풀코스');setWhen('day');flow();}}]); return; }
  if(!S.start){ await say('어디서 출발하세요?');
    quick(Object.entries(STARTS).map(([k,p])=>({label:p.name,fn:()=>{me(p.name);S.start=k;flow();}}))); return; }
  if(!S.people){ await say('몇 분이서 다니세요? 식당 자리를 잡을 때 필요해요.');
    quick([['혼자',1],['2명',2],['3명',3],['4명',4],['5명 이상',5]].map(([l,n])=>({label:l,fn:()=>{me(l);S.people=n;flow();}}))); return; }
  if(!S.picked&&S.when!=='lunch'&&S.until-S.from>=150){ S.picked=true;
    await say(S.must&&S.must.length?'꼭 가실 곳 말고도 더 담고 싶은 곳이 있는지 골라 주세요.':'먼저 포항의 대표 관광지를 보여 드릴게요. 가 보고 싶은 곳이 있으면 골라 주세요.');
    const ids=await pickSights(); if(ids&&ids.length) S.must=[...new Set([...(S.must||[]),...ids])]; }
  await makePlan();
}
function setWhen(w){
  S.when=w; S.dayTrip=w==='day';
  if(w==='now'){ const n=new Date(); let f=Math.ceil((n.getHours()*60+n.getMinutes())/10)*10;
    if(f>=1260||f<480){ S.from=600; S.until=780; S.dayTrip=true; S.late=true; } else { S.from=f; S.until=Math.min(f+180,1380); S.late=false; } }
  else if(w==='eve'){ S.from=1080; S.until=1320; } else if(w==='lunch'){ S.from=720; S.until=810; } else { S.from=570; S.until=1260; }
}
function resetAll(){ Object.assign(S,{earlyEnd:false,slot:null,flowing:false,type:null,taste:null,pace:'calm',people:null,when:null,start:null,food:null,dish:null,sea:false,must:null,famous:false,picked:false,rain:false,bar:null,cafe:null,ex:new Set(),seq:[],books:[],wantBook:false}); status('무엇이든 맡겨 주세요'); welcome(); }

// ---------- 코스 ----------
const WHEN_LABEL=()=>S.when==='slot'&&S.slot?`${S.slot.dd?'내일':'오늘'} ${hm(S.from)}–${hm(S.until)}`:S.late?'내일 오전':S.dayTrip?'행사 다음 날 하루':S.when==='eve'?'오늘 저녁':S.when==='lunch'?'오늘 점심':'지금부터';
async function makePlan(){
  S.flowing=false; S.busy=true; quick([]);
  if(S.earlyEnd&&S.until>1260&&S.from<1200) S.until=1260;
  if(S.late) await say('지금은 늦은 시간이라 <b>내일 오전 10시부터 3시간</b> 기준으로 짤게요.');
  status('동선이랑 영업시간 확인하는 중',true); await sleep(1100);
  S.seq=plan({type:S.type,taste:S.taste,pace:S.pace,people:S.people||1,from:S.from,until:S.until,start:STARTS[S.start],dayTrip:S.dayTrip,tomorrow:S.when==='slot'&&S.slot&&S.slot.dd===1,maxMove:(S.when==='lunch'||S.until-S.from<150)?12:0,food:S.food,dish:S.dish,sea:S.sea,must:S.must,famous:S.famous,rain:S.rain,bar:S.bar,cafe:S.cafe,ex:S.ex});
  S.books=[]; status('무엇이든 맡겨 주세요'); S.busy=false;
  if(!S.seq.length){ await say('이 조건으로는 시간 안에 갈 수 있는 곳을 찾지 못했어요. 시간을 늘리거나 조건을 바꿔 보시겠어요?'); nextQuick(); return; }
  addLog(`${WHEN_LABEL()} 코스를 짰어요 (${S.seq.length}곳)`); document.getElementById('tdot').classList.add('on');
  const why=[]; why.push(S.type?`<b>${TYPES[S.type].name}</b> 취향`:'여러 취향 골고루'); if(S.rain) why.push('비 와도 괜찮은 실내 위주'); if(S.dish) why.push(`${S.dish} 식사`); else if(S.food) why.push(S.food==='meat'?'고기 식사':'해산물 식사');
  await say(`${why.join(' · ')} 기준으로 <b>${hm(S.until)}</b> 전에 끝나게 짰어요.`);
  if(S.must&&S.must.length){ const inn=S.must.filter(id=>S.seq.some(x=>x.v.id===id)), out=S.must.filter(id=>!inn.includes(id));
    if(inn.length) await say(`고르신 <b>${inn.map(id=>vname(V[id])).join(', ')}</b>${eul(vname(V[inn[inn.length-1]]))}${inn.length>1?' 모두':''} 넣었어요.${out.length?` ${out.map(id=>vname(V[id])).join(', ')}은 시간 안에 다녀오기 어려워서 이번엔 뺐어요.`:''}`,300);
    else if(out.length) await say(`${out.map(id=>vname(V[id])).join(', ')}은 이 시간 안에 다녀오기 어려워서 넣지 못했어요. 행사 다음 날 하루 코스로 가 보시는 건 어떠세요?`,300); }
  const fit=tasteFit(); if(fit.length) await say('취향은 이렇게 반영했어요.<br>'+fit.map(x=>'· '+x).join('<br>'),300);
  planCard(); gsend({t:'plan',data:snap()});
  const it=bookItems();
  if(S.wantBook&&it.length){ S.wantBook=false; await approvals(); return; }
  if(it.length) await say(`예약이 필요한 곳이 <b>${it.length}개</b> 있어요. 하나씩 확인받고 진행할게요.`);
  if(!S.type) await say('취향 질문 5개에 답해 주시면 훨씬 잘 맞게 짤 수 있어요.',300);
  nextQuick();
}
function nextQuick(){
  const q=[];
  if(S.seq.length&&bookItems().some(x=>!S.books.find(b=>b.key===x.key))) q.push({label:'예약 진행해 줘'});
  if(S.seq.length&&!S.type) q.push({label:'취향 진단하기',fn:()=>{me('취향 진단하기');quiz();}});
  if(S.seq.length&&!G.open) q.push({label:'👥 친구와 같이 정하기',fn:()=>{me('친구와 같이 정할래');invite();}});
  if(S.seq.length){ q.push({label:S.rain?'비 그쳤어':'비 오면?'}); q.push({label:'다른 코스'}); q.push({label:'고기 먹고 싶어'}); q.push({label:'숙소도 잡아 줘'}); }
  else q.push(...SUGG.slice(0,3).map(s=>({label:s.t})));
  quick(q);
}
function stopsHTML(seq,full){
  let lastPart=''; const partOf=x=>x.v.kind==='food'?(x.arr<900?'🍚 점심':'🍽️ 저녁'):x.arr<720?'☀️ 오전':x.arr<1050?'🌤️ 오후':'🌙 밤';
  return seq.map((x,i)=>{ const v=x.v, m=x.mv, perk=perkOf(v);
    const pt=S.dayTrip&&seq.length>=5?partOf(x):''; const ph=pt&&pt!==lastPart?`<div class="part">${pt}</div>`:''; lastPart=pt||lastPart;
    const prev=i?ptOf(seq[i-1]):STARTS[S.start];
    const gap=x.arr-((i?seq[i-1].dep:S.from)+m.min);
    const tw=tourWin(), tour=tw&&m.mode==='taxi'&&(i?seq[i-1].dep:S.from)>=tw[0]&&(i?seq[i-1].dep:S.from)<tw[1];
    const mv=`<div class="leg">${gap>=40?`<span class="free">☕ 자유 시간 ${gap}분 · 쉬거나 근처 산책</span>`:''}${m.mode==='walk'?`걸어서 ${m.min}분`:tour?`🚖 관광택시 ${m.min}분 · 대절 요금에 포함`:`택시 ${m.min}분 · ${won(m.cost)}`}${full&&m.mode==='taxi'&&!tour&&S.apps.kakaot?` <button class="lk" data-taxi="${i}">🚕 카카오 T 호출</button>`:''}</div>`;
    return ph+mv+`<div class="stop"><div class="tm">${hm(x.arr)}</div><div class="pin"><i></i></div><div class="bd">
      <b>${esc(vname(v))}</b><div class="m">${esc(vmenu(v)||({sight:'명소',cafe:'카페',bar:'술집',shop:'소품숍',exp:'체험'}[v.kind]||''))} · ${x.dep-x.arr}분</div>
      ${full&&vwhy(v)?`<p>${esc(vwhy(v))}</p>`:''}
      ${perk?`<span class="perk">포캣 패스 · ${esc(perk)}</span>`:''}
      ${full?`<div class="lks"><a href="${vlink(v)}" target="_blank" rel="noopener">장소 정보</a>${S.apps.map?`<a href="${routeURL(prev,ptOf(x))}" target="_blank" rel="noopener">🗺️ ${S.apps.map==='naver'?'네이버 지도':'카카오맵'} 길찾기</a>`:''}</div>`:''}</div></div>`; }).join('');
}
function itin(){
  const seq=S.seq, end=seq[seq.length-1].dep, taxi=seq.filter(x=>x.mv.mode==='taxi');
  return `<div class="art"><div class="art-h"><small>일정표 · ${WHEN_LABEL()}</small><h3>${hm(seq[0].arr)} – ${hm(end)}</h3>
      <p>${esc(STARTS[S.start].name)} 출발 · ${seq.length}곳 · ${taxi.length?`택시 ${taxi.length}번`:'모두 걸어서'}${S.people?` · ${S.people}명`:''}</p></div>
    <div class="mini">${seq.map(x=>`<div><span>${hm(x.arr)}</span>${esc(vname(x.v))}</div>`).join('')}</div>
    <div class="art-b"><button class="open">전체 일정 보기</button><button class="open inv">${G.open?'친구 초대 링크':'친구와 같이 정하기'}</button></div></div>`;
}
function sheet(){
  const el=document.getElementById('sheet'); const end=S.seq[S.seq.length-1].dep;
  el.innerHTML=`<div class="dim"></div><div class="sh" role="dialog" aria-label="전체 일정"><div class="grab"></div>
    <div class="sh-h"><div><small>${WHEN_LABEL()} 일정표</small><h3>${hm(S.seq[0].arr)} – ${hm(end)}</h3></div><button class="x" aria-label="닫기">닫기</button></div>
    <div class="sh-b"><div class="origin">${esc(STARTS[S.start].name)} 출발 · ${hm(S.from)}</div>${stopsHTML(S.seq,true)}
    <div class="cal2">${S.apps.gcal?'<button class="pri sm" id="gcal">📅 Google 캘린더에 추가</button>':''}<button class="${S.apps.gcal?'sec':'pri'} sm" id="ics">${S.apps.gcal?'다른 캘린더 (.ics)':'📅 내 캘린더에 추가'}</button></div>
    <p class="fine">이동 시간과 택시비는 거리로 계산한 예상값이에요. 관광택시 요금은 예약할 때 안내받아요.</p></div></div>`;
  el.classList.add('on');
  const close=()=>{ el.classList.remove('on'); setTimeout(()=>el.innerHTML='',250); };
  el.querySelector('.dim').onclick=close; el.querySelector('.x').onclick=close; el.querySelector('#ics').onclick=addToCalendar;
  const gb=el.querySelector('#gcal'); if(gb) gb.onclick=courseGcal;
  el.querySelectorAll('[data-taxi]').forEach(b=>b.onclick=()=>{ const i=+b.dataset.taxi; callTaxi(i?ptOf(S.seq[i-1]):STARTS[S.start],ptOf(S.seq[i])); });
  const sh=el.querySelector('.sh'); let y0=null, dy=0;
  const down=e=>{ y0=e.clientY; dy=0; sh.style.transition='none'; sh.setPointerCapture(e.pointerId); };
  const mv=e=>{ if(y0==null) return; dy=Math.max(0,e.clientY-y0); sh.style.transform=`translateY(${dy}px)`; };
  const up=()=>{ if(y0==null) return; y0=null; sh.style.transition=''; sh.style.transform=''; if(dy>90) close(); };
  [el.querySelector('.grab'),el.querySelector('.sh-h')].forEach(h=>{ h.onpointerdown=down; }); sh.onpointermove=mv; sh.onpointerup=up; sh.onpointercancel=up;
}

// ---------- 예약: 되돌릴 수 없는 일은 하나씩 승인받기 ----------
// 관광택시는 '하루를 맡기는' 시간제 해설 투어, 일반 택시는 '한 구간 이동'. 하루 풀코스에서 택시 구간이 2번 이상이면 앞 5시간은 관광택시로.
const legDep=i=>i?S.seq[i-1].dep:S.from;
function tourWin(){ if(!S.dayTrip||S.until-S.from<480||!S.seq.length) return null;
  const deps=S.seq.map((x,i)=>x.mv.mode==='taxi'?legDep(i):null).filter(v=>v!=null); if(deps.length<3) return null;
  let best=null; for(const d of deps){ const s0=Math.max(S.from,Math.min(Math.floor((d-10)/10)*10,S.until-300)), n=deps.filter(v=>v>=s0&&v<s0+300).length; if(!best||n>best.n) best={s:s0,n}; }
  return best.n>=2?[best.s,best.s+300]:null; }
function bookItems(){
  const it=[], seq=S.seq, n=S.people||1, taxis=seq.filter(x=>x.mv.mode==='taxi');
  const tw=tourWin();
  if(tw){ const inTour=seq.filter((x,i)=>x.mv.mode==='taxi'&&legDep(i)>=tw[0]&&legDep(i)<tw[1]), i0=seq.indexOf(inTour[0]), pick=i0?vname(seq[i0-1].v):STARTS[S.start].name;
    it.push({key:'tour',k:'tour',pick,title:'관광택시 예약 · 타보소 관광',what:`${hm(tw[0])}–${hm(tw[1])} 5시간 동안 해설 관광택시를 예약하려고 해요`,
      rows:[['이용 방식','시간제 대절 · 기사님이 코스를 따라 이동하며 해설'],['탑승',pick],['이동',`택시 구간 ${inTour.length}번을 관광택시로`],['예약','하루 전 사전 예약이 원칙이에요'],['요금','3·5시간 요금제 · 예약할 때 안내받아요']],time:tw[0]-1}); }
  seq.forEach((x,i)=>{ if(x.mv.mode!=='taxi'||(tw&&legDep(i)>=tw[0]&&legDep(i)<tw[1])) return; const from=i?vname(seq[i-1].v):STARTS[S.start].name;
    it.push({key:'taxi-'+x.v.id,k:'taxi',title:'택시 호출 · 타보소',what:`${hm(legDep(i))}에 출발하는 택시를 부르려고 해요`,rows:[['경로',`${from} → ${vname(x.v)}`],['예상 요금',won(x.mv.cost)],['호출 앱','타보소 (포항 공공 택시 앱)']],time:legDep(i)}); });
  for(const x of seq){ const v=x.v;
    if(v.kind==='food') it.push({key:v.id,k:'food',v,title:`식당 예약 · ${vname(v)}`,what:`${hm(x.arr)}에 ${n}명 자리를 예약하려고 해요`,rows:[['메뉴',vmenu(v)]].concat(perkOf(v)?[['혜택',perkOf(v)]]:[]),time:x.arr});
    else if(needsBooking(v)) it.push({key:v.id,k:'exp',v,title:`체험 예약 · ${vname(v)}`,what:`${hm(x.arr)}에 ${n}명 체험을 예약하려고 해요`,rows:[['내용',vmenu(v)]],time:x.arr}); }
  return it.sort((a,b)=>a.time-b.time);
}
async function approvals(list){
  const it=(list||bookItems()).filter(x=>!S.books.find(b=>b.key===x.key));
  if(!it.length){ await say(S.books.length?'맡기신 예약은 모두 처리했어요!':'이 코스는 예약할 곳이 없어요. 바로 출발하시면 돼요!'); nextQuick(); return; }
  S.busy=true; quick([]);
  await say(`맡기실 일 ${it.length}건, 하나씩 확인받을게요. <b>승인하시기 전에는 아무것도 하지 않아요.</b>`);
  for(const x of it){
    const ok=await approve(x);
    if(!ok){ S.books.push({key:x.key,title:x.title,state:'거부'}); addLog(`${x.title} — 거부했어요`); continue; }
    await work(x);
  }
  S.busy=false; status('무엇이든 맡겨 주세요');
  const done=S.books.filter(b=>b.state==='완료').length;
  if(done) await say(`모두 끝났어요! <b>${done}건</b>을 처리했어요. ${it.some(x=>x.k==='meet')?'미팅은 행사 탭':'예약은 내 여행 탭'}에서 언제든 다시 보실 수 있어요.`);
  document.getElementById('tdot').classList.add('on');
  const nm=it.filter(x=>x.k==='meet').map(x=>S.meets.find(m=>m.id===x.p.id)).filter(Boolean).pop();
  if(nm&&meetActions(nm).length){ await say('연결된 앱으로 바로 이어 둘까요?'); quick([...meetActions(nm),{label:'괜찮아요',fn:()=>{ quick([]); me('괜찮아요'); nextQuick(); }}]); return; }
  nextQuick();
}
function approve(x){
  return new Promise(res=>{
    const c=card(`<div class="ap"><div class="ap-h"><span class="tag">승인 필요</span><b>${esc(x.title)}</b></div>
      <p class="ap-w">포캣이 ${esc(x.what)}</p>
      <dl>${x.rows.filter(r=>r[1]).map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
      ${x.k==='food'||x.k==='exp'?'<p class="ap-n">전화할 땐 먼저 "AI 비서 포캣"이라고 밝혀요. 결제는 직접 해요.</p>':''}
      <div class="ap-b"><button class="no">거부</button><button class="yes">승인</button></div></div>`);
    status('승인을 기다리는 중');
    const end=(ok)=>{ c.querySelectorAll('button').forEach(b=>b.disabled=true); c.querySelector('.ap').classList.add(ok?'okd':'nod');
      c.querySelector('.ap-b').innerHTML=`<span class="res">${ok?'승인함':'거부함'}</span>`; res(ok); };
    c.querySelector('.yes').onclick=()=>end(true); c.querySelector('.no').onclick=()=>end(false);
  });
}
const code=()=>'PC-'+Math.floor(1000+Math.random()*9000);
async function work(x){
  const c=card(`<div class="task"><div class="task-h"><span class="spin"></span><b></b></div><ul></ul></div>`);
  const h=c.querySelector('.task-h b'), ul=c.querySelector('ul');
  const line=(who,text)=>{ const li=document.createElement('li'); li.innerHTML=who?`<em>${who}</em>${esc(text)}`:esc(text); ul.appendChild(li); scroll(); };
  const n=S.people||1, t=hm(x.time);
  let steps, label;
  if(x.k==='food'||x.k==='exp'){ label=`${vname(x.v)}에 전화하는 중`;
    steps=[['포캣','안녕하세요, AI 비서 포캣입니다. 예약 문의드려요.'],['가게','네, 말씀하세요.'],['포캣',`오늘 ${t}에 ${n}명 가능할까요?`],['가게','네, 가능합니다. 성함 남겨 주세요.'],['포캣','예약자 이름은 문자로 보내 드릴게요. 감사합니다!']]; }
  else if(x.k==='taxi'){ label='타보소로 택시 부르는 중'; steps=[[null,'타보소에서 근처 택시 찾는 중…'],[null,'기사님 3분 거리에서 확인했어요'],[null,`${t} 출발로 호출 보냄`]]; }
  else if(x.k==='tour'){ label='타보소 관광택시 예약하는 중'; steps=[[null,'관광택시 예약 가능 시간 확인 중…'],[null,'해설 가능한 기사님 일정 확인'],[null,`${x.pick} ${hm(x.time+1)} 픽업으로 5시간 예약 요청 보냄`]]; }
  else if(x.k==='meet'){ label=`${x.name}님께 미팅 요청 보내는 중`; steps=[[null,'내 관심 분야와 미팅 목적을 정리해 보냄'],[null,`${x.name}님이 요청을 확인했어요`],[null,`${x.dd?'내일 ':''}${t} 미팅을 수락했어요 (시연)`]]; }
  else { label=`${x.name} 빈방 확인하는 중`; steps=[[null,'오늘 밤 빈방 확인 중…'],[null,'체크인 시간 확인'],[null,'1박 예약 요청 보냄']]; }
  h.textContent=label; status(label,true);
  for(const [who,text] of steps){ await sleep(750+Math.random()*450); line(who,text); }
  await sleep(500);
  const cd=code(); c.querySelector('.task').classList.add('fin');
  c.querySelector('.task-h').innerHTML=`<span class="ok">✓</span><b>${esc(x.title.split(' · ')[1]||x.title)} 완료</b><span class="cd">${cd}</span>`;
  S.books.push({key:x.key,title:x.title,state:'완료',code:cd,when:x.k==='hotel'?'오늘 밤':t});
  if(x.k==='meet') S.meets.push({id:x.p.id,name:x.name,role:x.p.role,dd:x.dd||0,s:x.time,e:x.time+20});
  addLog(`${x.title} — 완료 (${cd})`); gsend({t:'sys',text:`${G.name}님이 ${x.title} 예약을 마쳤어요 (${cd})`});
  if(x.k==='meet') toast(`${x.name}님과 미팅 확정`,`${x.dd?'내일 ':''}${t} · 2층 네트워킹 라운지 · ${cd}`); else toast(`${x.title.split(' · ')[1]||x.title} 예약 완료`, `${x.k==='hotel'?'오늘 밤':t}${x.k==='food'||x.k==='exp'?` · ${n}명`:''} · ${cd}`);
}
let toastT; function toast(title,sub){ const el=document.getElementById('toast'); el.innerHTML=`${avatar('sm')}<span><b>${esc(title)}</b><small>${esc(sub)}</small></span><time>지금</time>`;
  el.classList.add('on'); if(navigator.vibrate&&navigator.userActivation&&navigator.userActivation.hasBeenActive) try{navigator.vibrate(12);}catch(e){} clearTimeout(toastT); toastT=setTimeout(()=>el.classList.remove('on'),2800); el.onclick=()=>{ el.classList.remove('on'); go('trip'); }; }
async function hotel(){
  const H=[{name:'라한호텔 포항',m:'영일대 해변 앞 · 바다 전망'},{name:'포항 스테이호텔',m:'행사장 옆 · 원도심 가까움'}];
  await say('오늘 밤 묵으실 곳을 두 군데 찾았어요. 어디로 잡아 드릴까요? 빈방과 요금은 숙소 예약 서비스와 연동하면 실시간으로 보여 드릴 수 있어요.');
  quick(H.map(h=>({label:h.name,fn:()=>{ me(h.name); approvals([{key:'hotel-'+h.name,k:'hotel',name:h.name,title:`숙소 예약 · ${h.name}`,what:`오늘 밤 ${h.name} 1박을 예약하려고 해요`,rows:[['위치',h.m],['결제','체크인할 때 직접']],time:0}]); }})).concat([{label:'괜찮아',fn:()=>{me('괜찮아');say('알겠어요!').then(nextQuick);}}]));
}

// ---------- 취향 진단 (5문항) ----------
async function quiz(){
  quick([]); const ans={};
  for(let i=0;i<Q.length;i++){ const q=Q[i];
    await say(`<small class="qn">${i+1} / ${Q.length}</small><br>${q.q}`);
    ans[q.k]=await new Promise(res=>{ quickEl.innerHTML=''; quickEl.classList.add('col');
      q.o.forEach(([em,l,sub,id])=>{ const b=document.createElement('button'); b.className='qk big'; b.innerHTML=`<span>${em}</span><b>${l}</b><small>${sub}</small>`;
        b.onclick=()=>{ quickEl.classList.remove('col'); quickEl.innerHTML=''; me(l); res(id); }; quickEl.appendChild(b); }); });
  }
  applyTaste(ans);
  const T=TYPES[S.type], tg=tasteTags();
  addLog(`여행 취향: ${T.name} · ${STYLE[S.taste.style]}`);
  card(`<div class="typec"><small>나의 여행 취향</small><div class="em">${T.em}</div><h3>${T.name}</h3><p class="sty">${STYLE[S.taste.style]}</p><p>${T.line}</p>
    <div class="kw">${tg.map(k=>`<span>#${k}</span>`).join('')}</div><p class="tw">${T.why}</p>
    <div class="tfit"><b>코스에 이렇게 반영돼요</b>${tasteRules().map(x=>`<div>${x}</div>`).join('')}</div></div>`);
  gsend({t:'sys',text:`${G.name||'친구'}님의 여행 취향: ${T.name} · ${STYLE[S.taste.style]}`});
  if(S.seq.length){ await say(`<b>${T.name}</b>에 맞게 코스를 다시 짤게요.`); await makePlan(); }
  else { await say(`<b>${T.name}</b>이시네요! 이제 언제 시간이 되는지 알려 주시면 이 취향대로 짜 드릴게요.`);
    quick([{label:'📅 캘린더 보고 정하기',fn:()=>{me('캘린더 보고 정할래');calendar();}},{label:'오늘 세션 끝나고 저녁',say:'오늘 세션 끝나고 저녁 코스 짜 줘'},{label:'점심시간',say:'점심시간에 행사장 근처 맛집 가고 싶어'}]); }
}
function applyTaste(a){
  S.type=TYPES[a.type]?a.type:'coastal'; S.taste={style:a.style,value:a.value,eat:a.eat,night:a.night};
  if(a.style==='landmarks') S.pace='lively'; else if(a.style==='slow'||a.night==='early') S.pace='calm';
  if(a.eat==='seafood'&&!S.food) S.food='seafood';
  if(a.eat==='oceancafe'&&S.cafe==null) S.cafe=true;
  if(a.night==='bar') S.bar=true; else if(a.night==='nightview'||a.night==='early') S.bar=false;
  if(a.night==='nightview') S.sea=true;
  if(a.night==='early'&&S.when==='eve'&&S.until>1260) S.until=1260;
  S.earlyEnd=a.night==='early';
}
function tasteTags(){ const t=S.taste||{}; return [TYPES[S.type].name.replace(/형$/,''),STYLE[t.style],TASTE_TEXT.value[t.value],TASTE_TEXT.eat[t.eat],TASTE_TEXT.night[t.night]].filter(Boolean); }
function tasteRules(){ const t=S.taste||{}, r=[];
  r.push({coastal:'🌊 바다가 보이는 곳 우선',taste:'🍜 식당과 시장 우선',story:'🏛 역사·이야기가 있는 곳 우선',nature:'🌿 숲길·공원 같은 자연 우선'}[S.type]);
  r.push({walk:'🚶 택시보다 걸어갈 수 있는 동선',hands:'🎨 직접 해 보는 체험 1곳 넣기',landmarks:'📸 짧게 여러 곳 (최대 5곳)',slow:'☕ 장소 수를 줄이고 오래 머물기 (최대 3곳)'}[t.style]);
  r.push({view:'🌅 전망·야경 좋은 곳 가산점',story:'📖 사연 있는 장소 가산점',discovery:'✨ 소품숍·체험 같은 숨은 곳 가산점',peace:'🍃 붐비는 곳은 빼고 조용한 곳'}[t.value]);
  r.push({seafood:'🐟 해산물 식당',market:'🍢 시장 먹거리·시장 근처 식당',oceancafe:'☕ 식사 뒤 바다 보이는 카페',familiar:'🍚 부담 없는 한식 위주 식당'}[t.eat]);
  const n={bar:'🍻 마지막에 술집 한 곳',nightview:'🌃 야경 명소 넣고 술집은 빼기',early:'🛏 21시 전에 끝내기'}[t.night]; if(n) r.push(n);
  return r.filter(Boolean); }
// 실제로 짠 코스에서 취향이 반영된 부분만 골라 말하기 (말과 결과가 다르지 않게)
function tasteFit(){ if(!S.type||!S.taste) return []; const t=S.taste, seq=S.seq, out=[], nm=x=>`<b>${esc(vname(x.v))}</b>`;
  const tp=seq.filter(x=>({coastal:v=>v.ocean||(v.v||[])[0]>=2,taste:v=>v.kind==='food'||['jukdo','gongjin-market'].includes(v.id),story:v=>(v.v||[])[2]>=2,nature:v=>(v.v||[])[3]>=1}[S.type])(x.v));
  if(tp.length) out.push(`${TYPES[S.type].name}: ${tp.map(nm).join(', ')}`);
  const ex=seq.find(x=>x.v.kind==='exp'); if(t.style==='hands'&&ex) out.push(`직접 체험: ${nm(ex)}`);
  if(t.style==='walk'){ const wk=seq.filter(x=>x.mv.mode==='walk').length; out.push(`걸어서 이동 ${wk}구간 / 택시 ${seq.length-wk}구간`); }
  if(t.style==='slow') out.push(`여유 있게 ${seq.length}곳만`); if(t.style==='landmarks') out.push(`짧게 ${seq.length}곳 둘러보기`);
  const fd=seq.find(x=>x.v.kind==='food'); if(fd&&t.eat&&t.eat!=='oceancafe'&&(fd.v.food||[]).includes(t.eat)) out.push(`${TASTE_TEXT.eat[t.eat]}: ${nm(fd)}`);
  const cf=seq.find(x=>x.v.kind==='cafe'); if(t.eat==='oceancafe'&&cf&&cf.v.ocean) out.push(`오션뷰 카페: ${nm(cf)}`);
  const nv=seq.filter(x=>x.v.night); if(t.night==='nightview'&&nv.length) out.push(`야경: ${nv.map(nm).join(', ')}`);
  const br=seq.find(x=>x.v.kind==='bar'); if(t.night==='bar'&&br) out.push(`마무리 한잔: ${nm(br)}`);
  if(t.night==='early') out.push(`${hm(seq[seq.length-1].dep)}에 끝나요`);
  return out; }

// ---------- 내 여행 탭 ----------
function renderTrip(){
  const el=document.createElement('section'); el.className='page';
  if(!S.seq.length&&!S.log.length){ el.innerHTML=`<div class="empty">${avatar('lg')}<h3>아직 여행 계획이 없어요</h3><p>대화에서 맡기시면 일정과 예약이 여기에 모여요.</p><button class="pri" id="tgo">포캣에게 맡기러 가기</button></div>`;
    viewEl.appendChild(el); el.querySelector('#tgo').onclick=()=>go('chat'); return; }
  let h='<h2 class="pg-t">내 여행</h2>';
  if(S.seq.length){ const end=S.seq[S.seq.length-1].dep;
    h+=`<div class="blk"><div class="blk-h"><span>일정표 · ${WHEN_LABEL()}</span><b>${hm(S.seq[0].arr)} – ${hm(end)}</b></div><div class="origin">${esc(STARTS[S.start].name)} 출발 · ${hm(S.from)}</div>${stopsHTML(S.seq,false)}</div>`; }
  const items=S.seq.length?bookItems():[];
  const rows=items.map(x=>{ const b=S.books.find(b=>b.key===x.key); return {title:x.title,state:b?b.state:'대기',code:b&&b.code}; })
    .concat(S.books.filter(b=>!items.find(x=>x.key===b.key)).map(b=>({title:b.title,state:b.state,code:b.code})));
  if(rows.length) h+=`<div class="blk"><div class="blk-h"><span>예약</span></div>${rows.map(r=>`<div class="bk"><b>${esc(r.title)}</b><span class="st s-${r.state}">${r.state==='대기'?'승인 대기':r.state}</span>${r.code?`<small>${r.code}</small>`:''}</div>`).join('')}
    ${rows.some(r=>r.state==='대기')?'<button class="pri sm" id="tbk">대기 중인 예약 진행하기</button>':''}</div>`;
  if(S.log.length) h+=`<div class="blk"><div class="blk-h"><span>포캣 활동 기록</span></div>${S.log.map(l=>`<div class="lg"><time>${l.t}</time>${esc(l.text)}</div>`).join('')}</div>`;
  h+='<p class="fine">시연 버전이에요. 실제 전화·배차·예약은 이뤄지지 않아요.</p>';
  el.innerHTML=h; viewEl.appendChild(el);
  const b=el.querySelector('#tbk'); if(b) b.onclick=()=>{ go('chat'); me('대기 중인 예약 진행해 줘'); approvals(); };
}

// ---------- 아이디어 탭 (먼저 제안하기) ----------
function renderIdeas(){
  const I=[];
  if(!S.type) I.push({ic:'🧭',t:'내 여행 취향 알아보기',d:'질문 5개면 코스가 훨씬 잘 맞아요',fn:()=>{ go('chat'); me('내 여행 취향부터 알아볼래'); quiz(); }});
  if(S.seq.length&&bookItems().some(x=>!S.books.find(b=>b.key===x.key))) I.push({ic:'📝',t:'승인을 기다리는 예약이 있어요',d:'식당·택시 예약을 하나씩 확인하고 맡겨 주세요',say:'예약 진행해 줘'});
  if(S.seq.length&&!G.open) I.push({ic:'👥',t:'친구와 같이 정하기',d:'링크를 보내면 일정을 같이 보고 대화할 수 있어요',fn:()=>{ go('chat'); me('친구와 같이 정할래'); invite(); }});
  I.push({ic:'🔌',t:`연결된 앱 ${appsOn()}개`,d:'캘린더·지도·카카오 T·메일로 바로 이어져요',fn:()=>appsSheet()});
  I.unshift({ic:'🤝',t:'나와 맞는 사람 추천받기',d:'관심 분야가 맞는 참가자와 빈 시간에 미팅',fn:()=>{ go('chat'); me('나와 맞는 사람 추천해 줘'); match(); }});
  I.unshift({ic:'📍',t:'다음 세션 장소 안내',d:'지금 위치에서 걸어서 몇 분인지까지',fn:()=>{ go('chat'); request('다음 세션 어디예요?'); }});
  I.unshift({ic:'📅',t:'캘린더 보고 빈 시간 찾기',d:'행사 일정 사이 빈 시간에 맞춰 코스를 짜요',fn:()=>{ go('chat'); me('캘린더 보고 정할래'); calendar(); }});
  if(S.seq.length&&!S.rain) I.push({ic:'☔',t:'비가 오면 실내 코스로 바꿔 둘까요?',d:'지금 일정에서 바깥 장소만 실내로 바꿔요',say:'비 오면 실내로 바꿔 줘'});
  if(S.seq.length&&!S.books.find(b=>b.key.startsWith('hotel'))) I.push({ic:'🏨',t:'오늘 밤 숙소도 잡아 둘까요?',d:'코스 끝나는 곳 가까운 숙소로',say:'숙소도 잡아 줘'});
  I.push({ic:'🌙',t:'오늘 세션 끝나고 저녁 코스',d:'행사장에서 출발해 22시 전에 끝나요',say:'오늘 세션 끝나고 저녁 코스 짜 줘'});
  I.push({ic:'🦀',t:'동료와 대게 회식',d:'단체 자리 있는 대게집 예약까지 한 번에',say:'동료 4명이랑 대게 회식 예약해 줘'});
  I.push({ic:'🍱',t:'점심시간 행사장 근처 맛집',d:'1시간 반 안에 다녀올 수 있는 곳만',say:'점심시간에 행사장 근처 맛집 가고 싶어'});
  I.push({ic:'🚉',t:'폐막 후 기차 타기 전 3시간',d:'포항역까지 시간 맞춰 돌아와요',say:'폐막하고 기차 타기 전 3시간 놀래'});
  I.unshift({ic:'🌅',t:'행사 다음 날 하루 풀코스',d:'09:30 출발 · 점심·저녁·야경까지 21시 마무리',say:'행사 다음 날 포항 하루 풀코스 짜 줘'});
  I.push({ic:'🌊',t:'다음 날 호미곶 바다 코스',d:'해 뜨는 곳까지, 해설 관광택시로',say:'행사 다음 날 하루 호미곶 바다 보러 가고 싶어'});
  const el=document.createElement('section'); el.className='page';
  el.innerHTML=`<h2 class="pg-t">아이디어</h2><p class="pg-s">행사 일정에 맞춰 포캣이 먼저 제안하는 일이에요. 누르면 바로 맡길 수 있어요.</p>
    <div class="ideas">${I.map((x,i)=>`<button data-i="${i}"><span class="ic">${x.ic}</span><span><b>${x.t}</b><small>${x.d}</small></span><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button>`).join('')}</div>`;
  viewEl.appendChild(el);
  el.querySelectorAll('.ideas button').forEach(b=>b.onclick=()=>{ const x=I[+b.dataset.i]; if(S.busy) return; if(x.fn) x.fn(); else { go('chat'); request(x.say); } });
}

// ============================================================
// 캘린더 (피클처럼: 일정을 읽고 빈 시간을 찾아 먼저 제안)
// 일정 제목·장소는 이 기기 안에서만 쓰고, AI 서버나 다른 곳으로 보내지 않는다.
// Google 연결: index.html 의 window.POCAT_GCID 에 OAuth 클라이언트 ID가 있으면 실제 캘린더(읽기 전용)를, 없으면 시연용 행사 일정을 쓴다.
// ============================================================
const GCID=window.POCAT_GCID||'';
const pad=n=>String(n).padStart(2,'0');
const minOf=d=>d.getHours()*60+d.getMinutes();
const NOW=()=>S.demoNow!=null?S.demoNow:minOf(new Date());
const NOWD=()=>{ const d=new Date(); if(S.demoNow!=null) d.setHours(Math.floor(S.demoNow/60),S.demoNow%60,0,0); return d; };
function loadGIS(){ return new Promise((res,rej)=>{ if(window.google&&google.accounts&&google.accounts.oauth2) return res();
  const sc=document.createElement('script'); sc.src='https://accounts.google.com/gsi/client'; sc.async=true; sc.onload=()=>res(); sc.onerror=rej; document.head.appendChild(sc); }); }
async function googleEvents(){
  await loadGIS();
  const tok=await new Promise((res,rej)=>{ google.accounts.oauth2.initTokenClient({client_id:GCID,scope:'https://www.googleapis.com/auth/calendar.events.readonly',
    callback:r=>r&&r.access_token?res(r.access_token):rej(r),error_callback:rej}).requestAccessToken(); });
  const d0=new Date(); d0.setHours(0,0,0,0); const d1=new Date(d0); d1.setDate(d1.getDate()+2);
  const r=await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events?singleEvents=true&orderBy=startTime&maxResults=50&timeMin=${d0.toISOString()}&timeMax=${d1.toISOString()}`,{headers:{Authorization:'Bearer '+tok}});
  const j=await r.json(); if(!j.items) throw new Error('calendar');
  return j.items.filter(e=>e.start&&e.start.dateTime&&e.end&&e.end.dateTime).map(e=>({title:e.summary||'일정',loc:e.location||'',s:new Date(e.start.dateTime),e:new Date(e.end.dateTime)}));
}
function demoEvents(){
  const at=(dd,h,m)=>{ const x=new Date(); x.setDate(x.getDate()+dd); x.setHours(h,m,0,0); return x; };
  const day=dd=>myAgenda(dd).map(x=>({title:x.t,loc:EVENT.venue+' '+x.room.name,s:at(dd,Math.floor(x.s/60),x.s%60),e:at(dd,Math.floor(x.e/60),x.e%60)}));
  return [...day(0),...day(1)];
}
// 하루 08:00~22:00 중 일정 사이 빈 시간(60분 이상) 찾기. 일정이 끝나면 10분 뒤부터
function freeSlots(evs,nowDate){
  const now=nowDate||NOWD(), out=[];
  for(const dd of [0,1]){
    const day=new Date(now); day.setDate(day.getDate()+dd);
    const list=evs.filter(e=>e.s.toDateString()===day.toDateString()).sort((a,b)=>a.s-b.s);
    let t=dd===0?Math.max(480,Math.ceil((minOf(now)+10)/10)*10):480, prev=null;
    const push=(from,until)=>{ if(until-from>=60&&(prev||until>660)) out.push({dd,from,until,after:prev,start:prev&&/스테이|poex|포엑스|행사|컨벤션|세션|센터/i.test(prev.loc+' '+prev.title)?'venue':null}); };
    for(const e of list){ const es=minOf(e.s), ee=minOf(e.e); push(t,Math.min(es,1320)); if(ee+10>t){ t=Math.ceil((ee+10)/10)*10; prev=e; } }
    push(t,1320);
  }
  return out;
}
const slotKind=x=>x.from>=1020?'저녁':(x.from>=660&&x.until<=870?'점심':'');
const slotLabel=x=>`${x.dd?'내일':'오늘'} ${slotKind(x)?slotKind(x)+' ':''}${hm(x.from)}–${hm(x.until)}`;
async function calendar(){
  quick([]); S.busy=true; status('캘린더 확인하는 중',true);
  let evs, demo=!GCID;
  try{ evs=demo?demoEvents():await googleEvents(); }
  catch(e){ demo=true; evs=demoEvents(); S.busy=false; await say('Google 캘린더를 불러오지 못해서, 시연용 행사 일정으로 보여 드릴게요.'); S.busy=true; }
  await sleep(700); S.busy=false; status('무엇이든 맡겨 주세요');
  const sl=freeSlots(evs).slice(0,3);
  const showDay=sl.length?sl[0].dd:0, dayEv=evs.filter(e=>{ const d=new Date(); d.setDate(d.getDate()+showDay); return e.s.toDateString()===d.toDateString(); });
  const rows=[...dayEv.map(e=>({m:minOf(e.s),h:`<div><span>${hm(minOf(e.s))}</span>${esc(e.title)}</div>`})),
    ...sl.filter(x=>x.dd===showDay).map(x=>({m:x.from,h:`<div class="free"><span>${hm(x.from)}</span>빈 시간 · ${hm(x.until)}까지</div>`}))].sort((a,b)=>a.m-b.m);
  card(`<div class="art cal"><div class="art-h"><small>${demo?`시연용 일정 · ${esc(EVENT.name)}`:'Google 캘린더'}</small><h3>${showDay?'내일':'오늘'} 일정</h3></div>
    <div class="mini">${rows.map(r=>r.h).join('')||'<div>일정이 없어요</div>'}</div>
    <p class="cal-n">일정 내용은 이 휴대폰 안에서만 보고, 어디에도 보내지 않아요.</p></div>`);
  addLog(`캘린더에서 빈 시간 ${sl.length}개를 찾았어요`);
  if(!sl.length){ await say('오늘과 내일은 빈 시간이 거의 없네요. 일정이 끝나는 시간을 알려 주시면 그 뒤로 짜 드릴게요.'); nextQuick(); return; }
  const x=sl[0], a=x.after;
  await say(a?`캘린더를 보니 <b>${esc(a.title)}</b> 일정이 ${hm(minOf(a.e))}에 끝나고, ${hm(x.until)}까지는 일정이 없어요. 이 시간에 맞춰 코스를 짜 드릴까요?`
    :`캘린더를 보니 <b>${slotLabel(x)}</b>이 비어 있어요. 이 시간에 맞춰 코스를 짜 드릴까요?`);
  quick(sl.map(y=>({label:slotLabel(y),fn:()=>{ me(`${slotLabel(y)}에 맞춰 짜 줘`); useSlot(y); }})).concat([{label:'괜찮아요',fn:()=>{ me('괜찮아요'); say('알겠어요. 필요하시면 언제든 불러 주세요!').then(nextQuick); }}]));
}
function useSlot(x){ S.when='slot'; S.slot=x; S.from=x.from; S.until=x.until; S.late=false; S.dayTrip=x.dd===1&&x.until-x.from>=360; if(x.start) S.start=x.start; flow(); }

// ---------- 내 캘린더에 추가 (.ics 파일: 아이폰·안드로이드·구글·아웃룩 모두 열림) ----------
function makeICS(){
  const d=new Date(); if(S.dayTrip||S.late||(S.when==='slot'&&S.slot&&S.slot.dd===1)) d.setDate(d.getDate()+1);
  const utc=m=>{ const x=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate(),0,m-540)); return x.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,''); };
  const e=t=>String(t).replace(/\\/g,'\\\\').replace(/[,;]/g,c=>'\\'+c).replace(/\n/g,'\\n');
  const stamp=utc(minOf(new Date())), L=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Pocat//Pohang//KO','CALSCALE:GREGORIAN','METHOD:PUBLISH'];
  S.seq.forEach((x,i)=>{ L.push('BEGIN:VEVENT',`UID:pocat-${Date.now()}-${i}@pohangvibe.github.io`,`DTSTAMP:${stamp}`,`DTSTART:${utc(x.arr)}`,`DTEND:${utc(x.dep)}`,
    `SUMMARY:${e('[포캣] '+vname(x.v))}`,`LOCATION:${e(vname(x.v)+', 포항')}`,`DESCRIPTION:${e((vmenu(x.v)?vmenu(x.v)+'\n':'')+vlink(x.v))}`,'END:VEVENT'); });
  L.push('END:VCALENDAR'); return L.join('\r\n');
}
function addToCalendar(){
  const url=URL.createObjectURL(new Blob([makeICS()],{type:'text/calendar;charset=utf-8'}));
  const a=document.createElement('a'); a.href=url; a.download='pocat-일정.ics'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),4000);
  addLog('일정을 캘린더 파일로 내보냈어요'); toast('캘린더 파일을 만들었어요','열면 내 캘린더에 일정이 추가돼요');
}

// ============================================================
// 친구와 같이 (그룹 대화) — 피클처럼 같은 대화방에서 일정을 보고 이야기하기
// 서버(Cloudflare Durable Object)는 메시지만 전달·보관하고, 대화방은 마지막 활동 48시간 뒤 지워진다.
// 이름은 닉네임만 받는다. '포캣'을 부르면 보낸 사람의 기기에서 포캣이 답하고, 그 답과 바뀐 일정을 모두에게 보낸다.
// ============================================================
const WS_URL=AI_URL?AI_URL.replace(/^http/,'ws').replace(/\/$/,''):'';
const ROOM_IN=(location.search.match(/[?&]room=([a-z0-9]{6,16})/)||[])[1]||null;
const G={id:null,ws:null,name:null,names:[],open:false,mine:new Set(),seen:new Set()};
try{ G.name=localStorage.getItem('pocatName')||null; }catch(e){}
function gsend(m){ if(!G.open||G.mute) return; m.cid=Math.random().toString(36).slice(2,10); G.mine.add(m.cid); try{ G.ws.send(JSON.stringify(m)); }catch(e){} }
function safe(html){ const doc=new DOMParser().parseFromString(String(html).slice(0,4000),'text/html'); let o='';
  const walk=n=>{ for(const c of n.childNodes){ if(c.nodeType===3) o+=esc(c.textContent); else if(c.nodeName==='BR') o+='<br>'; else if(c.nodeName==='B'){ o+='<b>'; walk(c); o+='</b>'; } else walk(c); } };
  walk(doc.body); return o; }
function peer(name,html){ clearWelcome(); const r=document.createElement('div'); r.className='msg peer';
  r.innerHTML=`<span class="pav">${esc(String(name||'?').slice(0,1))}</span><div><small class="pn">${esc(name)}</small><div class="bub">${html}</div></div>`; logEl.appendChild(r); scroll(); }
function sys(text){ const r=document.createElement('div'); r.className='sys'; r.textContent=text; logEl.appendChild(r); scroll(); }
function snap(){ return {when:S.when,from:S.from,until:S.until,start:S.start,people:S.people,food:S.food,dish:S.dish,rain:S.rain,bar:S.bar,cafe:S.cafe,pace:S.pace,type:S.type,taste:S.taste,dayTrip:S.dayTrip,late:S.late,slot:S.slot,
  seq:S.seq.map(x=>[x.v.id,x.arr,x.dep,x.mv.mode,x.mv.min,Math.round(x.mv.cost||0)])}; }
function applyPlan(d){
  if(!d||!Array.isArray(d.seq)||!STARTS[d.start]) return false;
  const seq=d.seq.filter(a=>Array.isArray(a)&&V[a[0]]).slice(0,10).map(([id,arr,dep,mode,min,cost])=>({v:V[id],arr:+arr||0,dep:+dep||0,mv:{mode:mode==='taxi'?'taxi':'walk',min:+min||0,cost:+cost||0}}));
  if(!seq.length) return false;
  const pick=(k,ok)=>ok(d[k])?d[k]:null;
  Object.assign(S,{when:pick('when',v=>['eve','lunch','now','day','slot'].includes(v)),from:+d.from||0,until:+d.until||0,start:d.start,people:pick('people',v=>v>0&&v<=20),
    food:pick('food',v=>['meat','seafood'].includes(v)),dish:typeof d.dish==='string'?d.dish.slice(0,10):null,rain:!!d.rain,bar:d.bar===true?true:d.bar===false?false:null,cafe:d.cafe===true?true:d.cafe===false?false:null,
    pace:d.pace==='lively'?'lively':'calm',type:TYPES[d.type]?d.type:S.type,taste:d.taste&&STYLE[d.taste.style]?{style:d.taste.style,value:String(d.taste.value||''),eat:String(d.taste.eat||''),night:String(d.taste.night||'')}:S.taste,dayTrip:!!d.dayTrip,late:!!d.late,slot:d.slot&&typeof d.slot.from==='number'?{dd:d.slot.dd?1:0,from:d.slot.from,until:d.slot.until}:null,seq,books:[]});
  return true;
}
function planCard(){ const c=card(itin()); c.querySelector('.open').onclick=()=>sheet(); c.querySelector('.inv').onclick=()=>{ if(S.busy) return; if(G.open) shareRoom(); else { me('친구와 같이 정할래'); invite(); } }; return c; }
function onRoom(m){
  if(!m||typeof m!=='object') return;
  if(m.t==='hist'){ G.mute=true; (m.list||[]).forEach(onRoom); G.mute=false; if(S.seq.length) nextQuick(); return; }
  if(m.t==='presence'){ const was=G.names; G.names=(m.names||[]).map(String);
    if(was.length) G.names.filter(n=>!was.includes(n)).forEach(n=>sys(`${n}님이 들어왔어요`));
    groupStatus(); return; }
  if(m.cid&&G.mine.has(m.cid)) return;
  const k=m.cid||(m.at+'|'+m.from); if(G.seen.has(k)) return; G.seen.add(k);
  if(m.t==='msg') peer(m.from,esc(String(m.text||'').slice(0,500)));
  else if(m.t==='cat'){ clearWelcome(); row(`<div class="bub">${safe(m.html)}</div>`,'cat'); }
  else if(m.t==='plan'){ if(applyPlan(m.data)){ planCard(); document.getElementById('tdot').classList.add('on'); if(!G.mute) nextQuick(); } }
  else if(m.t==='sys') sys(String(m.text||'').slice(0,120));
}
const groupLabel=()=>`그룹 대화 · ${G.names.length}명${G.names.length?' ('+G.names.slice(0,3).join(', ')+(G.names.length>3?' 외':'')+')':''}`;
function groupStatus(){ if(!G.open) return; status(groupLabel());
  document.getElementById('txt').placeholder='친구들과 대화 · 포캣을 부르려면 "포캣"으로 시작'; }
function connect(id){ return new Promise(res=>{
  let ws; try{ ws=new WebSocket(`${WS_URL}/room/${id}?name=${encodeURIComponent(G.name)}`); }catch(e){ return res(false); }
  G.ws=ws; G.id=id; let done=false;
  ws.onopen=()=>{ G.open=true; done=true; res(true); };
  ws.onerror=()=>{ if(!done){ done=true; res(false); } };
  ws.onmessage=e=>{ let m; try{ m=JSON.parse(e.data); }catch(err){ return; } onRoom(m); };
  ws.onclose=()=>{ const was=G.open; G.open=false; if(was){ status('다시 연결하는 중',true); setTimeout(()=>{ if(!G.open) connect(id).then(ok=>{ if(ok) groupStatus(); }); },2500); } };
}); }
function askName(text){ return new Promise(res=>{
  const c=card(`<div class="namec"><p>${text}</p><form><input maxlength="12" placeholder="예: 미래, 민수" value="${esc(G.name||'')}" aria-label="닉네임"><button class="pri sm">확인</button></form><small>실명 말고 닉네임도 괜찮아요. 친구들에게만 보여요.</small></div>`);
  const f=c.querySelector('form'), i=c.querySelector('input'); setTimeout(()=>i.focus(),50);
  f.onsubmit=e=>{ e.preventDefault(); const v=i.value.trim().slice(0,12); if(!v) return; G.name=v; try{ localStorage.setItem('pocatName',v); }catch(er){} c.querySelector('form').innerHTML=`<b>${esc(v)}</b>`; res(v); };
}); }
async function invite(){
  quick([]);
  if(!WS_URL){ await say('그룹 대화는 서버가 연결된 버전에서만 쓸 수 있어요.'); nextQuick(); return; }
  if(G.open){ await shareRoom(); nextQuick(); return; }
  await say('친구들과 같은 대화방에서 일정을 보고 함께 정할 수 있어요. 친구들에게 보여 드릴 이름을 알려 주세요.');
  await askName('내 이름 (닉네임)');
  S.busy=true; status('대화방 만드는 중',true);
  const ok=await connect(Math.random().toString(36).slice(2,10)); S.busy=false;
  if(!ok){ status('무엇이든 맡겨 주세요'); await say('대화방을 열지 못했어요. 잠시 뒤 다시 시도해 주세요.'); nextQuick(); return; }
  groupStatus(); addLog('친구와 함께 보는 대화방을 열었어요');
  if(S.seq.length) gsend({t:'plan',data:snap()});
  await say('대화방을 열었어요. 링크를 받은 친구가 들어오면 지금 일정을 함께 보고, 누구든 <b>"포캣"</b>을 불러 코스를 바꾸거나 예약을 맡길 수 있어요.');
  await shareRoom(); nextQuick();
}
async function shareRoom(){
  const url=`${location.origin}${location.pathname}?room=${G.id}`, text=`포캣에서 ${S.seq.length?WHEN_LABEL()+' ':''}포항 일정 같이 정해요!`;
  if(navigator.share){ try{ await navigator.share({title:'포캣 · 같이 정하기',text,url}); return; }catch(e){ if(e&&e.name==='AbortError') return; } }
  try{ await navigator.clipboard.writeText(text+'\n'+url); toast('초대 링크를 복사했어요','친구에게 붙여 넣어 보내 주세요'); }
  catch(e){ card(`<div class="namec"><p>이 링크를 친구에게 보내 주세요</p><input readonly value="${esc(url)}" onclick="this.select()"></div>`); }
}
function joinScreen(){
  logEl.innerHTML=`<div class="hello" id="hello">${avatar('xl')}<span class="evt">👥 친구가 초대했어요</span>
    <h2>같이 포항 일정 정해요</h2><p>친구가 포캣과 짜고 있는 일정을 함께 보고,<br>대화하면서 정할 수 있어요.</p>
    <form class="namec join"><input maxlength="12" placeholder="내 이름 (닉네임)" value="${esc(G.name||'')}" aria-label="닉네임"><button class="pri">들어가기</button></form>
    <small class="fine">실명 말고 닉네임도 괜찮아요. 대화방은 48시간 뒤 사라져요.</small></div>`;
  const f=logEl.querySelector('form'), i=f.querySelector('input');
  f.onsubmit=async e=>{ e.preventDefault(); const v=i.value.trim().slice(0,12); if(!v){ i.focus(); return; } G.name=v; try{ localStorage.setItem('pocatName',v); }catch(er){}
    f.querySelector('button').disabled=true; const ok=await connect(ROOM_IN);
    if(!ok){ f.querySelector('button').disabled=false; toast('대화방에 들어가지 못했어요','링크가 만료됐을 수 있어요'); return; }
    clearWelcome(); groupStatus(); sys(`${v}님으로 들어왔어요`); nextQuick(); };
  quick([]);
}

// ============================================================
// MICE 행사 컨시어지 — 행사 안의 시간 (세션·장소·공지·부스) + 만날 사람 매칭
// 시연용 예시 데이터: 실제 행사에서는 주최 측 세션표·부스·참가자 데이터(동의한 사람만)와 연동한다.
// ============================================================
const ROOMS={lobby:{name:'1층 로비',f:1},grand:{name:'2층 그랜드홀',f:2},lounge:{name:'2층 네트워킹 라운지',f:2},semA:{name:'3층 세미나실 A',f:3},semB:{name:'3층 세미나실 B',f:3},semC:{name:'3층 세미나실 C',f:3}};
const PROGRAM=[
  {id:'reg',s:570,e:600,t:'등록 · 명찰 받기',r:'lobby'},
  {id:'key',s:600,e:660,t:'기조 발표 · 포항 MICE 산업의 내일',r:'grand'},
  {id:'sA',s:670,e:720,t:'세션 A · AI로 바꾸는 관광 서비스',r:'semA',par:'s1'},
  {id:'sB',s:670,e:720,t:'세션 B · 지역 상권과 MICE의 상생',r:'semB',par:'s1'},
  {id:'team',s:810,e:930,t:'팀 빌딩 · 멘토링',r:'grand'},
  {id:'office',s:940,e:990,t:'투자자 오피스아워 (자유 참석)',r:'lounge'},
  {id:'mid',s:990,e:1050,t:'중간 발표',r:'grand'}
];
const BOOTHS=[{id:'A1',t:'로컬 여행 플랫폼',r:'lobby'},{id:'A2',t:'해양 레저 예약 서비스',r:'lobby'},{id:'A3',t:'지역 푸드 브랜드',r:'lobby'},
  {id:'B1',t:'투자사 상담 라운지',r:'lounge'},{id:'B2',t:'대학 창업지원단',r:'lounge'},{id:'B3',t:'관광 데이터 기업',r:'lounge'}];
const INTERESTS=['관광·여행','푸드','AI·데이터','해양·레저','지역 상생','투자'];
const GOALS={invest:'투자 유치',partner:'협업 파트너',team:'팀원 찾기',learn:'정보 교류'};
const PEOPLE=[
  {id:'p1',n:'서하늘',role:'로컬 여행 플랫폼 대표',tags:['관광·여행','AI·데이터'],offers:['partner','learn'],free:[[720,810],[930,990],[1050,1080]]},
  {id:'p2',n:'윤바다',role:'해양 레저 스타트업 CTO',tags:['해양·레저','관광·여행'],offers:['partner','team'],free:[[720,780],[940,990]]},
  {id:'p3',n:'한지민',role:'시드 투자사 심사역',tags:['투자','지역 상생','관광·여행'],offers:['invest'],free:[[940,990],[1050,1090]]},
  {id:'p4',n:'강도윤',role:'대학 창업지원단 매니저',tags:['지역 상생','투자'],offers:['learn','invest'],free:[[730,800],[930,960]]},
  {id:'p5',n:'최유나',role:'F&B 브랜드 기획자',tags:['푸드','지역 상생'],offers:['partner'],free:[[720,800],[1050,1100]]},
  {id:'p6',n:'정태오',role:'관광 데이터 연구원',tags:['AI·데이터','관광·여행'],offers:['learn','team'],free:[[740,810],[940,990]]},
  {id:'p7',n:'임소라',role:'UX 디자이너 · 팀 합류 희망',tags:['AI·데이터','푸드'],offers:['team'],free:[[720,810],[930,990]]},
  {id:'p8',n:'오지훈',role:'호텔 마케팅 매니저',tags:['관광·여행','지역 상생'],offers:['partner','learn'],free:[[750,810],[1050,1080]]}
];
S.agenda=new Set(['reg','key','sA','team','mid']); S.roomOv={}; S.notices=[]; S.meets=[]; S.prof=null;
const roomOf=x=>ROOMS[S.roomOv[x.id]||x.r];
// 내 일정: 고른 세션 + 잡힌 미팅 (dd: 0 오늘, 1 내일)
function myAgenda(dd=0){ return [...PROGRAM.filter(x=>S.agenda.has(x.id)).map(x=>({...x,room:roomOf(x)})),
  ...S.meets.filter(m=>m.dd===dd).map(m=>({id:'m-'+m.id,s:m.s,e:m.e,t:`🤝 미팅 · ${m.name}`,r:'lounge',room:ROOMS.lounge,meet:1}))].sort((a,b)=>a.s-b.s); }
const walkMin=(a,b)=>!a||!b?3:a===b?1:a.f===b.f?2:4;
function nowNext(){ const now=NOW(), ag=myAgenda(0); return {now,cur:ag.find(x=>x.s<=now&&now<x.e),nxt:ag.find(x=>x.s>now),ag}; }
const eul=w=>{ const c=w.trim().replace(/[)\]]$/,'').slice(-1).charCodeAt(0); return c>=0xAC00&&c<=0xD7A3&&(c-0xAC00)%28?'을':'를'; };
const iye=w=>{ const c=w.trim().slice(-1).charCodeAt(0); return c>=0xAC00&&c<=0xD7A3&&(c-0xAC00)%28?'이에요':'예요'; };
function isNextQ(t){ const x=t.replace(/\s+/g,' ');
  if(/코스|짜\s?줘|여행|맛집|예약|관광|놀/.test(x)) return false;
  return /(이|그|바로)?\s?다음\s?(일정|세션|순서|프로그램|스케줄|발표|행사|거|건|꺼|에 ?뭐|뭐)|다음\s?(은|엔|에는)\s?(뭐|어디|무슨|몇|\?|$)|이후 (일정|세션)|다음에 (뭐|어디|무슨)|(지금|현재|이번)\s?(무슨|뭐|어떤|어느)\s?(세션|일정|시간|발표|순서)|이제 (뭐|어디|무슨)|남은 (일정|세션|순서)|(오늘|내) (일정|스케줄|세션)|(어디로|어디) 가야|몇 시에 (뭐|무슨)|스케줄 (뭐|알려)|일정 (뭐|알려|어떻게)/.test(x); }
function nextText(full){ const {now,cur,nxt,ag}=nowNext(), clock=`지금 ${hm(now)} 기준이에요.`;
  if(!cur&&!nxt) return `${clock} 오늘 행사 일정은 모두 끝났어요. 내일은 <b>09:30 등록</b>(1층 로비)부터 시작해요.`;
  let t=clock+' ';
  if(!cur&&ag.length&&now<ag[0].s) t+=`아직 행사 시작 전이에요. 오늘 첫 일정은 <b>${hm(nxt.s)} ${esc(nxt.t)}</b>, ${nxt.room.name}${iye(nxt.room.name)}.`;
  else { if(cur) t+=`지금은 <b>${esc(cur.t)}</b> 시간이에요 (${cur.room.name}, ${hm(cur.e)}까지). `;
    if(nxt) t+=`다음은 <b>${hm(nxt.s)} ${esc(nxt.t)}</b>, ${nxt.room.name}에서 해요.${cur?` 걸어서 ${walkMin(cur.room,nxt.room)}분이에요.`:''}`;
    else t+='오늘 남은 일정은 없어요. 끝나고 포항 코스를 짜 드릴까요?'; }
  if(full&&nxt){ const rest=ag.filter(x=>x.s>nxt.s).slice(0,3); if(rest.length) t+='<br>이어서 '+rest.map(x=>`${hm(x.s)} ${esc(x.t.split(' · ')[0])}`).join(' → '); }
  return t; }
async function eventAnswer(t){
  if(/부스/.test(t)) await say('오늘 부스는 이렇게 있어요.<br>'+BOOTHS.map(b=>`· ${b.id} ${esc(b.t)} — ${ROOMS[b.r].name}`).join('<br>'));
  else if(/공지|변경|바뀌/.test(t)) await say(S.notices.length?S.notices.map(n=>`· ${n.t} ${esc(n.text)}`).join('<br>'):'지금까지 바뀐 공지는 없어요. 장소나 시간이 바뀌면 바로 알려 드릴게요.');
  else await say(nextText(true));
  quick([{label:'행사 탭 열기',fn:()=>go('event')},{label:'만날 사람 추천해 줘'},{label:'📅 빈 시간에 뭐 하지?',fn:()=>{me('빈 시간에 뭐 하지?');calendar();}}]);
}
// 공지 변경 시연: 내가 고른 세션의 장소가 바뀌면 바로 알림
async function noticeDemo(){
  const x=PROGRAM.find(p=>p.par==='s1'&&S.agenda.has(p.id))||PROGRAM.find(p=>p.id==='key');
  const old=roomOf(x).name; S.roomOv[x.id]='semC';
  const text=`${x.t} 장소가 ${old} → 3층 세미나실 C로 바뀌었어요`;
  S.notices.unshift({t:nowHM(),text}); addLog(`공지 알림: ${text}`);
  toast('📢 세션 장소가 바뀌었어요',`${x.t.split(' · ')[0]} · ${old.replace(/^\d층 /,'')} → 세미나실 C`);
  await say(`📢 방금 공지가 바뀌었어요. <b>${esc(x.t)}</b> 장소가 <b>3층 세미나실 C</b>로 바뀌었어요. 내 일정에도 반영해 뒀어요.`);
  if(S.tab==='event') go('event');
}
function renderEvent(){
  const el=document.createElement('section'); el.className='page';
  const {cur,nxt}=nowNext(); const gaps=freeSlots(demoEvents()).filter(x=>x.dd===0);
  let h=`<h2 class="pg-t">행사</h2><p class="pg-s">${esc(EVENT.name)} · ${esc(EVENT.venue)} <span class="demo">시연용 일정</span></p>`;
  h+=`<div class="blk nowc"><div class="blk-h"><span>${cur?'지금':'다음 일정'}</span></div><p>${nextText(true)}</p></div>`;
  h+=`<div class="blk"><div class="blk-h"><span>📢 공지</span></div>${S.notices.map(n=>`<div class="lg"><time>${n.t}</time>${esc(n.text)}</div>`).join('')||'<p class="mute">새 공지가 없어요.</p>'}
    <button class="pri sm" id="ntc">변경 알림 받아 보기 (시연)</button></div>`;
  const rows=[...PROGRAM.map(x=>({m:x.s,h:`<div class="ev${S.agenda.has(x.id)?' on':''}"><time>${hm(x.s)}<small>${hm(x.e)}</small></time><div><b>${esc(x.t)}</b><small>${roomOf(x).name}${S.roomOv[x.id]?' · 변경됨':''}</small></div>
      ${x.id==='reg'?'':`<button class="star" data-id="${x.id}" aria-pressed="${S.agenda.has(x.id)}" aria-label="내 일정에 ${S.agenda.has(x.id)?'담김':'담기'}">${S.agenda.has(x.id)?'★':'☆'}</button>`}</div>`})),
    ...S.meets.filter(m=>m.dd===0).map(m=>({m:m.s,h:`<div class="ev on meet"><time>${hm(m.s)}<small>${hm(m.e)}</small></time><div><b>🤝 ${esc(m.name)}님과 미팅</b><small>2층 네트워킹 라운지 · ${esc(m.role)}</small></div></div>`})),
    ...gaps.map((g,i)=>({m:g.from,h:`<div class="ev gap"><time>${hm(g.from)}</time><div><b>빈 시간 · ${hm(g.until)}까지</b><small>${slotKind(g)?slotKind(g)+' ':''}${g.until-g.from}분</small></div><button class="gbtn" data-g="${i}">포캣에게 맡기기</button></div>`}))].sort((a,b)=>a.m-b.m);
  h+=`<div class="blk"><div class="blk-h"><span>오늘 프로그램</span><small class="mute">☆를 누르면 내 일정에 담겨요</small></div>${rows.map(r=>r.h).join('')}</div>`;
  h+=`<div class="blk"><div class="blk-h"><span>👤 내 프로필</span><button class="lnk" id="pedit">${S.prof?'수정':'만들기'}</button></div>${S.prof?`<div class="mep"><span class="pav">${esc(S.prof.name[0])}</span><div><b>${esc(S.prof.name)}</b>${S.prof.org?` · ${esc(S.prof.org)}`:''}<small>${esc(S.prof.tags.join(', '))} · ${GOALS[S.prof.goal]}</small></div><span class="st ${S.prof.public?'s-완료':''}">${S.prof.public?'공개 중':'비공개'}</span></div>`:'<p class="mute">프로필을 만들면 관심 분야가 맞는 참가자를 추천받을 수 있어요.</p>'}</div>`;
  h+=`<div class="blk"><div class="blk-h"><span>📍 행사장 주변</span><small class="mute">한국관광공사 실시간</small></div><div class="nchips">${Object.entries(NEAR_T).filter(([k])=>k!=='shop').map(([k,[l,ic]])=>`<button data-nt="${k}">${ic} ${l}</button>`).join('')}</div></div>`;
  h+=`<div class="blk nday"><div class="blk-h"><span>🌅 행사 다음 날</span></div><p>행사가 끝났다고 바로 돌아가긴 아쉽잖아요. 09:30부터 21:00까지, 바다·시장·야경을 하루에 담아 드릴게요.</p><button class="pri sm" id="nday">하루 풀코스 짜기</button></div>`;
  h+=`<div class="blk"><div class="blk-h"><span>🤝 만날 사람</span></div>${S.meets.map((m,i)=>`<div class="bk"><b>${esc(m.name)} · ${esc(m.role)}</b><span class="st s-완료">${m.dd?'내일 ':''}${hm(m.s)}</span>${S.apps.gcal||S.apps.mail?`<div class="lks">${S.apps.gcal?`<button class="lk" data-mg="${i}">📅 캘린더</button>`:''}${S.apps.mail?`<button class="lk" data-mm="${i}">✉️ 메일</button>`:''}</div>`:''}</div>`).join('')||'<p class="mute">관심 분야가 맞는 참가자를 찾아 미팅까지 잡아 드려요.</p>'}
    <button class="pri sm" id="mtc">나와 맞는 사람 추천받기</button></div>`;
  h+=`<div class="blk"><div class="blk-h"><span>🔌 연결된 앱</span><button class="lnk" id="apps">관리</button></div><div class="appr">${APPS.map(a=>`<span class="${S.apps[a.id]?'on':''}" title="${a.name}">${a.ic}<small>${a.id==='map'&&S.apps.map?(S.apps.map==='naver'?'네이버':'카카오맵'):a.name.replace('Google ','')}</small></span>`).join('')}</div></div>`;
  h+=`<div class="blk"><div class="blk-h"><span>부스</span></div>${BOOTHS.map(b=>`<div class="lg"><time>${b.id}</time>${esc(b.t)} · <span class="mute">${ROOMS[b.r].name}</span></div>`).join('')}</div>`;
  h+='<p class="fine">시연을 위한 예시 일정·부스·참가자예요. 실제 행사에서는 주최 측 데이터와 연동해요.</p>';
  el.innerHTML=h; viewEl.appendChild(el);
  el.querySelectorAll('.star').forEach(b=>b.onclick=()=>{ const id=b.dataset.id, x=PROGRAM.find(p=>p.id===id);
    if(S.agenda.has(id)) S.agenda.delete(id); else { if(x.par) PROGRAM.filter(p=>p.par===x.par).forEach(p=>S.agenda.delete(p.id)); S.agenda.add(id); }
    const top=el.scrollTop; go('event'); const pg=viewEl.querySelector('.page'); if(pg) pg.scrollTop=top; });
  el.querySelectorAll('.gbtn').forEach(b=>b.onclick=()=>{ if(S.busy) return; const g=gaps[+b.dataset.g]; go('chat'); me(`${slotLabel(g)}에 맞춰 짜 줘`); useSlot(g); });
  el.querySelector('#apps').onclick=()=>appsSheet();
  el.querySelectorAll('[data-nt]').forEach(b=>b.onclick=()=>{ if(S.busy) return; const k=b.dataset.nt; go('chat'); me(`행사장 근처 ${NEAR_T[k][0]} 알려줘`); nearby(k); });
  el.querySelector('#nday').onclick=()=>{ if(S.busy) return; go('chat'); request('행사 다음 날 포항 하루 풀코스 짜 줘'); };
  el.querySelectorAll('[data-mg]').forEach(b=>b.onclick=()=>meetGcal(S.meets[+b.dataset.mg])); el.querySelectorAll('[data-mm]').forEach(b=>b.onclick=()=>meetMail(S.meets[+b.dataset.mm]));
  el.querySelector('#pedit').onclick=()=>{ if(!S.busy) onboarding(true); };
  el.querySelector('#ntc').onclick=()=>{ if(S.busy) return; noticeDemo(); };
  el.querySelector('#mtc').onclick=()=>{ if(S.busy) return; go('chat'); me('나와 맞는 사람 추천해 줘'); match(); };
}
// ---------- 처음 시작: 내 프로필 (이름·소속·관심 분야·목적·공개 동의) ----------
// 시연 버전에서는 이 기기(localStorage)에만 저장한다. 실제 서비스에서는 주최 측 등록 정보와 연동하고, 공개에 동의한 사람만 매칭 후보가 된다.
const PROFILE_KEY='pocatProfile';
function loadProfile(){ try{ const p=JSON.parse(localStorage.getItem(PROFILE_KEY)||'null'); if(p&&p.name&&Array.isArray(p.tags)&&GOALS[p.goal]) return p; }catch(e){} return null; }
function saveProfile(p){ S.prof=p; G.name=p.name; try{ localStorage.setItem(PROFILE_KEY,JSON.stringify(p)); localStorage.setItem('pocatName',p.name); }catch(e){} }
function onboarding(edit){ return new Promise(done=>{
  const el=document.createElement('div'); el.className='onb'; app.appendChild(el);
  const d=S.prof?{...S.prof,tags:[...S.prof.tags]}:{name:G.name||'',org:'',tags:[],goal:'',public:false};
  let step=edit?1:0;
  const nav=(next,back,skip)=>`<div class="onb-b">${back?'<button class="lnk" data-a="back">이전</button>':'<span></span>'}<button class="pri" data-a="next"${next.dis?' disabled':''}>${next.t}</button></div>${skip?`<button class="lnk skip" data-a="skip">${skip}</button>`:''}`;
  const V2={
    0:()=>`<div class="onb-hero"><span class="evt">🎫 ${esc(EVENT.name)}</span><div class="onb-cat">${avatar('xl')}</div>
        <h2>세션부터 포항의 저녁까지,<br>포캣이 챙겨 드릴게요</h2><p>${esc(EVENT.venue)} · ${esc(EVENT.dates)}</p></div>
      <ul class="onb-f">
        <li><i>📍</i><div><b>세션·장소 안내</b><small>다음 세션까지 몇 분인지, 장소가 바뀌면 바로 알려 드려요</small></div></li>
        <li><i>🤝</i><div><b>만날 사람 매칭</b><small>관심 분야가 맞는 참가자를 찾아 서로 빈 시간에 미팅을 잡아요</small></div></li>
        <li><i>🦀</i><div><b>빈 시간엔 포항</b><small>세션 사이·끝난 뒤 시간에 맞춰 코스부터 예약까지</small></div></li>
      </ul>
      <button class="pri wide" data-a="next">30초 만에 프로필 만들기</button><button class="lnk skip" data-a="skip">둘러보기만 할게요</button>`,
    1:()=>`<small class="stp">나를 소개해요</small><h3>어떻게 불러 드릴까요?</h3>
      <label>이름 (닉네임)<input id="o-name" maxlength="12" placeholder="예: 미래" value="${esc(d.name)}"></label>
      <label>소속 · 하는 일 <em>선택</em><input id="o-org" maxlength="24" placeholder="예: 관광 스타트업 대표, 대학원생" value="${esc(d.org||'')}"></label>`+nav({t:'다음',dis:!d.name},!edit,edit?'닫기':0),
    2:()=>`<small class="stp">관심 분야</small><h3>관심 분야를 골라 주세요</h3><p class="onb-s">여러 개 고를 수 있어요. 비슷한 분을 찾을 때 써요.</p>
      <div class="chips big">${[...INTERESTS,...d.tags.filter(x=>!INTERESTS.includes(x))].map(x=>`<button type="button" data-v="${esc(x)}" class="${d.tags.includes(x)?'on':''}">${esc(x)}</button>`).join('')}</div>
      <form class="own"><input id="o-tag" maxlength="14" placeholder="직접 입력 (예: 반도체, 2차전지)" autocomplete="off"><button class="pri sm" type="submit">추가</button></form>`+nav({t:'다음',dis:!d.tags.length},1),
    3:()=>`<small class="stp">행사 목표</small><h3>이번 행사에서 가장 얻고 싶은 건요?</h3>
      <div class="goals">${Object.entries(GOALS).map(([k,l])=>`<button type="button" data-g="${k}" class="${d.goal===k?'on':''}"><b>${l}</b><small>${{invest:'투자자·심사역을 만나고 싶어요',partner:'함께 일할 기업·기관을 찾아요',team:'팀원이나 공동 창업자를 찾아요',learn:'업계 이야기를 듣고 싶어요'}[k]}</small></button>`).join('')}</div>`+nav({t:'다음',dis:!d.goal},1),
    4:()=>`<small class="stp">공개 설정</small><h3>다른 참가자에게도 나를 소개할까요?</h3>
      <label class="tgl"><input type="checkbox" id="o-pub"${d.public?' checked':''}><span><b>내 프로필 공개하고 추천받기</b><small>이름·소속·관심 분야·목적만 보여요. 연락처는 공유하지 않고, 미팅은 내가 승인한 것만 잡혀요.</small></span></label>
      <p class="onb-s">꺼 두면 내가 다른 분을 추천받는 것만 돼요. 언제든 행사 탭에서 바꿀 수 있어요.</p>`+nav({t:'완료'},1)
  };
  const draw=()=>{ el.innerHTML=`<div class="onb-in s${step}">${step?`<div class="onb-p">${[1,2,3,4].map(i=>`<span class="${i<=step?'on':''}"></span>`).join('')}</div>`:''}${V2[step]()}</div>`; const q=s=>el.querySelector(s), nx=q('[data-a=next]');
    if(step===1){ const n=q('#o-name'); const sync=()=>{ d.name=n.value.trim(); d.org=q('#o-org').value.trim(); nx.disabled=!d.name; }; n.oninput=sync; q('#o-org').oninput=sync; setTimeout(()=>n.focus(),80); }
    if(step===2){ el.querySelectorAll('.chips button').forEach(b=>b.onclick=()=>{ const v=b.dataset.v, i=d.tags.indexOf(v); i<0?d.tags.push(v):d.tags.splice(i,1); b.classList.toggle('on',i<0); nx.disabled=!d.tags.length; });
      q('.own').onsubmit=e=>{ e.preventDefault(); const v=q('#o-tag').value.replace(/[<>&"']/g,'').trim().slice(0,14); if(!v) return; if(!d.tags.includes(v)&&d.tags.length<8) d.tags.push(v); draw(); setTimeout(()=>el.querySelector('#o-tag')?.focus(),50); }; }
    if(step===3) el.querySelectorAll('.goals button').forEach(b=>b.onclick=()=>{ d.goal=b.dataset.g; el.querySelectorAll('.goals button').forEach(x=>x.classList.toggle('on',x===b)); nx.disabled=false; });
    if(step===4) q('#o-pub').onchange=e=>{ d.public=e.target.checked; };
    nx.onclick=()=>{ if(nx.disabled) return; if(step<4){ step++; draw(); return; }
      saveProfile({name:d.name.slice(0,12),org:(d.org||'').slice(0,24),tags:d.tags,goal:d.goal,public:!!d.public});
      addLog(`프로필을 ${edit?'수정':'만들'}었어요 · ${d.tags.join(', ')} · ${GOALS[d.goal]}${d.public?' · 공개':''}`);
      close(); if(!edit&&!S.started) welcome(); if(S.tab==='event') go('event'); done(S.prof); };
    const bk=q('[data-a=back]'); if(bk) bk.onclick=()=>{ step--; draw(); };
    const sk=q('[data-a=skip]'); if(sk) sk.onclick=()=>{ close(); done(null); };
  };
  const close=()=>{ el.classList.add('out'); setTimeout(()=>el.remove(),300); };
  draw();
}); }
// ---------- 미팅 시간 변경 ----------
const ro=m=>hm(m)+(m%60?'으로':'로');
const CHG_RE=/(변경|바꿔|바꾸|바뀌|옮겨|옮기|미뤄|미루|당겨|당기|조정|늦춰|앞당|로 (해|잡아|하자|할래))/;
function askTime(t){ // "1시", "1시 반", "13:20", "오후 2시 10분" → 분 (행사 맥락: 1~8시는 오후)
  let m=t.match(/(\d{1,2})\s*:\s*(\d{2})/); let h,mi=0;
  if(m){ h=+m[1]; mi=+m[2]; } else { m=t.match(/(\d{1,2})\s*시(?:\s*(반)|\s*(\d{1,2})\s*분)?/); if(!m) return null; h=+m[1]; mi=m[2]?30:m[3]?+m[3]:0; }
  if(/오전|아침/.test(t)){ if(h===12) h=0; } else if(/오후|저녁|밤/.test(t)||h<=8){ if(h<12) h+=12; }
  if(h>23||mi>59) return null; return h*60+mi; }
function wantsReschedule(t){ return S.meets.length&&/(미팅|약속|만남|만나기로|미팅 시간)/.test(t)&&(CHG_RE.test(t)||/\d\s*시|\d:\d/.test(t)&&/로|에/.test(t)); }
function isFreeFor(dd,s,e,skipId){ return !myAgenda(dd).some(x=>x.id!=='m-'+skipId&&x.s<e&&s<x.e); }
async function reschedule(t){
  quick([]);
  const m=S.meets.find(x=>t.includes(x.name)||t.includes(x.name.slice(1)))||S.meets[S.meets.length-1];
  const p=PEOPLE.find(x=>x.id===m.id), s=askTime(t);
  if(s==null){ await say(`<b>${esc(m.name)}</b>님과의 미팅(${m.dd?'내일 ':''}${hm(m.s)})을 몇 시로 옮길까요?`);
    const alts=altTimes(m,p).slice(0,3); quick(alts.map(a=>({label:`${ro(a)} 바꿔 줘`}))); return; }
  const e=s+20;
  if(s===m.s){ await say(`이미 ${hm(s)}에 잡혀 있어요.`); nextQuick(); return; }
  const meOk=isFreeFor(m.dd,s,e,m.id), heOk=p.free.some(([a,b])=>a<=s&&e<=b);
  if(!meOk||!heOk){ const busy=!meOk?myAgenda(m.dd).find(x=>x.id!=='m-'+m.id&&x.s<e&&s<x.e):null;
    const alts=altTimes(m,p).slice(0,3);
    await say(`${hm(s)}에는 ${!meOk?`회원님이 <b>${esc(busy.t)}</b> 일정이 있어요`:`${esc(m.name)}님이 다른 일정이 있어요`}.${alts.length?` 두 분 다 비는 시간은 <b>${alts.map(hm).join(', ')}</b>이에요. 이 중에서 고르시겠어요?`:' 오늘은 두 분이 함께 비는 시간이 없어요.'}`);
    quick(alts.map(a=>({label:`${ro(a)} 바꿔 줘`}))); return; }
  const c=card(`<div class="ap"><div class="ap-h"><span class="tag">승인 필요</span><b>미팅 시간 변경 · ${esc(m.name)}</b></div>
    <p class="ap-w">포캣이 ${esc(m.name)}님께 미팅 시간 변경을 요청하려고 해요</p>
    <dl><div><dt>지금</dt><dd>${m.dd?'내일 ':''}${hm(m.s)}</dd></div><div><dt>바꿀 시간</dt><dd>${m.dd?'내일 ':''}${hm(s)} · 2층 네트워킹 라운지</dd></div><div><dt>상대</dt><dd>${esc(m.role)}</dd></div></dl>
    <div class="ap-b"><button class="no">그대로 둘게요</button><button class="yes">변경 요청</button></div></div>`);
  const ok=await new Promise(r=>{ c.querySelector('.yes').onclick=()=>r(true); c.querySelector('.no').onclick=()=>r(false); });
  c.querySelectorAll('button').forEach(b=>b.disabled=true);
  if(!ok){ me('그대로 둘게요'); await say('네, 기존 시간 그대로 둘게요.'); nextQuick(); return; }
  me('변경 요청하기'); S.busy=true; status(`${m.name}님께 변경 요청 보내는 중`,true); await sleep(1300); S.busy=false; status('무엇이든 맡겨 주세요');
  const old=m.s; m.s=s; m.e=e; addLog(`${m.name}님 미팅 ${hm(old)} → ${hm(s)} 변경`);
  toast(`${m.name}님이 변경을 수락했어요`,`${m.dd?'내일 ':''}${hm(old)} → ${hm(s)} · 네트워킹 라운지`);
  await say(`${esc(m.name)}님이 수락했어요(시연). 미팅을 <b>${m.dd?'내일 ':''}${hm(s)}</b>${s%60?'으로':'로'} 옮겼고, 행사 탭 일정에도 반영했어요.`);
  if(S.tab==='event') go('event');
  if(meetActions(m).length) quick([...meetActions(m).map(b=>({...b,label:b.label.replace('추가','바뀐 시간 추가')})),{label:'괜찮아요',fn:()=>{ quick([]); nextQuick(); }}]); else nextQuick(); }
function altTimes(m,p){ const out=[]; for(const [a,b] of p.free) for(let s=Math.ceil(a/10)*10;s+20<=b;s+=10){ if(s!==m.s&&isFreeFor(m.dd,s,s+20,m.id)&&(m.dd||s>=NOW())) out.push(s); }
  return out.filter((s,i)=>i===0||s-out[i-1]>=30||out.indexOf(s)===0).filter((s,i,a)=>!i||s-a[i-1]>=30); }
// ---------- 만날 사람 매칭 ----------
function myFree(dd){ const from=dd?540:Math.max(540,Math.ceil((NOW()+10)/10)*10), out=[]; let t=from;
  for(const x of myAgenda(dd)){ if(x.s-t>=20) out.push([t,x.s]); t=Math.max(t,x.e); } if(1080-t>=20) out.push([t,1080]); return out; }
function commonSlot(p){ for(const dd of [0,1]){ for(const [a,b] of myFree(dd)) for(const [c,d] of p.free){ const s=Math.ceil(Math.max(a,c)/10)*10, e=Math.min(b,d); if(e-s>=20) return {dd,s}; } } return null; }
async function match(){
  quick([]);
  if(!S.prof){ await say('맞는 분을 찾으려면 내 프로필이 필요해요. 30초면 돼요.');
    if(!await onboarding(true)){ await say('프로필이 없으면 추천해 드릴 수 없어요. 준비되시면 다시 불러 주세요.'); nextQuick(); return; } }
  S.busy=true; status('참가자 프로필 비교하는 중',true); await sleep(1000); S.busy=false; status('무엇이든 맡겨 주세요');
  const list=PEOPLE.filter(p=>!S.meets.find(m=>m.id===p.id)).map(p=>{ const ov=p.tags.filter(t=>S.prof.tags.includes(t)), g=p.offers.includes(S.prof.goal), slot=commonSlot(p);
    return {p,ov,g,slot,sc:ov.length*2+(g?3:0)+(slot?0.5:0)}; }).filter(x=>x.ov.length||x.g).sort((a,b)=>b.sc-a.sc).slice(0,3);
  if(!list.length){ await say('지금 조건에 맞는 분을 찾지 못했어요. 관심 분야를 넓혀 보시겠어요?'); S.prof=null; nextQuick(); return; }
  await say(`<b>${esc(S.prof.name)}</b>님의 관심 분야(${esc(S.prof.tags.join(', '))})와 목적(${GOALS[S.prof.goal]})에 맞는 분 <b>${list.length}명</b>을 찾았어요. 서로 비는 시간도 맞춰 봤어요.${S.prof.public?' 프로필을 공개해 두셔서 이분들께도 회원님이 추천돼요.':''}`);
  for(const x of list){ const p=x.p, why=[x.ov.length?`관심 분야 ${x.ov.join(', ')}`:'',x.g?`${GOALS[S.prof.goal]} 가능`:''].filter(Boolean).join(' · ');
    const c=card(`<div class="art pc"><div class="pc-h"><span class="pav">${esc(p.n[0])}</span><div><b>${esc(p.n)}</b><small class="demo">가상 참가자</small><p>${esc(p.role)}</p></div></div>
      <div class="pc-r">🤝 ${esc(why)}</div><div class="pc-t">${x.slot?`🕒 ${x.slot.dd?'내일 ':''}${hm(x.slot.s)} · 2층 네트워킹 라운지 · 20분`:'서로 비는 시간이 없어요'}</div>
      ${x.slot?'<button class="open">미팅 요청하기</button>':''}</div>`);
    const b=c.querySelector('.open'); if(b) b.onclick=()=>{ if(S.busy||S.meets.find(m=>m.id===p.id)) return; me(`${p.n}님께 미팅 요청해 줘`);
      approvals([{key:'meet-'+p.id,k:'meet',p,name:p.n,dd:x.slot.dd,title:`미팅 요청 · ${p.n}`,what:`${x.slot.dd?'내일 ':''}${hm(x.slot.s)}에 2층 네트워킹 라운지에서 20분 미팅을 요청하려고 해요`,rows:[['상대',p.role],['추천 이유',why]],time:x.slot.s}]); }; }
  nextQuick();
}

// ============================================================
// 연결된 앱 — 피클처럼 다른 앱과 이어 주기
// 로그인·키가 필요 없는 공식 링크 방식만 실제로 연결한다 (Google 캘린더 일정 추가, 카카오맵·네이버지도 길찾기, 카카오 T, 메일 초안).
// 링크에는 장소·일정 이름만 담고, 내 프로필 같은 개인 정보는 넣지 않는다. 키 발급이 필요한 연동은 '준비 중'으로 표시한다.
// ============================================================
const APPS=[
  {id:'gcal',ic:'📅',name:'Google 캘린더',d:'코스와 미팅을 내 캘린더에 바로 추가해요'},
  {id:'map',ic:'🗺️',name:'지도 앱',d:'장소마다 길찾기를 열어요',opt:[['kakao','카카오맵'],['naver','네이버 지도']]},
  {id:'kakaot',ic:'🚕',name:'카카오 T',d:'택시 구간에서 호출 화면을 바로 열어요'},
  {id:'mail',ic:'✉️',name:'메일',d:'미팅이 잡히면 보낼 메일 초안을 만들어 드려요'}
];
const SOON=[{ic:'🚖',name:'타보소',d:'포항 공공 택시 호출·관광택시 예약 연동'},{ic:'🗓️',name:'Google 캘린더 일정 읽기',d:'지금은 행사 일정으로 빈 시간을 찾아요'},{ic:'💬',name:'카카오톡 공유',d:'코스·미팅을 카톡 카드로 보내기'},{ic:'💼',name:'링크드인',d:'미팅 상대와 프로필 교환'}];
S.apps=(()=>{ try{ const a=JSON.parse(localStorage.getItem('pocatApps')||'null'); if(a&&typeof a==='object') return a; }catch(e){} return {gcal:true,map:'kakao',kakaot:true,mail:true}; })();
const saveApps=()=>{ try{ localStorage.setItem('pocatApps',JSON.stringify(S.apps)); }catch(e){} };
const appsOn=()=>APPS.filter(a=>S.apps[a.id]).length;
const isMobile=()=>/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
const courseDD=()=>(S.dayTrip||S.late||(S.when==='slot'&&S.slot&&S.slot.dd===1))?1:0;
function gstamp(dd,m){ const d=new Date(); d.setDate(d.getDate()+dd); const x=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate(),0,m-540)); return x.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,''); }
function gcalURL(title,dd,s,e,loc,details){ const q=new URLSearchParams({action:'TEMPLATE',text:title,dates:`${gstamp(dd,s)}/${gstamp(dd,e)}`,location:loc||'',details:details||''}); return 'https://calendar.google.com/calendar/render?'+q.toString(); }
function routeURL(from,to){ const n=x=>encodeURIComponent(String(x.name).replace(/[,/]/g,' '));
  if(S.apps.map==='naver') return `https://map.naver.com/p/search/${encodeURIComponent(to.name+' 포항')}`;
  return from?`https://map.kakao.com/link/from/${n(from)},${from.lat},${from.lng}/to/${n(to)},${to.lat},${to.lng}`:`https://map.kakao.com/link/to/${n(to)},${to.lat},${to.lng}`; }
function openApp(url){ window.open(url,'_blank','noopener'); }
function callTaxi(from,to){ // 휴대폰에 카카오 T가 있으면 앱을, 없으면 카카오맵 경로를 연다
  const web=`https://map.kakao.com/link/from/${encodeURIComponent(from.name)},${from.lat},${from.lng}/to/${encodeURIComponent(to.name)},${to.lat},${to.lng}`;
  addLog(`카카오 T 호출 화면 열기 · ${to.name}`);
  if(!isMobile()){ toast('카카오 T는 휴대폰에서 열려요','PC에서는 카카오맵 경로로 대신 보여 드려요'); openApp(web); return; }
  const t=setTimeout(()=>{ if(!document.hidden) location.href=web; },1400);
  document.addEventListener('visibilitychange',()=>clearTimeout(t),{once:true});
  location.href=`kakaot://taxi?origin_lat=${from.lat}&origin_lng=${from.lng}&dest_lat=${to.lat}&dest_lng=${to.lng}`; }
const ptOf=x=>({name:vname(x.v),lat:x.v.lat,lng:x.v.lng});
function courseGcal(){ const seq=S.seq, dd=courseDD();
  const det=seq.map(x=>`${hm(x.arr)} ${vname(x.v)}`).join('\n')+'\n\n포캣이 짠 일정 · https://pohangvibe.github.io/pocat/';
  openApp(gcalURL(`[포캣] 포항 코스 · ${vname(seq[0].v)} 외 ${seq.length-1}곳`,dd,seq[0].arr,seq[seq.length-1].dep,STARTS[S.start].name+' 출발',det));
  addLog('코스를 Google 캘린더에 추가했어요'); }
function meetGcal(m){ openApp(gcalURL(`[미팅] ${m.name} · ${m.role}`,m.dd,m.s,m.e,`${EVENT.venue} 2층 네트워킹 라운지`,`${EVENT.name}\n포캣으로 잡은 20분 미팅이에요.`)); addLog(`${m.name}님 미팅을 Google 캘린더에 추가했어요`); }
function meetMail(m){ const sub=`[${EVENT.name}] ${m.dd?'내일 ':''}${hm(m.s)} 미팅 확인`;
  const body=`${m.name}님, 안녕하세요.\n\n${EVENT.name}에서 ${m.dd?'내일 ':'오늘 '}${hm(m.s)}–${hm(m.e)}, ${EVENT.venue} 2층 네트워킹 라운지에서 뵙기로 한 미팅 확인차 연락드립니다.\n\n그때 뵙겠습니다.\n`;
  location.href=`mailto:?subject=${encodeURIComponent(sub)}&body=${encodeURIComponent(body)}`; addLog(`${m.name}님께 보낼 메일 초안을 열었어요`); }
function meetActions(m){ const b=[]; if(S.apps.gcal) b.push({label:'📅 Google 캘린더에 추가',fn:()=>meetGcal(m)}); if(S.apps.mail) b.push({label:'✉️ 확인 메일 쓰기',fn:()=>meetMail(m)}); return b; }
async function appsChat(){ await say(`지금 <b>${appsOn()}개</b> 앱이 연결돼 있어요. ${APPS.filter(a=>S.apps[a.id]).map(a=>a.name+(a.id==='map'?`(${S.apps.map==='naver'?'네이버 지도':'카카오맵'})`:'')).join(', ')||'연결된 앱이 없어요'}.`);
  quick([{label:'연결된 앱 관리하기',fn:()=>appsSheet()}]); }
function appsSheet(){
  const el=document.getElementById('sheet');
  const draw=()=>{ el.innerHTML=`<div class="dim"></div><div class="sh" role="dialog" aria-label="연결된 앱"><div class="grab"></div>
    <div class="sh-h"><div><small>포캣이 대신 열어 드려요</small><h3>연결된 앱</h3></div><button class="x" aria-label="닫기">닫기</button></div>
    <div class="sh-b">${APPS.map(a=>`<div class="app"><span class="aic">${a.ic}</span><div><b>${a.name}</b><small>${a.d}</small>
        ${a.opt&&S.apps[a.id]?`<div class="seg">${a.opt.map(([v,l])=>`<button data-o="${v}" class="${S.apps[a.id]===v?'on':''}">${l}</button>`).join('')}</div>`:''}</div>
        <button class="tg${S.apps[a.id]?' on':''}" data-id="${a.id}" role="switch" aria-checked="${!!S.apps[a.id]}" aria-label="${a.name} 연결"><i></i></button></div>`).join('')}
      <p class="sub-h">준비 중</p>${SOON.map(a=>`<div class="app off"><span class="aic">${a.ic}</span><div><b>${a.name}</b><small>${a.d}</small></div><span class="soon">준비 중</span></div>`).join('')}
      <p class="fine">로그인 없이 각 앱의 공식 링크로 열어요. 포캣은 장소와 일정 이름만 넘기고, 프로필 같은 개인 정보는 보내지 않아요.</p></div></div>`;
    el.classList.add('on');
    const close=()=>{ el.classList.remove('on'); setTimeout(()=>el.innerHTML='',250); if(S.tab==='event') go('event'); };
    el.querySelector('.dim').onclick=close; el.querySelector('.x').onclick=close;
    el.querySelectorAll('.tg').forEach(b=>b.onclick=()=>{ const a=APPS.find(x=>x.id===b.dataset.id), on=!S.apps[a.id];
      S.apps[a.id]=on?(a.opt?a.opt[0][0]:true):false; saveApps(); addLog(`${a.name} ${on?'연결':'연결 해제'}`); if(on) toast(`${a.name}을 연결했어요`,a.d); draw(); });
    el.querySelectorAll('.seg button').forEach(b=>b.onclick=()=>{ S.apps.map=b.dataset.o; saveApps(); draw(); });
  };
  draw();
}

// ---------- 포항 대표 관광지 고르기 (코스를 짜기 전에 먼저 보여 주기) ----------
const FAMOUS=['homigot','spacewalk','yeongildae','jukdo','guryongpo-street','canal','igari','naeyeonsan','railforest','songdo'];
const FAM_TAG={homigot:'해가 가장 먼저 뜨는 곳 · 상생의 손',spacewalk:'롤러코스터 모양 하늘 산책로',yeongildae:'바다 위 누각과 제철소 야경',jukdo:'포항 최대 수산시장 · 물회·대게',
  'guryongpo-street':'1920년대 일본인 가옥 거리','canal':'운하 크루즈 · 도심 물길 산책',igari:'바다 위 닻 모양 전망대',naeyeonsan:'보경사와 12폭포 계곡',railforest:'옛 철길 숲길 · 불의 정원',songdo:'조용한 도심 해변 · 야경'};
const FAM_EM={homigot:'🌅',spacewalk:'🎢',yeongildae:'🏖️',jukdo:'🐟',  'guryongpo-street':'🏮',canal:'🚤',igari:'⚓',naeyeonsan:'⛰️',railforest:'🌳',songdo:'🌊'};
function famousFor(){ const d=(S.dayTrip||S.late||(S.when==='slot'&&S.slot&&S.slot.dd===1))?tomorrow():today(), long=S.until-S.from>=360, lim=long?80:30;
  return FAMOUS.map(id=>V[id]).filter(v=>v&&(long||!v.day)).map(v=>({v,mv:move(STARTS[S.start],v)})).filter(x=>{ if(x.mv.min>lim) return false; for(let t=S.from+x.mv.min;t<=S.until-60;t+=30){ const at=openAt(x.v,t,d); if(at!=null&&at+40<=S.until) return true; } return false; }); }
function pickSights(){ return new Promise(res=>{
  const list=famousFor(); if(list.length<2){ res(null); return; }
  const sel=new Set(S.must||[]);
  const c=card(`<div class="art fam"><div class="art-h"><small>포항 대표 관광지 · ${WHEN_LABEL()}</small><h3>가 보고 싶은 곳이 있으세요?</h3><p>${esc(STARTS[S.start].name)}에서 시간 안에 다녀올 수 있는 곳만 골랐어요. 최대 3곳</p></div>
    <div class="famg">${list.map(({v,mv})=>`<button type="button" data-id="${v.id}" class="${sel.has(v.id)?'on':''}"><span class="fe">${FAM_EM[v.id]||'📍'}</span><b>${esc(vname(v))}</b><small>${esc(FAM_TAG[v.id]||'')}</small><em>${mv.mode==='walk'?`걸어서 ${mv.min}분`:`택시 ${mv.min}분`}${v.night?' · 야경':''}</em></button>`).join('')}</div>
    <div class="art-b"><button class="open auto">포캣이 골라 줘</button><button class="open go" disabled>이 곳들 넣어서 짜 줘</button></div></div>`);
  const go=c.querySelector('.go'), sync=()=>{ go.disabled=!sel.size; go.textContent=sel.size?`${sel.size}곳 넣어서 짜 줘`:'이 곳들 넣어서 짜 줘'; };
  c.querySelectorAll('.famg button').forEach(b=>b.onclick=()=>{ const id=b.dataset.id; if(sel.has(id)) sel.delete(id); else { if(sel.size>=3) return; sel.add(id); } b.classList.toggle('on',sel.has(id)); sync(); });
  const end=v=>{ c.querySelectorAll('button').forEach(b=>b.disabled=true); res(v); };
  c.querySelector('.auto').onclick=()=>{ me('포캣이 골라 줘'); end([]); };
  go.onclick=()=>{ const ids=[...sel]; me(ids.map(id=>vname(V[id])).join(', ')+' 가고 싶어'); end(ids); };
  sync(); quick([]);
}); }
// "사진보다는 유명한 관광지", "체험 말고 명소" 같은 바꾸기 요청
const AVOID=[[/사진|포토|인생샷/,'사진 찍는 곳',v=>v.id==='r-photoism'||v.art==='ic_camera'],[/체험|공방|클래스|만들기/,'체험',v=>v.kind==='exp'],[/쇼핑|소품|구경 ?가게|기념품/,'소품 가게',v=>v.kind==='shop'],[/미술관|박물관|전시/,'전시관',v=>['steel-art','lighthouse-museum','robolife','warship'].includes(v.id)],[/시장/,'시장',v=>['jukdo','gongjin-market'].includes(v.id)]];
function swapReq(t){ const out={};
  const neg=/(보다(는|은)?|보단|말고|빼|대신|싫|별로|안 ?가고|안 ?갈|없이)/;
  for(const [re,label,fn] of AVOID){ const m=t.match(new RegExp('('+re.source+')[^,.!?]{0,10}'+neg.source)); if(m) (out.avoid=out.avoid||[]).push({label,fn}); }
  if(/유명한|유명 (관광지|명소)|대표 ?(관광지|명소)|랜드마크|명소|관광지|꼭 가 ?봐야|핫플/.test(t)) out.famous=true;
  return out; }
async function applySwap(x){ const ch=[];
  if(x.avoid){ for(const a of x.avoid){ ALL.filter(a.fn).forEach(v=>S.ex.add(v.id)); ch.push(`${a.label}은 빼고`); } }
  if(x.famous){ S.famous=true; ch.push('포항 대표 관광지 위주로'); }
  await say(`네, ${ch.join(' ')} 다시 짤게요.`); await makePlan(); }
async function famousChat(){ const keep=[S.when,S.from,S.until,S.dayTrip,S.start];
  if(!S.when) setWhen('day'); if(!S.start) S.start='venue';
  await say('포항에 오셨다면 이런 곳들이 유명해요. 마음에 드는 곳을 고르시면 그곳을 넣어서 코스를 짜 드릴게요.');
  S.picked=true; const ids=await pickSights();
  if(ids&&ids.length){ S.must=ids; [S.when,S.from,S.until,S.dayTrip,S.start]=keep; if(!S.when) S.when=null; flow(); }
  else { [S.when,S.from,S.until,S.dayTrip,S.start]=keep; await say('좋아요, 그럼 제가 골라서 짤게요.'); flow(); } }
// ---------- 주변 검색 (한국관광공사 TourAPI 실시간) ----------
// 키는 AI 서버에만 있고, 여기서는 위치·종류만 보내 결과를 받는다. 내 위치는 사용자가 허락할 때만 쓰고 저장하지 않는다.
const NEAR_T={food:['맛집','🍽️'],cafe:['카페','☕'],sight:['관광지','📍'],culture:['전시·문화','🖼️'],stay:['숙소','🏨'],shop:['쇼핑','🛍️']};
function nearType(t){ if(/카페|커피|디저트|빵/.test(t)) return 'cafe'; if(/숙소|호텔|숙박|잘 ?곳|모텔|게스트/.test(t)) return 'stay'; if(/전시|미술관|박물관|문화/.test(t)) return 'culture';
  if(/쇼핑|기념품|살 ?것|선물/.test(t)) return 'shop'; if(/맛집|식당|밥|먹을|뭐 ?먹|먹 ?지|먹을 ?데|음식|점심|저녁 ?먹|배고/.test(t)) return 'food'; if(/관광지|볼거리|볼 ?것|명소|가 ?볼|구경|놀 ?곳|갈 ?만한/.test(t)) return 'sight'; return null; }
function isNearQ(t){ return /근처|주변|가까운|인근|가까이|도보|걸어서 갈/.test(t)&&!!nearType(t)&&!/코스|짜 ?줘|일정/.test(t); }
const fmtD=m=>m<1000?`${m}m`:`${(m/1000).toFixed(1)}km`;
function myPos(){ return new Promise(res=>{ if(!navigator.geolocation){ res(null); return; } navigator.geolocation.getCurrentPosition(p=>res({lat:+p.coords.latitude.toFixed(4),lng:+p.coords.longitude.toFixed(4)}),()=>res(null),{timeout:8000,maximumAge:120000}); }); }
async function nearby(type,opt={}){
  quick([]); if(!AI_URL){ await say('주변 검색은 서버가 연결된 버전에서만 쓸 수 있어요.'); nextQuick(); return; }
  let o={name:'행사장',lat:STARTS.venue.lat,lng:STARTS.venue.lng};
  if(opt.here){ status('내 위치 확인하는 중',true); const p=await myPos(); status('무엇이든 맡겨 주세요');
    if(p&&p.lat>35.7&&p.lat<36.4&&p.lng>129&&p.lng<129.7) o={name:'지금 계신 곳',...p}; else await say(p?'지금 계신 곳이 포항 밖이라 행사장 기준으로 찾아볼게요.':'위치를 가져오지 못해서 행사장 기준으로 찾아볼게요.'); }
  const [label,ic]=NEAR_T[type]; const radius=type==='cafe'||type==='culture'?5000:type==='sight'?4000:2500;
  S.busy=true; status(`한국관광공사 데이터에서 ${label} 찾는 중`,true);
  let d=null; try{ const r=await fetch(`${AI_URL}/nearby?lat=${o.lat}&lng=${o.lng}&type=${type}&radius=${radius}`); if(r.ok) d=await r.json(); }catch(e){}
  S.busy=false; status('무엇이든 맡겨 주세요');
  const items=(d&&d.items)||[];
  if(!d){ await say('지금 관광공사 데이터를 불러오지 못했어요. 잠시 뒤에 다시 물어봐 주세요.'); nextQuick(); return; }
  if(!items.length){ await say(`${o.name} 반경 ${fmtD(radius)} 안에서 관광공사에 등록된 ${label}을 찾지 못했어요.`); quick(nearChips(type,opt)); return; }
  addLog(`${o.name} 주변 ${label} ${items.length}곳 찾기 (관광공사 TourAPI)`);
  await say(`${o.name}에서 가까운 ${label} <b>${items.length}곳</b>이에요. 한국관광공사 데이터에서 방금 찾아봤어요.`);
  const from={name:o.name==='행사장'?STARTS.venue.name.replace(/^행사장 \(|\)$/g,''):'현재 위치',lat:o.lat,lng:o.lng};
  const c=card(`<div class="art near"><div class="art-h"><small>${ic} ${esc(o.name)} 주변 ${label} · 반경 ${fmtD(radius)}</small></div>
    <div class="nl">${items.map((x,i)=>`<div class="ni">${x.img?`<img src="${esc(x.img)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.outerHTML='<span class=nimg>${ic}</span>'">`:`<span class="nimg">${ic}</span>`}<div><b>${esc(x.title)}</b><small>${fmtD(x.dist)} · ${x.dist<=1200?`걸어서 ${Math.max(2,Math.round(x.dist*1.3/75))}분`:`택시 ${Math.round(5+x.dist*1.3/400)}분`}</small><small class="ad">${esc(x.addr)}</small></div>
      ${S.apps.map&&x.lat?`<a class="lk" href="${routeURL(from,{name:x.title,lat:x.lat,lng:x.lng})}" target="_blank" rel="noopener">길찾기</a>`:''}</div>`).join('')}</div>
    <p class="src">출처: 한국관광공사 TourAPI · 실시간 조회 · 사진은 공공누리 이용 조건에 따름</p></div>`);
  quick(nearChips(type,opt)); }
function nearChips(type,opt){ return [...Object.entries(NEAR_T).filter(([k])=>k!==type&&k!=='shop').slice(0,3).map(([k,[l,ic]])=>({label:`${ic} 주변 ${l}`,fn:()=>{ me(`근처 ${l} 알려줘`); nearby(k,opt); }})),
  ...(opt.here?[]:[{label:'📍 내 위치 기준으로',fn:()=>{ me('내 위치 기준으로 찾아 줘'); nearby(type,{here:true}); }}])]; }

// ---------- 시작 ----------
shell();
window.__pocat={S,G,match,nearby,isNearQ,nearType,swapReq,famousFor,appsSheet,routeURL,gcalURL,askTime,isNextQ,onboarding,renderEvent,myAgenda,PEOPLE,plan,ALL,TYPES,STARTS,request,bookItems,freeSlots,demoEvents,calendar,invite,ics:makeICS};
