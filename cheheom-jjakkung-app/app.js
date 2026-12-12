/* ==========================================================================
   체험짝꿍 — 모바일 웹앱(PWA)
   · 매칭 피드 / 품앗이 등록 / 내 품앗이(상환 D-day) / 안내·설치
   · 저장: localStorage (베타)
   ========================================================================== */

/* ---------- 연결 주소 (여기만 바꾸면 앱 전체에 반영됩니다) ---------- */
/* 체험짝꿍 카카오톡 채널(@cheheomjjakkung) 1:1 채팅 — https://pf.kakao.com/_xmXkxmX */
const OPEN_CHAT_URL = "https://pf.kakao.com/_xmXkxmX/chat"; // 비워 두면 사전 신청 폼으로 연결됩니다.
const SIGNUP_URL = "https://cheheom-jjakkung.netlify.app"; // 사전 신청 폼 (Netlify Forms beta-signup)

/* ---------- 기본 설정 ---------- */
const DAY = 86400000;
const REGIONS = ["전체", "서울", "분당·경기", "인천", "부산", "기타"];
const CATS = [
  { id: "all", label: "전체", emoji: "✨", cls: "" },
  { id: "cafe", label: "맛집·카페", emoji: "🍽", cls: "cat-cafe" },
  { id: "beauty", label: "뷰티·시술", emoji: "💇", cls: "cat-beauty" },
  { id: "kids", label: "육아·키즈", emoji: "🧸", cls: "cat-kids" },
  { id: "active", label: "액티비티", emoji: "🏄", cls: "cat-active" }
];
const CAT_MAP = Object.fromEntries(CATS.map(c => [c.id, c]));
const STORE = { posts: "cjj.posts.v1", ledger: "cjj.ledger.v1", checks: "cjj.checks.v1", seeded: "cjj.seeded.v1", dismissed: "cjj.iosBanner.v1" };
/* ?fresh=1 : 저장된 내역을 무시하고 깨끗한 예시 상태로 열기(미리보기·공유용) */
const FRESH = new URLSearchParams(location.search).get("fresh") === "1";

/* ---------- 저장소 ---------- */
function load(key, fallback) {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; }
  catch (e) { return fallback; }
}
function save(key, value) {
  if (FRESH) return;
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* 저장 공간 부족 등 */ }
}
const store = {
  posts: load(STORE.posts, null),
  ledger: load(STORE.ledger, null),
  checks: load(STORE.checks, {})
};

/* ---------- 날짜 유틸 ---------- */
function startOfDay(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
function isoDate(d) {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
}
function fromOffset(days) { return isoDate(new Date(Date.now() + days * DAY)); }
function daysUntil(iso) {
  const t = startOfDay(iso + "T00:00:00").getTime();
  if (isNaN(t)) return NaN;
  return Math.round((t - startOfDay(new Date()).getTime()) / DAY);
}
const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
function fmtDate(iso) {
  const d = new Date(iso + "T00:00:00");
  if (isNaN(d.getTime())) return "날짜 미정";
  return `${d.getMonth() + 1}/${d.getDate()}(${WEEK[d.getDay()]})`;
}
function fmtFull(iso) {
  const d = new Date(iso + "T00:00:00");
  if (isNaN(d.getTime())) return "기한 미정";
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
}
function ddayText(iso) {
  const n = daysUntil(iso);
  if (isNaN(n)) return "";
  if (n > 0) return "D-" + n;
  if (n === 0) return "오늘";
  return "마감";
}
function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}

