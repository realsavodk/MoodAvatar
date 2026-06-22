// popup.js — save the pairing code and send moods to your partner.

const api = typeof browser !== "undefined" ? browser : chrome;
const cfg = window.SB_CONFIG;
const codeInput = document.getElementById("code");
const statusEl = document.getElementById("status");
const moodButtons = [...document.querySelectorAll(".moods button")];

let client = null;
let pairCode = null;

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

  const { pairCode: saved } = await api.storage.local.get("pairCode");
  if (saved) {
    pairCode = saved;
    codeInput.value = saved;
    setStatus("Paired as " + saved + ".");
    setMoodsEnabled(true);
  } else {
    setStatus("Enter a code you both share, then Save.");
  }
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
    if (!pairCode || !client) return;
    const mood = btn.dataset.mood;
    setStatus("Sending " + mood + "...");
    try {
      // 1) Persist so a fresh page load shows the right mood.
      await client.from("moods").upsert(
        { pair_code: pairCode, mood, updated_at: new Date().toISOString() },
        { onConflict: "pair_code" }
      );
      // 2) Broadcast for an instant update on their open tabs.
      const ch = client.channel("mood-" + pairCode);
      await ch.subscribe();
      await ch.send({ type: "broadcast", event: "mood", payload: { mood } });
      setStatus("Sent " + mood + " \u2713");
    } catch (e) {
      console.error(e);
      setStatus("Send failed — check console.");
    }
  })
);

init();
