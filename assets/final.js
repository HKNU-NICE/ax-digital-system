/* ==================================================================
   최종 프로젝트 제출 · 자동 채점 (final.html)
   - 미리 채점 : action "frun"   → jobId → status 폴링
   - 최종 제출 : action "fsubmit" → 파일 저장 + 같은 코드로 채점 → jobId 폴링
   서버 쪽은 Apps Script Final.gs, 채점은 runner 의 final-grade.yml
================================================================== */
import { CONFIG } from "../config.js";
import { fileToBase64, runStatus } from "./lab.js";

const $ = (id) => document.getElementById(id);
const N_TEAMS = 30, N_MEM = 4;
const LS = "ax-final-team";

/* ---------- 화면 만들기 ---------- */
$("team").innerHTML = `<option value="">선택</option>` +
  Array.from({ length: N_TEAMS }, (_, i) => `<option value="${i + 1}">${i + 1}조</option>`).join("");
$("members").innerHTML = Array.from({ length: N_MEM }, (_, i) =>
  `<div class="mem"><input type="text" inputmode="numeric" placeholder="학번 ${i + 1}" id="sid${i}">
   <input type="text" placeholder="이름" id="nm${i}"></div>`).join("");

if (CONFIG.FINAL_DEADLINE) {
  const d = new Date(CONFIG.FINAL_DEADLINE);
  if (!isNaN(d)) $("deadline").innerHTML = `<b>마감 ${d.toLocaleString("ko-KR")}</b> — 사이트 제출만 인정, 지각 제출 불가`;
}

/* 팀 정보는 이 브라우저에만 기억 (편의) */
try {
  const s = JSON.parse(localStorage.getItem(LS) || "null");
  if (s) {
    $("team").value = s.team || "";
    (s.members || []).forEach((m, i) => { if ($("sid" + i)) { $("sid" + i).value = m.sid; $("nm" + i).value = m.name; } });
    if (s.method) { const r = document.querySelector(`input[name=method][value="${s.method}"]`); if (r) r.checked = true; }
  }
} catch (_) {}
function remember() {
  try { localStorage.setItem(LS, JSON.stringify({ team: $("team").value, members: members(), method: method() })); } catch (_) {}
}

/* ---------- 입력 읽기 ---------- */
const code = { ctrl: "", top: "" };
function readText(file) { return new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = no; r.readAsText(file, "utf-8"); }); }

$("f-ctrl").addEventListener("change", async (e) => {
  const f = e.target.files[0]; if (!f) return;
  code.ctrl = await readText(f);
  $("n-ctrl").textContent = `${f.name} · ${code.ctrl.length} 글자` + (/entity\s+alu_ctrl\s+is/i.test(code.ctrl) ? "" : "  ⚠ entity alu_ctrl 이 안 보입니다");
});
$("f-top").addEventListener("change", async (e) => {
  const f = e.target.files[0]; if (!f) return;
  code.top = await readText(f);
  $("n-top").textContent = `${f.name} · ${code.top.length} 글자` + (/entity\s+alu_top\s+is/i.test(code.top) ? "" : "  ⚠ entity alu_top 이 안 보입니다");
  const m = code.top.match(/DEB_T\s*:\s*positive\s*:=\s*([\d_]+)/i);
  $("w-top").textContent = (m && m[1].replace(/_/g, "") !== "500000")
    ? `DEB_T 기본값이 ${m[1]} 입니다. 보드용은 500_000 이어야 합니다 (VWF 할 때만 4).` : "";
});
$("f-rep").addEventListener("change", (e) => { const f = e.target.files[0]; $("n-rep").textContent = f ? `${f.name} · ${(f.size / 1e6).toFixed(1)} MB` : ""; });
$("f-etc").addEventListener("change", (e) => { $("n-etc").textContent = Array.from(e.target.files).map((f) => f.name).join(", "); });

function members() {
  const out = [];
  for (let i = 0; i < N_MEM; i++) {
    const sid = $("sid" + i).value.trim(), name = $("nm" + i).value.trim();
    if (sid || name) out.push({ sid, name });
  }
  return out;
}
function method() { const r = document.querySelector("input[name=method]:checked"); return r ? r.value : ""; }

function say(id, kind, msg) { const s = $(id); s.className = `status show ${kind}`; s.textContent = msg; }

/* ---------- 결과 그리기 ---------- */
function showScore(dlId, r) {
  const f = r.final || {};
  const b1 = f.ctrl ? 5 : 0, b2 = Math.min(10, (f.tpass || 0) + (f.tall ? 2 : 0));
  const st = { pass: "모두 통과", fail: "일부 실패", compile_error: "compile 오류", synth_error: "합성 불가" }[r.status] || r.status;
  $(dlId).innerHTML = [
    ["결과", st], ["FSM (tb_alu_ctrl)", f.ctrl ? "PASS" : "FAIL"],
    ["공개 t0~t7", `${f.tpass || 0} / 8`], ["비공개 검사", `${f.hpass || 0} / 8`],
    ["자동 B-1 (FSM)", `${b1} / 5`], ["자동 B-2 (TOP)", `${b2} / 10`],
  ].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");
}