/* ---------- 초기 데이터 ---------- */
const DEMO_POSTS = [
  {
    id: "demo-1", region: "서울", cat: "cafe", demo: true,
    title: "성수동 브런치 카페 2인 시식단, 평일 낮 같이 가요",
    place: "성수 ○○브런치", date: fromOffset(5), time: "11:30",
    menu: "파스타 2종 + 음료 2잔 (2인 시식)",
    cond: "카페·디저트 체험 1회, 1개월 내", nick: "브런치러버"
  },
  {
    id: "demo-2", region: "분당·경기", cat: "beauty", demo: true,
    title: "분당 피부관리 1+1 체험, 오후 시간대 짝꿍 구해요",
    place: "정자동 ○○피부관리", date: fromOffset(7), time: "15:00",
    menu: "수분관리 60분 + 등관리 20분",
    cond: "뷰티 체험 1회 (헤어·네일도 가능)", nick: "판교직장인"
  },
  {
    id: "demo-3", region: "인천", cat: "kids", demo: true,
    title: "송도 키즈카페 2인 동반 체험, 아이랑 같이 가요",
    place: "송도 ○○키즈카페", date: fromOffset(8), time: "10:30",
    menu: "키즈카페 2시간 이용권 2매 + 음료",
    cond: "육아·키즈 체험 1회", nick: "송도맘"
  },
  {
    id: "demo-4", region: "부산", cat: "active", demo: true,
    title: "해운대 서핑 원데이 2인 체험, 주말 오전에 가요",
    place: "해운대 ○○서핑", date: fromOffset(15), time: "09:00",
    menu: "서핑 강습 2시간 + 장비 대여",
    cond: "액티비티 체험 1회", nick: "바다좋아"
  },
  {
    id: "demo-5", region: "서울", cat: "cafe", demo: true,
    title: "홍대 디저트 카페 신메뉴 시식단 2인, 저녁에 가요",
    place: "홍대 ○○디저트", date: fromOffset(10), time: "19:00",
    menu: "디저트 4종 + 음료 2잔",
    cond: "카페 체험 1회", nick: "디저트헌터"
  }
];

const DEMO_LEDGER = [
  {
    id: "ld-demo-1", kind: "owe", demo: true,
    title: "성수 브런치 카페 2인 시식", partner: "브런치러버",
    startedAt: fromOffset(-12), dueAt: fromOffset(18), ext: {}
  },
  {
    id: "ld-demo-2", kind: "get", demo: true,
    title: "정자동 피부관리 1+1", partner: "판교직장인",
    startedAt: fromOffset(-2), dueAt: fromOffset(28), ext: {}
  }
];

if (FRESH) {
  store.posts = DEMO_POSTS.slice();
  store.ledger = DEMO_LEDGER.slice();
  store.checks = {};
} else {
  if (!store.posts) { store.posts = DEMO_POSTS.slice(); save(STORE.posts, store.posts); }
  if (!store.ledger) { store.ledger = DEMO_LEDGER.slice(); save(STORE.ledger, store.ledger); }
  if (!localStorage.getItem(STORE.checks)) { save(STORE.checks, { place: false, cond: false, apply: false, alarm: false }); store.checks = load(STORE.checks, {}); }
}

/* ---------- 필터 상태 ---------- */
let filterRegion = "전체";
let filterCat = "all";
let currentPost = null;

/* ---------- 공통 UI ---------- */
const $ = sel => document.querySelector(sel);
const $$ = sel => Array.from(document.querySelectorAll(sel));

function markError(id) {
  const el = $("#" + id);
  if (!el) return;
  el.classList.add("is-error");
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  setTimeout(() => el.focus({ preventScroll: true }), 260);
}

let toastTimer = null;
function toast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.classList.add("is-on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove("is-on");
    setTimeout(() => { if (!el.classList.contains("is-on")) el.textContent = ""; }, 400);
  }, 2600);
}

/* ---------- 탭 전환 ---------- */
const SUBTITLE = {
  home: "동네 체험단 1:1 품앗이",
  create: "품앗이 등록",
  ledger: "상환 기한 관리",
  guide: "이용 안내 · 설치"
};
function goTab(name) {
  $$(".view").forEach(v => v.classList.toggle("is-active", v.dataset.view === name));
  $$(".tab").forEach(t => {
    const on = t.dataset.tab === name;
    t.classList.toggle("is-on", on);
    t.setAttribute("aria-current", on ? "page" : "false");
  });
  $("#headerSub").textContent = SUBTITLE[name] || "";
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (name === "ledger") renderLedger();
  if (name === "home") renderFeed();
}
$$(".tab").forEach(t => t.addEventListener("click", () => goTab(t.dataset.tab)));

