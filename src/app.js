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

// ---------- 여행 유형 (취향 테스트) ----------
// v=[바다, 맛, 이야기, 자연] 장소 점수와 곱해 추천 점수를 매김
const TYPES={
  recharger:{em:'🌊',name:'바다 힐링형',line:'바쁜 일정은 끝, 이제 나를 충전할 시간.',w:[3,0,0,3],kw:['탁 트인 바다','조용한 산책','여유']},
  foodie:{em:'🍜',name:'로컬 미식형',line:'도시의 진짜 매력은 맛에서 시작된다.',w:[1,3,0,0],kw:['현지 맛집','시장 골목','오늘의 한 끼']},
  innovator:{em:'💡',name:'지식 탐구형',line:'여행지에서도 새로운 발견은 계속된다.',w:[0,0,3,1],kw:['도시의 이야기','전시와 체험','새로운 발견']},
  collector:{em:'📸',name:'감성 수집형',line:'특별한 순간을 나만의 컬렉션으로.',w:[2,0,2,1],kw:['감성 스폿','야경','인생 사진']}
};
const Q=[
  {k:'t1',q:'여행에서 제일 설레는 순간은 언제예요?',o:[['🌊','탁 트인 바다를 볼 때','recharger'],['🍜','현지 맛집에서 첫입 먹을 때','foodie'],['💡','몰랐던 이야기를 알게 될 때','innovator'],['📸','인생 사진을 건졌을 때','collector']]},
  {k:'t2',q:'행사가 끝난 첫 저녁, 어떻게 보내고 싶으세요?',o:[['🚶','바닷가를 천천히 걷기','recharger'],['🐟','시장 골목부터 가기','foodie'],['🏛','그 도시만의 명소 찾기','innovator'],['☕','분위기 좋은 카페 찾기','collector']]}
];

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
const perkOf=v=>PERKS[v.id]?PERKS[v.id][1]:null;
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
  const W=o.type?TYPES[o.type].w:[1.5,1.5,1.5,1.5], vv=v.v||[0,0,0,0];
  let s=(W[0]*vv[0]+W[1]*vv[1]+W[2]*vv[2]+W[3]*vv[3])/3;
  s+={sight:2,exp:0.8,shop:0.6,food:1,cafe:1,bar:1}[v.kind]||0;
  if(v.mood===o.pace) s+=1; else if(v.mood&&v.mood!=='any') s-=0.6;
  if(o.people>1&&v.group) s+=0.8;
  if(o.people===1&&v.group&&v.kind==='food') s-=2;
  if(v.ocean&&(o.type==='recharger'||o.type==='collector')) s+=0.8;
  if(o.type==='foodie'&&(v.kind==='food'||v.id==='jukdo')) s+=1;
  if(o.type==='innovator'&&(v.kind==='exp'||['steel-art','warship','robolife','lighthouse-museum','gwamegi'].includes(v.id))) s+=1;
  if(PERKS[v.id]) s+=0.4;
  if(o.rain){ if(OUTDOOR.has(v.id)) return -99; if(v.kind==='sight'||v.kind==='exp') s+=1; }
  if(v.kind==='food'&&o.food){ s+=(v.food||[]).includes(o.food)?3:-1.5; }
  if(v.kind==='food'&&o.dish) s+=vmenu(v).includes(o.dish)?4:0;
  if(o.sea) s+=vv[0]*1.2+(v.ocean?1:0);
  if(o.must&&o.must.includes(v.id)) s+=9;
  if(v.night&&o.from>=1080) s+=0.6;
  return s+Math.random()*0.35;
}
function plan(o){
  const d=(o.dayTrip||o.tomorrow)?tomorrow():today(), seq=[], used=new Set(), cnt={};
  let t=o.from, pos=o.start;
  const maxStops=(o.pace==='calm'?3:5)+(o.dayTrip?2:0)+(o.bar?1:0), maxMove=o.maxMove||(o.dayTrip?60:30);
  const MEALS=[[690,810],[1050,1200]];
  const pool=ALL.filter(v=>!o.ex.has(v.id)&&(o.dayTrip||!v.day));
  while(seq.length<maxStops){
    const has=k=>cnt[k]||0;
    const mealDue=!has('food')&&MEALS.some(([s,e])=>t>=s-40&&t<=e);
    let tiers;
    if(mealDue) tiers=[['food']];
    else if(o.bar&&!has('bar')&&t>=Math.max(1140,o.until-160)) tiers=[['bar'],['sight','exp']];
    else if(o.cafe&&!has('cafe')) tiers=[['cafe'],['sight','exp','shop']];
    else if(has('food')&&!has('cafe')&&o.cafe!==false&&o.pace==='calm') tiers=[['cafe','sight','exp']];
    else if(has('food')&&t>=Math.max(1170,o.until-110)&&o.pace==='lively'&&!has('bar')&&o.bar!==false) tiers=[['bar','sight']];
    else tiers=[['sight','exp','shop'],['cafe']];
    let best=null;
    for(const kinds of tiers){
      for(const v of pool){
        if(used.has(v.id)||!kinds.includes(v.kind)) continue;
        if((v.kind==='sight'&&has('sight')>=3)||(['shop','exp','cafe','bar','food'].includes(v.kind)&&has(v.kind)>=1)) continue;
        const mv=move(pos,v); if(mv.min>maxMove) continue;
        const a=openAt(v,t+mv.min,d); if(a==null) continue;
        const st=stayOf(v,o.pace); if(a+st>o.until) continue;
        const sc=score(v,o)-mv.min*0.11-(a-t-mv.min)*0.03;
        if(sc>-50&&(!best||sc>best.sc)) best={v,mv,arr:a,dep:a+st,sc};
      }
      if(best) break;
    }
    if(!best) break;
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

const S={tab:'chat',type:null,pace:'calm',people:null,when:null,start:null,from:0,until:0,dayTrip:false,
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
      <button data-t="trip"><svg viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>내 여행<b class="dot" id="tdot"></b></button>
      <button data-t="ideas"><svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/></svg>아이디어</button>
    </nav><div class="sheet-wrap" id="sheet"></div><div class="toast" id="toast" role="status"></div>
    <div class="splash" id="splash">${avatar('xl')}<b>포캣</b><span>주머니 속 여행 비서</span></div>`;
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
  welcome(); go('chat');
}
function go(t){
  S.tab=t; document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.t===t));
  app.dataset.tab=t; viewEl.innerHTML=''; if(t==='chat'){ viewEl.appendChild(chatEl); scroll(); } else if(t==='trip') renderTrip(); else renderIdeas();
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
  {t:'캘린더 보고 빈 시간에 코스 짜 줘',d:'행사 일정 사이 빈 시간을 찾아 드려요',ic:'📅'},
  {t:'오늘 세션 끝나고 저녁 코스 짜 줘',d:'행사장 출발 · 18–22시',ic:'🌙'},
  {t:'동료 4명이랑 대게 회식 예약해 줘',d:'단체 자리 · 코스와 예약까지',ic:'🦀'},
  {t:'점심시간에 행사장 근처 맛집 가고 싶어',d:'12:00–13:30 · 가까운 곳만',ic:'🍱'}
];
function welcome(){
  if(ROOM_IN&&!G.id){ joinScreen(); return; }
  logEl.innerHTML=`<div class="hello" id="hello">${avatar('xl')}
    <span class="evt">🎫 ${EVENT.name} 참가자용</span>
    <h2>안녕하세요, 포캣이에요</h2><p>행사 사이 남는 시간만 알려 주세요.<br>코스부터 식당·택시 예약까지 맡아 드릴게요.</p>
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
  if(/점심/.test(t)) u.when='lunch'; else if(/지금|바로|기차|ktx|3시간|세 시간|폐막/i.test(t)) u.when='now'; else if(/내일|하루 종일|하루|자유 일정/.test(t)) u.when='day'; else if(/저녁|오늘 밤|밤에|야경|세션 끝|행사 끝|일정 끝|끝나고|퇴근|회식/.test(t)) u.when='eve';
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
  if(a.intent==='reset') u.reset=true; if(a.intent==='thanks') u.thanks=true; if(a.intent==='quiz') u.quiz=true; if(a.intent==='hotel') u.hotel=true; if(a.intent==='book') u.book=true; if(a.intent==='plan') u.plan=true; if(a.intent==='calendar') u.calendar=true; if(a.intent==='invite') u.invite=true;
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
  {pre:1,re:/너 (누구|뭐야)|넌 누구|뭘 할 수|뭐 할 수|할 수 있는|기능|어떻게 써|사용법/, a:()=>'저는 행사 참가자를 위한 포항 여행 비서 포캣이에요.<br>· 세션 끝난 저녁, 점심시간, 기차 타기 전처럼 남는 시간에 맞춰 코스 짜기<br>· 식당·택시·쏘카·숙소 예약 (하나씩 승인받고 진행해요)<br>· 비 오면 실내로, 다른 식당으로 같은 변경<br>무엇부터 맡겨 보시겠어요?', q:ASK('오늘 세션 끝나고 저녁 코스 짜 줘','동료 4명이랑 대게 회식 예약해 줘')},
  {re:/세션|발표|행사 (일정|시간)|부스|등록|명찰|주최/, a:()=>'행사 일정과 등록은 주최 측 안내를 확인해 주세요. 대신 세션이 끝나는 시간만 알려 주시면 그 뒤로 딱 맞는 코스를 짜 드릴게요.', q:ASK('오늘 세션 끝나고 저녁 코스 짜 줘','점심시간에 행사장 근처 맛집 가고 싶어')},
  {re:/회식|단체|동료|팀원|일행|거래처|손님 (모시|접대)/, a:()=>'동료분들과 함께라면 인원만 알려 주세요. 단체 자리가 있는 식당 위주로 코스를 짜고 예약까지 맡아 드릴게요.', q:ASK('동료 4명이랑 대게 회식 예약해 줘','6명이서 고기 회식 예약해 줘')},
  {re:/영수증|법인카드|정산|출장비/, a:()=>'결제는 가게에서 직접 하시니까, 영수증도 그 자리에서 받으시면 돼요. 정산에 필요한 사항은 소속 기관 규정을 확인해 주세요.'},
  {re:/날씨|기온|춥|더워|덥|바람/, a:()=>'실시간 날씨는 아직 볼 수 없어서, 기상청 앱으로 한 번 확인해 주세요. 포항은 바닷바람이 세서 저녁엔 겉옷을 챙기시는 게 좋아요. 비 소식이 있으면 실내 코스로 바꿔 드릴게요.', q:ASK('비 오면 실내로 바꿔 줘','오늘 세션 끝나고 저녁 코스 짜 줘')},
  {re:/버스|지하철|교통|어떻게 가|가는 법|이동|택시 (타|불러)|ktx|srt|공항/i, a:()=>'포항 시내는 택시가 가장 편해요. 기본요금은 4,800원 정도이고, 코스를 짜면 구간마다 걸어갈지 택시를 탈지와 예상 요금을 함께 알려 드려요. 포항역(KTX)에서 행사장까지는 택시로 20분 정도예요.', q:ASK('폐막하고 기차 타기 전 3시간 놀래','오늘 세션 끝나고 저녁 코스 짜 줘')},
  {re:/한국어|말 (어떻게|뭐라)|영어|외국인|번역|english/i, a:()=>'식당에서 바로 쓰는 말 몇 가지 알려 드릴게요.<br>· 몇 명이에요 → "네 명이요" (ne myeong-iyo)<br>· 이거 주세요 → "igeo juseyo"<br>· 계산해 주세요 → "gyesan-hae juseyo"<br>예약 전화는 포캣이 대신 걸어 드릴게요.'},
  {re:/사진|포토|인스타|감성|야경/, a:()=>'사진이라면 스페이스워크(밤 조명), 영일대 해상누각, 구룡포 일본인가옥거리가 좋아요. 저녁 코스로 묶어 드릴까요?', q:ASK('스페이스워크 꼭 넣어서 저녁 코스 짜 줘','오늘 세션 끝나고 저녁 코스 짜 줘')},
  {re:/혼자|혼밥|1인/, a:()=>'혼자 오셨어도 괜찮아요. 1인 식사가 편한 곳 위주로 짜 드릴게요. 언제 시간이 되세요?', q:ASK('혼자 오늘 저녁 코스 짜 줘','혼자 기차 타기 전 3시간')},
  {re:/아이|애기|아기|가족|부모님|어르신/, a:()=>'가족과 함께라면 걷는 거리가 짧고 쉬어 갈 곳이 있는 코스가 좋아요. "느긋하게"라고 말씀해 주시면 장소 수를 줄여서 짜 드릴게요.', q:ASK('느긋하게 오늘 저녁 코스 짜 줘','내일 하루 느긋하게')},
  {re:/얼마|가격|비용|돈|예산/, a:()=>'코스를 짜면 구간마다 택시비 예상값을 보여 드려요. 식당 가격은 가게마다 달라서 지도 링크에서 확인해 주세요. 포캣 패스 혜택이 있는 곳은 따로 표시해 둘게요.'},
  {pre:1,re:/서울|부산|경주|대구|제주|비행기|항공|기차표|ktx 예매|표 (끊|예매)/i, a:()=>'죄송해요, 그건 아직 제가 도와드릴 수 없어요. 지금은 포항 안에서 코스 짜기와 식당·택시·숙소 예약을 도와드릴 수 있어요.', q:ASK('오늘 세션 끝나고 저녁 코스 짜 줘','숙소도 잡아 줘')},
  {pre:1,re:/피곤|힘들|지쳤|졸려/, a:()=>'오늘 행사 일정 소화하시느라 고생 많으셨어요. 많이 걷지 않는 느긋한 저녁 코스로 짜 드릴까요?', q:ASK('느긋하게 오늘 저녁 코스 짜 줘','괜찮아')},
  {re:/^(응|ㅇㅇ|좋아|오케이|ok|그래|네|넵)$/i, a:()=>'좋아요! 무엇을 맡기실지 말씀해 주세요.'},
  {re:/^(아니|괜찮아|됐어|ㄴㄴ|아니요|괜찮아요)$/, a:()=>'알겠어요. 필요하시면 언제든 불러 주세요!'},
];
function faq(t,pre){ for(const f of FAQ) if((!pre||f.pre)&&f.re.test(t)) return {a:f.a(),q:f.q}; return null; }
async function request(t,shown){
  if(!shown) me(t); quick([]); t=t.replace(/^@?포캣(아|야|님)?[,\s]*/,'')||t;
  const u=await understand(t);
  if(!u.ai&&!S.seq.length){ const f=faq(t,true); if(f){ await say(f.a); if(f.q) quick(f.q); else nextQuick(); return; } }
  if(u.ai&&['info','chat','out_of_scope'].includes(u.intent)){ await say(esc(u.reply)); nextQuick(); return; }
  if(u.reset){ resetAll(); return; }
  if(u.thanks){ await say(u.reply?esc(u.reply):rnd(['천만에요, 언제든 불러 주세요.','별말씀을요! 남은 행사 일정도 잘 마치세요.'])); nextQuick(); return; }
  if(u.quiz){ quiz(); return; }
  if(u.calendar){ calendar(); return; }
  if(u.invite){ invite(); return; }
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
    quick([{label:'📅 캘린더 보고 정하기',fn:()=>{me('캘린더 보고 정할래');calendar();}},{label:'세션 끝나고 18–22시',fn:()=>{me('세션 끝나고 저녁');setWhen('eve');flow();}},{label:'점심시간 12:00–13:30',fn:()=>{me('점심시간');setWhen('lunch');flow();}},{label:'지금부터 3시간',fn:()=>{me('지금부터 3시간');setWhen('now');flow();}},{label:'내일 하루 (자유 일정)',fn:()=>{me('내일 하루');setWhen('day');flow();}}]); return; }
  if(!S.start){ await say('어디서 출발하세요?');
    quick(Object.entries(STARTS).map(([k,p])=>({label:p.name,fn:()=>{me(p.name);S.start=k;flow();}}))); return; }
  if(!S.people){ await say('몇 분이서 다니세요? 식당 자리를 잡을 때 필요해요.');
    quick([['혼자',1],['2명',2],['3명',3],['4명',4],['5명 이상',5]].map(([l,n])=>({label:l,fn:()=>{me(l);S.people=n;flow();}}))); return; }
  await makePlan();
}
function setWhen(w){
  S.when=w; S.dayTrip=w==='day';
  if(w==='now'){ const n=new Date(); let f=Math.ceil((n.getHours()*60+n.getMinutes())/10)*10;
    if(f>=1260||f<480){ S.from=600; S.until=780; S.dayTrip=true; S.late=true; } else { S.from=f; S.until=Math.min(f+180,1380); S.late=false; } }
  else if(w==='eve'){ S.from=1080; S.until=1320; } else if(w==='lunch'){ S.from=720; S.until=810; } else { S.from=600; S.until=1080; }
}
function resetAll(){ Object.assign(S,{slot:null,flowing:false,type:null,pace:'calm',people:null,when:null,start:null,food:null,dish:null,sea:false,must:null,rain:false,bar:null,cafe:null,ex:new Set(),seq:[],books:[],wantBook:false}); status('무엇이든 맡겨 주세요'); welcome(); }

// ---------- 코스 ----------
const WHEN_LABEL=()=>S.when==='slot'&&S.slot?`${S.slot.dd?'내일':'오늘'} ${hm(S.from)}–${hm(S.until)}`:S.late?'내일 오전':S.dayTrip?'내일 하루':S.when==='eve'?'오늘 저녁':S.when==='lunch'?'오늘 점심':'지금부터';
async function makePlan(){
  S.flowing=false; S.busy=true; quick([]);
  if(S.late) await say('지금은 늦은 시간이라 <b>내일 오전 10시부터 3시간</b> 기준으로 짤게요.');
  status('동선이랑 영업시간 확인하는 중',true); await sleep(1100);
  S.seq=plan({type:S.type,pace:S.pace,people:S.people||1,from:S.from,until:S.until,start:STARTS[S.start],dayTrip:S.dayTrip,tomorrow:S.when==='slot'&&S.slot&&S.slot.dd===1,maxMove:(S.when==='lunch'||S.until-S.from<150)?12:0,food:S.food,dish:S.dish,sea:S.sea,must:S.must,rain:S.rain,bar:S.bar,cafe:S.cafe,ex:S.ex});
  S.books=[]; status('무엇이든 맡겨 주세요'); S.busy=false;
  if(!S.seq.length){ await say('이 조건으로는 시간 안에 갈 수 있는 곳을 찾지 못했어요. 시간을 늘리거나 조건을 바꿔 보시겠어요?'); nextQuick(); return; }
  addLog(`${WHEN_LABEL()} 코스를 짰어요 (${S.seq.length}곳)`); document.getElementById('tdot').classList.add('on');
  const why=[]; why.push(S.type?`<b>${TYPES[S.type].name}</b> 취향`:'여러 취향 골고루'); if(S.rain) why.push('비 와도 괜찮은 실내 위주'); if(S.dish) why.push(`${S.dish} 식사`); else if(S.food) why.push(S.food==='meat'?'고기 식사':'해산물 식사');
  await say(`${why.join(' · ')} 기준으로 <b>${hm(S.until)}</b> 전에 끝나게 짰어요.`);
  planCard(); gsend({t:'plan',data:snap()});
  const it=bookItems();
  if(S.wantBook&&it.length){ S.wantBook=false; await approvals(); return; }
  if(it.length) await say(`예약이 필요한 곳이 <b>${it.length}개</b> 있어요. 하나씩 확인받고 진행할게요.`);
  if(!S.type) await say('취향을 알려 주시면 더 잘 맞게 짤 수 있어요. 질문은 딱 두 개예요.',300);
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
  return seq.map((x,i)=>{ const v=x.v, m=x.mv, perk=perkOf(v);
    const mv=`<div class="leg">${m.mode==='walk'?`걸어서 ${m.min}분`:`택시 ${m.min}분 · ${won(m.cost)}`}</div>`;
    return mv+`<div class="stop"><div class="tm">${hm(x.arr)}</div><div class="pin"><i></i></div><div class="bd">
      <b>${esc(vname(v))}</b><div class="m">${esc(vmenu(v)||({sight:'명소',cafe:'카페',bar:'술집',shop:'소품숍',exp:'체험'}[v.kind]||''))} · ${x.dep-x.arr}분</div>
      ${full&&vwhy(v)?`<p>${esc(vwhy(v))}</p>`:''}
      ${perk?`<span class="perk">포캣 패스 · ${esc(perk)}</span>`:''}
      ${full?`<a href="${vlink(v)}" target="_blank" rel="noopener">지도에서 보기</a>`:''}</div></div>`; }).join('');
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
    <button class="pri sm" id="ics">📅 내 캘린더에 추가</button>
    <p class="fine">이동 시간과 택시비는 거리로 계산한 예상값이에요. 포캣 패스 혜택은 가게와 협의 전 시연용 예시예요.</p></div></div>`;
  el.classList.add('on');
  const close=()=>{ el.classList.remove('on'); setTimeout(()=>el.innerHTML='',250); };
  el.querySelector('.dim').onclick=close; el.querySelector('.x').onclick=close; el.querySelector('#ics').onclick=addToCalendar;
  const sh=el.querySelector('.sh'); let y0=null, dy=0;
  const down=e=>{ y0=e.clientY; dy=0; sh.style.transition='none'; sh.setPointerCapture(e.pointerId); };
  const mv=e=>{ if(y0==null) return; dy=Math.max(0,e.clientY-y0); sh.style.transform=`translateY(${dy}px)`; };
  const up=()=>{ if(y0==null) return; y0=null; sh.style.transition=''; sh.style.transform=''; if(dy>90) close(); };
  [el.querySelector('.grab'),el.querySelector('.sh-h')].forEach(h=>{ h.onpointerdown=down; }); sh.onpointermove=mv; sh.onpointerup=up; sh.onpointercancel=up;
}

// ---------- 예약: 되돌릴 수 없는 일은 하나씩 승인받기 ----------
function bookItems(){
  const it=[], seq=S.seq, n=S.people||1, taxis=seq.filter(x=>x.mv.mode==='taxi');
  if(S.dayTrip&&taxis.length>=2) it.push({key:'socar',k:'socar',title:'차량 대여 · 쏘카',what:`${hm(S.from)}–${hm(S.until)} 동안 쏘카를 빌리려고 해요`,rows:[['장소',`${STARTS[S.start].name} 근처 쏘카존`],['이유',`택시 ${taxis.length}번 타는 것보다 편해요`]],time:S.from-1});
  else if(taxis.length){ const x=taxis[0], i=seq.indexOf(x), from=i?vname(seq[i-1].v):STARTS[S.start].name;
    it.push({key:'taxi',k:'taxi',title:'택시 호출 · 포항 관광택시',what:`${hm(x.arr-x.mv.min)}에 출발하는 택시를 부르려고 해요`,rows:[['경로',`${from} → ${vname(x.v)}`],['예상 요금',won(x.mv.cost)]],time:x.arr-x.mv.min}); }
  for(const x of seq){ const v=x.v;
    if(v.kind==='food') it.push({key:v.id,k:'food',v,title:`식당 예약 · ${vname(v)}`,what:`${hm(x.arr)}에 ${n}명 자리를 예약하려고 해요`,rows:[['메뉴',vmenu(v)]].concat(perkOf(v)?[['혜택',perkOf(v)]]:[]),time:x.arr});
    else if(needsBooking(v)) it.push({key:v.id,k:'exp',v,title:`체험 예약 · ${vname(v)}`,what:`${hm(x.arr)}에 ${n}명 체험을 예약하려고 해요`,rows:[['내용',vmenu(v)]],time:x.arr}); }
  return it.sort((a,b)=>a.time-b.time);
}
async function approvals(list){
  const it=(list||bookItems()).filter(x=>!S.books.find(b=>b.key===x.key));
  if(!it.length){ await say(S.books.length?'맡기신 예약은 모두 처리했어요!':'이 코스는 예약할 곳이 없어요. 바로 출발하시면 돼요!'); nextQuick(); return; }
  S.busy=true; quick([]);
  await say(`예약 ${it.length}건, 하나씩 확인받을게요. <b>승인하시기 전에는 아무것도 하지 않아요.</b>`);
  for(const x of it){
    const ok=await approve(x);
    if(!ok){ S.books.push({key:x.key,title:x.title,state:'거부'}); addLog(`${x.title} — 거부했어요`); continue; }
    await work(x);
  }
  S.busy=false; status('무엇이든 맡겨 주세요');
  const done=S.books.filter(b=>b.state==='완료').length;
  if(done) await say(`모두 끝났어요! 예약 <b>${done}건</b>을 완료했어요. 내 여행 탭에서 언제든 다시 보실 수 있어요.`);
  document.getElementById('tdot').classList.add('on'); nextQuick();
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
  else if(x.k==='taxi'){ label='관광택시 배차 요청하는 중'; steps=[[null,'근처 관광택시 찾는 중…'],[null,'기사님 2분 거리에서 확인했어요'],[null,`${t} 출발로 배차 요청 보냄`]]; }
  else if(x.k==='socar'){ label='쏘카 차량 찾는 중'; steps=[[null,'가까운 쏘카존 찾는 중…'],[null,'차량 상태와 대여 시간 확인'],[null,'대여 예약 요청 보냄']]; }
  else { label=`${x.name} 빈방 확인하는 중`; steps=[[null,'오늘 밤 빈방 확인 중…'],[null,'체크인 시간 확인'],[null,'1박 예약 요청 보냄']]; }
  h.textContent=label; status(label,true);
  for(const [who,text] of steps){ await sleep(750+Math.random()*450); line(who,text); }
  await sleep(500);
  const cd=code(); c.querySelector('.task').classList.add('fin');
  c.querySelector('.task-h').innerHTML=`<span class="ok">✓</span><b>${esc(x.title.split(' · ')[1]||x.title)} 완료</b><span class="cd">${cd}</span>`;
  S.books.push({key:x.key,title:x.title,state:'완료',code:cd,when:x.k==='hotel'?'오늘 밤':t});
  addLog(`${x.title} — 완료 (${cd})`); gsend({t:'sys',text:`${G.name}님이 ${x.title} 예약을 마쳤어요 (${cd})`});
  toast(`${x.title.split(' · ')[1]||x.title} 예약 완료`, `${x.k==='hotel'?'오늘 밤':t}${x.k==='food'||x.k==='exp'?` · ${n}명`:''} · ${cd}`);
}
let toastT; function toast(title,sub){ const el=document.getElementById('toast'); el.innerHTML=`${avatar('sm')}<span><b>${esc(title)}</b><small>${esc(sub)}</small></span><time>지금</time>`;
  el.classList.add('on'); if(navigator.vibrate&&navigator.userActivation&&navigator.userActivation.hasBeenActive) try{navigator.vibrate(12);}catch(e){} clearTimeout(toastT); toastT=setTimeout(()=>el.classList.remove('on'),2800); el.onclick=()=>{ el.classList.remove('on'); go('trip'); }; }
async function hotel(){
  const H=[{name:'라한호텔 포항',m:'영일대 해변 앞 · 바다 전망'},{name:'포항 스테이호텔',m:'행사장 옆 · 원도심 가까움'}];
  await say('오늘 밤 묵으실 곳을 두 군데 찾았어요. 어디로 잡아 드릴까요? 빈방과 요금은 제휴 후 실시간으로 보여 드릴 예정이에요.');
  quick(H.map(h=>({label:h.name,fn:()=>{ me(h.name); approvals([{key:'hotel-'+h.name,k:'hotel',name:h.name,title:`숙소 예약 · ${h.name}`,what:`오늘 밤 ${h.name} 1박을 예약하려고 해요`,rows:[['위치',h.m],['결제','체크인할 때 직접']],time:0}]); }})).concat([{label:'괜찮아',fn:()=>{me('괜찮아');say('알겠어요!').then(nextQuick);}}]));
}

// ---------- 취향 진단 (2문항) ----------
async function quiz(){
  quick([]); const ans=[];
  for(const q of Q){
    await say(q.q);
    const pick=await new Promise(res=>{ quickEl.innerHTML=''; quickEl.classList.add('col');
      q.o.forEach(([em,l,t])=>{ const b=document.createElement('button'); b.className='qk big'; b.innerHTML=`<span>${em}</span>${l}`; b.onclick=()=>{ quickEl.classList.remove('col'); quickEl.innerHTML=''; me(l); res(t); }; quickEl.appendChild(b); }); });
    ans.push(pick);
  }
  const sc={}; sc[ans[0]]=(sc[ans[0]]||0)+2; sc[ans[1]]=(sc[ans[1]]||0)+1;
  S.type=Object.keys(sc).sort((a,b)=>sc[b]-sc[a])[0]; const T=TYPES[S.type];
  addLog(`여행 취향: ${T.name}`);
  card(`<div class="typec"><small>나의 여행 취향</small><div class="em">${T.em}</div><h3>${T.name}</h3><p>${T.line}</p><div class="kw">${T.kw.map(k=>`<span>${k}</span>`).join('')}</div></div>`);
  if(S.seq.length){ await say(`<b>${T.name}</b>에 맞게 코스를 다시 짤게요.`); await makePlan(); }
  else { await say(`<b>${T.name}</b>이시네요! 이제 어떤 일정을 맡기시겠어요?`); nextQuick(); }
}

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
  if(!S.type) I.push({ic:'🧭',t:'내 여행 취향 알아보기',d:'질문 두 개면 코스가 훨씬 잘 맞아요',fn:()=>{ go('chat'); me('내 여행 취향부터 알아볼래'); quiz(); }});
  if(S.seq.length&&bookItems().some(x=>!S.books.find(b=>b.key===x.key))) I.push({ic:'📝',t:'승인을 기다리는 예약이 있어요',d:'식당·택시 예약을 하나씩 확인하고 맡겨 주세요',say:'예약 진행해 줘'});
  if(S.seq.length&&!G.open) I.push({ic:'👥',t:'친구와 같이 정하기',d:'링크를 보내면 일정을 같이 보고 대화할 수 있어요',fn:()=>{ go('chat'); me('친구와 같이 정할래'); invite(); }});
  I.unshift({ic:'📅',t:'캘린더 보고 빈 시간 찾기',d:'행사 일정 사이 빈 시간에 맞춰 코스를 짜요',fn:()=>{ go('chat'); me('캘린더 보고 정할래'); calendar(); }});
  if(S.seq.length&&!S.rain) I.push({ic:'☔',t:'비가 오면 실내 코스로 바꿔 둘까요?',d:'지금 일정에서 바깥 장소만 실내로 바꿔요',say:'비 오면 실내로 바꿔 줘'});
  if(S.seq.length&&!S.books.find(b=>b.key.startsWith('hotel'))) I.push({ic:'🏨',t:'오늘 밤 숙소도 잡아 둘까요?',d:'코스 끝나는 곳 가까운 숙소로',say:'숙소도 잡아 줘'});
  I.push({ic:'🌙',t:'오늘 세션 끝나고 저녁 코스',d:'행사장에서 출발해 22시 전에 끝나요',say:'오늘 세션 끝나고 저녁 코스 짜 줘'});
  I.push({ic:'🦀',t:'동료와 대게 회식',d:'단체 자리 있는 대게집 예약까지 한 번에',say:'동료 4명이랑 대게 회식 예약해 줘'});
  I.push({ic:'🍱',t:'점심시간 행사장 근처 맛집',d:'1시간 반 안에 다녀올 수 있는 곳만',say:'점심시간에 행사장 근처 맛집 가고 싶어'});
  I.push({ic:'🚉',t:'폐막 후 기차 타기 전 3시간',d:'포항역까지 시간 맞춰 돌아와요',say:'폐막하고 기차 타기 전 3시간 놀래'});
  I.push({ic:'🌊',t:'자유 일정 날 호미곶 바다 코스',d:'해 뜨는 곳까지, 쏘카 타고',say:'내일 하루 호미곶 바다 보러 가고 싶어'});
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
  const day=dd=>[{title:'오전 세션 · 기조 발표',loc:EVENT.venue,s:at(dd,10,0),e:at(dd,12,0)},{title:'오후 세션 · 팀 멘토링',loc:EVENT.venue,s:at(dd,13,30),e:at(dd,17,30)}];
  return [...day(0),...day(1)];
}
// 하루 08:00~22:00 중 일정 사이 빈 시간(60분 이상) 찾기. 일정이 끝나면 10분 뒤부터
function freeSlots(evs,nowDate){
  const now=nowDate||new Date(), out=[];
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
function snap(){ return {when:S.when,from:S.from,until:S.until,start:S.start,people:S.people,food:S.food,dish:S.dish,rain:S.rain,bar:S.bar,cafe:S.cafe,pace:S.pace,type:S.type,dayTrip:S.dayTrip,late:S.late,slot:S.slot,
  seq:S.seq.map(x=>[x.v.id,x.arr,x.dep,x.mv.mode,x.mv.min,Math.round(x.mv.cost||0)])}; }
function applyPlan(d){
  if(!d||!Array.isArray(d.seq)||!STARTS[d.start]) return false;
  const seq=d.seq.filter(a=>Array.isArray(a)&&V[a[0]]).slice(0,10).map(([id,arr,dep,mode,min,cost])=>({v:V[id],arr:+arr||0,dep:+dep||0,mv:{mode:mode==='taxi'?'taxi':'walk',min:+min||0,cost:+cost||0}}));
  if(!seq.length) return false;
  const pick=(k,ok)=>ok(d[k])?d[k]:null;
  Object.assign(S,{when:pick('when',v=>['eve','lunch','now','day','slot'].includes(v)),from:+d.from||0,until:+d.until||0,start:d.start,people:pick('people',v=>v>0&&v<=20),
    food:pick('food',v=>['meat','seafood'].includes(v)),dish:typeof d.dish==='string'?d.dish.slice(0,10):null,rain:!!d.rain,bar:d.bar===true?true:d.bar===false?false:null,cafe:d.cafe===true?true:d.cafe===false?false:null,
    pace:d.pace==='lively'?'lively':'calm',type:TYPES[d.type]?d.type:S.type,dayTrip:!!d.dayTrip,late:!!d.late,slot:d.slot&&typeof d.slot.from==='number'?{dd:d.slot.dd?1:0,from:d.slot.from,until:d.slot.until}:null,seq,books:[]});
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

// ---------- 시작 ----------
shell();
window.__pocat={S,G,plan,ALL,TYPES,STARTS,request,bookItems,freeSlots,demoEvents,calendar,invite,ics:makeICS};