async function poll(jobId, statusId, onDone) {
  const t0 = Date.now();
  for (;;) {
    await new Promise((r) => setTimeout(r, 4000));
    const el = Math.round((Date.now() - t0) / 1000);
    say(statusId, "info", `채점 중… ${el}초 (GitHub Actions 에서 GHDL 이 돌고 있습니다)`);
    const st = await runStatus(CONFIG.ENDPOINT, CONFIG.SECRET, jobId);
    if (st.ok && st.status && st.status !== "queued" && st.status !== "unknown") return onDone(st);
    if (el > 300) return say(statusId, "err", "시간이 초과되었습니다. 제출은 저장되었으니 결과는 교수 시트에 남습니다.");
  }
}

async function post(body) {
  try {
    const r = await fetch(CONFIG.ENDPOINT, { method: "POST", redirect: "follow",
      headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body) });
    const t = await r.text();
    try { return JSON.parse(t); } catch (_) { return { ok: false, error: t.slice(0, 200) }; }
  } catch (e) { return { ok: false, error: String(e) }; }
}

function basicCheck(statusId) {
  if (!CONFIG.ENDPOINT) { say(statusId, "err", "config.js 의 ENDPOINT 가 비어 있습니다."); return false; }
  if (!$("team").value) { say(statusId, "err", "조를 고르세요."); return false; }
  if (!code.ctrl || !code.top) { say(statusId, "err", "alu_ctrl.vhd 와 alu_top.vhd 를 모두 넣으세요."); return false; }
  return true;
}

/* ---------- 미리 채점 ---------- */
$("b-run").addEventListener("click", async () => {
  if (!basicCheck("s-run")) return;
  remember();
  const b = $("b-run"); b.disabled = true; $("sc-run").innerHTML = ""; $("log-run").hidden = true;
  say("s-run", "info", "채점을 요청하는 중…");
  const r = await post({ action: "frun", secret: CONFIG.SECRET, team: $("team").value, ctrl: code.ctrl, top: code.top });
  if (!r.ok) { say("s-run", "err", r.error || "요청 실패"); b.disabled = false; return; }
  await poll(r.jobId, "s-run", (st) => {
    say("s-run", st.status === "pass" ? "ok" : "err",
        st.status === "pass" ? "모두 통과했습니다. 보고서를 준비해 최종 제출하세요." : "통과하지 못한 검사가 있습니다. 아래 로그를 보세요.");
    showScore("sc-run", st);
    $("log-run").textContent = st.log || ""; $("log-run").hidden = false;
  });
  b.disabled = false;
});

/* ---------- 최종 제출 ---------- */
$("b-sub").addEventListener("click", async () => {
  if (!basicCheck("s-sub")) return;
  const mem = members();
  if (!mem.length || mem.some((m) => !/^\d{6,10}$/.test(m.sid) || !m.name)) return say("s-sub", "err", "팀원 학번(숫자) · 이름을 확인하세요.");
  if (!method()) return say("s-sub", "err", "검증 방법(① ModelSim / ② VWF)을 고르세요.");
  const rep = $("f-rep").files[0];
  if (!rep) return say("s-sub", "err", "최종 보고서 PDF 를 넣으세요.");
  if (rep.size > 15e6) return say("s-sub", "err", "보고서 PDF 는 15 MB 이하로 줄여 주세요.");
  if (!$("agree").checked) return say("s-sub", "err", "확인 문장에 체크하세요.");
  remember();

  const b = $("b-sub"); b.disabled = true;
  say("s-sub", "info", "파일을 올리는 중…");
  const files = [];
  for (const f of Array.from($("f-etc").files).slice(0, 8)) {
    if (f.size > 5e6) continue;
    files.push({ name: f.name, mime: f.type || "application/octet-stream", b64: await fileToBase64(f) });
  }
  const r = await post({
    action: "fsubmit", secret: CONFIG.SECRET, team: $("team").value, members: mem, method: method(),
    video: $("video").value.trim(), ctrl: code.ctrl, top: code.top,
    report: { name: rep.name, b64: await fileToBase64(rep) }, files,
  });
  if (!r.ok) { say("s-sub", "err", r.error || "제출 실패"); b.disabled = false; return; }
  if (!r.jobId) { say("s-sub", "ok", "제출은 저장되었습니다. 자동 채점은 교수가 다시 돌립니다."); b.disabled = false; return; }
  await poll(r.jobId, "s-sub", (st) => {
    say("s-sub", "ok", `제출 완료 (${$("team").value}조). 자동 채점 결과가 교수 시트에 기록되었습니다.`);
    showScore("sc-sub", st);
  });
  b.disabled = false;
});