/* ---------- 칩 렌더 ---------- */
function renderChips(container, items, activeValue, onPick, withEmoji) {
  container.innerHTML = "";
  items.forEach(item => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip" + (item.value === activeValue ? " is-on" : "");
    b.setAttribute("role", "tab");
    b.setAttribute("aria-selected", item.value === activeValue ? "true" : "false");
    b.innerHTML = (withEmoji && item.emoji ? `<span class="emo">${item.emoji}</span>` : "") + esc(item.label);
    b.addEventListener("click", () => onPick(item.value));
    container.appendChild(b);
  });
}

function renderFilterChips() {
  renderChips($("#regionChips"), REGIONS.map(r => ({ label: r, value: r })), filterRegion, v => {
    filterRegion = v; renderFilterChips(); renderFeed();
  });
  renderChips($("#catChips"), CATS.map(c => ({ label: c.label, value: c.id, emoji: c.emoji })), filterCat, v => {
    filterCat = v; renderFilterChips(); renderFeed();
  }, true);
}

/* ---------- 피드 ---------- */
function catOf(id) { return CAT_MAP[id] || CAT_MAP.cafe; }

function renderFeed() {
  const feed = $("#feed");
  const posts = store.posts
    .filter(p => filterRegion === "전체" || p.region === filterRegion)
    .filter(p => filterCat === "all" || p.cat === filterCat)
    .slice()
    .sort((a, b) => (b.mine ? 1 : 0) - (a.mine ? 1 : 0) || (a.date + a.time).localeCompare(b.date + b.time));

  $("#feedCount").textContent = posts.length;

  if (!posts.length) {
    feed.innerHTML = `
      <div class="empty">
        <span class="emoji">🧭</span>
        <b>이 조건의 모집 글이 아직 없어요</b>
        <p>다른 지역·카테고리를 골라 보거나<br>내 체험단 모집 글을 먼저 올려 보세요.</p>
      </div>`;
    return;
  }

  feed.innerHTML = posts.map(p => {
    const cat = catOf(p.cat);
    const applied = store.ledger.some(l => l.postId === p.id);
    const dd = ddayText(p.date);
    const ddCls = dd === "마감" ? "dead" : (daysUntil(p.date) <= 3 ? "soon" : "");
    return `
      <article class="post${p.mine ? " is-mine" : ""}" data-id="${esc(p.id)}">
        <div class="post-top">
          <span class="tag ${cat.cls}">${cat.emoji} ${esc(cat.label)}</span>
          ${p.mine ? '<span class="mine-tag">내 글</span>' : ""}
          ${p.demo ? '<span class="demo-tag">예시</span>' : ""}
          <span class="region-tag">${esc(p.region)}</span>
        </div>
        <h3>${esc(p.title)}</h3>
        <div class="meta">
          <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3.5" y="5" width="17" height="16" rx="3.5"/><path d="M8 3v4M16 3v4M3.5 10h17"/></svg>${fmtDate(p.date)} ${esc(p.time)}</span>
          <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-6.3-7-11a7 7 0 1 1 14 0c0 4.7-7 11-7 11z"/><circle cx="12" cy="10" r="2.4"/></svg>${esc(p.place)}</span>
          ${dd ? `<span class="dmini ${ddCls}">${dd}</span>` : ""}
        </div>
        <div class="menu">
          <b>체험 내용</b>${esc(p.menu)}
          <span class="cond"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h13l-3-3"/><path d="M20 16H7l3 3"/></svg>1인 품앗이 · ${esc(p.cond || "같은 카테고리 1회")}</span>
        </div>
        <div class="post-foot">
          <div class="who">
            <span class="av">${esc((p.nick || "짝꿍").slice(0, 1))}</span>
            <div>
              <span class="nm">${esc(p.nick)}</span>
              <span class="sm"> · ${esc(p.region)}</span>
            </div>
          </div>
          ${p.mine
            ? `<button class="btn-apply is-done" data-act="remove" data-id="${esc(p.id)}">내리기</button>`
            : applied
              ? `<button class="btn-apply is-done" data-act="apply" data-id="${esc(p.id)}">신청 완료</button>`
              : `<button class="btn-apply" data-act="apply" data-id="${esc(p.id)}">동행 신청하기</button>`}
        </div>
      </article>`;
  }).join("");
}

