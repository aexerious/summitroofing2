/* Threads, adapted for Summit Roofing from React Bits (https://reactbits.dev), MIT + Commons Clause.
   Copyright (c) 2026 David Haz. Full terms: assets/vendor/react-bits-LICENSE.md
   Changes: React replaced with plain DOM code; pause and reduced motion are read live from the page,
   and reduced motion also turns off cursor steering. The shaders are the original ones. */
(() => {
  const LINE_VERTEX = `#version 300 es
  precision highp float;
  in vec2 aPoint;
  uniform float uTime;
  uniform vec2 uResolution;
  uniform vec2 uFrame;
  uniform float uAmplitude;
  uniform float uDistance;
  uniform vec2 uMouse;
  uniform float uCount;
  uniform float uThickness;
  uniform float uSoftness;
  uniform float uWaves;
  uniform float uSplit;
  uniform float uFray;
  uniform float uSeed;
  uniform vec2 uTurn;
  uniform vec4 uPart;
  uniform float uTaper;
  out float vEdge;
  out float vBand;
  out float vDraw;
  out float vAlpha;
  out float vIndex;

  float Perlin2D(vec2 P) {
    vec2 Pi = floor(P);
    vec4 Pf_Pfmin1 = P.xyxy - vec4(Pi, Pi + 1.0);
    vec4 Pt = vec4(Pi.xy, Pi.xy + 1.0);
    Pt = Pt - floor(Pt * (1.0 / 71.0)) * 71.0;
    Pt += vec2(26.0, 161.0).xyxy;
    Pt *= Pt;
    Pt = Pt.xzxz * Pt.yyww;
    vec4 hash_x = fract(Pt * (1.0 / 951.135664));
    vec4 hash_y = fract(Pt * (1.0 / 642.949883));
    vec4 grad_x = hash_x - 0.49999;
    vec4 grad_y = hash_y - 0.49999;
    vec4 grad_results = inversesqrt(grad_x * grad_x + grad_y * grad_y) * (grad_x * Pf_Pfmin1.xzxz + grad_y * Pf_Pfmin1.yyww);
    grad_results *= 1.4142135623730950;
    vec2 blend = Pf_Pfmin1.xy * Pf_Pfmin1.xy * Pf_Pfmin1.xy * (Pf_Pfmin1.xy * (Pf_Pfmin1.xy * 6.0 - 15.0) + 10.0);
    vec4 blend2 = vec4(blend, vec2(1.0 - blend));
    return dot(grad_results, blend2.zxzx * blend2.wwyy);
  }

  void main() {
    float perc = float(gl_InstanceID) / uCount;
    float x = aPoint.x;
    float pixel = 1.0 / max(uResolution.x, uResolution.y);
    float splitPoint = uSplit + perc * uFray;
    float amplitudeNormal = smoothstep(splitPoint, max(0.7, splitPoint + 0.2), x);
    float finalAmplitude = amplitudeNormal * 0.5 * uAmplitude * (1.0 + (uMouse.y - 0.5) * 0.2);
    float timeScaled = uTime / 10.0 + (uMouse.x - 0.5);
    float blur = smoothstep(splitPoint, splitPoint + 0.05, x) * perc;
    float xnoise = mix(
      Perlin2D(vec2(timeScaled * 2.5 + uSeed, (x * uWaves + perc) * 2.5)),
      Perlin2D(vec2(timeScaled * 3.5 + uSeed, (x * uWaves + timeScaled) * 3.5)) / 1.5,
      x * 0.3
    );
    float y = 0.5 + (perc - 0.5) * uDistance + xnoise / 2.0 * finalAmplitude;
    vec2 local = vec2((x - 0.5) * uFrame.x, (y - 0.5) * uFrame.y);
    if (uPart.z > 0.0) {
      vec2 delta = local - uPart.xy;
      float reach = uPart.w;
      float pull = exp(-dot(delta, delta) / (reach * reach));
      local.y += delta.y * pull * uPart.z;
    }
    float width = 7.0 * uThickness * pixel * (1.0 - perc);
    float band = (width / 2.0 + 10.0 * uSoftness * pixel * blur) * uFrame.y;
    float draw = max(band, 1.0);
    local.y += aPoint.y * draw;
    vec2 turned = vec2(local.x * uTurn.x - local.y * uTurn.y, local.x * uTurn.y + local.y * uTurn.x);
    gl_Position = vec4(turned / (uResolution * 0.5), 0.0, 1.0);
    vEdge = aPoint.y * draw;
    vBand = band;
    vDraw = draw;
    vAlpha = 1.0 - smoothstep(0.0, 1.0, pow(perc, 0.3)) * uTaper;
    vIndex = perc;
  }`;

  const LINE_FRAGMENT = `#version 300 es
  precision highp float;
  in float vEdge;
  in float vBand;
  in float vDraw;
  in float vAlpha;
  in float vIndex;
  uniform vec3 uColor;
  uniform vec3 uAccent;
  out vec4 outColor;
  void main() {
    float coverage = (1.0 - smoothstep(0.0, vDraw, abs(vEdge))) * (vBand / vDraw) * vAlpha;
    outColor = vec4(mix(uColor, uAccent, vIndex) * coverage, coverage);
  }`;

  const SCREEN_VERTEX = `#version 300 es
  in vec2 aPosition;
  out vec2 vUv;
  void main() {
    vUv = aPosition * 0.5 + 0.5;
    gl_Position = vec4(aPosition, 0.0, 1.0);
  }`;

  const SCREEN_FRAGMENT = `#version 300 es
  precision highp float;
  in vec2 vUv;
  uniform sampler2D uLines;
  uniform vec2 uResolution;
  uniform float uFade;
  uniform float uOpacity;
  uniform float uCurve;
  out vec4 outColor;

  float smootherstep(float edge, float x) {
    float t = clamp(x / edge, 0.0, 1.0);
    return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
  }

  void main() {
    vec4 lines = texture(uLines, vUv);
    float alpha = lines.a;
    vec3 color = alpha > 0.0001 ? lines.rgb / alpha : vec3(0.0);
    float mask = uOpacity;
    if (uFade > 0.0) {
      vec2 px = vUv * uResolution;
      float edge = uFade * min(uResolution.x, uResolution.y) * 0.5;
      mask *= smootherstep(edge, px.x) * smootherstep(edge, uResolution.x - px.x);
      mask *= smootherstep(edge, px.y) * smootherstep(edge, uResolution.y - px.y);
    }
    outColor = vec4(color * pow(alpha, uCurve), alpha) * mask;
  }`;

  const MAX_RENDER_DIM = 1920;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const toRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

  function link(gl, vertexSource, fragmentSource) {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
  }

  function uniforms(gl, program) {
    const found = {};
    for (let i = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
      const { name } = gl.getActiveUniform(program, i);
      found[name] = gl.getUniformLocation(program, name);
    }
    return found;
  }

  function mesh(gl, program, attribute) {
    const vao = gl.createVertexArray();
    const buffer = gl.createBuffer();
    const location = gl.getAttribLocation(program, attribute);
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0);
    return { vao, fill: (points) => { gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW); } };
  }

  /* Draws into the canvas inside container. Returns { wake }, or null without WebGL 2,
     which leaves the plain background. Colors are #rrggbb. */
  window.createThreads = (container, {
    color = "#ffffff", accentColor = color, amplitude = 1.7, distance = .4, enableMouseInteraction = false,
    lineCount = 90, thickness = .6, softness = 1.3, speed = .6, waves = 1.05, split = .04, fray = .5, angle = 25,
    seed = 0, parting = 0, taper = .85, brightness = 1.4, fade = 0, opacity = 1, calm, paused = () => false,
  }) => {
    const canvas = container.querySelector("canvas");
    const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
    if (!gl) return null;
    const lines = link(gl, LINE_VERTEX, LINE_FRAGMENT);
    const screen = link(gl, SCREEN_VERTEX, SCREEN_FRAGMENT);
    if (!lines || !screen) return null;

    const line = uniforms(gl, lines), out = uniforms(gl, screen);
    const strip = mesh(gl, lines, "aPoint"), cover = mesh(gl, screen, "aPosition");
    cover.fill([-1, -1, 3, -1, -1, 3]);
    const target = gl.createTexture();
    const framebuffer = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, target);
    for (const name of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, name, gl.NEAREST);
    for (const name of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, name, gl.CLAMP_TO_EDGE);

    const main = toRgb(color), accent = toRgb(accentColor);
    const cos = Math.cos(angle * Math.PI / 180), sin = Math.sin(angle * Math.PI / 180);
    const state = {
      time: 0, width: 1, segments: 0, mouse: [.5, .5], targetMouse: [.5, .5],
      pointer: [0, 0], targetPointer: [0, 0], presence: 0, inside: false,
    };
    let raf = 0, last = 0, visible = true;

    function render() {
      const w = canvas.width, h = canvas.height;
      const scale = w / state.width;
      const px = state.pointer[0] * scale, py = state.pointer[1] * scale;

      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(lines);
      gl.uniform1f(line.uTime, state.time);
      gl.uniform2f(line.uResolution, w, h);
      gl.uniform2f(line.uFrame, Math.abs(w * cos) + Math.abs(h * sin), Math.abs(w * sin) + Math.abs(h * cos));
      gl.uniform1f(line.uAmplitude, amplitude);
      gl.uniform1f(line.uDistance, distance);
      gl.uniform2f(line.uMouse, ...state.mouse);
      gl.uniform1f(line.uCount, lineCount);
      gl.uniform1f(line.uThickness, thickness);
      gl.uniform1f(line.uSoftness, softness);
      gl.uniform1f(line.uWaves, waves);
      gl.uniform1f(line.uSplit, split);
      gl.uniform1f(line.uFray, fray);
      gl.uniform1f(line.uSeed, seed * 13.37);
      gl.uniform2f(line.uTurn, cos, sin);
      gl.uniform4f(line.uPart, px * cos + py * sin, -px * sin + py * cos, parting * state.presence * 2, Math.min(w, h) * .16);
      gl.uniform1f(line.uTaper, taper);
      gl.uniform3f(line.uColor, ...main);
      gl.uniform3f(line.uAccent, ...accent);
      gl.bindVertexArray(strip.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (state.segments + 1) * 2, lineCount);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      gl.disable(gl.BLEND);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(screen);
      gl.uniform1i(out.uLines, 0);
      gl.uniform2f(out.uResolution, w, h);
      gl.uniform1f(out.uFade, fade);
      gl.uniform1f(out.uOpacity, opacity);
      gl.uniform1f(out.uCurve, 2 / brightness);
      gl.bindVertexArray(cover.vao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    function resize() {
      const width = Math.max(1, container.clientWidth), height = Math.max(1, container.clientHeight);
      const dpr = Math.min(devicePixelRatio || 1, 2, MAX_RENDER_DIM / Math.max(width, height));
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      state.width = width;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, canvas.width, canvas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);
      const segments = clamp(Math.round(width / 3), 96, 640);
      if (segments !== state.segments) {
        state.segments = segments;
        strip.fill(Array.from({ length: segments + 1 }, (_, i) => [i / segments, -1, i / segments, 1]).flat());
      }
      render();
    }

    function frame(now) {
      raf = 0;
      if (!visible || document.hidden) return;
      const dt = last ? Math.min(.05, (now - last) / 1000) : 1 / 60;
      last = now;
      const moving = !paused() && !calm.matches;
      if (moving) state.time += dt * speed;
      const ease = (from, to, rate) => from + (to - from) * (1 - Math.exp(-dt * rate));
      const present = state.inside && parting > 0 ? 1 : 0;
      state.mouse = state.mouse.map((value, i) => ease(value, state.targetMouse[i], 3));
      state.pointer = state.pointer.map((value, i) => ease(value, state.targetPointer[i], 10));
      state.presence = ease(state.presence, present, 4);
      render();
      const settling = state.mouse.some((value, i) => Math.abs(state.targetMouse[i] - value) > .0005)
        || (parting > 0 && state.pointer.some((value, i) => Math.abs(state.targetPointer[i] - value) > .05))
        || Math.abs(present - state.presence) > .002;
      if (moving || settling) raf = requestAnimationFrame(frame);
      else last = 0;
    }

    const wake = () => { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame); };
    const leave = () => { state.inside = false; state.targetMouse = [.5, .5]; wake(); };

    if (enableMouseInteraction || parting > 0) {
      addEventListener("pointermove", (event) => {
        if (calm.matches || !visible) return;
        const box = container.getBoundingClientRect();
        const x = (event.clientX - box.left) / box.width, y = (event.clientY - box.top) / box.height;
        if (x < 0 || x > 1 || y < 0 || y > 1) { if (state.inside) leave(); return; }
        if (enableMouseInteraction) state.targetMouse = [x, 1 - y];
        state.targetPointer = [(x - .5) * box.width, (.5 - y) * box.height];
        if (!state.inside && state.presence < .01) state.pointer = [...state.targetPointer];
        state.inside = true;
        wake();
      }, { passive: true });
      document.documentElement.addEventListener("pointerleave", leave);
    }
    document.addEventListener("visibilitychange", () => { last = 0; wake(); });
    calm.addEventListener("change", leave);
    new ResizeObserver(resize).observe(container);
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; last = 0; wake(); }).observe(container);
    resize();
    wake();
    return { wake };
  };
})();
