/* Summit Roofing, version 4. No dependencies.
   1 Helpers  2 Reveals  3 Flip Words  4 Marquee and pause  5 Service demos
   6 Navigation  7 Dock  8 Globe  9 Folder  10 Quote form  11 Hero threads */

/* ---------- 1 Helpers ---------- */
const root = document.documentElement;
const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

// Rests looping animations while their element is out of view
const rest = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) target.classList.toggle("is-offscreen", !isIntersecting);
});

/* ---------- 2 Reveals ---------- */
const revealer = new IntersectionObserver((entries) => {
  let order = 0;
  for (const { target, isIntersecting, boundingClientRect } of entries) {
    // Also settles anything already scrolled past, such as after a jump link
    if (!isIntersecting && boundingClientRect.top > 0) continue;
    revealer.unobserve(target);
    target.style.setProperty("--i", order++);
    target.classList.add("is-visible");
  }
}, { rootMargin: "0px 0px -2% 0px" });
$$("[data-reveal]").forEach((element) => revealer.observe(element));

// The quote artwork waits until enough of the panel shows for its arrival to be seen
new IntersectionObserver(([{ target, isIntersecting, boundingClientRect }], observer) => {
  if (!isIntersecting && boundingClientRect.top > 0) return;
  target.classList.add("is-raised");
  observer.disconnect();
}, { rootMargin: "0px 0px -25% 0px" }).observe($(".quote"));

/* ---------- 3 Flip Words ---------- */
const TURN = 720; // longest phrase, last letter settled

async function turn(from, to) {
  from.classList.replace("is-current", "is-leaving");
  to.classList.add("is-current", "is-entering");
  await wait(TURN);
  from.classList.remove("is-leaving");
  to.classList.remove("is-entering");
}

// hold: reading time for each phrase. delay: time to let an entrance finish first
async function flipWords(flip, { hold, delay = 0 }) {
  const phrases = $$(".flip-phrase", flip);
  for (const phrase of phrases) {
    const letters = [...phrase.textContent].map((letter, i) => {
      const span = document.createElement("span");
      span.className = "flip-char";
      span.style.setProperty("--i", i);
      span.textContent = letter;
      return span;
    });
    phrase.replaceChildren(...letters);
  }
  const held = () => calm.matches || document.hidden || root.classList.contains("is-paused")
    || flip.matches(":hover") || flip.classList.contains("is-offscreen");

  rest.observe(flip);
  await wait(delay);
  for (let i = 0; ; i = (i + 1) % phrases.length) {
    await wait(hold);
    while (held()) await wait(400);
    await turn(phrases[i], phrases[(i + 1) % phrases.length]);
  }
}
flipWords($(".hero-copy .flip"), { hold: 2800, delay: 1500 });
flipWords($(".globe-title .flip"), { hold: 2300 });

/* ---------- 4 Marquee and pause ---------- */
const marquee = $(".marquee");
const track = $(".marquee-track");
const motionToggle = $(".motion-toggle");

// Two identical halves, each at least as wide as the strip, make the loop seamless
function buildMarquee() {
  const list = $("ul", track);
  track.classList.remove("is-looping");
  track.replaceChildren(list);
  if (calm.matches) return;
  const copies = 2 * Math.ceil(marquee.clientWidth / list.offsetWidth);
  for (let i = 1; i < copies; i++) {
    const copy = list.cloneNode(true);
    copy.setAttribute("aria-hidden", "true");
    track.append(copy);
  }
  track.classList.add("is-looping");
}

function setCalm() {
  buildMarquee();
  motionToggle.hidden = calm.matches;
}
document.fonts.ready.then(setCalm);
calm.addEventListener("change", setCalm);
rest.observe(marquee);
$$(".beam").forEach((beam) => rest.observe(beam.parentElement));
rest.observe($(".quote"));

motionToggle.addEventListener("click", () => {
  const paused = root.classList.toggle("is-paused");
  motionToggle.setAttribute("aria-pressed", String(paused));
});

