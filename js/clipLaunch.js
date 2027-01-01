// J.J.
// 핀로그를 열면 이 컴퓨터의 "핀로그 클립"도 켠다.
// 웹은 앱이 설치됐는지 알 수 없어서, 설정에서 켠 컴퓨터에서만 부른다 (설치 안 된 곳에서 오류 창이 뜨지 않게).
(() => {
  const KEY = "dt_clip_autostart", DONE = "dt_clip_started";
  const ua = navigator.userAgent;   // 아이패드는 맥으로 보이므로 터치로 가려낸다
  const computer = !window.Capacitor && (/Windows NT/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints < 2));
  const start = () => { sessionStorage.setItem(DONE, "1"); location.href = "pinlogclip://start"; };
  window.dtClip = {
    available: computer,
    get on() { return localStorage.getItem(KEY) === "1"; },
    set(v) { if (v) { localStorage.setItem(KEY, "1"); start(); } else localStorage.removeItem(KEY); },
  };
  // 창을 열 때 한 번만 (페이지를 옮길 때마다 부르지 않는다)
  if (computer && dtClip.on && !sessionStorage.getItem(DONE)) window.addEventListener("load", () => setTimeout(start, 600));
})();
// S.D.G.