$("#feed").addEventListener("click", e => {
  const btn = e.target.closest("button[data-act]");
  if (!btn) return;
  const post = store.posts.find(p => p.id === btn.dataset.id);
  if (!post) return;
  if (btn.dataset.act === "remove") {
    store.posts = store.posts.filter(p => p.id !== post.id);
    save(STORE.posts, store.posts);
    renderFeed();
    toast("모집 글을 내렸어요.");
  } else {
    openSheet(post);
  }
});

/* ---------- 바텀 시트 ---------- */
function openSheet(post) {
  currentPost = post;
  const cat = catOf(post.cat);
  $("#sheetPost").innerHTML = `
    <b>${esc(post.title)}</b>
    <p>${cat.emoji} ${esc(cat.label)} · ${esc(post.region)} · ${fmtDate(post.date)} ${esc(post.time)}</p>
    <p>${esc(post.menu)}</p>`;
  const applied = store.ledger.some(l => l.postId === post.id);
  $("#sheetChat").textContent = applied ? "카톡 채널에서 이어서 이야기하기" : "카카오톡 1:1 채팅으로 신청";
  $("#sheetWrap").classList.add("is-open");
  $("#sheetWrap").setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
}
function closeSheet() {
  $("#sheetWrap").classList.remove("is-open");
  $("#sheetWrap").setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
}
$("#sheetDim").addEventListener("click", closeSheet);
$("#sheetCancel").addEventListener("click", closeSheet);
document.addEventListener("keydown", e => { if (e.key === "Escape") closeSheet(); });

function openChat() {
  // 체험짝꿍 카카오톡 채널 1:1 채팅(채널 주소가 비어 있으면 사전 신청 폼으로)
  window.open(OPEN_CHAT_URL || SIGNUP_URL, "_blank", "noopener");
}
function markApplied(post) {
  const exists = store.ledger.find(l => l.postId === post.id);
  if (exists) return false;
  store.ledger.unshift({
    id: "ld-" + Date.now(),
    kind: "wait",
    postId: post.id,
    title: post.title,
    partner: post.nick,
    startedAt: isoDate(new Date()),
    dueAt: null,
    ext: {}
  });
  save(STORE.ledger, store.ledger);
  renderFeed();
  return true;
}
$("#sheetChat").addEventListener("click", () => {
  if (!currentPost) return;
  const added = markApplied(currentPost);
  openChat();
  closeSheet();
  if (added) toast("동행 신청을 남겼어요. 매칭되면 기한이 시작돼요.");
});
$("#sheetForm").addEventListener("click", () => {
  if (currentPost) markApplied(currentPost);
  window.open(SIGNUP_URL, "_blank", "noopener");
  closeSheet();
  toast("사전 신청 폼으로 이동했어요.");
});