/* ---------- 5 Service demos ---------- */
// A mouse plays the demonstration by hovering. Touch and keyboard use the button.
for (const card of $$("[data-demo]")) {
  const button = $(".demo-toggle", card);
  const set = (on) => {
    card.classList.toggle("is-on", on);
    button.setAttribute("aria-pressed", String(on));
  };
  button.hidden = false;
  button.addEventListener("click", () => set(!card.classList.contains("is-on")));
  card.addEventListener("pointerenter", (event) => { if (event.pointerType === "mouse") set(true); });
  card.addEventListener("pointerleave", (event) => { if (event.pointerType === "mouse") set(false); });
}

/* ---------- 6 Navigation ---------- */
const menuToggle = $(".menu-toggle");
const nav = $("#nav");

function setMenu(open) {
  root.classList.toggle("menu-open", open);
  menuToggle.setAttribute("aria-expanded", String(open));
  $$("main, footer").forEach((element) => { element.inert = open; });
}
menuToggle.addEventListener("click", () => setMenu(!root.classList.contains("menu-open")));
nav.addEventListener("click", (event) => { if (event.target.closest("a")) setMenu(false); });
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || !root.classList.contains("menu-open")) return;
  setMenu(false);
  menuToggle.focus();
});
matchMedia("(min-width: 761px)").addEventListener("change", () => setMenu(false));

// Marks the link for whichever section crosses the upper part of the window
const places = { "hero": "#top", "services": "#services", "approach": "#services", "work": "#work", "about": "#about", "contact": "#contact" };
const spy = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting) continue;
    const href = places[target.id || "hero"];
    $$("li a", nav).forEach((link) => {
      if (link.getAttribute("href") === href) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    });
  }
}, { rootMargin: "-35% 0px -64% 0px" });
$$(".hero, main > section[id]").forEach((section) => spy.observe(section));

/* ---------- 7 Dock ---------- */
// Icons swell as the pointer nears and settle on a spring, after Magic UI's Dock.
// Positions are worked out from the sizes, so no frame has to measure the page.
const dock = $(".dock");
const dockLinks = $$("a", dock);
const REST = 36, PEAK = 54, REACH = 120, DOCK_GAP = 6;
const SPRING = { mass: .1, stiffness: 150, damping: 12 };
const canDock = matchMedia("(min-width: 761px) and (hover: hover)");
const sizes = dockLinks.map(() => REST);
const speeds = dockLinks.map(() => 0);
let pointer = null; // distance from the dock's center, or null when away
let dockFrame = 0;
let dockTime = 0;

function stepDock(now) {
  const elapsed = Math.min((now - dockTime) / 1000, .05);
  dockTime = now;
  let x = -(sizes.reduce((sum, size) => sum + size, 0) + DOCK_GAP * (sizes.length - 1)) / 2;
  const targets = sizes.map((size) => {
    const center = x + size / 2;
    x += size + DOCK_GAP;
    if (pointer === null) return REST;
    return REST + (PEAK - REST) * Math.max(0, 1 - Math.abs(pointer - center) / REACH);
  });
  // Small steps keep the spring stable whatever the screen's refresh rate
  const steps = Math.max(1, Math.ceil(elapsed * 480));
  const dt = elapsed / steps;
  let moving = false;
  dockLinks.forEach((link, i) => {
    for (let s = 0; s < steps; s++) {
      speeds[i] += ((targets[i] - sizes[i]) * SPRING.stiffness - speeds[i] * SPRING.damping) / SPRING.mass * dt;
      sizes[i] += speeds[i] * dt;
    }
    if (Math.abs(targets[i] - sizes[i]) > .05 || Math.abs(speeds[i]) > .5) moving = true;
    else { sizes[i] = targets[i]; speeds[i] = 0; }
    link.style.setProperty("--size", `${sizes[i].toFixed(2)}px`);
  });
  dockFrame = moving ? requestAnimationFrame(stepDock) : 0;
}

function pointDock(clientX) {
  if (clientX !== null && (calm.matches || !canDock.matches)) return;
  if (clientX === null) pointer = null;
  else {
    const box = dock.getBoundingClientRect();
    pointer = clientX - (box.left + box.width / 2);
  }
  if (dockFrame) return;
  dockTime = performance.now();
  dockFrame = requestAnimationFrame(stepDock);
}

