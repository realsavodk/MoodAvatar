// popup.js — save the pairing code and send moods to your partner.

const api = typeof browser !== "undefined" ? browser : chrome;
const cfg = window.SB_CONFIG;
const codeInput = document.getElementById("code");
const statusEl = document.getElementById("status");
const moodButtons = [...document.querySelectorAll(".moods button")];
const toggleHiddenBtn = document.getElementById("toggle-hidden");

let client = null;
let pairCode = null;
let userId = null;

function setStatus(msg) { statusEl.textContent = msg; }
function setMoodsEnabled(on) { moodButtons.forEach((b) => (b.disabled = !on)); }

function normalize(raw) {
  return raw.trim().toLowerCase().replace(/\s+/g, "-");
}

async function init() {
  if (!cfg || cfg.url.includes("YOUR-PROJECT")) {
    setStatus("Edit config.js with your Supabase keys first.");
    return;
  }
  client = supabase.createClient(cfg.url, cfg.anonKey);

  // Generate a permanent userId for this browser if one doesn't exist yet.
  const stored = await api.storage.local.get(["pairCode", "userId"]);
  if (!stored.userId) {
    stored.userId = crypto.randomUUID();
    await api.storage.local.set({ userId: stored.userId });
  }
  userId = stored.userId;

  if (stored.pairCode) {
    pairCode = stored.pairCode;
    codeInput.value = pairCode;
    setStatus("Paired as " + pairCode + ".");
    setMoodsEnabled(true);
  } else {
    setStatus("Enter a code you both share, then Save.");
  }

  const { avatarHidden } = await api.storage.local.get("avatarHidden");
  toggleHiddenBtn.textContent = avatarHidden ? "Show avatar" : "Hide avatar";
}

document.getElementById("save").addEventListener("click", async () => {
  const code = normalize(codeInput.value);
  if (!code) { setStatus("Enter a pairing code."); return; }
  pairCode = code;
  await api.storage.local.set({ pairCode: code });
  setStatus("Saved — paired as " + code + ".");
  setMoodsEnabled(true);
});

moodButtons.forEach((btn) =>
  btn.addEventListener("click", async () => {
    if (!pairCode || !client || !userId) return;
    const mood = btn.dataset.mood;
    setStatus("Sending " + mood + "...");
    try {
      // 1) Persist YOUR mood row so your partner sees it on fresh page loads.
      await client.from("moods").upsert(
        { pair_code: pairCode, user_id: userId, mood, updated_at: new Date().toISOString() },
        { onConflict: "pair_code, user_id" }
      );
      // 2) Broadcast instantly — include userId so your partner's content script
      //    knows this came from you (and their own script ignores it).
      const ch = client.channel("mood-" + pairCode);
      await ch.subscribe();
      await ch.send({ type: "broadcast", event: "mood", payload: { mood, userId } });
      setStatus("Sent " + mood + " ✓");
    } catch (e) {
      console.error(e);
      setStatus("Send failed — check console.");
    }
  })
);

// --- settings panel ---

document.getElementById("gear").addEventListener("click", () => {
  const s = document.getElementById("settings");
  s.style.display = s.style.display !== "block" ? "block" : "none";
});

toggleHiddenBtn.addEventListener("click", async () => {
  const { avatarHidden } = await api.storage.local.get("avatarHidden");
  const next = !avatarHidden;
  await api.storage.local.set({ avatarHidden: next });
  toggleHiddenBtn.textContent = next ? "Show avatar" : "Hide avatar";
});

document.querySelectorAll("[data-preset]").forEach((btn) => {
  btn.addEventListener("click", () => {
    api.storage.local.set({ avatarPreset: btn.dataset.preset });
  });
});

init();
