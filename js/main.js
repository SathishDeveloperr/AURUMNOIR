/* ═══════════════ AURUM & NOIR — Eclipse · scroll engine ═══════════════ */

gsap.registerPlugin(ScrollTrigger);

/* ─────────── Lenis smooth scroll, driven by GSAP's ticker ─────────── */
const lenis = new Lenis({
  duration: 1.35,
  easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
  smoothWheel: true,
});
lenis.on("scroll", ScrollTrigger.update);
gsap.ticker.add((time) => lenis.raf(time * 1000));
gsap.ticker.lagSmoothing(0);

document.querySelectorAll("[data-scrollto]").forEach((a) => {
  a.addEventListener("click", (e) => {
    e.preventDefault();
    lenis.scrollTo(a.getAttribute("href"), { duration: 2 });
  });
});

/* ─────────── Frame sequence: canvas scrubber ─────────── */
class FrameSequence {
  constructor(canvasId, dir, count, ext) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas.getContext("2d");
    this.dir = dir;
    this.count = count;
    this.ext = ext;
    this.images = new Array(count).fill(null);
    this.loaded = 0;
    this.frame = 0;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.resize();
    window.addEventListener("resize", () => { this.resize(); this.draw(this.frame); });
  }

  src(i) {
    return `assets/frames/${this.dir}/${String(i + 1).padStart(4, "0")}.${this.ext}`;
  }

  load(onProgress) {
    return new Promise((resolve) => {
      let done = 0;
      for (let i = 0; i < this.count; i++) {
        const img = new Image();
        img.decoding = "async";
        img.onload = img.onerror = () => {
          done++;
          this.loaded = done;
          if (onProgress) onProgress(done / this.count);
          if (i === this.frame) this.draw(this.frame);
          if (done === this.count) resolve(this);
        };
        img.src = this.src(i);
        this.images[i] = img;
      }
    });
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
  }

  draw(index) {
    const img = this.images[index];
    this.frame = index;
    if (!img || !img.complete || !img.naturalWidth) return;
    const cw = this.canvas.width, ch = this.canvas.height;
    const iw = img.naturalWidth, ih = img.naturalHeight;
    const s = Math.max(cw / iw, ch / ih); // cover
    const dw = iw * s, dh = ih * s;
    this.ctx.clearRect(0, 0, cw, ch);
    this.ctx.drawImage(img, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
  }

  bind(progress) {
    const idx = Math.min(this.count - 1, Math.floor(progress * this.count));
    if (idx !== this.frame) this.draw(idx);
  }
}

/* ─────────── Boot ─────────── */
async function boot() {
  const manifest = await fetch("assets/frames/manifest.json").then((r) => r.json());

  const orbit = new FrameSequence("canvasOrbit", "orbit", manifest.orbit.count, manifest.orbit.ext);
  const macro = new FrameSequence("canvasMacro", "macro", manifest.macro.count, manifest.macro.ext);
  const exploded = new FrameSequence("canvasExploded", "exploded", manifest.exploded.count, manifest.exploded.ext);

  /* Preloader tracks the hero sequence; the rest streams in behind it */
  const bar = document.getElementById("preloaderBar");
  await orbit.load((p) => { bar.style.transform = `scaleX(${p})`; });
  macro.load();
  exploded.load();

  document.getElementById("preloader").classList.add("is-done");
  buildTimelines(orbit, macro, exploded);
  introReveal();
}

/* ─────────── Entrance: brand tracking-in ─────────── */
function introReveal() {
  const letters = document.querySelectorAll("#heroTitle span");
  gsap.set("#heroTitle", { opacity: 1 });
  gsap.fromTo(letters,
    { opacity: 0, letterSpacing: "0.9em", filter: "blur(10px)" },
    { opacity: 1, letterSpacing: "0.12em", filter: "blur(0px)",
      duration: 2.2, ease: "power3.out", stagger: 0.06, delay: 0.15 });
  gsap.fromTo("#heroOver", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 1.4, delay: 1.0, ease: "power2.out" });
  gsap.fromTo("#heroSub", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 1.4, delay: 1.35, ease: "power2.out" });
  gsap.fromTo("#scrollCue", { opacity: 0 }, { opacity: 1, duration: 1.2, delay: 2.0 });
  gsap.to("#nav", { opacity: 1, duration: 1.2, delay: 1.6 });
}