dock.addEventListener("pointermove", (event) => { if (event.pointerType === "mouse") pointDock(event.clientX); });
dock.addEventListener("pointerleave", () => pointDock(null));
dock.addEventListener("focusin", ({ target }) => {
  if (!target.matches(":focus-visible")) return;
  const box = target.getBoundingClientRect();
  pointDock(box.left + box.width / 2);
});
dock.addEventListener("focusout", () => pointDock(null));

/* ---------- 8 Globe ---------- */
// Magic UI's Globe without React: the same engine (cobe), drag and spring settings.
// Frames are only drawn while the card is on screen and something is moving.
const globeCard = $(".card-globe");
const globeView = $(".globe-view");
const globeCanvas = $("canvas", globeView);
const globeBall = $(".globe-ball");
const TURN_RATE = .13; // radians a second, about 48 seconds a turn
const GLOBE_SPRING = { stiffness: 100, damping: 30 };
const LIME = [182 / 255, 242 / 255, 61 / 255];
// dark.html sets data-theme
const GLOBE_LOOK = root.dataset.theme === "dark"
  ? { dark: 1, diffuse: 1.1, mapBrightness: 5, baseColor: [.62, .64, .68], glowColor: [.11, .115, .125] }
  : { dark: 0, diffuse: .5, mapBrightness: 1.7, baseColor: [.97, .975, .985], glowColor: [.93, .94, .955] };
// Decoration only: all over open ocean, so none can be read as a place Summit serves
const globeMarks = [[44, -40], [27, -58], [16, -34], [34, -140], [48, -152], [14, -122], [22, -172], [40, 172], [24, 146], [8, 66], [6, 88]]
  .map((location, i) => ({ location, size: i % 2 ? .042 : .056 }));
const globe = { api: null, seen: false, frame: 0, time: 0, spin: 5.9, target: 0, turn: 0, speed: 0, heldAt: null };

const globeSpins = () => !calm.matches && !root.classList.contains("is-paused") && globe.heldAt === null;

function drawGlobe(now) {
  const dt = Math.min((now - globe.time) / 1000, .05);
  globe.time = now;
  if (globeSpins()) globe.spin += TURN_RATE * dt;
  globe.speed += ((globe.target - globe.turn) * GLOBE_SPRING.stiffness - globe.speed * GLOBE_SPRING.damping) * dt;
  globe.turn += globe.speed * dt;
  globe.api.update({ phi: globe.spin + globe.turn });
  const settling = Math.abs(globe.target - globe.turn) > .0005 || Math.abs(globe.speed) > .001;
  globe.frame = globe.seen && (globeSpins() || settling) ? requestAnimationFrame(drawGlobe) : 0;
}

function wakeGlobe() {
  if (!globe.api || !globe.seen || globe.frame) return;
  globe.time = performance.now();
  globe.frame = requestAnimationFrame(drawGlobe);
}

// The canvas covers only the visible slice, so the hidden lower half costs nothing
function globeSize() {
  const ratio = Math.min(devicePixelRatio || 1, 2);
  const width = Math.round(globeView.clientWidth * ratio);
  const height = Math.round(globeView.clientHeight * ratio);
  const radius = globeBall.offsetWidth / 2 * ratio;
  const middle = globeBall.offsetTop * ratio + radius;
  const scale = radius / (.8 * height / 2); // cobe's sphere is 80% of the view
  return { width, height, scale, offset: [0, 2 * (middle - height / 2) / scale] };
}

function startGlobe() {
  const gl = document.createElement("canvas");
  if (!(gl.getContext("webgl2") || gl.getContext("webgl"))) return; // the drawn sphere stays
  globe.api = createGlobe(globeCanvas, {
    ...globeSize(), devicePixelRatio: 1, phi: globe.spin, theta: .16,
    ...GLOBE_LOOK, mapSamples: 17000, markerColor: LIME, markers: globeMarks, markerElevation: 0,
  });
  new ResizeObserver(() => globe.api?.update(globeSize())).observe(globeView);
  globeCard.classList.add("is-live");
  wakeGlobe();
}

