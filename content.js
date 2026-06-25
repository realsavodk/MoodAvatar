// content.js — runs on every page. Renders the avatar, loads the current mood
// for your pairing code, and subscribes to live changes from your partner.

// =============================================================================
// RENDERER — swap this section when the art changes.
// Returns { root, avatar, setMood(mood), blink() }.
// Nothing outside this function touches mood classes or DOM internals.
// =============================================================================
function createRenderer() {
  const MOODS = ["calling", "texting", "sleepy", "love"];
  let currentMood = "calm";
  const api = typeof browser !== "undefined" ? browser : chrome;

  const root = document.createElement("div");
  root.id = "mood-avatar-root";

  const avatar = document.createElement("div");
  avatar.className = "ma-avatar";

  // CSS blob — used for calm / sleepy / love
  const blobEl = document.createElement("div");
  blobEl.className = "ma-face";
  blobEl.innerHTML =
    '<div class="ma-eye l"></div><div class="ma-eye r"></div><div class="ma-mouth"></div>';

  // APNG — used for calling
  const apngEl = document.createElement("img");
  apngEl.className = "ma-apng";
  apngEl.src = api.runtime.getURL("apng-call.png");
  apngEl.style.setProperty("display", "none", "important");

  // APNG — used for texting
  const apngTextingEl = document.createElement("img");
  apngTextingEl.className = "ma-apng";
  apngTextingEl.src = api.runtime.getURL("apng-texting.png");
  apngTextingEl.style.setProperty("display", "none", "important");

  avatar.appendChild(blobEl);
  avatar.appendChild(apngEl);
  avatar.appendChild(apngTextingEl);
  root.appendChild(avatar);
  document.documentElement.appendChild(root);

  function setMood(mood) {
    if (!MOODS.includes(mood)) mood = "calm";
    currentMood = mood;
    if (mood === "calling") {
      blobEl.style.setProperty("display", "none", "important");
      apngEl.style.setProperty("display", "block", "important");
      apngTextingEl.style.setProperty("display", "none", "important");
    } else if (mood === "texting") {
      blobEl.style.setProperty("display", "none", "important");
      apngEl.style.setProperty("display", "none", "important");
      apngTextingEl.style.setProperty("display", "block", "important");
    } else {
      blobEl.style.setProperty("display", "block", "important");
      apngEl.style.setProperty("display", "none", "important");
      apngTextingEl.style.setProperty("display", "none", "important");
      MOODS.forEach((m) => root.classList.remove("mood-" + m));
      root.classList.add("mood-" + mood);
    }
  }

  function blink() {
    if (currentMood === "sleepy" || currentMood === "calling" || currentMood === "texting") return;
    root.classList.add("is-blinking");
    setTimeout(() => root.classList.remove("is-blinking"), 200);
  }

  setMood("calm");
  return { root, avatar, setMood, blink };
}
// =============================================================================

(async function () {
  const api = typeof browser !== "undefined" ? browser : chrome;
  const cfg = window.SB_CONFIG;

  if (!cfg || cfg.url.includes("YOUR-PROJECT")) {
    console.log("[MoodAvatar] Not configured — edit config.js with your Supabase keys.");
    return;
  }

  const { pairCode, userId } = await api.storage.local.get(["pairCode", "userId"]);
  if (!pairCode) {
    console.log("[MoodAvatar] No pairing code set yet — open the popup.");
    return;
  }
  // userId may not exist yet if the popup has never been opened. Generate a
  // fallback so the broadcast filter always has something to compare against.
  const myUserId = userId ?? crypto.randomUUID();

  const renderer = createRenderer();
  const { root, avatar } = renderer;

  // --- restore saved position and hidden state ---
  const { avatarPos, avatarHidden } = await api.storage.local.get(["avatarPos", "avatarHidden"]);
  const initX = avatarPos ? avatarPos.x : window.innerWidth / 2 - 50;
  const initY = avatarPos ? avatarPos.y : 8;
  avatar.style.setProperty("left", initX + "px", "important");
  avatar.style.setProperty("top",  initY + "px", "important");
  if (avatarHidden) root.style.setProperty("display", "none", "important");

  function applyPreset(preset) {
    const W = window.innerWidth, H = window.innerHeight, S = 100, P = 8;
    const map = {
      "top-left":     { x: P,         y: P },
      "top-center":   { x: W/2 - S/2, y: P },
      "top-right":    { x: W - S - P, y: P },
      "bottom-left":  { x: P,         y: H - S - P },
      "bottom-right": { x: W - S - P, y: H - S - P },
    };
    const pos = map[preset];
    if (!pos) return;
    avatar.style.setProperty("left", pos.x + "px", "important");
    avatar.style.setProperty("top",  pos.y + "px", "important");
    api.storage.local.set({ avatarPos: pos });
    api.storage.local.remove("avatarPreset");
  }

  // --- drag ---
  let dragging = false, offsetX = 0, offsetY = 0;

  avatar.addEventListener("mousedown", (e) => {
    dragging = true;
    offsetX = e.clientX - avatar.getBoundingClientRect().left;
    offsetY = e.clientY - avatar.getBoundingClientRect().top;
    avatar.style.setProperty("cursor", "grabbing", "important");
    e.preventDefault();
  });

  document.addEventListener("mousemove", (e) => {
    if (!dragging) return;
    const x = Math.max(0, Math.min(e.clientX - offsetX, window.innerWidth  - 100));
    const y = Math.max(0, Math.min(e.clientY - offsetY, window.innerHeight - 100));
    avatar.style.setProperty("left", x + "px", "important");
    avatar.style.setProperty("top",  y + "px", "important");
  });

  document.addEventListener("mouseup", async () => {
    if (!dragging) return;
    dragging = false;
    avatar.style.setProperty("cursor", "grab", "important");
    await api.storage.local.set({ avatarPos: {
      x: parseFloat(avatar.style.left),
      y: parseFloat(avatar.style.top),
    }});
  });

  // Blink every 30s — change 3000 back to 30000 after testing.
  setInterval(() => renderer.blink(), 30000);

  renderer.setMood("calm");

  // --- Supabase ---
  const client = supabase.createClient(cfg.url, cfg.anonKey);

  try {
    const { data } = await client
      .from("moods")
      .select("mood")
      .eq("pair_code", pairCode)
      .neq("user_id", myUserId)   // read partner's row, not your own
      .maybeSingle();
    if (data && data.mood) renderer.setMood(data.mood);
  } catch (e) {
    console.warn("[MoodAvatar] Couldn't read current mood:", e);
  }

  client
    .channel("mood-" + pairCode)
    .on("broadcast", { event: "mood" }, ({ payload }) => {
      if (payload.userId === myUserId) return; // ignore your own broadcasts
      renderer.setMood(payload.mood);
    })
    .subscribe((status) => {
      if (status === "SUBSCRIBED") console.log("[MoodAvatar] Live for", pairCode);
      else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT")
        console.warn("[MoodAvatar] Realtime connection failed:", status);
    });

  api.storage.onChanged.addListener((changes) => {
    if (changes.pairCode) location.reload();
    if (changes.avatarHidden)
      root.style.setProperty("display", changes.avatarHidden.newValue ? "none" : "block", "important");
    if (changes.avatarPreset?.newValue) applyPreset(changes.avatarPreset.newValue);
  });
})();
