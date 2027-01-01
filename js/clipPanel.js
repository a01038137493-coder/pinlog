// J.J.
// 설정 › 클립보드: 기기가 켜져 있는지와 최근 복사한 것을 보여준다. 실제 동기화는 "핀로그 클립" 앱이 한다.
window.dtClipPanel = (user) => {
  const $ = (id) => document.getElementById(id);
  const STALE = 150000; // 앱이 1분마다 신호를 보낸다 → 두 번 넘게 놓치면 응답 없음
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const ago = (t) => {
    const d = Math.max(0, Date.now() - new Date(t).getTime()) / 1000;
    if (d < 60) return dtT("방금", "just now");
    if (d < 3600) return Math.floor(d / 60) + dtT("분 전", "m ago");
    if (d < 86400) return Math.floor(d / 3600) + dtT("시간 전", "h ago");
    return Math.floor(d / 86400) + dtT("일 전", "d ago");
  };
  const bucket = () => supabaseClient.storage.from("clips");
  const fetchFile = async (p) => { const { data, error } = await bucket().download(p); if (error) throw error; return data; };

  async function take(row) {
    if (row.kind === "image" && row.file_path) {
      // 사파리는 누른 순간에 써야 해서 내용을 약속으로 넘긴다
      await navigator.clipboard.write([new ClipboardItem({ "image/png": fetchFile(row.file_path) })]);
      return dtT("이미지를 복사했어요", "Image copied");
    }
    if (row.kind === "file" && row.file_path) {
      let list = null;
      try { list = JSON.parse(row.file_path); } catch (e) { /* 옛 형식: 경로 하나 */ }
      if (!Array.isArray(list)) list = [{ p: row.file_path, n: row.content }];
      for (const f of list.slice(0, 10)) {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([await fetchFile(f.p)], { type: "application/octet-stream" }));
        a.download = f.n || "clip.bin";
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      }
      return dtT("파일을 내려받았어요", "File downloaded");
    }
    await navigator.clipboard.writeText(row.content || "");
    return dtT("복사했어요", "Copied");
  }

  function paintDevices(list) {
    const isOn = (d) => d.enabled && Date.now() - new Date(d.last_seen).getTime() < STALE;
    const count = list.filter(isOn).length;
    const st = $("clip-state");
    st.textContent = count ? dtT(`켜짐 · ${count}대`, `On · ${count}`) : dtT("꺼짐", "Off");
    st.classList.toggle("is-on", count > 0);
    $("clip-devices").replaceChildren(...(list.length ? list.map((d) => {
      const on = isOn(d), phone = d.platform === "ios" || d.platform === "android";
      const li = el("li", "clipp__dev" + (on ? " is-on" : ""));
      li.append(el("b", "", d.name), el("span", "", on ? dtT("켜짐", "On") : !d.enabled ? dtT("꺼짐", "Off")
        : (phone ? dtT("앱 닫힘", "App closed") : dtT("응답 없음", "No response")) + " · " + ago(d.last_seen)));
      return li;
    }) : [el("li", "clipp__empty", dtT("아직 연결된 기기가 없어요. 핀로그 클립 앱에 로그인하면 여기에 나와요.", "No devices yet. Sign in to the Pinlog Clip app."))]));
  }

  function paintRecent(rows) {
    $("clip-recent").replaceChildren(...(rows.length ? rows.map((r) => {
      const li = el("li"), b = el("button", "clipp__item"), body = el("span", "clipp__body");
      b.type = "button";
      body.append(el("span", "clipp__t", r.kind === "image" ? dtT("이미지", "Image") : (r.content || "").trim().slice(0, 120)),
        el("span", "clipp__m", `${r.device} · ${ago(r.created_at)}`));
      b.append(body, el("span", "clipp__do", r.kind === "file" ? dtT("받기", "Download") : dtT("복사", "Copy")));
      b.addEventListener("click", async () => {
        b.disabled = true;
        try { showToast(await take(r), "success"); } catch (e) { showToast(dtT("가져오지 못했어요", "Couldn't get it"), "error"); }
        b.disabled = false;
      });
      li.append(b); return li;
    }) : [el("li", "clipp__empty", dtT("아직 복사한 것이 없어요.", "Nothing copied yet."))]));
  }

  async function load() {
    if (document.hidden) return;
    const [d, c] = await Promise.all([
      supabaseClient.from("clip_devices").select("name,platform,enabled,last_seen").eq("user_id", user.id).order("last_seen", { ascending: false }).limit(20),
      supabaseClient.from("clips").select("id,content,device,created_at,kind,file_path").eq("user_id", user.id).order("created_at", { ascending: false }).limit(8),
    ]);
    if (d.error || c.error) { $("clip-state").textContent = dtT("확인 못 함", "Unknown"); $("clip-state").classList.remove("is-on"); return; }
    paintDevices(d.data || []); paintRecent(c.data || []);
  }
  const safe = () => load().catch(() => {});
  safe();
  setInterval(safe, 20000);
  document.addEventListener("visibilitychange", safe);
};
// S.D.G.