// The engine loads shortly before the card is reached
new IntersectionObserver(([{ isIntersecting }], observer) => {
  if (!isIntersecting) return;
  observer.disconnect();
  const script = document.createElement("script");
  script.src = "assets/vendor/cobe-2.2.1.js";
  script.onload = startGlobe;
  document.head.append(script);
}, { rootMargin: "500px" }).observe(globeCard);

new IntersectionObserver(([{ isIntersecting }]) => {
  globe.seen = isIntersecting;
  wakeGlobe();
}).observe($(".globe-stage"));

globeCanvas.addEventListener("pointerdown", (event) => {
  if (event.button) return;
  globe.heldAt = event.clientX;
  globeCanvas.setPointerCapture(event.pointerId);
  globeView.classList.add("is-held");
});
globeCanvas.addEventListener("pointermove", (event) => {
  if (globe.heldAt === null) return;
  globe.target += (event.clientX - globe.heldAt) / (globeBall.offsetWidth / 2);
  globe.heldAt = event.clientX;
  wakeGlobe();
});
globeCanvas.addEventListener("lostpointercapture", () => {
  globe.heldAt = null;
  globeView.classList.remove("is-held");
  wakeGlobe();
});
globeCanvas.addEventListener("webglcontextlost", () => {
  cancelAnimationFrame(globe.frame);
  globe.api?.destroy();
  globe.api = null;
  globeCard.classList.remove("is-live");
});
motionToggle.addEventListener("click", wakeGlobe);
calm.addEventListener("change", wakeGlobe);

/* ---------- 9 Folder ---------- */
// folder.js moves the folder. This opens each sheet in the preview dialog.
const viewer = $(".viewer");
const viewerSheets = $$(".viewer-sheet", viewer);
const folderHint = $(".folder-hint");
const GROW = "cubic-bezier(.22, 1, .36, 1)";
let sheetIndex = 0;

const folder = createFolder($(".folder"), {
  stage: $(".folder-area"), calm, tilt: .5, bounce: .16, speed: 1,
  keepOpen: () => viewer.open,
  onOpenChange: (open) => { folderHint.textContent = open ? "Pick a sheet, or drag one out" : "Click to explore"; },
  onSelect: openSheet,
});

function showSheet(index) {
  folder.items[sheetIndex].classList.remove("is-lifted");
  sheetIndex = index;
  folder.items[index].classList.add("is-lifted");
  viewerSheets.forEach((sheet, i) => { sheet.hidden = i !== index; });
  $(".viewer-count", viewer).textContent = index + 1;
  viewer.setAttribute("aria-labelledby", `viewer-title-${index + 1}`);
}

// Where the sheet sits in the folder, as a transform of the open dialog
function fromFolder() {
  const from = folder.items[sheetIndex].getBoundingClientRect();
  const to = viewer.getBoundingClientRect();
  const x = from.left + from.width / 2 - to.left - to.width / 2;
  const y = from.top + from.height / 2 - to.top - to.height / 2;
  return `translate(${x}px, ${y}px) scale(${from.height / to.height})`;
}

function openSheet(index) {
  showSheet(index);
  viewer.showModal();
  viewer.scrollTop = 0;
  if (calm.matches) return;
  viewer.animate([{ transform: fromFolder(), opacity: 0 }, { opacity: 1, offset: .35 }, { transform: "none", opacity: 1 }], { duration: 520, easing: GROW });
  viewer.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, pseudoElement: "::backdrop" });
}

let sheetClosing = false;
async function closeSheet({ focus = true } = {}) {
  if (sheetClosing || !viewer.open) return;
  sheetClosing = true;
  if (!calm.matches) {
    viewer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: "forwards", pseudoElement: "::backdrop" });
    await viewer.animate([{ transform: "none", opacity: 1 }, { opacity: 1, offset: .55 }, { transform: fromFolder(), opacity: 0 }], { duration: 300, easing: "cubic-bezier(.5, 0, .2, 1)", fill: "forwards" }).finished;
  }
  const item = folder.items[sheetIndex];
  item.classList.remove("is-lifted");
  viewer.close();
  viewer.getAnimations({ subtree: true }).forEach((animation) => animation.cancel());
  if (focus) item.focus({ preventScroll: true });
  sheetClosing = false;
}

