/* ============================================================
 * 이지자비스 연결 (대표 전용, 26-12-09)
 *   - 이지에이전시 자비스의 "대표님 차례" 건을 홈 맨 위 카드로 보여 준다. 누르면 자비스 화면으로.
 *   - 읽기만 한다. 답·승인은 자비스 화면에서.
 *   - 토큰(eag_…)은 이 기기 localStorage 에만 둔다. 코드·서버(핀로그 DB)에는 없다.
 *   - 설정 화면 맨 아래 "핀로그 v…" 글자를 7번 누르면 연결 칸이 열린다(연결돼 있으면 늘 보임).
 * ============================================================ */
(function () {
  var KEY = "pl_jarvis_token";
  var CACHE = "pl_jarvis_feed";
  var FEED_URL = "https://www.easyagency.co.kr/api/jarvis/feed";
  var PAGE_URL = "https://www.easyagency.co.kr/admin/jarvis";
  var FRESH_MS = 60 * 1000;

  function token() { try { return localStorage.getItem(KEY) || ""; } catch (e) { return ""; } }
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
      ".pl-jv{display:block;width:100%;text-align:left;border:0;cursor:pointer;font:inherit;color:inherit;" +
      "background:#191f28;color:#fff;border-radius:16px;padding:14px 16px;margin:0 0 14px}" +
      ".pl-jv__head{display:flex;align-items:center;gap:8px;font-weight:800;font-size:14px}" +
      ".pl-jv__dot{width:8px;height:8px;border-radius:50%;background:#22c55e;flex:none}" +
      ".pl-jv__dot.is-on{background:#f04438}.pl-jv__dot.is-err{background:#9ca3af}" +
      ".pl-jv__txt{flex:1;min-width:0;word-break:keep-all}.pl-jv__go{flex:none;white-space:nowrap;display:flex;align-items:center;gap:2px;font-weight:600;font-size:12px;opacity:.7}" +
      ".pl-jv__go svg{width:14px;height:14px}" +
      ".pl-jv__list{list-style:none;margin:10px 0 0;padding:0;display:grid;gap:6px}" +
      ".pl-jv__list li{font-size:13px;line-height:1.4;display:flex;gap:6px;min-width:0}" +
      ".pl-jv__list b{flex:none;font-size:11px;font-weight:700;padding:1px 6px;border-radius:6px;background:rgba(255,255,255,.14)}" +
      ".pl-jv__list b.is-help{background:#f04438}" +
      ".pl-jv__list span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
      ".pl-jv__more{margin-top:8px;font-size:12px;opacity:.6}" +
      ".pl-jv-set{padding:16px}.pl-jv-set h3{margin:0 0 6px;font-size:15px}" +
      ".pl-jv-set p{margin:0 0 10px;font-size:12.5px;color:#6b7684;line-height:1.5}" +
      ".pl-jv-set input{width:100%;box-sizing:border-box;font:inherit;font-size:14px;padding:10px 12px;border:1px solid #e5e8eb;border-radius:10px;margin-bottom:8px}" +
      ".pl-jv-set__row{display:flex;gap:8px}.pl-jv-set__row button{flex:1;font:inherit;font-size:14px;font-weight:700;padding:10px;border-radius:10px;border:0;cursor:pointer;white-space:nowrap}" +
      ".pl-jv-set__save{background:#191f28;color:#fff}.pl-jv-set__off{background:#f2f4f6;color:#191f28}" +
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

  function render(el, f) {
    if (!f) { el.remove(); return; }
    var head, dot, list = "";
    if (!f.ok) {
      dot = "is-err"; head = "자비스 · " + esc(f.message);
    } else if (!f.open) {
      dot = ""; head = "자비스 · 대표님 차례 없음" + (f.queued ? " · 처리 중 " + f.queued : "");
    } else {
      dot = "is-on";
      head = "자비스 · 대표님 차례 " + f.open + "건" + (f.help ? " (도와줘 " + f.help + ")" : "");
      list = '<ul class="pl-jv__list">' + f.items.slice(0, 3).map(function (i) {
        var tag = i.help ? '<b class="is-help">도와줘</b>' : "<b>" + (KIND[i.kind] || "건") + "</b>";
        var who = i.client ? esc(i.client) + " · " : "";
        return "<li>" + tag + "<span>" + who + esc(i.title) + "</span></li>";
      }).join("") + "</ul>" + (f.open > 3 ? '<div class="pl-jv__more">외 ' + (f.open - 3) + "건</div>" : "");
    }
    el.innerHTML = '<div class="pl-jv__head"><span class="pl-jv__dot ' + dot + '"></span><span class="pl-jv__txt">' + head +
      '</span><span class="pl-jv__go">열기' + ARROW + "</span></div>" + list;
  }

  /* 홈: main 맨 위에 카드. 토큰이 없으면 아무것도 하지 않는다(일반 사용자에게는 보이지 않음). */
  function mountHome() {
    if (!token()) return;
    var main = document.querySelector("main");
    if (!main) return;
    css();
    var el = document.createElement("button");
    el.type = "button";
    el.className = "pl-jv";
    el.innerHTML = '<div class="pl-jv__head"><span class="pl-jv__dot"></span>자비스 확인 중…</div>';
    el.addEventListener("click", openJarvis);
    main.insertBefore(el, main.firstChild);
    fetchFeed(false).then(function (f) { render(el, f); });
    // 앱으로 돌아올 때 다시 받는다
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible") fetchFeed(false).then(function (f) { render(el, f); });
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
      "<p>이지에이전시 어드민 › API 게이트웨이에서 받은 프로젝트 토큰(eag_…)을 넣으면 홈 맨 위에 자비스의 대표님 차례 건이 보입니다. 토큰은 이 기기에만 저장됩니다.</p>" +
      '<input type="password" autocomplete="off" placeholder="eag_…" />' +
      '<div class="pl-jv-set__row"><button type="button" class="pl-jv-set__save">저장하고 확인</button>' +
      '<button type="button" class="pl-jv-set__off">연결 끊기</button></div>' +
      '<div class="pl-jv-set__st"></div>';
    ver.parentNode.insertBefore(box, ver);
    var input = box.querySelector("input");
    var st = box.querySelector(".pl-jv-set__st");
    function check() {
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
