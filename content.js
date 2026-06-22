// content.js — runs on every page. Renders the avatar, loads the current mood
// for your pairing code, and subscribes to live changes from your partner.

(async function () {
  // Firefox/Zen expose promise-based `browser`; Chrome exposes `chrome`.
  const api = typeof browser !== "undefined" ? browser : chrome;
  const MOODS = ["happy", "calm", "sleepy", "love"];
  const cfg = window.SB_CONFIG;

  // Don't run if the extension isn't configured yet.
  if (!cfg || cfg.url.includes("YOUR-PROJECT")) {
    console.log("[MoodAvatar] Not configured — edit config.js with your Supabase keys.");
    return;
  }

  // --- pairing code (set in the popup, saved to chrome.storage.local) ---
  const { pairCode } = await api.storage.local.get("pairCode");
  if (!pairCode) {
    console.log("[MoodAvatar] No pairing code set yet — open the popup.");
    return;
  }

  // --- build the avatar DOM ---
  const root = document.createElement("div");
  root.id = "mood-avatar-root";
  root.innerHTML =
    '<div class="ma-avatar"><div class="ma-face">' +
    '<div class="ma-eye l"></div><div class="ma-eye r"></div>' +
    '<div class="ma-mouth"></div></div></div>';
  document.documentElement.appendChild(root);

  function applyMood(mood) {
    if (!MOODS.includes(mood)) mood = "calm";
    MOODS.forEach((m) => root.classList.remove("mood-" + m));
    root.classList.add("mood-" + mood);
  }
  applyMood("calm");

  // --- Supabase ---
  const client = supabase.createClient(cfg.url, cfg.anonKey);

  // 1) Read the current persisted mood so a freshly loaded page is correct.
  try {
    const { data } = await client
      .from("moods")
      .select("mood")
      .eq("pair_code", pairCode)
      .maybeSingle();
    if (data && data.mood) applyMood(data.mood);
  } catch (e) {
    console.warn("[MoodAvatar] Couldn't read current mood:", e);
  }

  // 2) Subscribe to live broadcasts for instant updates.
  client
    .channel("mood-" + pairCode)
    .on("broadcast", { event: "mood" }, ({ payload }) => applyMood(payload.mood))
    .subscribe((status) => {
      if (status === "SUBSCRIBED") console.log("[MoodAvatar] Live for", pairCode);
    });

  // React if the pairing code changes while the page is open.
  api.storage.onChanged.addListener((changes) => {
    if (changes.pairCode) location.reload();
  });
})();