/* ─────────── Scroll timelines ─────────── */
function buildTimelines(orbit, macro, exploded) {

  /* 1 · HERO — pin & scrub the 360° orbit */
  ScrollTrigger.create({
    trigger: "#hero",
    start: "top top",
    end: "+=350%",
    pin: ".hero__stage",
    scrub: true,
    onUpdate: (self) => orbit.bind(self.progress),
  });
  gsap.to(".hero__content", {
    opacity: 0, y: -60, ease: "none",
    scrollTrigger: { trigger: "#hero", start: "top top", end: "+=60%", scrub: true },
  });
  gsap.to("#scrollCue", {
    opacity: 0, ease: "none",
    scrollTrigger: { trigger: "#hero", start: "top top", end: "+=25%", scrub: true },
  });

  /* 2 · STORY — line-by-line reveals */
  gsap.utils.toArray("[data-reveal]").forEach((el) => {
    gsap.fromTo(el,
      { opacity: 0, y: 48 },
      { opacity: 1, y: 0, duration: 1.4, ease: "power3.out",
        scrollTrigger: { trigger: el, start: "top 82%", toggleActions: "play none none reverse" } });
  });

  /* 3 · MACRO — pin & scrub the dial fly-through, captions keyed to progress */
  ScrollTrigger.create({
    trigger: "#macro",
    start: "top top",
    end: "+=300%",
    pin: ".macro__stage",
    scrub: true,
    onUpdate: (self) => macro.bind(self.progress),
  });
  const capWindows = [ ["#macroCap1", 0.06, 0.30], ["#macroCap2", 0.38, 0.62], ["#macroCap3", 0.70, 0.94] ];
  capWindows.forEach(([sel, a, b]) => {
    const tl = gsap.timeline({
      scrollTrigger: { trigger: "#macro", start: "top top", end: "+=300%", scrub: true },
    });
    tl.to(sel, { opacity: 0, duration: a, ease: "none" }, 0)
      .to(sel, { opacity: 1, y: 0, duration: 0.08, ease: "none" })
      .to(sel, { opacity: 1, duration: (b - a) - 0.16, ease: "none" })
      .to(sel, { opacity: 0, duration: 0.08, ease: "none" })
      .to(sel, { opacity: 0, duration: 1 - b, ease: "none" });
  });

  /* 4 · EXPLODED — pin & scrub assembly, spec callouts staggered in */
  ScrollTrigger.create({
    trigger: "#exploded",
    start: "top top",
    end: "+=350%",
    pin: ".exploded__stage",
    scrub: true,
    onUpdate: (self) => exploded.bind(self.progress),
  });
  gsap.fromTo("#explodedKicker", { opacity: 0 }, {
    opacity: 1, ease: "none",
    scrollTrigger: { trigger: "#exploded", start: "top top", end: "+=40%", scrub: true },
  });
  [ ["#spec1", 0.18], ["#spec2", 0.42], ["#spec3", 0.66] ].forEach(([sel, at]) => {
    const tl = gsap.timeline({
      scrollTrigger: { trigger: "#exploded", start: "top top", end: "+=350%", scrub: true },
    });
    tl.set(sel, { opacity: 0, x: sel === "#spec2" ? 40 : -40 }, 0)
      .to(sel, { opacity: 0, duration: at, ease: "none" }, 0)
      .to(sel, { opacity: 1, x: 0, duration: 0.1, ease: "none" })
      .to(sel, { opacity: 1, duration: 1 - at - 0.1, ease: "none" });
  });

  ScrollTrigger.refresh();
}

/* ─────────── Waitlist ─────────── */
document.getElementById("waitlistForm").addEventListener("submit", (e) => {
  e.preventDefault();
  if (!document.getElementById("waitlistEmail").value) return;
  document.getElementById("waitlist").classList.add("is-joined");
});

boot();