function stepSheet(step) {
  showSheet((sheetIndex + step + viewerSheets.length) % viewerSheets.length);
  viewer.scrollTop = 0;
  if (!calm.matches) viewerSheets[sheetIndex].animate([{ opacity: 0, filter: "blur(6px)", transform: `translateX(${step * 14}px)` }, { opacity: 1, filter: "blur(0)", transform: "none" }], { duration: 420, easing: GROW });
}

for (const button of $$("[data-step]", viewer)) button.addEventListener("click", () => stepSheet(Number(button.dataset.step)));
$(".viewer-close", viewer).addEventListener("click", () => closeSheet());
viewer.addEventListener("cancel", (event) => { event.preventDefault(); closeSheet(); });
viewer.addEventListener("pointerdown", (event) => { if (event.target === viewer) closeSheet(); }); // the backdrop
viewer.addEventListener("keydown", ({ key }) => { if (key === "ArrowLeft") stepSheet(-1); else if (key === "ArrowRight") stepSheet(1); });
// "Ask about…" leaves for the form, so the dialog must be gone before the page scrolls
for (const link of $$(".text-link", viewer)) link.addEventListener("click", () => {
  folder.items[sheetIndex].classList.remove("is-lifted");
  viewer.close();
});

/* ---------- 10 Quote form ---------- */
// A prototype: it checks the fields and stops. Nothing is sent or stored.
const form = $("#quote-form");
const done = $("#form-done");
const submit = $("[type=submit]", form);
const status = $(".form-status", form);
const fields = $$("input, select, textarea", form);

submit.disabled = false;

function check(field) {
  const empty = !field.value.trim();
  let message = "";
  if (empty && field.required) message = field.dataset.missing;
  else if (!empty && !field.validity.valid) message = field.dataset.invalid;
  $(`#${field.id}-error`).textContent = message;
  if (message) field.setAttribute("aria-invalid", "true");
  else field.removeAttribute("aria-invalid");
  return !message;
}

function showForm() {
  done.hidden = true;
  form.hidden = false;
}

for (const field of fields) {
  // Clears an error as it is fixed, without interrupting the first attempt
  field.addEventListener("input", () => { if (field.hasAttribute("aria-invalid")) check(field); });
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (submit.getAttribute("aria-disabled") === "true") return;
  const invalid = fields.filter((field) => !check(field));
  if (invalid.length) {
    status.textContent = invalid.length === 1 ? "One answer needs attention." : `${invalid.length} answers need attention.`;
    invalid[0].focus();
    return;
  }
  submit.setAttribute("aria-disabled", "true");
  status.textContent = "Checking your answers…";
  await wait(600);
  submit.removeAttribute("aria-disabled");
  status.textContent = "";
  // Holds the panel's height so the page does not jump
  form.parentElement.style.minHeight = innerWidth > 860 ? `${form.offsetHeight}px` : "";
  form.reset();
  form.hidden = true;
  done.hidden = false;
  done.focus({ preventScroll: innerWidth > 860 });
});

$("#form-again").addEventListener("click", () => {
  showForm();
  form.elements.name.focus();
});

// "Ask about…" links choose the matching service on the way down
for (const link of $$("[data-service]")) {
  link.addEventListener("click", () => {
    showForm();
    form.elements.service.value = link.dataset.service;
    check(form.elements.service);
  });
}

root.classList.add("js", "is-booted");

/* ---------- 11 Hero threads ---------- */
// threads.js draws them. They stop with the page's pause button.
const threads = createThreads($(".hero-threads"), {
  color: "#b6f23d", lineCount: 90, thickness: .6, softness: 1.3, amplitude: 1.7, distance: .4, waves: 1.05,
  speed: .6, split: .04, fray: .5, angle: 25, taper: .85, brightness: 1.4, parting: 0,
  enableMouseInteraction: true, fade: 0, opacity: 1,
  calm, paused: () => root.classList.contains("is-paused"),
});
if (threads) motionToggle.addEventListener("click", threads.wake);