/* ---------- 내 품앗이 ---------- */
function ledgerItem(l) {
  const kind = l.kind;
  const isDone = kind === "done";
  const dd = l.dueAt ? daysUntil(l.dueAt) : null;
  const total = (new Date(l.dueAt || l.startedAt) - new Date(l.startedAt)) || DAY;
  const used = l.dueAt ? Math.min(100, Math.max(0, Math.round((Date.now() - new Date(l.startedAt)) / total * 100))) : 0;

  const stateLabel = {
    owe: '<span class="state owe">내가 갚을 차례</span>',
    get: '<span class="state get">상대가 갚을 차례</span>',
    wait: '<span class="state wait">매칭 대기</span>',
    done: '<span class="state done">상환 완료</span>'
  }[kind];

  let circle = "";
  if (kind === "wait") circle = `<div class="dday is-wait"><b>대기</b></div>`;
  else if (isDone) circle = `<div class="dday is-done"><b>완료</b></div>`;
  else circle = `<div class="dday${dd !== null && dd <= 7 ? " is-soon" : ""}" style="--p:${used}"><b>${dd > 0 ? "D-" + dd : dd === 0 ? "D-DAY" : "초과"}</b></div>`;

  let sub = `<div class="sub">짝꿍 <b>${esc(l.partner || "-")}</b>`;
  if (l.kind === "owe") sub += ` <span>· 내가 받은 체험</span>`;
  if (l.kind === "get") sub += ` <span>· 내가 베푼 체험</span>`;
  if (l.kind === "wait") sub += ` <span>· 운영자 확인 중</span>`;
  sub += `</div>`;

  let due = "";
  if (l.dueAt && !isDone) {
    const soon = dd <= 7 ? " soon" : "";
    due = `<p class="due${soon}">${kind === "get" ? "상대 상환 기한" : "상환 기한"} ${fmtFull(l.dueAt)}${soon ? ` · ${dd > 0 ? dd + "일 남음" : "기한 지남"}` : ""}</p>`;
  }

  let actions = "";
  if (l.kind === "owe") {
    actions = `<div class="ledger-actions">
        <button class="primary" data-l="${esc(l.id)}" data-a="pay">갚을 체험단 등록</button>
        <button data-l="${esc(l.id)}" data-a="finish">상환 완료</button>
      </div>
      <div class="ext-row">
        <button class="ext" data-l="${esc(l.id)}" data-a="ext-proof" ${l.ext && l.ext.proof ? "disabled" : ""}>+30일 신청 이력 인증${l.ext && l.ext.proof ? " · 사용함" : ""}</button>
        <button class="ext" data-l="${esc(l.id)}" data-a="ext-invite" ${l.ext && l.ext.invite ? "disabled" : ""}>+30일 친구 초대 쿠폰${l.ext && l.ext.invite ? " · 사용함" : ""}</button>
      </div>`;
  } else if (l.kind === "get") {
    actions = `<div class="ledger-actions">
        <button class="coral" data-l="${esc(l.id)}" data-a="nudge">기한 알림 보내기</button>
        <button data-l="${esc(l.id)}" data-a="finish">상환 확인</button>
      </div>`;
  } else if (l.kind === "wait") {
    actions = `<div class="ledger-actions">
        <button class="primary" data-l="${esc(l.id)}" data-a="chat">카톡 채널 열기</button>
        <button data-l="${esc(l.id)}" data-a="cancel">신청 취소</button>
      </div>`;
  } else {
    actions = `<div class="ledger-actions"><button data-l="${esc(l.id)}" data-a="delete">기록 지우기</button></div>`;
  }

  return `<div class="ledger" data-id="${esc(l.id)}">
      <div class="ledger-top">${stateLabel}${l.demo ? '<span class="demo-tag">예시</span>' : ""}</div>
      <div class="ledger-body">
        ${circle}
        <div class="ledger-info">
          <h3>${esc(l.title)}</h3>
          ${sub}${due}
        </div>
      </div>
      ${actions}
    </div>`;
}

function renderLedger() {
  const list = store.ledger.slice();
  const active = list.filter(l => l.kind === "owe" || l.kind === "get");
  const counts = {
    owe: list.filter(l => l.kind === "owe").length,
    get: list.filter(l => l.kind === "get").length,
    wait: list.filter(l => l.kind === "wait").length
  };
  $("#ledgerCount").textContent = counts.owe + counts.get + counts.wait;

  const sorted = active.slice().sort((a, b) => daysUntil(a.dueAt) - daysUntil(b.dueAt));
  if (sorted.length) {
    const top = sorted[0];
    const d = daysUntil(top.dueAt);
    $("#heroDday").textContent = d > 0 ? "D-" + d : d === 0 ? "D-DAY" : "기한 초과";
    $("#heroName").textContent = top.kind === "owe" ? "내가 갚을 차례예요" : "상대가 갚을 차례예요";
    $("#heroSub").textContent = `${top.title} · ${fmtFull(top.dueAt)}까지 · 짝꿍 ${top.partner || "-"}`;
    const total = (new Date(top.dueAt) - new Date(top.startedAt)) || DAY;
    $("#heroBar").style.width = Math.min(100, Math.max(3, Math.round((Date.now() - new Date(top.startedAt)) / total * 100))) + "%";
  } else {
    $("#heroDday").textContent = "—";
    $("#heroName").textContent = "진행 중인 품앗이가 없어요";
    $("#heroSub").textContent = "동행을 신청하거나 모집하면 여기서 기한을 관리할 수 있어요.";
    $("#heroBar").style.width = "0%";
  }

  const order = { owe: 0, get: 1, wait: 2, done: 3 };
  const shown = list.sort((a, b) => {
    const o = order[a.kind] - order[b.kind];
    if (o) return o;
    if (a.dueAt && b.dueAt) return daysUntil(a.dueAt) - daysUntil(b.dueAt);
    return 0;
  });

  $("#ledgerList").innerHTML = shown.length
    ? shown.map(ledgerItem).join("") + (list.some(l => l.demo)
      ? `<button class="btn-ghost" id="clearDemo" style="margin-top:2px">예시 데이터 지우기</button>` : "")
    : `<div class="empty"><span class="emoji">🤝</span><b>아직 진행 중인 품앗이가 없어요</b><p>피드에서 <b>동행 신청</b>을 하거나<br>내 체험단을 등록하면 여기에 쌓여요.</p></div>`;

  const clearBtn = $("#clearDemo");
  if (clearBtn) clearBtn.addEventListener("click", () => {
    store.ledger = store.ledger.filter(l => !l.demo);
    save(STORE.ledger, store.ledger);
    renderLedger();
    toast("예시 데이터를 지웠어요.");
  });

  renderChecks();
}

