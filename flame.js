/*! flame.js | hotspotter.studio: the hero's "hot" catches fire once the page has
 * loaded, and every other "hot" (How it works, step 2) the first time it scrolls
 * into view; then the flames shrink and fade into its CSS glow (.t-hot in site.css).
 * Glow only, no flames: reduced motion, Save-Data, low-memory devices, a hidden
 * tab, the word off screen, or a device that can't keep the frame rate up
 * (the flames stop and fade at once).
 *
 * The flame renderer (drawFlame and its helpers) is from the "Canvas Fire Button"
 * template (https://instalanding.ai/prompt/canvas-fire-button), whose file header
 * says "license MIT" and names no copyright holder.
 *
 * MIT License
 *
 * Copyright (c) the authors of the Canvas Fire Button template (instalanding.ai)
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
(() => {
  "use strict";
  const words = Array.prototype.slice.call(document.querySelectorAll(".t-hot"));
  const mem = navigator.deviceMemory, net = navigator.connection;
  if (!words.length || matchMedia("(prefers-reduced-motion: reduce)").matches || (net && net.saveData) || (mem && mem < 4)) return;

  const S = Math.sin;

  /* ---- Helpers the renderer needs (from the template's core) ---- */
  const HS = { reduced: false };
  HS.rgba = (c, a) => "rgba(" + c + "," + (a === undefined ? 1 : a) + ")";
  const sprites = {};
  HS.sprite = (c) => {
    let s = sprites[c];
    if (!s) {
      s = sprites[c] = document.createElement("canvas");
      s.width = s.height = 64;
      const g = s.getContext("2d"), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, HS.rgba(c));
      gr.addColorStop(0.35, HS.rgba(c, 0.69));
      gr.addColorStop(1, HS.rgba(c, 0));
      g.fillStyle = gr;
      g.fillRect(0, 0, 64, 64);
    }
    return s;
  };
  // The app's own "Fire" waveform stops; pilot: deep → bright, flame: outer → inner.
  const FIRE = {
    pilot: [[124, 42, 16], [178, 72, 24]],
    flame: [[124, 42, 16], [178, 72, 24], [228, 120, 30], [255, 190, 84]],
    core: [255, 244, 214]
  };
  HS.palette = () => FIRE;

  /* ---- The flame renderer, verbatim from the template ---- */
  const lerp = (a, b, u) => a + (b - a) * u;
  // Stable pseudo-random in [0, 1) from two numbers.
  const hash = (a, b) => {
    const s = S(a * 127.1 + b * 311.7 + 17.3) * 43758.5453;
    return s - Math.floor(s);
  };

  // One teardrop: two symmetric beziers from the base to the tip; lean shifts the tip.
  function teardrop(ctx, cx, by, w, h, lean) {
    ctx.beginPath();
    ctx.moveTo(cx, by + w * 0.95);
    ctx.bezierCurveTo(cx - w * 1.35, by + w * 0.85, cx - w * 1.05 + lean * 0.25, by - h * 0.38, cx + lean, by - h);
    ctx.bezierCurveTo(cx + w * 1.05 + lean * 0.25, by - h * 0.38, cx + w * 1.35, by + w * 0.85, cx, by + w * 0.95);
  }
  function vgrad(ctx, y0, y1, stops) {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    stops.forEach((s) => g.addColorStop(s[0], s[1]));
    return g;
  }

  /* ---- The flame ----
     Draws one flame whose base sits at (cx, by) in backing-store px; s is the
     socket's size in backing px. Bottom up: heat bloom, pilot root (all an
     unlit flame shows), four side tongues, outer → inner teardrops, a hashed
     particle stream, a white-hot core. Everything wobbles on layered sines
     phased by seed. lite: no shadowBlur (one additive sprite stands in for the
     glow) and a third of the particles, for overlays that draw many flames.
     Under reduced motion t is frozen: state still changes the size, nothing
     flickers. Draws only inside the flame's own box; the caller clears. */
  const drawFlame = (ctx, o) => {
    const P = HS.palette(o.pal), F = P.flame, rgba = HS.rgba, lite = o.lite;
    const s = o.s, cx = o.cx, by = o.by, a = o.lit || 0, bo = o.boost || 0, sd = o.seed || 0, hv = o.hover || 0;
    const t = HS.reduced ? 0 : o.t || 0;
    const flick = S(t * 9.1 + sd) * 0.5 + S(t * 14.3 + sd * 2.1) * 0.3 + S(t * 23.7 + sd * 0.7) * 0.2;
    const pH = s * (0.3 + 0.16 * hv), pW = s * (0.1 + 0.03 * hv); // pilot size
    const H = lerp(pH, s * 1.05 * (1.3 + bo), a) * (1 + 0.05 * S(t * 21.7 + sd * 2.3) + 0.04 * flick * (0.5 + a));
    const W = lerp(pW, s * 1.05 * (0.3 + 0.1 * bo), a) * (1 + 0.04 * S(t * 7.7 + sd));
    const lean = s * ((0.05 * S(t * 6.3 + sd) + 0.02 * flick) * (0.4 + a) + (o.lean || 0));
    const rot = (S(t * 17 + sd) * 0.6 + S(t * 29.3 + sd * 1.7) * 0.4) * 0.03 * (0.4 + a);
    const glow = (c, k) => {
      if (!lite) {
        ctx.shadowColor = c;
        ctx.shadowBlur = s * k;
      }
    };
    const gy = by - H * 0.4, gr = H * 0.9;

    ctx.save();
    ctx.translate(cx, by);
    ctx.rotate(rot);
    ctx.translate(-cx, -by);

    // Heat bloom, filled over its own box only.
    if (a > 0.01) {
      if (lite) {
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = a * 0.35; // ≈ the gradient bloom's falloff
        ctx.drawImage(HS.sprite(F[2]), cx - gr, gy - gr, gr * 2, gr * 2);
      } else {
        const g = ctx.createRadialGradient(cx, gy, 0, cx, gy, gr);
        g.addColorStop(0, rgba(F[2], 0.5 * a * (0.8 + 0.3 * bo)));
        g.addColorStop(0.5, rgba(F[0], 0.18 * a));
        g.addColorStop(1, rgba(F[0], 0));
        ctx.fillStyle = g;
        ctx.fillRect(cx - gr, gy - gr, gr * 2, gr * 2);
      }
    }

    // Pilot root.
    ctx.globalCompositeOperation = "lighter";
    glow(rgba(P.pilot[1], 0.9), 0.3);
    ctx.globalAlpha = 0.6 + 0.35 * (1 - a);
    teardrop(ctx, cx, by, lerp(pW, W * 0.6, a), lerp(pH, H * 0.2, a), lean * 0.3);
    ctx.fillStyle = vgrad(ctx, by + pW, by - pH, [[0, rgba(P.pilot[0])], [0.5, rgba(P.pilot[1])], [1, rgba(P.pilot[1], 0.2)]]);
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";

    if (a > 0.01) {
      // Side tongues, each licking on its own rhythm.
      [-0.55, 0.5, -0.2, 0.28].forEach((side, q) => {
        const lick = 0.5 + 0.5 * S(t * (5.1 + q * 2.3) + sd * 1.7 + q * 2.1);
        ctx.globalAlpha = a * (0.45 + 0.3 * lick);
        glow(rgba(F[1]), 0.2);
        teardrop(ctx, cx + W * side, by + s * 0.02, W * (0.42 + 0.12 * lick), H * (0.45 + 0.45 * lick), lean * 1.6 + W * side * 0.9);
        ctx.fillStyle = vgrad(ctx, by, by - H, [[0, rgba(F[0])], [0.45, rgba(F[1])], [1, rgba(F[2], 0)]]);
        ctx.fill();
      });

      // Outer → inner teardrops, each with its own glow.
      [[1.12, 0.96], [0.98, 0.9], [0.8, 0.76], [0.6, 0.6]].forEach((k, i) => {
        const wob = 0.07 * S(t * (8.3 + i * 3.7) + sd + i * 1.3) + 0.04 * S(t * (19.1 + i * 5.3) + sd * 2 + i);
        const c = rgba(F[i]);
        ctx.globalAlpha = a * (i ? 0.72 : 0.6);
        glow(c, 0.22 + 0.14 * bo);
        teardrop(ctx, cx, by + s * 0.015 * i, W * k[0], H * k[1] * (1 + wob), lean * (1.15 - i * 0.2));
        ctx.fillStyle = c;
        ctx.fill();
      });
      ctx.shadowBlur = 0;

      // Particles rising through the flame: a stream indexed by time and run
      // through the hash, so it is stable rather than random per frame. ~14%
      // are wisps that break off past the tip.
      if (!HS.reduced) {
        const sp = P.sp || (P.sp = F.map((c) => HS.sprite(c))), rate = lite ? 50 : 150;
        ctx.globalCompositeOperation = "lighter";
        for (let j = Math.ceil((t - 0.85) * rate); j <= t * rate; j++) {
          const k = sd * 7919 + j, u = (t - j / rate) / (0.4 + 0.45 * hash(k, 1));
          if (u >= 1) continue;
          const wisp = hash(k, 7) < 0.14, rise = Math.pow(u, 0.85) * (wisp ? 1.35 : 1);
          const r = W * (wisp ? 0.5 : 1.15) * (1 - 0.72 * u) * (0.7 + 0.5 * hash(k, 5));
          const x = cx + lean * rise * 1.4 + (hash(k, 2) - 0.5) * 1.7 * W * (1 - Math.min(1, rise) * 0.85) + S(t * 7.3 + hash(k, 3) * 6.28 + u * 5) * s * 0.07 * u;
          const y = by - H * 1.02 * rise * (0.85 + 0.3 * hash(k, 4));
          ctx.globalAlpha = a * Math.pow(1 - u, 1.1) * Math.min(1, u * 3) * 0.42;
          ctx.drawImage(sp[3 - Math.min(3, (u * 3.6 + hash(k, 6) * 0.9) | 0)], x - r, y - r, r * 2, r * 2);
        }
        ctx.globalCompositeOperation = "source-over";
      }

      // White-hot core at the base.
      ctx.globalAlpha = a * 0.85;
      glow(rgba(P.core), 0.16);
      teardrop(ctx, cx, by + s * 0.07, W * 0.28, H * 0.26, lean * 0.4);
      ctx.fillStyle = vgrad(ctx, by + W * 0.4, by - H * 0.34, [[0.6, rgba(P.core)], [1, rgba(F[3])]]);
      ctx.fill();
    }
    ctx.restore();
  };

  /* ---- Hot Spotter's own code: one ignition, then the glow ---- */
  const IGNITE = 0.35, HOLD = 1.5, FADE = 1.0; // seconds
  const N = 5, PEAK = 0.9, FLARE = 0.4; // flames along the word; their size; the ignition's extra height

  // The canvas is placed in the line of text that holds the word (the hero's lede,
  // a step heading); site.css isolates and positions that element.
  function ignite(word) {
    const host = word.closest("h1, h3, p");
    if (!host || document.hidden) return;
    const hr = host.getBoundingClientRect(), wr = word.getBoundingClientRect();
    if (wr.bottom < 0 || wr.top > innerHeight) return; // the word isn't on screen
    const cv = document.createElement("canvas"), ctx = cv.getContext && cv.getContext("2d");
    if (!ctx) return;

    // The canvas covers the word, with room above for the flames and beside it for their bloom.
    // z-index -2 puts it behind the letters (the word is -1 in its line's isolated stack), so "hot" stays readable.
    const fs = parseFloat(getComputedStyle(word).fontSize), side = fs * 0.9, up = fs * 1.3;
    const W = wr.width + side * 2, H = wr.height + up + fs * 0.3, d = Math.min(2, devicePixelRatio || 1);
    cv.setAttribute("aria-hidden", "true");
    cv.style.cssText = "position:absolute;z-index:-2;pointer-events:none;left:" + (wr.left - hr.left - side) + "px;top:" + (wr.top - hr.top - up) + "px;width:" + W + "px;height:" + H + "px";
    cv.width = Math.round(W * d);
    cv.height = Math.round(H * d);
    host.appendChild(cv);

    const s = fs * 0.4 * d, by = (up + wr.height * 0.22 + fs * 0.12) * d;
    let t0 = 0, last = 0, frames = 0, slow = 0, done = false;
    const end = (fast) => {
      done = true;
      if (!fast) return cv.remove();
      cv.style.transition = "opacity .3s";
      cv.style.opacity = "0";
      setTimeout(() => cv.remove(), 350);
    };

    function frame(now) {
      if (done) return;
      if (!t0) t0 = now;
      // Too slow for this device: stop drawing and leave the glow.
      if (last && ++frames > 2 && now - last > 34) slow++;
      last = now;
      if (frames >= 10 && slow * 2 > frames) return end(true);

      const e = (now - t0) / 1000;
      let lit = PEAK, boost = FLARE * Math.max(0, 1 - (e - IGNITE) / 0.8) ** 2, alpha = 1;
      if (e < IGNITE) {
        lit = PEAK * (1 - (1 - e / IGNITE) ** 3);
        boost = FLARE;
      } else if (e > IGNITE + HOLD) {
        const u = Math.min(1, (e - IGNITE - HOLD) / FADE);
        lit = PEAK * (1 - 0.85 * u * u); // shrink
        alpha = 1 - u; // and fade into the glow
        if (u >= 1) return end(false);
      }
      cv.style.opacity = alpha;
      ctx.clearRect(0, 0, cv.width, cv.height);
      for (let i = 0; i < N; i++) {
        const cx = (side + wr.width * (i + 0.5) / N) * d;
        drawFlame(ctx, { cx, by, s, lit, boost, t: now / 1000, seed: i * 1.7, lean: (i - 2) * 0.08, lite: true });
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  // The hero's word: after the page has loaded and the headline has risen in.
  // The others: once each, the first time the whole word is in view.
  const hero = document.querySelector(".hero .t-hot");
  const later = words.filter((w) => w !== hero);
  const go = () => {
    if (hero) setTimeout(() => ignite(hero), 250);
    if (!later.length || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      setTimeout(() => ignite(e.target), 150);
    }), { threshold: 1, rootMargin: "0px 0px -15% 0px" });
    later.forEach((w) => io.observe(w));
  };
  if (document.readyState === "complete") go();
  else addEventListener("load", go, { once: true });
})();
