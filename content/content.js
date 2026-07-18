(function () {
  const blockingAttribute = "data-rainwall-blocking";
  const blockerId = "rainwall-root";
  const sessionId = "rainwall-session-root";
  const sensations = ["tightness", "pressure", "heaviness", "tingling", "warmth", "cold", "fluttering", "pulsing", "restlessness", "numbness"];
  const MIN_NOTE_LENGTH = 20;
  const developmentFeaturesEnabled = chrome.runtime.getManifest().version_name === "development";
  const encouragements = [
    "Well done! 😉",
    "I’m proud of you! 😄",
    "You chose yourself today. 🌿",
    "That was a thoughtful pause. ✨",
    "A small win still counts. 🌟"
  ];
  const bodyOptions = ["head", "face", "jaw", "eyes", "throat", "shoulders", "chest", "stomach", "back", "hands", "legs", "pelvis"];
  const emotions = {
    anxious: ["worried", "tense", "overwhelmed", "stressed", "panicky"],
    sad: ["lonely", "empty", "disappointed", "hopeless", "hurt"],
    angry: ["frustrated", "irritated", "resentful", "impatient"],
    ashamed: ["guilty", "embarrassed", "inadequate", "regretful"],
    bored: ["restless", "tired", "understimulated", "numb", "antsy"],
    content: ["calm", "excited", "curious", "relieved", "satisfied"]
  };
  let blockerShadow = null;
  let sessionShadow = null;
  let countdownTimer = null;
  let breathTimer = null;
  let overlayState = null;
  let spaHooksInstalled = false;
  let lastUrl = location.href;
  let checkQueued = false;
  let titleObserver = null;
  let timerPosition = "top-right";
  let lastAccessResponse = null;
  let titleWriting = false;
  let lastRewrittenTitle = null;
  let sessionStartPending = false;
  let ignoredSessionStartId = null;

  function revealPage() { document.documentElement.removeAttribute(blockingAttribute); }
  function hidePage() { document.documentElement.setAttribute(blockingAttribute, "true"); }
  function waitForBody() {
    if (document.body) return Promise.resolve(document.body);
    return new Promise((resolve) => {
      const observer = new MutationObserver(() => {
        if (document.body) { observer.disconnect(); resolve(document.body); }
      });
      observer.observe(document.documentElement, { childList: true });
    });
  }
  function clearBlocker() {
    document.getElementById(blockerId)?.remove();
    blockerShadow = null;
    if (breathTimer) window.clearInterval(breathTimer);
    breathTimer = null;
    overlayState = null;
  }
  function clearSessionIndicator() {
    document.getElementById(sessionId)?.remove();
    sessionShadow = null;
    if (countdownTimer) window.clearInterval(countdownTimer);
    countdownTimer = null;
  }
  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  function button(label, className, handler) {
    const node = element("button", label, className);
    node.type = "button";
    node.addEventListener("click", handler);
    return node;
  }
  function textArea(value, placeholder, onInput) {
    const node = document.createElement("textarea");
    node.value = value ?? "";
    node.placeholder = placeholder;
    node.addEventListener("input", () => onInput(node.value));
    return node;
  }
  function inputField(value, placeholder, onInput) {
    const node = document.createElement("input");
    node.value = value ?? "";
    node.placeholder = placeholder;
    node.addEventListener("input", () => onInput(node.value));
    return node;
  }
  function showError(message) { overlayState.error = message; renderOverlay(); }
  function clearError() { overlayState.error = null; }
  function formatRemaining(endsAt) {
    const seconds = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  }

  function blockerStyles() {
    return `
      :host { all: initial; } * { box-sizing: border-box; } button, textarea, input { font: inherit; }
      .screen { min-height:100%; overflow:auto; padding:40px 24px; background:#1f2858; color:#2e315a; font-family:ui-rounded,"Segoe UI",system-ui,sans-serif; }
      .screen.softblock { display:grid; min-height:100%; place-items:center; background:rgb(15 20 52 / .82); backdrop-filter:blur(20px); }
      .softblock-card { width:min(620px,100%); } .softblock-note { max-width:100%; margin:18px 0; padding:14px 16px; overflow:hidden; overflow-wrap:anywhere; border-radius:12px; background:#f5f0e7; color:#4f526f; line-height:1.5; word-break:break-word; } .softblock-note strong { display:block; margin-bottom:4px; color:#343766; }
      .softblock-card textarea { min-height:110px; } .softblock-actions { align-items:center; } .tab-list { display:grid; max-height:220px; gap:8px; margin:16px 0; padding:0; overflow:auto; list-style:none; } .tab-item { padding:10px 12px; border:1px solid #ddd3c5; border-radius:10px; background:#f9f5ed; } .tab-title { display:block; overflow:hidden; color:#343766; font-weight:750; text-overflow:ellipsis; white-space:nowrap; } .tab-url { display:block; overflow:hidden; margin-top:3px; color:#777168; font-size:11px; text-overflow:ellipsis; white-space:nowrap; }
      .card { position:relative; width:min(820px,100%); margin:0 auto; padding:42px 36px 36px; border:0; border-radius:24px; background:#fffdf8; box-shadow:0 22px 65px rgb(10 15 45 / .22); }
      h1 { margin:0 0 12px; font-family:"Segoe UI",Inter,system-ui,sans-serif; font-size:clamp(28px,4vw,42px); font-weight:600; line-height:1.08; letter-spacing:-.035em; } h2 { margin:26px 0 12px; font-size:18px; } p,.muted { color:#67675f; line-height:1.6; } textarea,input { width:100%; border:1px solid #ddd1bd; border-radius:12px; background:#fffdf8; color:#2e315a; padding:14px; } textarea { min-height:132px; resize:vertical; }
      .actions { display:flex; flex-wrap:wrap; gap:14px; justify-content:space-between; margin-top:24px; } .stack { display:grid; gap:12px; } button { border:1px solid transparent; border-radius:12px; padding:13px 18px; cursor:pointer; background:#343766; color:#fffdf8; font-weight:750; line-height:1.2; } button.secondary { background:#fffdf8; border-color:#d5ccbd; color:#343766; } button.danger { background:#c76a55; color:#fffdf8; } button.productive { background:#72866f; color:#fffdf8; } button.selected { outline:3px solid #ad98df; outline-offset:1px; } button:disabled { opacity:.48; cursor:not-allowed; }
      .choice-grid,.two-col { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:18px; } .option-grid { display:flex; flex-wrap:wrap; gap:10px; } .option-grid button { display:inline-flex; align-items:center; gap:8px; background:#f7f2e9; border-color:#ddd3c5; color:#454969; padding:10px 12px; } .option-grid button.selected { background:#727f6d; border-color:#727f6d; color:#fffdf8; } .sensation-grid { display:grid; grid-template-columns:repeat(4,82px); justify-content:start; gap:7px; } .sensation-grid button { min-height:62px; padding:6px 3px; flex-direction:column; justify-content:center; align-items:center; text-align:center; font-size:11px; } .sensation-label { display:block; width:100%; } .sensation-grid .sensation-icon { width:19px; height:19px; } .error { color:#b6463b; margin-top:14px; } .label { display:block; margin:18px 0 8px; font-weight:750; } .step { display:inline-block; color:#72866f; font-size:12px; font-weight:800; letter-spacing:.1em; text-transform:uppercase; } .back-row { display:flex; align-items:center; min-height:34px; margin:0 0 18px; } .back-arrow,.sub-back { display:grid; place-items:center; width:34px; height:34px; padding:0; border:1px solid #d9cdbb; border-radius:50%; background:#fffdf8; color:#343766; } .sub-heading { display:flex; align-items:center; gap:10px; margin:26px 0 12px; } .sub-heading h2 { margin:0; } .sub-back { flex:none; width:30px; height:30px; } .back-icon { width:18px; height:18px; fill:none; stroke:currentColor; stroke-width:1.8; stroke-linecap:round; stroke-linejoin:round; } .sensation-icon { width:24px; height:24px; flex:none; stroke:currentColor; fill:none; stroke-width:1.8; stroke-linecap:round; stroke-linejoin:round; } .recognize-card { will-change:height; } .duration-slider { --slider-color:#72866f; display:grid; gap:12px; padding:12px 0; } .duration-slider.danger-slider { --slider-color:#c76a55; } .duration-value { color:var(--slider-color); font-size:24px; font-weight:800; text-align:center; } .slider-track { position:relative; height:42px; } .duration-slider input { position:absolute; z-index:1; top:8px; width:100%; height:6px; margin:0; padding:0; border:0; border-radius:999px; appearance:none; -webkit-appearance:none; background:linear-gradient(to right,var(--slider-color) 0 var(--slider-progress),#d8d0c4 var(--slider-progress) 100%); cursor:pointer; } .duration-slider input::-webkit-slider-thumb { width:1px; height:1px; border:0; border-radius:50%; appearance:none; -webkit-appearance:none; background:transparent; } .duration-ticks { position:absolute; z-index:2; inset:0; pointer-events:none; } .duration-tick { position:absolute; top:5px; display:grid; justify-items:center; padding:0; border:0; background:transparent; color:#8a847b; font-size:10px; line-height:1.1; pointer-events:auto; transform:translateX(-50%); white-space:nowrap; } .duration-tick::before { content:""; width:12px; height:12px; margin-bottom:8px; border:3px solid #fffdf8; border-radius:50%; background:#d8d0c4; box-shadow:0 0 0 1px #c9c0b3; transition:transform .14s ease,box-shadow .14s ease; } .duration-tick.minor { top:7.5px; } .duration-tick.minor::before { width:7px; height:7px; margin-bottom:10.5px; border-width:2px; } .duration-tick.filled::before { background:var(--slider-color); box-shadow:0 0 0 1px var(--slider-color); } .duration-tick.active { color:var(--slider-color); font-weight:800; } .duration-tick.active::before { transform:scale(1.32); background:var(--slider-color); box-shadow:0 0 0 1px var(--slider-color),0 2px 5px rgb(0 0 0 / .16); } .duration-tick.minor.active::before { transform:scale(1); } .test-duration { justify-self:center; padding:7px 10px; border:1px dashed #c8bfae; border-radius:999px; background:#fffdf8; color:#67675f; font-size:12px; } .advanced { margin-top:18px; } .advanced summary { cursor:pointer; font-weight:750; } .advanced .stack { margin-top:8px; } .advanced .label { margin:8px 0 2px; } .breath-sequence { display:flex; align-items:stretch; justify-content:center; gap:8px; margin:8px 0 8px; color:#536b58; } .breath-cue { display:grid; width:132px; gap:4px; padding:10px; border:1px solid #ddd3c5; border-radius:10px; background:#f9f5ed; font-size:11px; line-height:1.3; } .breath-cue strong { font-size:12px; } .breath-sequence b { align-self:center; color:#9a958a; font-size:16px; } .breath-stage { display:grid; justify-items:center; gap:34px; margin:70px 0 78px; } .breath-time { color:#343766; font-size:28px; font-weight:800; font-variant-numeric:tabular-nums; } .breath-orb { --progress:0%; --angle:0deg; --scale:.8; --breath-color:#72866f; position:relative; width:210px; height:210px; display:grid; place-items:center; border-radius:50%; background:#f1ede5; color:var(--breath-color); transform:scale(var(--scale)); transition:transform .18s cubic-bezier(.4,0,.2,1),background .18s ease,color .18s ease; } .breath-orb::before { content:""; position:absolute; inset:-10px; border-radius:50%; background:conic-gradient(var(--breath-color) var(--progress),#dfe4d9 0); -webkit-mask:radial-gradient(farthest-side,#0000 calc(100% - 6px),#000 calc(100% - 5px)); mask:radial-gradient(farthest-side,#0000 calc(100% - 6px),#000 calc(100% - 5px)); } .breath-orb::after { content:""; position:absolute; z-index:2; top:50%; left:50%; width:12px; height:12px; margin:-6px; border:2px solid #fffdf8; border-radius:50%; background:var(--breath-color); box-shadow:0 1px 5px rgb(0 0 0 / .18); transform:rotate(var(--angle)) translateY(-114px); } .breath-marker { position:absolute; z-index:2; top:50%; left:50%; width:9px; height:9px; margin:-4.5px; border:2px solid #fffdf8; border-radius:50%; background:#72866f; box-shadow:0 0 0 1px #72866f; transform:rotate(var(--marker-angle)) translateY(-114px); } .breath-marker.short { background:#a87962; box-shadow:0 0 0 1px #a87962; } .breath-marker.exhale { background:#5f7e91; box-shadow:0 0 0 1px #5f7e91; } .breath-phase { position:relative; z-index:1; max-width:110px; font-size:22px; font-weight:800; line-height:1.05; text-align:center; white-space:pre-line; } .breath-help { max-width:320px; color:#777168; text-align:center; } .count { color:#7b766d; font-size:12px; text-align:right; margin-top:6px; } .rain-rail { display:flex; align-items:center; gap:0; margin:0 0 28px; } .rain-rail button { position:relative; flex:1; padding:0 4px; border:0; border-radius:0; background:transparent; color:#8b857c; font-size:12px; } .rain-rail button::before { content:""; display:block; height:2px; background:#d8cdbd; position:absolute; top:13px; left:0; right:0; z-index:0; } .rain-rail button:first-child::before { left:50%; } .rain-rail button:last-child::before { right:50%; } .rain-rail .dot { position:relative; z-index:1; display:grid; width:28px; height:28px; margin:0 auto 6px; place-items:center; border:1px solid #cfc3b2; border-radius:50%; background:#fffdf8; } .rain-rail .rail-initial { color:#343766; } .rain-rail button.current .rail-label { color:#8b857c; } .rain-rail button.current .rail-initial { color:#343766; } .rain-rail button.current { color:#8b857c; font-weight:800; } .rain-rail button.current .dot { background:#343766; border-color:#343766; color:#fffdf8; } .actions.centered { justify-content:center; } .card.celebration { min-height:300px; display:grid; align-content:center; text-align:center; background:transparent; color:#fffdf8; box-shadow:none; } .celebration h1 { font-size:30px; } .celebration p { color:#dfe8f2; } @keyframes fade-title { from{opacity:0} to{opacity:1} } @keyframes fade-up { from{opacity:0;transform:translateY(4px)} to{opacity:1} } .transition-title { animation:fade-title .18s ease-out; } .transition-items { animation:fade-up .2s ease-out; } @media (max-width:560px){.choice-grid,.two-col{grid-template-columns:1fr}.card{padding:50px 20px 26px}.screen{padding:16px}.rain-rail button{font-size:10px}.sensation-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.breath-sequence{flex-direction:column}.breath-cue{width:auto}.breath-sequence b{display:none}}
      /* A custom rail gives every tick one shared, exact centerline. */
      .duration-slider { --slider-progress:0%; } .slider-track::before,.slider-track::after { content:""; position:absolute; top:12px; height:4px; border-radius:999px; } .slider-track::before { z-index:0; width:100%; background:#d8d0c4; } .slider-track::after { z-index:1; width:var(--slider-progress); background:var(--slider-color); } .duration-slider input { z-index:2; top:0; height:28px; background:transparent; } .duration-ticks { z-index:3; } .duration-tick { top:8px; } .duration-tick.minor { top:10.5px; } .duration-tick.minor::before { margin-bottom:10.5px; }
      .breath-sequence { position:relative; display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); width:min(600px,100%); justify-self:center; gap:8px; margin:22px auto 12px; color:#343766; }
      .breath-sequence::before { content:""; position:absolute; top:50%; left:-8px; right:-8px; height:2px; background:#80917b; transform:translateY(-50%); }
      .breath-cue { --cue-color:#72866f; position:relative; z-index:1; display:grid; grid-template-columns:42px minmax(0,1fr); width:auto; min-height:76px; align-items:center; gap:9px; padding:15px 11px 11px; border:1px solid #ddd3c5; border-radius:38px; background:#fffdf8; font-size:10px; line-height:1.3; }
      .breath-cue.top-up { --cue-color:#ce7659; } .breath-cue.exhale { --cue-color:#6f88ad; }
      .breath-cue-number { position:absolute; top:-12px; left:50%; display:grid; width:24px; height:24px; place-items:center; border-radius:50%; background:var(--cue-color); color:#fffdf8; font-size:11px; font-weight:750; transform:translateX(-50%); }
      .breath-cue-glyph { position:relative; width:39px; height:39px; border:2px solid var(--cue-color); border-radius:50%; }
      .breath-cue-glyph::after { content:""; position:absolute; bottom:0; left:3px; width:8px; height:8px; border:2px solid #fffdf8; border-radius:50%; background:var(--cue-color); }
      .breath-cue.top-up .breath-cue-glyph { border-style:dashed; }
      .breath-cue.top-up .breath-cue-glyph::after { top:-5px; right:7px; bottom:auto; left:auto; }
      .breath-cue.exhale .breath-cue-glyph::before { content:"›"; position:absolute; top:5px; right:-4px; color:var(--cue-color); font-size:22px; line-height:1; transform:rotate(42deg); }
      .breath-cue-copy { display:grid; gap:3px; min-width:0; } .breath-cue strong { color:#343766; font-size:12px; } .breath-cue-copy span { color:#777168; }
      @media (max-width:680px) { .breath-sequence { grid-template-columns:1fr; gap:20px; } .breath-sequence::before { top:-8px; bottom:-8px; left:50%; right:auto; width:2px; height:auto; transform:translateX(-50%); } .breath-cue { width:100%; min-height:82px; border-radius:20px; } }
    `;
  }

  async function mountBlocker(response) {
    const body = await waitForBody();
    if (
      response?.decision !== "softblock" &&
      !document.documentElement.hasAttribute(blockingAttribute)
    ) return;
    let host = document.getElementById(blockerId);
    if (!host) {
      host = document.createElement("div"); host.id = blockerId; host.tabIndex = -1;
      host.setAttribute("role", "dialog"); host.setAttribute("aria-modal", "true");
      body.append(host); blockerShadow = host.attachShadow({ mode: "closed" });
      ["keydown", "keypress", "keyup"].forEach((type) => {
        blockerShadow.addEventListener(type, (event) => event.stopPropagation());
      });
    }
    if (!blockerShadow) return;
    if (!overlayState || overlayState.url !== location.href || (response.decision === "softblock" && overlayState.stage !== "productive-expired")) {
      overlayState = { url: location.href, response, stage: response.decision === "softblock" ? "productive-expired" : "craving", note: "", cravingAutofocused: false, progress: "", progressAutofocused: false, closeTabs: null, closeLoading: false, error: null, duration: 30, rain: { sensations: [], locations: [], bodyView: "sensation", bodyAnimating: false, emotions: [], primary: null, triggers: {}, nurture: "", breathEndsAt: null, breathDurationSeconds: developmentFeaturesEnabled ? 20 : 300, breathPaceSeconds: 10, breathRounds: 5, advancedOpen: false } };
    } else {
      overlayState.response = response;
    }
    renderOverlay(); host.focus({ preventScroll: true });
  }

  function addBackArrow(card, handler) {
    const back = button("", "back-arrow", handler);
    back.append(backIcon());
    back.title = "Go back";
    back.setAttribute("aria-label", "Go back");
    const row = element("div", undefined, "back-row"); row.append(back); card.prepend(row);
  }

  function backIcon() {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("aria-hidden", "true"); svg.classList.add("back-icon");
    svg.innerHTML = '<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>';
    return svg;
  }

  function subHeading(title, handler) {
    const heading = element("div", undefined, "sub-heading");
    const back = button("", "sub-back", handler); back.append(backIcon()); back.title = `Back to ${title}`;
    heading.append(back, element("h2", title));
    return heading;
  }

  function durationOptions(parent, mode) {
    const group = element("div", undefined, `duration-slider ${mode === "distraction" ? "danger-slider" : ""}`);
    const isTestDuration = overlayState.duration === 20 / 60;
    const value = element("div", isTestDuration ? "20 seconds" : `${overlayState.duration} minutes`, "duration-value");
    const slider = document.createElement("input");
    slider.type = "range";
    slider.min = "5";
    slider.max = "60";
    slider.step = "5";
    const selectedMinutes = isTestDuration ? 5 : overlayState.duration;
    slider.value = String(selectedMinutes);
    group.style.setProperty("--slider-progress", `${((selectedMinutes - 5) / 55) * 100}%`);
    slider.setAttribute("aria-label", `${mode} session length`);
    slider.addEventListener("input", () => {
      overlayState.duration = Number(slider.value);
      value.textContent = `${overlayState.duration} minutes`;
      group.style.setProperty("--slider-progress", `${((overlayState.duration - 5) / 55) * 100}%`);
      ticks.querySelectorAll(".duration-tick").forEach((tick) => {
        const minutes = Number(tick.dataset.minutes);
        tick.classList.toggle("filled", minutes <= overlayState.duration);
        tick.classList.toggle("active", minutes === overlayState.duration);
      });
      clearError();
    });
    const track = element("div", undefined, "slider-track");
    const ticks = element("div", undefined, "duration-ticks");
    [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60].forEach((minutes) => { const major = minutes % 10 === 0; const tick = button(minutes === 5 || major ? `${minutes} min` : "", `duration-tick ${major ? "" : "minor"} ${minutes <= selectedMinutes ? "filled" : ""} ${minutes === selectedMinutes ? "active" : ""}`, () => { overlayState.duration = minutes; renderOverlay(); }); tick.dataset.minutes = String(minutes); tick.setAttribute("aria-label", `${minutes} minutes`); tick.style.left = `${((minutes - 5) / 55) * 100}%`; ticks.append(tick); });
    track.append(slider, ticks); group.append(value, track);
    if (developmentFeaturesEnabled) {
      group.append(button("20 sec test", "test-duration", () => { overlayState.duration = 20 / 60; renderOverlay(); }));
    }
    parent.append(group);
  }

  function sensationIcon(name) {
    const paths = {
      tightness: '<path d="M5 4c3 4 3 12 0 16M19 4c-3 4-3 12 0 16M2 12h5m-2-2 2 2-2 2m17-2h-5m2-2-2 2 2 2"/>',
      pressure: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
      heaviness: '<path d="M7 9h10l2 11H5L7 9Z"/><circle cx="12" cy="6" r="2.5"/>',
      tingling: '<circle cx="12" cy="12" r="2"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4M5 5l3 3m8 8 3 3m0-14-3 3M8 16l-3 3"/>',
      warmth: '<circle cx="12" cy="12" r="5"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2m0-16-2 2M6 18l-2 2"/>',
      cold: '<path d="M12 2v20M4 7l16 10M20 7 4 17M8 4l4 3 4-3M8 20l4-3 4 3M3 11l4 1-1 4m15-5-4 1 1 4"/>',
      fluttering: '<path d="M12 20c-1-6-8-3-8-10 0-4 5-5 8 0 3-5 8-4 8 0 0 7-7 4-8 10Z"/>',
      pulsing: '<path d="M2 13h5l2-6 4 12 3-8 2 2h4"/>',
      restlessness: '<path d="M3 8c4-6 6 4 10-2s6 2 3 5-7 0-8 5 5 5 8 1"/>',
      numbness: '<circle cx="12" cy="12" r="8" stroke-dasharray="2.5 3"/>'
    };
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.classList.add("sensation-icon");
    svg.innerHTML = paths[name];
    return svg;
  }

  function bodyIcon(name) {
    const paths = {
      head: '<circle cx="12" cy="7" r="4"/><path d="M7 22c0-4 2-7 5-7s5 3 5 7"/>',
      face: '<circle cx="12" cy="12" r="8"/><path d="M9 10h.01M15 10h.01M9 15c2 1.5 4 1.5 6 0"/>',
      jaw: '<path d="M7 5c0 10 1 14 5 14s5-4 5-14M9 6h6M9 16h6"/>',
      eyes: '<path d="M3 12s3-5 9-5 9 5 9 5-3 5-9 5-9-5-9-5Z"/><circle cx="12" cy="12" r="2"/>',
      throat: '<path d="M10 3h4v8l3 4v6H7v-6l3-4Z"/>',
      shoulders: '<path d="M3 21c1-6 4-9 9-9s8 3 9 9M7 12V8m10 4V8"/>',
      chest: '<path d="M5 21V9l4-3 3 3 3-3 4 3v12M12 9v12"/>',
      stomach: '<path d="M8 3v8c0 4 2 8 6 8 3 0 4-2 4-4"/><path d="M8 6h8"/>',
      back: '<path d="M8 3c1 4 1 14 0 18M16 3c-1 4-1 14 0 18M8 7h8m-8 5h8m-8 5h8"/>',
      hands: '<path d="M8 21V9a1 1 0 0 1 2 0v5V5a1 1 0 0 1 2 0v8V6a1 1 0 0 1 2 0v7V8a1 1 0 0 1 2 0v7l2-2a1.4 1.4 0 0 1 2 2l-4 5v1"/>',
      legs: '<path d="M8 3h4l1 9-2 9H7l1-9-2-9Zm6 0h3l-1 9 2 9h-4l-2-9 2-9Z"/>',
      pelvis: '<path d="M7 4h10l-1 8-4 4-4-4-1-8Zm1 12 4 5 4-5"/>'
    };
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("aria-hidden", "true"); svg.classList.add("sensation-icon");
    svg.innerHTML = paths[name];
    return svg;
  }

  async function message(payload) {
    const response = await chrome.runtime.sendMessage(payload);
    if (!response?.ok) throw new Error(response?.error || "RainWall could not complete that action.");
    return response;
  }

  async function runOnce(operation) {
    const state = overlayState;
    if (!state || state.actionPending) return;
    state.actionPending = true;
    try { return await operation(); }
    finally { state.actionPending = false; }
  }

  async function startSession(mode, reflection) {
    return runOnce(async () => { try {
      const note = overlayState.note.trim();
      if (overlayState.note.length < MIN_NOTE_LENGTH || !note) return showError(`Write at least ${MIN_NOTE_LENGTH} characters before continuing.`);
      sessionStartPending = mode === "distraction";
      const response = await message({ type: "START_SESSION", url: location.href, mode, durationMinutes: overlayState.duration, logNote: note, reflection: { logNote: note, ...reflection } });
      if (mode === "distraction") { ignoredSessionStartId = response.session?.id ?? null; window.setTimeout(() => { ignoredSessionStartId = null; }, 1000); }
      clearError(); clearBlocker(); revealPage();
      await mountSessionIndicator(response.session, "top-right");
      updateProductiveTitle(response.session, overlayState.response.rule);
    } catch (error) { showError(error.message); }
    finally { window.setTimeout(() => { sessionStartPending = false; }, 0); }
    });
  }

  function renderCraving(card) {
    card.append(element("h1", "Pause for a moment"), element("p", "Write down the reason you are here before choosing what to do next.", "muted"));
    const counter = element("p", `${overlayState.note.length} / ${MIN_NOTE_LENGTH} characters minimum`, "count");
    const noteInput = textArea(overlayState.note, "I opened this because…", (value) => { overlayState.note = value; counter.textContent = `${value.length} / ${MIN_NOTE_LENGTH} characters minimum`; clearError(); });
    card.append(noteInput, counter);
    if (!overlayState.cravingAutofocused) {
      overlayState.cravingAutofocused = true;
      requestAnimationFrame(() => noteInput.focus({ preventScroll: true }));
    }
    const actions = element("div", undefined, "actions");
    actions.append(button("Continue to the website", "secondary", () => {
      if (overlayState.note.length < MIN_NOTE_LENGTH || !overlayState.note.trim()) return showError(`Write at least ${MIN_NOTE_LENGTH} characters before continuing.`);
      overlayState.stage = overlayState.response.category === "distraction" ? "rain-recognize" : "choose"; clearError(); renderOverlay();
    }), button("Log craving and close", "danger", () => runOnce(async () => {
      if (overlayState.note.length < MIN_NOTE_LENGTH || !overlayState.note.trim()) return showError(`Write at least ${MIN_NOTE_LENGTH} characters before continuing.`);
      try { await message({ type: "LOG_CRAVING_AND_CLOSE", url: location.href, logNote: overlayState.note }); showCelebration(); } catch (error) { showError(error.message); }
    })));
    card.append(actions);
  }
  function renderChoice(card) {
    addBackArrow(card, () => { overlayState.stage = "craving"; renderOverlay(); });
    card.append(element("h1", "Choose your entry"), element("p", "Choose the path that matches what you need right now.", "muted"));
    const choices = element("div", undefined, "choice-grid");
    choices.append(button("I want to distract myself", "danger", () => { overlayState.stage = "rain-recognize"; renderOverlay(); }), button("I need to do something productive", "productive", () => { overlayState.stage = "productive"; renderOverlay(); }));
    card.append(choices);
  }
  function renderProductive(card) {
    addBackArrow(card, () => { overlayState.stage = "choose"; renderOverlay(); });
    card.append(element("span", "Productive entry", "step"), element("h1", "How long do you need?"), element("p", "This grants every matching tab productive access for the selected time.", "muted"));
    durationOptions(card, "productive");
    const actions = element("div", undefined, "actions");
    actions.append(button("Open website", "productive", () => startSession("productive", {})));
    card.append(actions);
  }

  function renderProductiveExpired(card) {
    const session = overlayState.response.session;
    card.classList.add("softblock-card");
    card.append(
      element("span", "Productive session complete", "step"),
      element("h1", "How did it go?"),
      element("p", "Take a moment to record your progress before deciding what comes next.", "muted")
    );
    if (session?.logNote) {
      const reminder = element("div", undefined, "softblock-note");
      reminder.append(element("strong", "Your intention"), document.createTextNode(session.logNote.slice(0, 200)));
      card.append(reminder);
    }
    card.append(element("label", "What did you complete, and what is left?", "label"));
    const progress = textArea(overlayState.progress, "I completed… Next I need to…", (value) => {
      overlayState.progress = value;
      clearError();
      extend.disabled = !value.trim();
    });
    card.append(progress, element("label", "More focused time", "label"));
    if (!overlayState.progressAutofocused) {
      overlayState.progressAutofocused = true;
      requestAnimationFrame(() => progress.focus({ preventScroll: true }));
    }
    durationOptions(card, "productive");
    const actions = element("div", undefined, "actions softblock-actions");
    const close = button("Close all domain tabs", "secondary", () => runOnce(async () => {
      overlayState.closeLoading = true;
      overlayState.error = null;
      renderOverlay();
      try {
        const response = await message({ type: "LIST_DOMAIN_TABS", sessionId: session.id });
        overlayState.closeTabs = response.tabs;
      } catch (error) {
        overlayState.error = error.message;
      } finally {
        overlayState.closeLoading = false;
        renderOverlay();
      }
    }));
    const extend = button("Extend productive session", "productive", () => runOnce(async () => {
      const note = overlayState.progress.trim();
      if (!note) return showError("Write a progress note before extending.");
      try {
        const rule = overlayState.response.rule;
        const response = await message({ type: "EXTEND_SESSION", sessionId: session.id, durationMinutes: overlayState.duration, logNote: note });
        clearBlocker(); revealPage(); await mountSessionIndicator(response.session, "top-right"); updateProductiveTitle(response.session, rule);
      } catch (error) { showError(error.message); }
    }));
    extend.disabled = !overlayState.progress.trim();
    actions.append(close, extend); card.append(actions);
  }

  function renderCloseAllConfirmation(card) {
    const session = overlayState.response.session;
    const tabs = overlayState.closeTabs ?? [];
    card.classList.add("softblock-card");
    card.append(element("span", "End productive session", "step"), element("h1", "Close all domain tabs?"), element("p", "This ends the productive session and closes every matching tab across all Chrome windows, including pinned tabs.", "muted"));
    const list = element("ul", undefined, "tab-list");
    tabs.forEach((tab) => {
      const item = element("li", undefined, "tab-item");
      item.append(element("span", tab.title || "Untitled tab", "tab-title"), element("span", tab.url || "URL unavailable", "tab-url"));
      list.append(item);
    });
    card.append(list);
    const actions = element("div", undefined, "actions");
    actions.append(button("Cancel", "secondary", () => { overlayState.closeTabs = null; renderOverlay(); }), button(`Close all domain tabs (${tabs.length})`, "danger", () => runOnce(async () => {
      try { await message({ type: "CLOSE_ALL_DOMAIN_TABS", sessionId: session.id, confirmed: true }); }
      catch (error) { showError(error.message); }
    })));
    card.append(actions);
  }
  function toggleValue(values, value) { return values.includes(value) ? values.filter((item) => item !== value) : [...values, value]; }
  function renderRainRail() {
    const steps = [["rain-recognize", "Recognize"], ["rain-allow", "Allow"], ["rain-investigate", "Investigate"], ["rain-nurture", "Nurture"]];
    const rail = element("nav", undefined, "rain-rail");
    steps.forEach(([stage, name], index) => {
      const item = button("", overlayState.stage === stage ? "current" : "", () => {});
      item.title = name;
      item.setAttribute("aria-label", `${index + 1}. ${name}`);
      const label = element("span", undefined, "rail-label"); label.append(element("span", name[0], "rail-initial"), document.createTextNode(name.slice(1)));
      item.append(element("span", String(index + 1), "dot"), label);
      rail.append(item);
    });
    return rail;
  }
  function renderRecognize(card) {
    const rain = overlayState.rain;
    card.classList.add("recognize-card");
    addBackArrow(card, () => { overlayState.stage = overlayState.response.category === "distraction" ? "craving" : "choose"; renderOverlay(); });
    card.append(element("span", "RAIN · Recognize", "step"), element("h1", "Pause and notice"), element("p", "Select at least one body sensation and one emotion that fit.", "muted"));
    const columns = element("div", undefined, "two-col"); const bodyColumn = element("section"); const emotionColumn = element("section");
    if (rain.bodyView === "sensation") {
      bodyColumn.append(element("h2", "Body sensation")); const sensationGrid = element("div", undefined, "sensation-grid");
      sensations.forEach((item) => { const control = button("", rain.sensations.includes(item) ? "selected" : "secondary", () => { rain.sensations = [item]; rain.bodyAnimating = true; rain.bodyView = "location"; clearError(); renderOverlay(); }); control.append(sensationIcon(item), element("span", item, "sensation-label")); sensationGrid.append(control); });
      if (rain.bodyAnimating) { bodyColumn.querySelector("h2").classList.add("transition-title"); sensationGrid.classList.add("transition-items"); }
      bodyColumn.append(sensationGrid);
    } else {
      bodyColumn.append(subHeading("Where do you feel it?", () => { rain.bodyAnimating = true; rain.bodyView = "sensation"; renderOverlay(); })); const locationGrid = element("div", undefined, rain.bodyAnimating ? "option-grid transition-items" : "option-grid");
      bodyOptions.forEach((item) => { const control = button("", rain.locations.includes(item) ? "selected" : "secondary", () => { rain.locations = toggleValue(rain.locations, item); control.classList.toggle("selected", rain.locations.includes(item)); control.classList.toggle("secondary", !rain.locations.includes(item)); }); control.append(bodyIcon(item), document.createTextNode(item)); locationGrid.append(control); });
      if (rain.bodyAnimating) bodyColumn.querySelector(".sub-heading").classList.add("transition-title"); bodyColumn.append(locationGrid);
    }
    const emotionIcons = { anxious:"😟", sad:"😔", angry:"😠", ashamed:"😳", bored:"😶", content:"🙂" };
    const specificIcons = { worried:"😟", tense:"😬", overwhelmed:"😵", stressed:"😣", panicky:"😨", lonely:"🥺", empty:"😶", disappointed:"😞", hopeless:"😔", hurt:"😢", frustrated:"😤", irritated:"😒", resentful:"😠", impatient:"😑", guilty:"😓", embarrassed:"😳", inadequate:"😕", regretful:"😔", restless:"😖", tired:"😴", understimulated:"🥱", numb:"😶", antsy:"😬", calm:"😌", excited:"🤩", curious:"🤔", relieved:"😮‍💨", satisfied:"😊" };
    emotionColumn.append(element("h2", "Base emotion")); const primary = element("div", undefined, "option-grid");
    Object.keys(emotions).forEach((item) => { const selected = rain.primary === item; primary.append(button(`${emotionIcons[item]} ${item}`, selected ? "selected" : "secondary", () => { rain.primary = item; rain.emotions = [{ primary:item, specific:null }]; renderOverlay(); })); });
    emotionColumn.append(primary);
    if (rain.primary) {
      const specific = element("div", undefined, "option-grid");
      emotions[rain.primary].forEach((item) => { const selected = rain.emotions.some((emotion) => emotion.primary === rain.primary && emotion.specific === item); const control = button(`${specificIcons[item] ?? "•"} ${item}`, selected ? "selected" : "secondary", () => { const base = { primary:rain.primary, specific:null }; const selectedNow = rain.emotions.some((emotion) => emotion.primary === rain.primary && emotion.specific === item); rain.emotions = selectedNow ? rain.emotions.filter((emotion) => emotion.specific !== item) : [...rain.emotions.filter((emotion) => emotion.specific !== null), { primary:rain.primary, specific:item }]; if (!rain.emotions.some((emotion) => emotion.specific === null)) rain.emotions.unshift(base); control.classList.toggle("selected", !selectedNow); control.classList.toggle("secondary", selectedNow); }); specific.append(control); });
      emotionColumn.append(element("h2", "Specific emotion"), specific);
    }
    columns.append(bodyColumn, emotionColumn); card.append(columns);
    const actions = element("div", undefined, "actions recognize-actions"); actions.append(button("Next step", "productive", () => { if (!rain.sensations.length || !rain.locations.length || !rain.emotions.length) return showError("Select a body sensation, a body location, and a base emotion before continuing."); overlayState.stage = "rain-allow"; clearError(); renderOverlay(); })); card.append(actions);
  }
  function renderAllow(card) {
    const rain = overlayState.rain; const remaining = rain.breathEndsAt ? Math.max(0, Math.ceil((rain.breathEndsAt - Date.now()) / 1000)) : null;
    addBackArrow(card, () => { if (breathTimer) window.clearInterval(breathTimer); breathTimer = null; rain.breathEndsAt = null; rain.breathStartedAt = null; overlayState.stage = "rain-recognize"; renderOverlay(); });
    card.append(element("span", "RAIN · Allow", "step"), element("h1", "Let’s breathe"), element("p", "Take a full inhale, a short top-up inhale, then a long easy exhale. Follow the circle rather than forcing the breath.", "muted"));
    const advanced = document.createElement("details"); advanced.className = "advanced"; advanced.open = rain.advancedOpen; advanced.addEventListener("toggle", () => { rain.advancedOpen = advanced.open; }); advanced.append(element("summary", "Advanced configuration")); const options = element("div", undefined, "stack");
    options.append(element("label", "Practice length", "label")); const minutes = element("div", undefined, "option-grid"); const practiceLengths = [[180,"3 min"],[300,"5 min"],[420,"7 min"]]; if (developmentFeaturesEnabled) practiceLengths.unshift([20, "20 sec"]); practiceLengths.forEach(([value,label]) => minutes.append(button(label, rain.breathDurationSeconds === value ? "selected" : "secondary", () => { rain.breathDurationSeconds = value; rain.advancedOpen = true; renderOverlay(); }))); options.append(minutes);
    options.append(element("label", "Gentle pace cue", "label")); const pace = element("div", undefined, "option-grid"); [8, 10, 12].forEach((value) => pace.append(button(`${value} sec`, rain.breathPaceSeconds === value ? "selected" : "secondary", () => { rain.breathPaceSeconds = value; rain.advancedOpen = true; renderOverlay(); }))); options.append(pace);
    options.append(element("label", "Breaths per set", "label")); const rounds = element("div", undefined, "option-grid"); [3, 5, 7].forEach((value) => rounds.append(button(String(value), rain.breathRounds === value ? "selected" : "secondary", () => { rain.breathRounds = value; rain.advancedOpen = true; renderOverlay(); }))); options.append(rounds); advanced.append(options);
    if (remaining !== null) {
      if (remaining === 0 && breathTimer) { window.clearInterval(breathTimer); breathTimer = null; }
      const cycleMs = rain.breathPaceSeconds * 1000; const elapsed = Math.min(Date.now(), rain.breathEndsAt) - (rain.breathStartedAt ?? Date.now()); const ratio = (elapsed % cycleMs) / cycleMs;
      const phase = ratio < .35 ? "inhale" : ratio < .47 ? "top-up" : "exhale"; const topUpProgress = (ratio - .35) / .12; const scale = phase === "inhale" ? .8 + (ratio / .35) * .2 : phase === "top-up" ? 1 + Math.sin(topUpProgress * Math.PI) * .07 : 1 - ((ratio - .47) / .53) * .2; const phaseLabel = phase === "inhale" ? "Inhale" : phase === "top-up" ? "Short\ninhale" : "Long\nexhale"; const phaseColor = phase === "inhale" ? "#72866f" : phase === "top-up" ? "#a87962" : "#5f7e91";
      const stage = element("div", undefined, "breath-stage"); stage.append(element("div", remaining > 0 ? `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}` : "0:00", "breath-time"));
      const orb = element("div", undefined, "breath-orb"); orb.style.setProperty("--progress", `${ratio * 100}%`); orb.style.setProperty("--angle", `${ratio * 360}deg`); orb.style.setProperty("--scale", String(scale)); orb.style.setProperty("--breath-color", phaseColor); [0, .35, .47].forEach((point, index) => { const marker = element("span", undefined, `breath-marker ${index === 1 ? "short" : index === 2 ? "exhale" : ""}`); marker.style.setProperty("--marker-angle", `${point * 360}deg`); orb.append(marker); }); orb.append(element("span", phaseLabel, "breath-phase")); stage.append(orb, element("div", phase === "exhale" ? "Breathe out slowly through your mouth." : phase === "top-up" ? "Take a quick, gentle second sip of air." : "Breathe in gently through your nose.", "breath-help")); card.append(advanced, stage);
    }
    if (remaining === null) {
      const sequence = element("div", undefined, "breath-sequence");
      const cue = (title, detail, phase, number) => {
        const item = element("div", undefined, `breath-cue ${phase}`);
        const copy = element("div", undefined, "breath-cue-copy");
        copy.append(element("strong", title), element("span", detail));
        item.append(element("span", String(number), "breath-cue-number"), element("span", undefined, "breath-cue-glyph"), copy);
        return item;
      };
      sequence.append(
        cue("Full inhale", "Breathe in slowly", "inhale", 1),
        cue("Short inhale", "Add a gentle top-up", "top-up", 2),
        cue("Long exhale", "Let it go slowly", "exhale", 3)
      );
      const begin = button(rain.breathDurationSeconds === 20 ? "Begin practice" : `Begin ${rain.breathDurationSeconds / 60}-minute practice`, "productive", () => { rain.breathStartedAt = Date.now(); rain.breathEndsAt = Date.now() + rain.breathDurationSeconds * 1000; renderOverlay(); breathTimer = window.setInterval(renderOverlay, 50); });
      const controls = element("div", undefined, "stack"); controls.append(sequence, advanced, begin); if (developmentFeaturesEnabled && rain.breathDurationSeconds === 20) controls.append(element("span", "20 sec test", "test-duration")); card.append(controls);
    }
    if (remaining === 0) card.append(button("Next step", "productive", () => { if (breathTimer) window.clearInterval(breathTimer); breathTimer = null; overlayState.stage = "rain-investigate"; renderOverlay(); }));
  }
  function renderInvestigate(card) {
    const rain = overlayState.rain;
    addBackArrow(card, () => { overlayState.stage = "rain-allow"; renderOverlay(); });
    card.append(element("span", "RAIN · Investigate", "step"), element("h1", "Rewinding the tape"), element("p", "Take a moment to notice what led here.", "muted"));
    const domainLabel = (() => { try { return new URL(location.href).hostname.replace(/^www\./, "").split(".")[0].toLowerCase(); } catch { return "this website"; } })();
    [["precedingActivity", `What were you doing before opening ${domainLabel}?`], ["cue", "What was the trigger?"]].forEach(([key, label]) => { card.append(element("label", label, "label"), inputField(rain.triggers[key], label, (value) => { rain.triggers[key] = value; })); });
    const actions = element("div", undefined, "actions"); actions.append(button("Next step", "productive", () => { if (!rain.triggers.precedingActivity?.trim() || !rain.triggers.cue?.trim()) return showError("Fill in both fields before continuing."); overlayState.stage = "rain-nurture"; clearError(); renderOverlay(); })); card.append(actions);
  }
  function renderNurture(card) {
    const rain = overlayState.rain;
    addBackArrow(card, () => { overlayState.stage = "rain-investigate"; renderOverlay(); });
    card.append(element("span", "RAIN · Nurture", "step"), element("h1", "Choose an alternative"), element("p", "What would you like to do instead of following this craving?", "muted"));
    card.append(textArea(rain.nurture, "A small kind next action…", (value) => { rain.nurture = value; clearError(); }));
    const actions = element("div", undefined, "actions"); actions.append(button("Next step", "productive", () => { if (!rain.nurture.trim()) return showError("Write an alternative action before continuing."); overlayState.stage = "rain-decision"; clearError(); renderOverlay(); })); card.append(actions);
  }
  function reflectionForRain(rain) {
    return { logNote: overlayState.note, bodySensation: rain.sensations, bodyLocation: rain.locations, emotion: rain.emotions, triggerChecklist: rain.triggers, nurtureIntention: rain.nurture.trim() };
  }
  function logAndClose(reflection) {
    return () => runOnce(async () => { try { await message({ type: "LOG_CRAVING_AND_CLOSE", url: location.href, logNote: overlayState.note, reflection }); showCelebration(); } catch (error) { showError(error.message); } });
  }
  function renderRainDecision(card) {
    const rain = overlayState.rain;
    addBackArrow(card, () => { overlayState.stage = "rain-nurture"; renderOverlay(); });
    const reflection = reflectionForRain(rain);
    card.append(element("span", "RAIN · Choose", "step"), element("h1", "Do you still want to distract yourself?"), element("p", "You have already named another way to care for yourself. What feels right now?", "muted"));
    const actions = element("div", undefined, "actions centered"); actions.append(button("Log and close", "productive", logAndClose(reflection)), button("Yes, choose a session", "danger", () => { overlayState.stage = "rain-duration"; renderOverlay(); })); card.append(actions);
  }
  function renderRainDuration(card) {
    const rain = overlayState.rain;
    addBackArrow(card, () => { overlayState.stage = "rain-decision"; renderOverlay(); });
    card.append(element("span", "RAIN · Choose", "step"), element("h1", "How long do you need?"), element("p", "Choose an intentional length for this distraction session.", "muted"));
    card.append(element("label", "Distraction session length", "label")); durationOptions(card, "distraction");
    const actions = element("div", undefined, "actions"); actions.append(button("Start distraction session", "danger", () => startSession("distraction", reflectionForRain(rain)))); card.append(actions);
  }
  function showCelebration() {
    overlayState.stage = "celebration"; overlayState.error = null; overlayState.encouragement = encouragements[Math.floor(Math.random() * encouragements.length)]; renderOverlay();
    window.setTimeout(() => { void message({ type: "CLOSE_CURRENT_TAB" }); }, 1000);
  }
  function renderOverlay() {
    if (!blockerShadow || !overlayState) return;
    const previousCard = blockerShadow.querySelector(".recognize-card");
    const previousHeight = previousCard?.getBoundingClientRect().height ?? null;
    blockerShadow.replaceChildren(); blockerShadow.append(element("style", blockerStyles()));
    const softblock = overlayState.stage === "productive-expired";
    const screen = element("main", undefined, `screen ${softblock ? "softblock" : ""}`); const card = element("section", undefined, "card"); screen.append(card); blockerShadow.append(screen);
    if (overlayState.stage.startsWith("rain-")) card.append(renderRainRail());
    if (overlayState.stage === "craving") renderCraving(card);
    else if (overlayState.stage === "choose") renderChoice(card);
    else if (overlayState.stage === "productive") renderProductive(card);
    else if (overlayState.stage === "productive-expired") {
      if (overlayState.closeTabs) renderCloseAllConfirmation(card);
      else if (overlayState.closeLoading) { card.classList.add("softblock-card"); card.append(element("h1", "Finding open tabs…"), element("p", "Checking every Chrome window.", "muted")); }
      else renderProductiveExpired(card);
    }
    else if (overlayState.stage === "rain-recognize") renderRecognize(card);
    else if (overlayState.stage === "rain-allow") renderAllow(card);
    else if (overlayState.stage === "rain-investigate") renderInvestigate(card);
    else if (overlayState.stage === "rain-nurture") renderNurture(card);
    else if (overlayState.stage === "rain-decision") renderRainDecision(card);
    else if (overlayState.stage === "rain-duration") renderRainDuration(card);
    else if (overlayState.stage === "celebration") { card.classList.add("celebration"); card.append(element("h1", overlayState.encouragement), element("p", "You took a moment to notice what you needed. The tab will close in a moment.", "muted")); }
    if (overlayState.error) card.append(element("p", overlayState.error, "error"));
    if (overlayState.stage === "rain-recognize" && previousHeight) {
      const nextHeight = card.getBoundingClientRect().height;
      if (Math.abs(nextHeight - previousHeight) > 1) {
        card.style.height = `${previousHeight}px`;
        const actions = card.querySelector(".recognize-actions");
        const shift = previousHeight - nextHeight;
        if (actions) actions.style.transform = `translateY(${shift}px)`;
        requestAnimationFrame(() => { card.style.transition = "height .2s ease-out"; card.style.height = `${nextHeight}px`; if (actions) { actions.style.transition = "transform .2s ease-out"; actions.style.transform = "translateY(0)"; } });
      }
    }
    if (overlayState.stage === "rain-recognize") overlayState.rain.bodyAnimating = false;
  }

  async function mountSessionIndicator(session, position = "top-right") {
    if (!session?.endsAt) return; const body = await waitForBody(); let host = document.getElementById(sessionId);
    if (!host) { host = document.createElement("div"); host.id = sessionId; host.setAttribute("aria-live", "polite"); body.append(host); sessionShadow = host.attachShadow({ mode: "closed" }); }
    if (!sessionShadow) return; timerPosition = position; host.dataset.position = timerPosition; sessionShadow.replaceChildren();
    const style = element("style", `:host{all:initial}.timer{display:grid;gap:9px;width:208px;padding:12px;border-radius:14px;background:#050505;color:#fff;box-shadow:0 8px 24px rgb(0 0 0 / .35);font:14px ui-rounded,"Segoe UI",system-ui}.timer-head{display:flex;align-items:baseline;justify-content:space-between;gap:8px}.label{color:#fff;font-size:15px;font-weight:850}.time{font-size:20px;font-variant-numeric:tabular-nums;font-weight:850}.timer-actions,.confirm-actions{display:flex;gap:8px}.icon,.cancel{flex:1;padding:8px 7px;border:1px solid #555;border-radius:8px;background:#191919;color:#fff;font:600 12px ui-rounded,"Segoe UI",system-ui}.end,.productive-end{flex:1;padding:8px 7px;border:0;border-radius:8px;color:#fff;font:750 12px ui-rounded,"Segoe UI",system-ui}.end{background:#c75d4b}.productive-end{background:#72866f}.confirm{display:grid;gap:12px;min-width:184px;text-align:center}.confirm-title{font-size:16px;font-weight:800}`);
    const timer = element("div", undefined, "timer"); const time = element("span", undefined, "time");
    const renderMainTimer = () => {
      timer.replaceChildren(); const head = element("div", undefined, "timer-head"); head.append(element("span", session.status === "warning" ? "RainWall warning" : "RainWall session", "label"), time);
      const actions = element("div", undefined, "timer-actions"); const move = button("Reposition", "icon", async () => { const order = ["top-right", "bottom-right", "bottom-left", "top-left"]; const next = order[(order.indexOf(timerPosition) + 1) % order.length]; timerPosition = next; host.dataset.position = next; try { await message({ type: "SET_TIMER_POSITION", position: next }); } catch (error) { console.error("RainWall could not save timer position.", error); } }); move.title = "Reposition timer clockwise";
      const endClass = session.mode === "productive" ? "productive-end" : "end"; const end = button("End session", endClass, () => { timer.replaceChildren(); const confirm = element("div", undefined, "confirm"); confirm.append(element("span", "End this session?", "confirm-title")); const confirmActions = element("div", undefined, "confirm-actions"); confirmActions.append(button("Cancel", "cancel", renderMainTimer), button("End session", endClass, async () => { try { await message({ type: "END_SESSION", sessionId: session.id }); clearSessionIndicator(); hidePage(); await mountBlocker({ ...(lastAccessResponse ?? {}), blocked:true, category:session.category, overlayTheme:lastAccessResponse?.overlayTheme ?? "dark" }); showCelebration(); } catch (error) { console.error("RainWall could not end the session.", error); } })); confirm.append(confirmActions); timer.append(confirm); });
      actions.append(move, end); timer.append(head, actions);
    };
    renderMainTimer(); sessionShadow.append(style, timer);
    const update = () => { time.textContent = formatRemaining(session.endsAt); }; update(); if (countdownTimer) window.clearInterval(countdownTimer); countdownTimer = window.setInterval(update, 1000);
  }
  function stopTitleObserver() { titleObserver?.disconnect(); titleObserver = null; lastRewrittenTitle = null; }
  function updateProductiveTitle(session, rule) {
    stopTitleObserver();
    if (session?.mode !== "productive") return;
    if (session.status === "expired") { document.title = "RainWall - Expired session"; return; }
    const replacement = rule?.titleReplacement;
    if (!replacement) return;
    let expression; try { expression = new RegExp(replacement.pattern, replacement.flags); } catch { return; }
    const rewrite = () => {
      if (titleWriting || document.title === lastRewrittenTitle) return;
      const next = document.title.replace(expression, replacement.replaceWith);
      if (next === document.title) return;
      titleWriting = true; document.title = next; lastRewrittenTitle = next; titleWriting = false;
    };
    rewrite(); const title = document.querySelector("title") || document.head.appendChild(document.createElement("title")); titleObserver = new MutationObserver(rewrite); titleObserver.observe(title, { childList: true, characterData: true, subtree: true });
  }
  function responseIsUsable(response) { return response?.ok === true && typeof response.blocked === "boolean"; }
  async function checkAccess() {
    try {
      const response = await chrome.runtime.sendMessage({ type: "RAINWALL_CHECK_ACCESS", url: location.href });
      if (!responseIsUsable(response)) throw new Error("Invalid access response.");
      lastAccessResponse = response;
      if (response.blocked) { clearSessionIndicator(); if (response.decision === "softblock") { updateProductiveTitle(response.session, response.rule); revealPage(); } else hidePage(); await mountBlocker(response); }
      else { clearBlocker(); revealPage(); if (response.session) await mountSessionIndicator(response.session, "top-right"); else clearSessionIndicator(); updateProductiveTitle(response.session, response.rule); }
      if (response.blocked || response.session) installSpaHooks();
    } catch (error) { console.error("RainWall access check failed; allowing page access.", error); clearBlocker(); clearSessionIndicator(); stopTitleObserver(); revealPage(); }
  }
  function queueAccessCheck() { if (checkQueued) return; checkQueued = true; queueMicrotask(() => { checkQueued = false; if (location.href === lastUrl) return; lastUrl = location.href; void checkAccess(); }); }
  function installSpaHooks() { if (spaHooksInstalled) return; spaHooksInstalled = true; ["pushState", "replaceState"].forEach((method) => { const original = history[method]; history[method] = function (...args) { const result = original.apply(this, args); queueAccessCheck(); return result; }; }); window.addEventListener("popstate", queueAccessCheck); }
  chrome.runtime.onMessage.addListener((message) => { if (["RAINWALL_SESSION_UPDATED", "RAINWALL_SESSION_EXPIRED"].includes(message?.type)) { if (message?.type === "RAINWALL_SESSION_UPDATED" && message.session?.mode === "distraction" && (sessionStartPending || message.session.id === ignoredSessionStartId)) return; void checkAccess(); } });
  void checkAccess();
})();