$("#ledgerList").addEventListener("click", e => {
  const btn = e.target.closest("button[data-a]");
  if (!btn) return;
  const id = btn.dataset.l;
  const item = store.ledger.find(l => l.id === id);
  if (!item) return;
  const act = btn.dataset.a;

  if (act === "pay") {
    goTab("create");
    const place = $("#fPlace");
    if (place) { place.value = item.title; setTimeout(() => place.focus(), 320); }
    toast("갚을 체험단을 등록하면 상환이 완료돼요.");
  } else if (act === "finish") {
    item.kind = "done";
    item.finishedAt = isoDate(new Date());
    save(STORE.ledger, store.ledger);
    renderLedger();
    toast(item.kind === "done" ? "상환 완료로 정리했어요. 약속 지키셨네요!" : "정리했어요.");
  } else if (act === "nudge") {
    toast("카톡 채널 1:1 채팅에서 기한을 알려드릴게요.");
  } else if (act === "chat") {
    openChat();
  } else if (act === "cancel") {
    store.ledger = store.ledger.filter(l => l.id !== id);
    save(STORE.ledger, store.ledger);
    renderLedger(); renderFeed();
    toast("신청을 취소했어요.");
  } else if (act === "delete") {
    store.ledger = store.ledger.filter(l => l.id !== id);
    save(STORE.ledger, store.ledger);
    renderLedger();
    toast("기록을 지웠어요.");
  } else if (act === "ext-proof" || act === "ext-invite") {
    const key = act === "ext-proof" ? "proof" : "invite";
    item.ext = item.ext || {};
    if (item.ext[key]) return;
    item.ext[key] = true;
    item.dueAt = isoDate(new Date(new Date(item.dueAt + "T00:00:00").getTime() + 30 * DAY));
    save(STORE.ledger, store.ledger);
    renderLedger();
    toast("기한이 30일 늘어났어요. 이제 " + fmtFull(item.dueAt) + "까지예요.");
  }
});

/* ---------- 체크리스트 ---------- */
const CHECKS = [
  { key: "place", tx: "동행 전 상대와 시간·장소를 확정했어요" },
  { key: "cond", tx: "체험단 후기 조건(사진·키워드)을 확인했어요" },
  { key: "apply", tx: "갚을 내 체험단을 미리 1개 신청해 뒀어요" },
  { key: "alarm", tx: "기한 7일 전 알림을 켜 두었어요" }
];
function renderChecks() {
  const el = $("#checkList");
  el.innerHTML = CHECKS.map(c => `
    <label class="check${store.checks[c.key] ? " is-on" : ""}" data-k="${c.key}">
      <input type="checkbox" ${store.checks[c.key] ? "checked" : ""}>
      <span class="box"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 13 4.5 4.5L19 7"/></svg></span>
      <span class="tx">${c.tx}</span>
    </label>`).join("");
  const done = CHECKS.filter(c => store.checks[c.key]).length;
  $("#checkCount").textContent = done + "/" + CHECKS.length;
}
$("#checkList").addEventListener("click", e => {
  const lab = e.target.closest(".check");
  if (!lab) return;
  const k = lab.dataset.k;
  store.checks[k] = !store.checks[k];
  save(STORE.checks, store.checks);
  renderChecks();
  if (store.checks[k] && CHECKS.every(c => store.checks[c.key])) toast("약속 체크리스트 완료! 이번 품앗이는 안전해요 👍");
});

