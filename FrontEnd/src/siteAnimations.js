// Enhances IDs/classes rendered by IntroSection and SiteChrome; returns cleanup for App's effect teardown.
export function initializeSiteAnimations() {
  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;
  if (!gsap || !ScrollTrigger) return () => {};

  gsap.registerPlugin(ScrollTrigger);

  const stage = document.getElementById("rr-stage");
  const lead = document.getElementById("rr-lead");
  const shade = document.getElementById("rr-shade");
  const flash = document.getElementById("rr-flash");
  const left = document.getElementById("rr-left");
  const right = document.getElementById("rr-right");
  const finale = document.getElementById("rr-finale");
  const top = document.getElementById("rr-top");
  const bottom = document.getElementById("rr-bottom");
  const lines = gsap.utils.toArray(".rr-line");
  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  const lenis = !reducedMotion && window.Lenis
    ? new window.Lenis({ smoothWheel: true })
    : null;
  const timelines = [];
  let tickerCallback;

  if (lenis) {
    // Keep GSAP scroll triggers synchronized with Lenis's optional smooth-scroll loop.
    lenis.on("scroll", ScrollTrigger.update);
    tickerCallback = (time) => lenis.raf(time * 1000);
    gsap.ticker.add(tickerCallback);
    gsap.ticker.lagSmoothing(0);
  }
  const anchorLinks = Array.from(
    document.querySelectorAll('a[href^="#"]'),
  ).filter((link) => link.getAttribute("href").length > 1);
  const handleAnchorClick = (event) => {
    const target = document.querySelector(
      event.currentTarget.getAttribute("href"),
    );
    if (!target) return;
    if (!lenis) return;
    event.preventDefault();
    lenis.scrollTo(target);
  };
  if (lenis) {
    anchorLinks.forEach((link) =>
      link.addEventListener("click", handleAnchorClick),
    );
  }

  if (reducedMotion) {
    gsap.set(lead, { display: "none" });
    gsap.set(finale, { autoAlpha: 1 });
    gsap.set([top, bottom], { clipPath: "inset(0% 0% 0% 0%)" });
    gsap.set(lines, { yPercent: 0, opacity: 1 });
  } else {
    // The opening-scene elements are authored in IntroSection and animated as one scroll-driven timeline.
    gsap.set(lines, { yPercent: 115, opacity: 0 });
    gsap.set(finale, { autoAlpha: 0 });
    gsap.set(left, { xPercent: -18, opacity: 0 });
    gsap.set(right, { xPercent: 18, opacity: 0 });

    timelines.push(
      gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: stage,
          start: "top top",
          end: () => `+=${window.innerHeight * 5}`,
          scrub: 0.9,
          pin: true,
          anticipatePin: 1,
          invalidateOnRefresh: true,
        },
      })
        .to(lead, { clipPath: "inset(0% 48.5% 0% 48.5%)", duration: 1 }, 0)
        .to(shade, { opacity: 0.88, duration: 1 }, 0)
        .to(left, { xPercent: 0, opacity: 1, duration: 0.8, ease: "power3.out" }, 0.18)
        .to(right, { xPercent: 0, opacity: 1, duration: 0.8, ease: "power3.out" }, 0.18)
        .to(lead, { rotation: 68, duration: 0.8 }, 1)
        .to(lead, { scale: 0, rotation: 105, duration: 0.9, ease: "power2.in" }, 1.8)
        .to(flash, { opacity: 1, duration: 0.18 }, 1.8)
        .to(left, { xPercent: 125, opacity: 0, duration: 0.75, ease: "power2.in" }, 2.05)
        .to(right, { xPercent: -125, opacity: 0, duration: 0.75, ease: "power2.in" }, 2.05)
        .set(finale, { autoAlpha: 1 }, 2.78)
        .to(top, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.9 }, 2.8)
        .to(bottom, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.9 }, 2.8)
        .to(lines, { yPercent: 0, opacity: 1, stagger: 0.08, duration: 0.55, ease: "power3.out" }, 3.7),
    );
  }

  if (!reducedMotion) {
    gsap.to("#bar", {
      scaleX: 1,
      ease: "none",
      scrollTrigger: { start: 0, end: "max", scrub: 0.3 },
    });
  } else {
    gsap.set("#bar", { scaleX: 1 });
  }

  gsap.utils.toArray(".sec h2").forEach((heading) => {
    gsap.from(heading, {
      y: 28,
      opacity: 0,
      duration: 0.9,
      ease: "power3.out",
      scrollTrigger: {
        trigger: heading,
        start: "top 88%",
        toggleActions: "play none none reverse",
      },
    });
  });

  const cursor = document.getElementById("cur");
  const finePointer = window.matchMedia("(pointer: fine)").matches;
  const mouseMove = (event) => {
    cursor.style.opacity = "1";
    gsap.to(cursor, {
      x: event.clientX,
      y: event.clientY,
      duration: 0.35,
      ease: "power3",
    });
  };
  const mouseOver = (event) => {
    const card = event.target.closest(".gal-card");
    const link = event.target.closest("a,button,input,select");
    cursor.classList.toggle("big", Boolean(card));
    cursor.classList.toggle("link", !card && Boolean(link));
  };

  if (finePointer && !reducedMotion && cursor) {
    window.addEventListener("mousemove", mouseMove);
    document.addEventListener("mouseover", mouseOver);
  }

  const refresh = () => ScrollTrigger.refresh();
  window.addEventListener("load", refresh);
  document.fonts?.ready.then(refresh);

  return () => {
    window.removeEventListener("load", refresh);
    if (finePointer && !reducedMotion && cursor) {
      window.removeEventListener("mousemove", mouseMove);
      document.removeEventListener("mouseover", mouseOver);
    }
    if (lenis) {
      anchorLinks.forEach((link) =>
        link.removeEventListener("click", handleAnchorClick),
      );
    }
    timelines.forEach((timeline) => timeline.kill());
    ScrollTrigger.getAll().forEach((trigger) => trigger.kill());
    if (tickerCallback) gsap.ticker.remove(tickerCallback);
    lenis?.destroy();
  };
}
