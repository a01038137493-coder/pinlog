/* ============================================================
 * 이지자비스 연결 (대표 전용, 26-12-09)
 *   - 이지에이전시 자비스의 "대표님 차례" 건을 홈에 '자비스' 섹션으로 보여 준다. 누르면 자비스 화면으로.
 *   - 섹션은 설정의 연결 칸에서 켜고 끈다(연결하면 기본 켜짐).
 *   - 읽기만 한다. 답·승인은 자비스 화면에서.
 *   - 토큰(eag_…)은 이 기기 localStorage 에만 둔다. 코드·서버(핀로그 DB)에는 없다.
 *   - 설정 화면 맨 아래 "핀로그 v…" 글자를 7번 누르면 연결 칸이 열린다(연결돼 있으면 늘 보임).
 * ============================================================ */
(function () {
  var KEY = "pl_jarvis_token";
  var SHOW = "pl_jarvis_home"; // "0" 이면 홈 섹션 끔
  var CACHE = "pl_jarvis_feed";
  var FEED_URL = "https://www.easyagency.co.kr/api/jarvis/feed";
  var PAGE_URL = "https://www.easyagency.co.kr/admin/jarvis";
  var FRESH_MS = 60 * 1000;
  var ROWS = 5;

  function token() { try { return localStorage.getItem(KEY) || ""; } catch (e) { return ""; } }
  function showOnHome() { try { return localStorage.getItem(SHOW) !== "0"; } catch (e) { return true; } }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function css() {
    if (document.getElementById("pl-jv-css")) return;
    var s = document.createElement("style");
    s.id = "pl-jv-css";
    s.textContent =
      ".pl-jv-sec{margin-bottom:14px}" +
      ".pl-jv-sec .gtodo__head{gap:8px}" +
      ".pl-jv-sec__open{flex:none;white-space:nowrap;display:flex;align-items:center;gap:2px;border:0;background:none;cursor:pointer;" +
      "font:inherit;font-size:13px;font-weight:700;color:#6b7684;padding:4px 0}" +
      ".pl-jv-sec__open svg{width:14px;height:14px}" +
      ".pl-jv-sec__sum{margin:0 2px 8px;font-size:13px;color:#6b7684;word-break:keep-all}" +
      ".pl-jv-sec__sum b{color:#f04438}" +
      ".pl-jv-sec__list{list-style:none;margin:0;padding:0}" +
      ".pl-jv-sec__list li+li{border-top:1px solid #f0f1f3}" +
      ".pl-jv-sec__row{display:flex;align-items:center;gap:8px;width:100%;min-width:0;border:0;background:none;cursor:pointer;" +
      "font:inherit;text-align:left;padding:11px 2px;color:inherit}" +
      ".pl-jv-sec__tag{flex:none;white-space:nowrap;font-size:11px;font-weight:800;padding:2px 7px;border-radius:6px;background:#f2f4f6;color:#4e5968}" +
      ".pl-jv-sec__tag.is-help{background:#fdecea;color:#f04438}" +
      ".pl-jv-sec__t{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14.5px}" +
      ".pl-jv-sec__t em{font-style:normal;color:#6b7684}" +
      ".pl-jv-sec__min{flex:none;white-space:nowrap;font-size:12px;color:#8b95a1}" +
      ".pl-jv-sec__more{margin:6px 2px 0;font-size:12.5px;color:#8b95a1}" +
      ".pl-jv-set{padding:16px}.pl-jv-set h3{margin:0 0 6px;font-size:15px}" +
      ".pl-jv-set p{margin:0 0 10px;font-size:12.5px;color:#6b7684;line-height:1.5}" +
      ".pl-jv-set input[type=password]{width:100%;box-sizing:border-box;font:inherit;font-size:14px;padding:10px 12px;border:1px solid #e5e8eb;border-radius:10px;margin-bottom:8px}" +
      ".pl-jv-set__row{display:flex;gap:8px}.pl-jv-set__row button{flex:1;font:inherit;font-size:14px;font-weight:700;padding:10px;border-radius:10px;border:0;cursor:pointer;white-space:nowrap}" +
      ".pl-jv-set__save{background:#191f28;color:#fff}.pl-jv-set__off{background:#f2f4f6;color:#191f28}" +
      ".pl-jv-set__show{display:flex;align-items:center;gap:8px;margin-top:12px;font-size:14px;font-weight:600;cursor:pointer}" +
      ".pl-jv-set__show input{width:18px;height:18px;margin:0;accent-color:#f04438}" +
      ".pl-jv-set__st{margin-top:10px;font-size:12.5px;color:#6b7684}";
    document.head.appendChild(s);
  }

  function readCache() {
    try {
      var c = JSON.parse(sessionStorage.getItem(CACHE) || "null");
      return c && Date.now() - c.at < FRESH_MS ? c.data : null;
    } catch (e) { return null; }
  }

  /* { ok, open, help, queued, items[] } 또는 { ok:false, message, status } */
  function fetchFeed(force) {
    var t = token();
    if (!t) return Promise.resolve(null);
    if (!force) { var c = readCache(); if (c) return Promise.resolve(c); }
    return fetch(FEED_URL, { headers: { Authorization: "Bearer " + t }, cache: "no-store" })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (!r.ok || !j.ok) {
            var msg = j.error === "permission_pending"
              ? "허락 대기 중 — 어드민 게이트웨이에서 허용"
              : r.status === 401 ? "토큰이 맞지 않아요" : (j.message || "불러오지 못했어요");
            return { ok: false, message: msg, status: r.status };
          }
          try { sessionStorage.setItem(CACHE, JSON.stringify({ at: Date.now(), data: j })); } catch (e) {}
          return j;
        });
      })
      .catch(function () { return { ok: false, message: "연결하지 못했어요(인터넷 확인)" }; });
  }

  function openJarvis() {
    var B = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Browser;
    if (B && B.open) B.open({ url: PAGE_URL });
    else window.open(PAGE_URL, "_blank", "noopener");
  }

  var KIND = { approval: "승인", decision: "결정", proposal: "제안", report: "보고", command: "지시" };
  var ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>';

  function render(sec, f) {
    var body = sec.querySelector(".pl-jv-sec__body");
    if (!f) { sec.remove(); return; }
    if (!f.ok) { body.innerHTML = '<p class="gtodo__empty">' + esc(f.message) + "</p>"; return; }
    if (!f.open) {
      body.innerHTML = '<p class="gtodo__empty">대표님 차례 없음' + (f.queued ? " · 자비스 처리 중 " + f.queued + "건" : "") + "</p>";
      return;
    }
    var rows = f.items.slice(0, ROWS).map(function (i) {
      var tag = i.help ? '<span class="pl-jv-sec__tag is-help">도와줘</span>'
        : '<span class="pl-jv-sec__tag">' + (KIND[i.kind] || "건") + "</span>";
      var who = i.client ? "<em>" + esc(i.client) + " · </em>" : "";
      var min = i.minutes ? '<span class="pl-jv-sec__min">약 ' + i.minutes + "분</span>" : "";
      return '<li><button type="button" class="pl-jv-sec__row">' + tag +
        '<span class="pl-jv-sec__t">' + who + esc(i.title) + "</span>" + min + "</button></li>";
    }).join("");
    body.innerHTML =
      '<p class="pl-jv-sec__sum">대표님 차례 <b>' + f.open + "건</b>" + (f.help ? " · 도와줘 " + f.help + "건" : "") +
      (f.queued ? " · 처리 중 " + f.queued + "건" : "") + "</p>" +
      '<ul class="pl-jv-sec__list">' + rows + "</ul>" +
      (f.open > ROWS ? '<p class="pl-jv-sec__more">외 ' + (f.open - ROWS) + "건</p>" : "");
    body.querySelectorAll(".pl-jv-sec__row").forEach(function (b) { b.addEventListener("click", openJarvis); });
  }

  /* 섹션 자리: 웹 일반 홈은 오른쪽 열 맨 위, 모바일 홈은 머리글 아래, 그 밖은 main 맨 위 */
  function place(sec) {
    var cols = document.querySelectorAll(".gtab-grid > .gtab-col");
    if (cols.length > 1) { cols[1].insertBefore(sec, cols[1].firstChild); return true; }
    var head = document.querySelector("main .mhead");
    if (head) { head.parentNode.insertBefore(sec, head.nextSibling); return true; }
    var main = document.querySelector("main");
    if (main) { main.insertBefore(sec, main.firstChild); return true; }
    return false;
  }

  /* 홈: 토큰이 있고 섹션이 켜져 있을 때만. 일반 사용자에게는 아무것도 보이지 않는다. */
  function mountHome() {
    if (!token() || !showOnHome()) return;
    css();
    var sec = document.createElement("section");
    sec.className = "card gtodo pl-jv-sec";
    sec.innerHTML =
      '<div class="gtodo__head"><span class="gtodo__title">자비스</span>' +
      '<button type="button" class="pl-jv-sec__open">열기' + ARROW + "</button></div>" +
      '<div class="pl-jv-sec__body"><p class="gtodo__empty">불러오는 중…</p></div>';
    sec.querySelector(".pl-jv-sec__open").addEventListener("click", openJarvis);
    if (!place(sec)) return;
    fetchFeed(false).then(function (f) { render(sec, f); });
    // 앱·탭으로 돌아올 때 다시 받는다(1분 안이면 저장해 둔 것)
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible") fetchFeed(false).then(function (f) { render(sec, f); });
    });
  }

  /* 설정: 버전 글자 7번 → 연결 칸 */
  function mountSettings() {
    var ver = document.querySelector(".settings-version");
    if (!ver) return;
    css();
    var box = document.createElement("section");
    box.className = "card pl-jv-set";
    box.hidden = !token();
    box.innerHTML =
      "<h3>이지자비스 연결</h3>" +
      "<p>이지에이전시 어드민 › API 게이트웨이에서 받은 프로젝트 토큰(eag_…)을 넣으면 홈에 '자비스' 섹션이 생기고 대표님 차례 건이 보입니다. 토큰은 이 기기에만 저장됩니다.</p>" +
      '<input type="password" autocomplete="off" placeholder="eag_…" />' +
      '<div class="pl-jv-set__row"><button type="button" class="pl-jv-set__save">저장하고 확인</button>' +
      '<button type="button" class="pl-jv-set__off">연결 끊기</button></div>' +
      '<label class="pl-jv-set__show"><input type="checkbox" /> 홈에 자비스 섹션 보이기</label>' +
      '<div class="pl-jv-set__st"></div>';
    ver.parentNode.insertBefore(box, ver);
    var input = box.querySelector("input[type=password]");
    var show = box.querySelector(".pl-jv-set__show input");
    var st = box.querySelector(".pl-jv-set__st");
    function check() {
      show.checked = showOnHome();
      show.disabled = !token();
      if (!token()) { st.textContent = "연결 안 됨"; return; }
      st.textContent = "확인 중…";
      fetchFeed(true).then(function (f) {
        st.textContent = !f ? "연결 안 됨" : !f.ok ? f.message : "연결됨 · 대표님 차례 " + f.open + "건";
      });
    }
    if (token()) input.value = token();
    check();
    box.querySelector(".pl-jv-set__save").addEventListener("click", function () {
      var v = input.value.trim();
      if (!/^eag_[A-Za-z0-9_-]{20,}$/.test(v)) { st.textContent = "eag_ 로 시작하는 토큰을 넣어 주세요"; return; }
      localStorage.setItem(KEY, v);
      check();
    });
    box.querySelector(".pl-jv-set__off").addEventListener("click", function () {
      localStorage.removeItem(KEY);
      sessionStorage.removeItem(CACHE);
      input.value = "";
      check();
    });
    show.addEventListener("change", function () {
      localStorage.setItem(SHOW, show.checked ? "1" : "0");
    });
    var taps = 0, last = 0;
    ver.addEventListener("click", function () {
      var now = Date.now();
      taps = now - last < 1500 ? taps + 1 : 1;
      last = now;
      if (taps >= 7) { box.hidden = false; taps = 0; box.scrollIntoView({ behavior: "smooth", block: "center" }); }
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    if (document.querySelector(".settings-version")) mountSettings();
    else mountHome();
  });
})();