/* ---------- 등록 폼 ---------- */
function initForm() {
  renderChips($("#formRegions"), REGIONS.filter(r => r !== "전체").map(r => ({ label: r, value: r })), "", v => {
    $("#fRegion").value = v; initFormChips();
  });
  renderChips($("#formCats"), CATS.filter(c => c.id !== "all").map(c => ({ label: c.label, value: c.id, emoji: c.emoji })), "", v => {
    $("#fCat").value = v; initFormChips();
  }, true);

  const d = new Date(Date.now() + 3 * DAY);
  $("#fDate").value = isoDate(d);
  $("#fDate").min = isoDate(new Date());
}
function initFormChips() {
  renderChips($("#formRegions"), REGIONS.filter(r => r !== "전체").map(r => ({ label: r, value: r })), $("#fRegion").value, v => {
    $("#fRegion").value = v; initFormChips();
  });
  renderChips($("#formCats"), CATS.filter(c => c.id !== "all").map(c => ({ label: c.label, value: c.id, emoji: c.emoji })), $("#fCat").value, v => {
    $("#fCat").value = v; initFormChips();
  }, true);
}

$("#postForm").addEventListener("submit", e => {
  e.preventDefault();
  const region = $("#fRegion").value;
  const cat = $("#fCat").value;
  const place = $("#fPlace").value.trim();
  const date = $("#fDate").value;
  const time = $("#fTime").value;
  const menu = $("#fMenu").value.trim();
  const cond = $("#fCond").value.trim();
  const nick = $("#fNick").value.trim();

  const missing = [];
  if (!region) missing.push(["formRegions", "지역을 골라 주세요"]);
  if (!cat) missing.push(["formCats", "카테고리를 골라 주세요"]);
  if (!place) { missing.push("place"); }
  if (!date) missing.push("date");
  if (!time) missing.push("time");
  if (!menu) missing.push("menu");
  if (!nick) missing.push("nick");

  if (!missing.length) {
    const dnum = new Date(date + "T00:00:00").getTime();
    if (isNaN(dnum)) {
      toast("날짜를 다시 골라 주세요.");
      markError("fDate");
      return;
    }
    if (dnum < startOfDay(new Date()).getTime()) {
      toast("오늘 이후 날짜로 골라 주세요.");
      markError("fDate");
      return;
    }
    if (!/^\d{2}:\d{2}$/.test(time)) {
      toast("시간을 다시 골라 주세요.");
      markError("fTime");
      return;
    }
  }

  if (missing.length) {
    const first = missing[0];
    if (Array.isArray(first)) { toast(first[1]); }
    else {
      const el = $("#f" + first.charAt(0).toUpperCase() + first.slice(1));
      if (el) {
        el.classList.add("is-error");
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        setTimeout(() => el.focus({ preventScroll: true }), 260);
      }
      toast("빈칸을 채워 주세요.");
    }
    return;
  }
  $$(".input, .textarea").forEach(el => el.classList.remove("is-error"));

  const post = {
    id: "mine-" + Date.now(),
    region, cat,
    title: `${place} 2인 체험단, 같이 가실 짝꿍 구해요`,
    place, date, time, menu,
    cond: cond || "같은 카테고리 체험 1회, 1개월 내",
    nick, mine: true, demo: false
  };
  store.posts.unshift(post);
  save(STORE.posts, store.posts);

  filterRegion = "전체"; filterCat = "all";
  renderFilterChips();
  $("#postForm").reset();
  $("#fRegion").value = ""; $("#fCat").value = "";
  initForm();
  goTab("home");
  toast("모집 글을 올렸어요! 피드 맨 위에서 확인하세요.");
});

["fPlace", "fDate", "fTime", "fMenu", "fNick"].forEach(id => {
  const el = $("#" + id);
  if (el) el.addEventListener("input", () => el.classList.remove("is-error"));
});

