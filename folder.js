/* Folder, adapted for Summit Roofing from React Bits (https://reactbits.dev), MIT + Commons Clause.
   Copyright (c) 2026 David Haz. Full terms: assets/vendor/react-bits-LICENSE.md
   Changes: React replaced with plain DOM code; the "flap" mode and "solid" look kept, the book mode
   and glass renderer left out; sheets wrap to two rows in narrow cards and return when it closes. */
(() => {
  const TAU = Math.PI * 2;
  const STEP = 1 / 240;
  const REST = [
    { x: .16, rise: 0, r: 3 }, { x: -.17, rise: .05, r: -3.5 }, { x: 0, rise: .1, r: .5 },
    { x: .25, rise: .08, r: 5 }, { x: -.25, rise: .09, r: -5.5 }, { x: .08, rise: .12, r: 1.5 },
  ];
  const SPREAD_TURN = [4, -5, 3, -6, 5, -3];
  const SPREAD_DROP = [.03, -.04, .05, -.02, .04, -.05];
  const DROP_TURN = [-6, 4, -3, 7, -5, 3];
  const ANGLES = { open: -64, receive: -30, peek: -15, rest: 0 };

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  /* 4 x 4 matrices, column by column, as matrix3d() wants them */
  const multiply = (a, b) => {
    const out = new Array(16);
    for (let col = 0; col < 4; col++) for (let row = 0; row < 4; row++) {
      out[col * 4 + row] = a[row] * b[col * 4] + a[4 + row] * b[col * 4 + 1] + a[8 + row] * b[col * 4 + 2] + a[12 + row] * b[col * 4 + 3];
    }
    return out;
  };
  const chain = (...list) => list.reduce(multiply);
  const move = (x, y, z = 0) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
  const stretch = (x, y) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const turned = (degrees, make) => make(Math.cos(degrees * Math.PI / 180), Math.sin(degrees * Math.PI / 180));
  const turnX = (d) => turned(d, (c, s) => [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]);
  const turnY = (d) => turned(d, (c, s) => [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]);
  const turnZ = (d) => turned(d, (c, s) => [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const toCss = (m) => `matrix3d(${m.map((v) => (Math.abs(v) < 1e-7 ? 0 : +v.toFixed(6))).join(",")})`;

  function measure(stage, count, labelWidth) {
    const room = stage.clientWidth;
    const rows = room < 480 ? 2 : 1;
    const scale = rows === 2 ? clamp(room / 330, .8, 1) : Math.min(1.2, room / 520);
    const w = 224 * scale, h = 176 * scale, tabH = 20 * scale, r = 12 * scale;
    const shoulder = tabH * .75;
    const frontTop = tabH + h * .3;
    const maxTab = w - r * 2 - shoulder * 2 - 10 * scale;
    const tabW = clamp(labelWidth * scale + 14 * scale + shoulder, Math.min(w * .3, maxTab), maxTab);
    const docW = w * .54;
    return {
      rows, scale, w, h, tabH, r, shoulder, frontTop, docW, tabW, count,
      docH: docW * 1.22, frontH: tabH + h - frontTop, tabX: w - r - 5 * scale - shoulder - tabW,
      sink: (rows === 2 ? 88 : 34) * scale, // how far the folder drops to make room for the sheets
    };
  }

  const backPath = ({ w, h, tabX, tabW, tabH, shoulder, r }) => `M0 ${tabH + r}Q0 ${tabH} ${r} ${tabH}L${tabX - shoulder} ${tabH}`
    + `C${tabX} ${tabH} ${tabX} 0 ${tabX + shoulder} 0L${tabX + tabW - shoulder} 0C${tabX + tabW} 0 ${tabX + tabW} ${tabH} ${tabX + tabW + shoulder} ${tabH}`
    + `L${w - r} ${tabH}Q${w} ${tabH} ${w} ${tabH + r}L${w} ${tabH + h - r}Q${w} ${tabH + h} ${w - r} ${tabH + h}L${r} ${tabH + h}Q0 ${tabH + h} 0 ${tabH + h - r}Z`;

  function place(rank, count, phase, g, pointer) {
    if (phase === "open") {
      if (g.rows === 2) {
        const fit = .94, gap = 10 * g.scale;
        return {
          x: g.w / 2 + (rank % 2 - .5) * (g.docW * fit + gap),
          y: g.tabH + g.h * .16 - (Math.ceil(count / 2) - 1 - Math.floor(rank / 2)) * (g.docH * fit + gap) + g.sink,
          z: 0, r: SPREAD_TURN[rank] * .3, s: fit,
        };
      }
      const gap = 12 * g.scale;
      const fit = Math.min(.94, (g.w * 2.3 - gap * (count - 1)) / (count * g.docW));
      return {
        x: g.w / 2 + (rank - (count - 1) / 2) * (g.docW * fit + gap),
        y: g.tabH - g.h * .02 + SPREAD_DROP[rank] * g.h * .7 + g.sink,
        z: 0, r: SPREAD_TURN[rank] * .55, s: fit,
      };
    }
    const rest = REST[rank];
    const floor = g.tabH + g.h - 5 * g.scale - g.docH / 2;
    const x = g.w / 2 + rest.x * g.w * (phase === "receive" ? 1.7 : phase === "peek" ? 1.3 : 1);
    if (phase === "rest") return { x, y: floor - rest.rise * g.h, z: 0, r: rest.r, s: 1 };
    const near = phase === "peek" && pointer !== null ? Math.max(0, 1 - Math.abs(pointer - x) / (g.w * .32)) : 0;
    return { x, y: floor - (rest.rise + (phase === "receive" ? .03 : .1)) * g.h - near * near * g.h * .09, z: 0, r: rest.r * 1.6, s: 1 };
  }

  /* root holds .folder-toggle, .folder-ground, .folder-back, .folder-front and the .folder-item buttons.
     stage is the area sheets may be dropped in. */
  window.createFolder = (root, { stage, calm, tilt = .5, bounce = .4, speed = 1, onOpenChange, onSelect, keepOpen = () => false }) => {
    const part = (name) => root.querySelector(`.folder-${name}`);
    const [toggleButton, ground, back, front, tabText] = ["toggle", "ground", "back", "front", "tab-text"].map(part);
    const nodes = [...root.querySelectorAll(".folder-item")];
    const count = nodes.length;
    const spring = (value) => ({ value, velocity: 0 });
    const snap = (s, value) => { s.value = value; s.velocity = 0; };

    let g;
    const state = {
      open: false, raf: 0, last: 0, hovered: false, pressed: false, pointerX: 0, pointerY: 0, deskX: 0, deskY: 0,
      hoveredItem: -1, phase: "rest", previous: "rest", changedAt: 0, drag: null, receiving: false, receiveUntil: 0,
      suppressClick: false, drops: 0, intro: calm.matches ? "done" : "wait", introStart: 0, appear: 1,
      front: spring(0), rx: spring(0), ry: spring(0), lift: spring(0), squash: spring(1), sink: spring(0),
    };
    const items = nodes.map((node, rank) => ({
      node, rank, out: false, layer: "inside", elevated: false, insertUntil: 0, outX: 0, outY: 0, outR: 0, outOrder: 0, localX: 0, localY: 0,
      x: spring(0), y: spring(0), z: spring(0), r: spring(0), s: spring(1), hover: spring(0), mx: spring(0), my: spring(0), alpha: spring(1),
    }));

    const integrate = (s, target, omega, zeta, dt) => {
      const steps = Math.max(1, Math.ceil(dt / STEP));
      for (let i = 0; i < steps; i++) {
        s.velocity += (omega * omega * (target - s.value) - 2 * zeta * omega * s.velocity) * dt / steps;
        s.value += s.velocity * dt / steps;
      }
      return Math.abs(target - s.value) > .01 || Math.abs(s.velocity) > .01;
    };

    const toDesk = (clientX, clientY) => {
      const box = root.getBoundingClientRect();
      return [clientX - box.left, clientY - box.top];
    };
    const overFolder = (x, y) => x >= 0 && x <= g.w && y >= state.sink.value && y <= state.sink.value + g.tabH + g.h;
    const inPocket = (item) => {
      if (state.front.value < -45) return false;
      const halfW = g.docW * item.s.value / 2, halfH = g.docH * item.s.value / 2;
      return item.y.value + halfH > g.frontTop + state.sink.value + 4 * g.scale && item.x.value + halfW > 0 && item.x.value - halfW < g.w;
    };
    const velocityOf = (samples) => {
      if (samples.length < 2) return [0, 0];
      const first = samples[0], last = samples[samples.length - 1];
      const span = Math.max(.016, (last[0] - first[0]) / 1000);
      return [(last[1] - first[1]) / span, (last[2] - first[2]) / span];
    };

    function frame(now) {
      state.raf = 0;
      const still = calm.matches;
      const time = now / 1000;
      const dt = state.last ? Math.min(.05, (now - state.last) / 1000) : 1 / 60;
      state.last = now;
      const zeta = still ? 1 : 1 - .72 * bounce;
      const itemOmega = TAU * 2.1 * speed, soft = TAU * 1.6 * speed;
      const phase = state.open ? "open" : state.receiving || time < state.receiveUntil ? "receive"
        : state.hovered && !still && !state.drag?.active ? "peek" : "rest";
      if (phase !== state.phase) { state.previous = state.phase; state.phase = phase; state.changedAt = now; }
      const elapsed = (now - state.changedAt) / 1000;
      let busy = time < state.receiveUntil;

      // Arrival: sheets drop in one after another, then the flap closes over them
      if (state.intro === "run" && (state.open || state.drag?.active)) state.intro = "done";
      const introTime = state.intro === "run" ? time - state.introStart : 0;
      const closeAt = (.46 + count * .085) / speed;
      const dropAt = (rank) => (.16 + (count - 1 - rank) * .085) / speed;
      const introPose = (item, slot) => ({ ...slot, y: slot.y - g.h * .8 - g.docH * .5, r: slot.r + (item.rank % 2 ? 9 : -7) });
      const holding = state.intro === "wait" || (state.intro === "run" && introTime < closeAt);
      if (state.intro === "run") {
        busy = true;
        if (introTime > closeAt + 1 / speed) state.intro = "done";
      }
      const appear = state.intro === "wait" ? 0 : state.intro === "run" ? clamp(introTime * speed / .34, 0, 1) : 1;
      state.appear = 1 - (1 - appear) ** 3;
      if (state.intro === "wait") {
        snap(state.front, -42);
        for (const item of items) {
          const pose = introPose(item, place(item.rank, count, "rest", g));
          for (const key of ["x", "y", "z", "r", "s"]) snap(item[key], pose[key]);
          snap(item.alpha, 0);
        }
        write();
        state.last = 0;
        return;
      }

      const settling = state.previous === "open" && phase !== "open" && !still && elapsed < (.06 + .035 * count) / speed;
      if (settling) busy = true;
      busy = integrate(state.front, holding ? -42 : ANGLES[settling ? "open" : phase], TAU * 2 * speed, zeta, dt) || busy;
      if (state.front.value > 0) {
        state.front.value *= -1;
        state.front.velocity *= -(.2 + .35 * bounce);
      }
      const engaged = state.hovered && !still;
      busy = integrate(state.rx, engaged ? -state.pointerY * 8 * tilt : 0, soft, 1, dt) || busy;
      busy = integrate(state.ry, engaged ? state.pointerX * 10 * tilt : 0, soft, 1, dt) || busy;
      busy = integrate(state.lift, state.hovered && phase !== "open" ? 1 : 0, soft, 1, dt) || busy;
      busy = integrate(state.squash, state.pressed && !still ? .975 : 1, TAU * 3.2, .6, dt) || busy;
      busy = integrate(state.sink, state.open ? g.sink : 0, soft, 1, dt) || busy;

      const opening = phase === "open";
      const drag = state.drag?.active ? state.drag : null;
      const hover = state.hoveredItem;
      const lead = !drag && hover >= 0 && !items[hover].out && opening ? place(hover, count, "open", g) : null;
      const pointer = state.hovered ? (state.pointerX + 1) / 2 * g.w : null;

      items.forEach((item, index) => {
        let target, omega = itemOmega, damping = zeta, lift = 0, fade = 1, magnet = false;
        if (drag?.index === index) {
          const [vx] = velocityOf(drag.samples);
          target = { x: state.deskX + drag.grabX, y: state.deskY + drag.grabY, z: 0, r: still ? 0 : clamp(vx * .012, -14, 14), s: drag.scale * 1.05 };
          omega = TAU * 5; damping = .78; lift = 1.4;
          if (!inPocket(item)) item.elevated = true;
          item.layer = item.elevated ? "drag" : "inside";
        } else if (item.out) {
          target = { x: item.outX, y: item.outY, z: 0, r: item.outR, s: item.outS };
          magnet = hover === index;
          lift = magnet ? 1 : .15;
          item.layer = "out";
        } else {
          const delay = still ? 0 : (opening ? .05 + item.rank * .045 : item.rank * .03) / speed;
          const active = elapsed >= delay ? phase : state.previous;
          if (elapsed < delay) busy = true;
          target = place(item.rank, count, active, g, pointer);
          item.layer = "inside";
          if (state.intro === "run" && introTime < dropAt(item.rank)) {
            target = introPose(item, target);
            fade = 0;
          } else if (item.insertUntil > time) {
            busy = true;
            target.y = Math.min(target.y, g.frontTop + state.sink.value - g.docH * .5 * target.s - 8 * g.scale);
            item.layer = "drag";
            lift = .6;
          } else {
            item.elevated = false;
            if (active === "open") {
              lift = .2;
              if (lead && hover === index) {
                target = { ...target, y: target.y - 6 * g.scale, r: target.r * .2, s: target.s * 1.05 };
                lift = 1;
                magnet = true;
              } else if (lead && g.rows === 1) {
                const distance = target.x - lead.x;
                target.x += Math.sign(distance) * 12 * g.scale * Math.max(0, 1 - Math.abs(distance) / (g.w * 1.1));
              }
            }
          }
        }
        busy = integrate(item.x, target.x, omega, damping, dt) || busy;
        // Sheets land on the bottom of the pocket. The target stops there too, or a tilted sheet would never settle
        let floor = Infinity;
        if (item.layer === "inside" && !opening) {
          const turn = item.r.value * Math.PI / 180;
          floor = g.tabH + g.h + state.sink.value - 2 * g.scale
            - (g.docW * Math.abs(Math.sin(turn)) + g.docH * Math.abs(Math.cos(turn))) * item.s.value / 2;
        }
        busy = integrate(item.y, Math.min(target.y, floor), omega, damping, dt) || busy;
        if (item.y.value > floor) {
          item.y.value = floor;
          if (item.y.velocity > 0) item.y.velocity *= -.25;
        }
        busy = integrate(item.z, target.z, itemOmega, zeta, dt) || busy;
        busy = integrate(item.r, target.r, omega, damping, dt) || busy;
        busy = integrate(item.s, target.s, itemOmega, zeta, dt) || busy;
        busy = integrate(item.hover, lift, itemOmega, zeta, dt) || busy;
        busy = integrate(item.alpha, fade, TAU * 3 * speed, 1, dt) || busy;
        busy = integrate(item.mx, magnet && !still ? item.localX * 7 * g.scale : 0, soft, .85, dt) || busy;
        busy = integrate(item.my, magnet && !still ? item.localY * 7 * g.scale : 0, soft, .85, dt) || busy;
      });

      write();
      if (busy || drag) state.raf = requestAnimationFrame(frame);
      else state.last = 0;
    }

    function write() {
      const { w, h, tabH, frontH, docW, docH, scale } = g;
      const theta = state.front.value, angle = theta * Math.PI / 180;
      const zoom = (1 + state.lift.value * .012) * state.squash.value * (.94 + .06 * state.appear);
      root.style.opacity = state.appear < .999 ? state.appear.toFixed(3) : "";
      const desk = chain(move(w / 2, tabH + h / 2), turnX(state.rx.value), turnY(state.ry.value), stretch(zoom, zoom), move(-w / 2, -tabH - h / 2));
      const folder = multiply(desk, move(0, state.sink.value));
      back.style.transform = toggleButton.style.transform = toCss(folder);
      tabText.style.opacity = (1 - clamp((-theta - 18) / 26, 0, 1) * .35).toFixed(3);
      front.style.transform = toCss(chain(folder, move(0, tabH + h, 2 * scale), turnX(theta), move(0, -frontH)));
      const light = (Math.sin(angle) * .5 + Math.cos(angle) * .86) / .86;
      front.style.setProperty("--dim", clamp((1 - light) * .09, 0, .5).toFixed(3));
      front.style.setProperty("--mark", (1 - clamp((-theta - 16) / 24, 0, 1)).toFixed(3));
      ground.style.transform = toCss(multiply(folder, move(0, tabH + h)));
      const outs = items.filter((item) => item.layer === "out").sort((a, b) => a.outOrder - b.outOrder);
      items.forEach((item, index) => {
        item.node.style.transform = toCss(chain(
          desk, move(item.x.value + item.mx.value, item.y.value + item.my.value, 3 * scale + item.z.value + item.hover.value * 26 * scale),
          turnZ(item.r.value), stretch(item.s.value, item.s.value), move(-docW / 2, -docH / 2)));
        item.node.style.zIndex = item.layer === "drag" ? 80 : item.layer === "out" ? 50 + outs.indexOf(item)
          : state.phase === "open" && state.hoveredItem === index ? 30 : 10 + count - item.rank;
        item.node.style.setProperty("--lift", clamp(item.hover.value, 0, 2.4).toFixed(3));
        item.node.style.opacity = item.alpha.value < .995 ? Math.max(0, item.alpha.value).toFixed(3) : "";
      });
    }

    const wake = () => { if (!state.raf) state.raf = requestAnimationFrame(frame); };

    function size() {
      const probe = tabText.cloneNode(true);
      probe.style.cssText = "position:absolute;width:auto;left:0;visibility:hidden;font-size:10.5px";
      root.append(probe);
      g = measure(stage, count, probe.offsetWidth);
      probe.remove();
      for (const [name, value] of Object.entries({ w: g.w, h: g.h, "tab-h": g.tabH, "front-h": g.frontH, r: g.r, "doc-w": g.docW, "doc-h": g.docH, "tab-x": g.tabX, "tab-w": g.tabW, depth: Math.max(g.w, g.h) * 5 })) {
        root.style.setProperty(`--${name}`, `${value.toFixed(2)}px`);
      }
      root.style.setProperty("--scale", g.scale.toFixed(4));
      const shape = backPath(g);
      back.style.clipPath = `path("${shape}")`;
      toggleButton.querySelector("path").setAttribute("d", shape);
      for (const item of items) item.out = false;
      wake();
    }

    function sync() { // sheets are only controls while they can be used
      root.toggleAttribute("data-open", state.open);
      toggleButton.setAttribute("aria-expanded", String(state.open));
      for (const item of items) {
        const usable = state.open || item.out;
        item.node.tabIndex = usable ? 0 : -1;
        item.node.toggleAttribute("aria-hidden", false);
        if (!usable) item.node.setAttribute("aria-hidden", "true");
      }
    }

    function setOpen(open) {
      if (open === state.open) return;
      if (!open && nodes.includes(document.activeElement)) toggleButton.focus({ preventScroll: true });
      state.open = open;
      for (const item of items) item.out = false;
      sync();
      onOpenChange?.(open);
      wake();
    }

    function drop(drag, cancelled) {
      const item = items[drag.index];
      state.receiving = false;
      root.removeAttribute("data-dragging");
      const [vx, vy] = cancelled ? [0, 0] : velocityOf(drag.samples);
      const time = performance.now() / 1000;
      if (cancelled || overFolder(state.deskX, state.deskY)) {
        if (item.elevated && !state.open && !calm.matches) {
          item.insertUntil = time + .24 / speed;
          state.receiveUntil = item.insertUntil + .14 / speed;
        }
        item.out = item.elevated = false;
      } else {
        const box = root.getBoundingClientRect(), area = stage.getBoundingClientRect();
        item.outR = clamp(item.r.value * .5 + clamp(vx, -2400, 2400) * .003 + DROP_TURN[drag.index] * .6, -12, 12);
        const cos = Math.cos(item.outR * Math.PI / 180), sin = Math.abs(Math.sin(item.outR * Math.PI / 180));
        const half = drag.scale * .53, edge = 8 * g.scale; // a little over half, for the lift on hover
        const reachX = (g.docW * cos + g.docH * sin) * half + edge, reachY = (g.docW * sin + g.docH * cos) * half + edge;
        const keep = (value, low, high) => clamp(value, low, Math.max(low, high));
        item.out = item.elevated = true;
        item.outX = keep(state.deskX + drag.grabX + clamp(vx, -2400, 2400) * .09, area.left - box.left + reachX, area.right - box.left - reachX);
        item.outY = keep(state.deskY + drag.grabY + clamp(vy, -2400, 2400) * .09, area.top - box.top + reachY, area.bottom - box.top - reachY);
        item.outS = drag.scale;
        item.outOrder = ++state.drops;
      }
      sync();
    }

    root.addEventListener("pointerdown", (event) => {
      if (event.button > 0) return;
      state.suppressClick = false;
      const node = event.target.closest(".folder-item");
      if (!node) state.pressed = true;
      else {
        const [x, y] = toDesk(event.clientX, event.clientY);
        state.deskX = x; state.deskY = y;
        state.drag = { index: nodes.indexOf(node), id: event.pointerId, clientX: event.clientX, clientY: event.clientY, downX: x, downY: y, active: false, samples: [[performance.now(), x, y]] };
        node.setPointerCapture(event.pointerId);
      }
      wake();
    });
    // A closed folder's sheets are hidden from assistive tech, so they must not take focus
    root.addEventListener("mousedown", (event) => { if (event.target.closest('.folder-item[tabindex="-1"]')) event.preventDefault(); });

    root.addEventListener("pointermove", (event) => {
      const drag = state.drag;
      if (drag?.id === event.pointerId) {
        const [x, y] = toDesk(event.clientX, event.clientY);
        state.deskX = x; state.deskY = y;
        const now = performance.now();
        drag.samples.push([now, x, y]);
        while (drag.samples.length > 2 && now - drag.samples[0][0] > 100) drag.samples.shift();
        const item = items[drag.index];
        if (!drag.active && Math.hypot(event.clientX - drag.clientX, event.clientY - drag.clientY) > (event.pointerType === "touch" ? 8 : 4)) {
          drag.active = state.suppressClick = true;
          drag.grabX = item.x.value - drag.downX;
          drag.grabY = item.y.value - drag.downY;
          drag.scale = item.out ? item.outS : item.s.value;
          item.elevated = item.out || !inPocket(item);
          root.setAttribute("data-dragging", "");
        }
        if (drag.active) state.receiving = (item.out || item.elevated) && overFolder(x, y);
        wake();
      }
      if (event.pointerType === "touch") return;
      const box = root.getBoundingClientRect();
      state.pointerX = clamp((event.clientX - box.left) / box.width * 2 - 1, -1.5, 1.5);
      state.pointerY = clamp((event.clientY - box.top) / box.height * 2 - 1, -1.5, 1.5);
      const node = event.target.closest(".folder-item");
      state.hoveredItem = nodes.indexOf(node);
      if (node && !drag?.active) {
        const rect = node.getBoundingClientRect(), item = items[state.hoveredItem];
        item.localX = clamp((event.clientX - rect.left) / rect.width * 2 - 1, -1, 1);
        item.localY = clamp((event.clientY - rect.top) / rect.height * 2 - 1, -1, 1);
      }
      state.hovered = true;
      wake();
    });
    root.addEventListener("pointerleave", (event) => {
      if (event.pointerType === "touch" || state.drag?.active) return;
      state.hovered = state.pressed = false;
      state.hoveredItem = -1;
      wake();
    });
    const release = (event) => {
      state.pressed = false;
      const drag = state.drag;
      if (drag?.id === event.pointerId) {
        state.drag = null;
        if (drag.active) drop(drag, event.type === "pointercancel");
        setTimeout(() => { state.suppressClick = false; }); // the click a drag ends with comes first
      }
      wake();
    };
    addEventListener("pointerup", release);
    addEventListener("pointercancel", release);

    root.addEventListener("click", (event) => {
      if (state.suppressClick) return;
      const index = nodes.indexOf(event.target.closest(".folder-item"));
      if (index >= 0 && (state.open || items[index].out)) onSelect?.(index);
      else setOpen(!state.open);
    });
    root.addEventListener("focusin", ({ target }) => {
      const index = nodes.indexOf(target);
      if (index >= 0 && target.matches(":focus-visible")) { state.hoveredItem = index; items[index].localX = items[index].localY = 0; wake(); }
    });
    root.addEventListener("focusout", () => { if (!state.hovered) { state.hoveredItem = -1; wake(); } });
    document.addEventListener("pointerdown", (event) => { if (state.open && !stage.parentElement.contains(event.target) && !keepOpen()) setOpen(false); });
    document.addEventListener("keydown", (event) => { if (event.key === "Escape" && state.open && !keepOpen()) setOpen(false); });

    new ResizeObserver(size).observe(stage);
    document.fonts.ready.then(size);
    size();
    sync();
    new IntersectionObserver((entries, observer) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      if (state.intro === "wait") { state.intro = "run"; state.introStart = performance.now() / 1000; }
      wake();
    }, { threshold: .4 }).observe(root);

    return { setOpen, items: nodes, state };
  };
})();