/* ---------- 안내 / 설치 ---------- */
const INSTALL_STEPS = {
  ios: [
    '사파리 하단 가운데 <code>공유</code> 버튼을 눌러요',
    '목록을 내려 <code>홈 화면에 추가</code>를 선택해요',
    '오른쪽 위 <code>추가</code>를 누르면 끝!'
  ],
  android: [
    '크롬 오른쪽 위 <code>⋮</code> 메뉴를 눌러요',
    '<code>앱 설치</code> 또는 <code>홈 화면에 추가</code>를 선택해요',
    '<code>설치</code>를 누르면 앱처럼 열려요'
  ]
};
function renderInstall(os) {
  $("#installSteps").innerHTML = INSTALL_STEPS[os].map((s, i) =>
    `<div class="istep"><span class="k">${i + 1}</span><p>${s}</p></div>`).join("");
  $$("#installTabs button").forEach(b => b.classList.toggle("is-on", b.dataset.os === os));
}
$("#installTabs").addEventListener("click", e => {
  const b = e.target.closest("button[data-os]");
  if (b) renderInstall(b.dataset.os);
});
renderInstall(/iphone|ipad|ipod/i.test(navigator.userAgent) ? "ios" : "android");

const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;

let deferredPrompt = null;
window.addEventListener("beforeinstallprompt", e => {
  e.preventDefault();
  deferredPrompt = e;
  $("#installBtn").hidden = false;
  $("#installCta").style.display = "block";
});
async function doInstall() {
  if (deferredPrompt) {
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    deferredPrompt = null;
    $("#installBtn").hidden = true;
    $("#installCta").style.display = "none";
    toast(outcome === "accepted" ? "설치 중이에요! 홈 화면에서 열어 보세요." : "언제든 안내 탭에서 다시 설치할 수 있어요.");
  } else {
    goTab("guide");
    toast(isStandalone() ? "이미 앱으로 열려 있어요." : "브라우저 메뉴에서 ‘홈 화면에 추가’를 눌러 주세요.");
  }
}
$("#installBtn").addEventListener("click", doInstall);
$("#installCta").addEventListener("click", doInstall);

/* iOS 사파리 설치 안내 배너 */
function showIosBanner() {
  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const isSafari = /safari/i.test(navigator.userAgent) && !/crios|fxios/i.test(navigator.userAgent);
  if (!isIos || !isSafari || isStandalone() || localStorage.getItem(STORE.dismissed)) return;
  const banner = document.createElement("div");
  banner.className = "ios-banner";
  banner.innerHTML = `
    <span class="ib-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3"/><path d="m7.5 7.5 4.5-4.5 4.5 4.5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg></span>
    <span class="ib-tx"><b>홈 화면에 추가하면 앱처럼 열려요</b><span>사파리 공유 → 홈 화면에 추가</span></span>
    <button type="button" id="iosBannerGo">방법 보기</button>
    <button type="button" id="iosBannerX" aria-label="닫기" style="background:none">✕</button>`;
  const home = $("#view-home");
  home.insertBefore(banner, home.firstChild);
  banner.querySelector("#iosBannerGo").addEventListener("click", () => { goTab("guide"); renderInstall("ios"); });
  banner.querySelector("#iosBannerX").addEventListener("click", () => {
    localStorage.setItem(STORE.dismissed, "1");
    banner.remove();
  });
}

$("#signupCard").addEventListener("click", () => window.open(SIGNUP_URL, "_blank", "noopener"));
$("#chatCard").addEventListener("click", openChat);
$("#bellBtn").addEventListener("click", () => toast("새 매칭 소식은 체험짝꿍 카카오톡 채널로 알려드려요."));
$("#ledgerHelp").addEventListener("click", () => {
  const el = $$("#view-ledger .rule-list")[0];
  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
});
$("#homeCreateBtn").addEventListener("click", () => goTab("create"));
$("#homeCreateBtn2").addEventListener("click", () => goTab("create"));

/* ---------- 스크롤 시 헤더 그림자 ---------- */
window.addEventListener("scroll", () => {
  $("#appbar").classList.toggle("is-scrolled", window.scrollY > 4);
}, { passive: true });

/* ---------- 시작 ---------- */
renderFilterChips();
renderFeed();
initForm();
showIosBanner();

const startTab = new URLSearchParams(location.search).get("tab");
if (startTab && ["home", "create", "ledger", "guide"].includes(startTab)) goTab(startTab);

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  });
}
