"use strict";

(() => {
  /* ========================================================================
     1. Overview Video Chapter Controls
     ======================================================================== */
  const overviewVideo = document.getElementById("overview-video");
  const chapterBtns = [...document.querySelectorAll(".chapter-btn")];

  chapterBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      const sec = Number(btn.dataset.seek || 0);
      chapterBtns.forEach(b => b.classList.toggle("is-active", b === btn));
      if (!overviewVideo) return;
      const seekAndPlay = () => {
        overviewVideo.currentTime = sec;
        overviewVideo.play().catch(() => {});
      };
      if (overviewVideo.readyState >= 1) {
        seekAndPlay();
      } else {
        overviewVideo.addEventListener("loadedmetadata", seekAndPlay, { once: true });
        overviewVideo.load();
      }
    });
  });

  overviewVideo?.addEventListener("timeupdate", () => {
    if (overviewVideo.paused || overviewVideo.currentTime < 0.25) return;
    const t = overviewVideo.currentTime;
    let activeIdx = 0;
    chapterBtns.forEach((btn, i) => {
      if (t >= Number(btn.dataset.seek || 0)) activeIdx = i;
    });
    chapterBtns.forEach((btn, i) => btn.classList.toggle("is-active", i === activeIdx));
  });

  /* ========================================================================
     2. Branching 3-View Rollback Video Timeline (#rb-studio)
     ======================================================================== */
  const studio = document.getElementById("rb-studio");
  if (studio) {
    const vidPrefix = document.getElementById("rb-vid-prefix");
    const vidFail = document.getElementById("rb-vid-fail");
    const vidRecover = document.getElementById("rb-vid-recover");
    const cardPrefix = document.getElementById("rb-card-prefix");
    const cardFail = document.getElementById("rb-card-fail");
    const cardRecover = document.getElementById("rb-card-recover");

    const phasePill = document.getElementById("rb-phase-pill");
    const toggleBtn = document.getElementById("rb-toggle-play");
    const phaseBtns = [...studio.querySelectorAll("[data-rb-phase].rb-btn")];

    const progStage = document.getElementById("rb-prog-stage");
    const progPct = document.getElementById("rb-prog-pct");
    const progFill = document.getElementById("rb-prog-fill");
    const snapCards = [...studio.querySelectorAll(".rb-snap-card")];
    const snap2Badge = document.getElementById("rb-snap2-badge");

    const fillPrefix = document.getElementById("rb-fill-prefix");
    const dotPrefix = document.getElementById("rb-dot-prefix");
    const haloPrefix = document.getElementById("rb-halo-prefix");
    const tick1 = document.getElementById("rb-tick-1");
    const branchNode = document.getElementById("rb-branch-node");

    const fillFail = document.getElementById("rb-fill-fail");
    const dotFail = document.getElementById("rb-dot-fail");
    const haloFail = document.getElementById("rb-halo-fail");
    const outcomeFail = document.getElementById("rb-outcome-fail");

    const fillRecover = document.getElementById("rb-fill-recover");
    const dotRecover = document.getElementById("rb-dot-recover");
    const haloRecover = document.getElementById("rb-halo-recover");
    const outcomeSuccess = document.getElementById("rb-outcome-success");

    const rewindBanner = document.getElementById("rb-rewind-banner");

    const forkCol = document.getElementById("rb-fork-col");
    const forkSvg = document.getElementById("rb-fork-svg");
    const forkUp = document.getElementById("rb-fork-up");
    const forkDown = document.getElementById("rb-fork-down");
    const forkRewind = document.getElementById("rb-fork-rewind");
    const forkKnot = document.getElementById("rb-fork-knot");
    const forkDot = document.getElementById("rb-fork-dot");
    const forkHalo = document.getElementById("rb-fork-halo");

    const trackPrefix = document.getElementById("rb-track-prefix");
    const trackFail = document.getElementById("rb-track-fail");
    const trackRecover = document.getElementById("rb-track-recover");

    const DUR = { prefix: 4.30, fail: 4.50, recover: 3.20 };
    const TRANS_MS = { fork_up: 420, fail_hold: 650, rewind: 700, fork_down: 420, success_hold: 1500 };

    // Dynamically align 1:1-pixel SVG Y-fork curves to the exact vertical centers of the 3 tracks.
    function layoutFork() {
      if (!forkCol || !forkSvg || forkCol.offsetParent === null) return;
      const fr = forkCol.getBoundingClientRect();
      const pr = trackPrefix.getBoundingClientRect();
      const ur = trackFail.getBoundingClientRect();
      const lr = trackRecover.getBoundingClientRect();
      if (!fr.height || !fr.width || !pr.height || !ur.height || !lr.height) return;

      const w = Math.round(fr.width);
      const h = Math.round(fr.height);
      const yMid = Math.round(pr.top + pr.height / 2 - fr.top);
      const yUp = Math.round(ur.top + ur.height / 2 - fr.top);
      const yDown = Math.round(lr.top + lr.height / 2 - fr.top);
      const midX = Math.round(w / 2);

      forkSvg.setAttribute("viewBox", `0 0 ${w} ${h}`);
      forkSvg.setAttribute("width", String(w));
      forkSvg.setAttribute("height", String(h));
      forkUp.setAttribute("d", `M 0 ${yMid} C ${midX} ${yMid}, ${midX} ${yUp}, ${w} ${yUp}`);
      forkDown.setAttribute("d", `M 0 ${yMid} C ${midX} ${yMid}, ${midX} ${yDown}, ${w} ${yDown}`);
      forkRewind.setAttribute("d", `M ${w} ${yUp} C ${midX} ${yUp}, ${midX} ${yMid}, 0 ${yMid}`);
      forkKnot.setAttribute("cx", "0");
      forkKnot.setAttribute("cy", String(yMid));
    }

    if ("ResizeObserver" in window) {
      const ro = new ResizeObserver(() => layoutFork());
      ro.observe(studio);
    }
    window.addEventListener("load", layoutFork);
    window.addEventListener("resize", layoutFork);
    requestAnimationFrame(layoutFork);

    let phase = "prefix"; // prefix | fork_up | fail | fail_hold | rewind | fork_down | recover | success_hold
    let playing = true;
    let inView = false;
    let hasEnteredView = false;
    let playBlocked = false;
    let phaseStartTs = performance.now();
    let fallbackTime = 0;
    let lastRafTs = performance.now();

    function pauseAllVideos() {
      [vidPrefix, vidFail, vidRecover].forEach(v => { try { v.pause(); } catch {} });
    }

    function tryPlay(vid) {
      playBlocked = false;
      const p = vid.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => { playBlocked = true; });
      }
    }

    function setTrackPos(fillEl, dotEl, haloEl, ratio, showDot) {
      const pct = `${(Math.max(0, Math.min(1, ratio)) * 100).toFixed(2)}%`;
      fillEl.style.width = pct;
      dotEl.style.left = pct;
      haloEl.style.left = pct;
      dotEl.classList.toggle("is-visible", showDot);
      haloEl.classList.toggle("is-visible", showDot);
    }

    function setForkDot(pathEl, ratio, tone) {
      if (!pathEl || forkCol.offsetParent === null) {
        forkDot.classList.remove("is-visible");
        forkHalo.classList.remove("is-visible");
        return;
      }
      const len = pathEl.getTotalLength();
      const pt = pathEl.getPointAtLength(Math.max(0, Math.min(1, ratio)) * len);
      forkDot.setAttribute("cx", pt.x.toFixed(1));
      forkDot.setAttribute("cy", pt.y.toFixed(1));
      forkHalo.setAttribute("cx", pt.x.toFixed(1));
      forkHalo.setAttribute("cy", pt.y.toFixed(1));
      forkDot.className.baseVal = `rb-fork-dot is-visible ${tone}`;
      forkHalo.className.baseVal = `rb-fork-halo is-visible ${tone}`;
    }

    function hideForkDot() {
      forkDot.classList.remove("is-visible");
      forkHalo.classList.remove("is-visible");
    }

    // Update live Progress Graph meter & snapshot cards honestly on a 0..100% scale:
    // Prefix: 0% -> 20% (f=26) -> 40% (f=128); Fail: regresses 40% -> 25%; Recovery: 40% -> 100%
    function updateProgressMeter(mode, ratio) {
      const r = Math.max(0, Math.min(1, ratio));
      let pct = 0;
      let step = 0;
      let stageTxt = "Stage: Initial";
      let tone = "";
      let saved1 = false;
      let saved2 = false;
      let restoring = false;

      if (mode === "prefix") {
        step = Math.round(r * 128);
        if (step < 26) {
          pct = Math.round((step / 26) * 20);
          stageTxt = "Stage: Gripper Prep";
        } else if (step < 116) {
          pct = 20 + Math.round(((step - 26) / 90) * 18);
          stageTxt = "Stage: Dual-Arm Approach";
        } else {
          pct = 40;
          stageTxt = "Stage: Bimanual Join";
        }
        saved1 = step >= 26;
        saved2 = step >= 124;
      } else if (mode === "fail") {
        step = 128 + Math.round(r * 134);
        pct = Math.round(40 - r * 15); // regresses 40% -> 25% (right grasp slip)
        stageTxt = r < 0.2 ? "Stage: Bimanual Join → Slip" : "Stage: Grasp Lost (Regressed)";
        tone = "is-fail";
        saved1 = true;
        saved2 = true;
      } else if (mode === "rewind") {
        step = 128;
        pct = 40;
        stageTxt = "↺ Restored Snapshot σ₂";
        tone = "is-rewind";
        saved1 = true;
        saved2 = true;
        restoring = true;
      } else if (mode === "recover") {
        step = 128 + Math.round(r * 95);
        pct = Math.round(40 + r * 60); // climbs 40% -> 100%
        stageTxt = r > 0.92 ? "Stage: Task Success" : "Stage: CuRobo Bimanual Lift";
        tone = "is-recover";
        saved1 = true;
        saved2 = true;
        restoring = true;
      }

      progStage.textContent = stageTxt;
      progStage.className = `rb-progress-stage ${tone}`;
      progPct.textContent = `Progress ${pct}% · f = ${step}`;
      progPct.className = `rb-progress-pct ${tone === "is-fail" ? "is-fail" : ""}`;
      progFill.style.width = `${pct}%`;
      progFill.className = `rb-progress-fill ${tone === "is-fail" ? "is-fail" : (tone === "is-recover" ? "is-recover" : "")}`;

      snapCards[0]?.classList.toggle("is-saved", true);
      snapCards[1]?.classList.toggle("is-saved", saved1);
      snapCards[2]?.classList.toggle("is-saved", saved2);
      snapCards[2]?.classList.toggle("is-restored", restoring);
      if (snap2Badge) snap2Badge.textContent = restoring ? "RESTORED" : "SAVED";
      tick1?.classList.toggle("is-saved", saved1);
    }

    function applyPhaseUI() {
      const isPrefix = phase === "prefix";
      const isFail = phase === "fork_up" || phase === "fail" || phase === "fail_hold";
      const isRewind = phase === "rewind";
      const isRecover = phase === "fork_down" || phase === "recover" || phase === "success_hold";

      cardPrefix.classList.toggle("is-active", isPrefix);
      cardPrefix.classList.toggle("is-done", !isPrefix);
      cardFail.classList.toggle("is-active", isFail);
      cardFail.classList.toggle("is-done", isRewind || isRecover);
      cardRecover.classList.toggle("is-active", isRecover);
      cardRecover.classList.toggle("is-done", false);

      forkUp.classList.toggle("is-fail-active", isFail || isRewind || isRecover);
      forkDown.classList.toggle("is-recover-active", isRecover);
      forkRewind.classList.toggle("is-active", isRewind);
      branchNode?.classList.toggle("is-restoring", isRewind || phase === "fork_down");
      forkKnot?.classList.toggle("is-restoring", isRewind || phase === "fork_down");
      rewindBanner.classList.toggle("is-active", isRewind || phase === "fork_down");

      outcomeFail.classList.toggle("is-reached", phase === "fail_hold" || isRewind || isRecover);
      outcomeSuccess.classList.toggle("is-reached", phase === "success_hold");

      phaseBtns.forEach(b => {
        const p = b.dataset.rbPhase;
        const match = (p === "prefix" && isPrefix) || (p === "fail" && isFail) || (p === "recover" && (isRewind || isRecover));
        b.classList.toggle("is-active", match);
      });

      if (isPrefix) {
        phasePill.textContent = "1 · Policy Prefix (f = 0 → 128)";
        phasePill.className = "rb-phase-pill";
      } else if (isFail) {
        phasePill.textContent = "2 · Failed Continuation → FAIL";
        phasePill.className = "rb-phase-pill is-fail";
      } else if (isRewind) {
        phasePill.textContent = "↺ Restoring Snapshot σ₂ (f = 128)";
        phasePill.className = "rb-phase-pill is-rewind";
      } else {
        phasePill.textContent = "3 · CuRobo Recovery → SUCCESS";
        phasePill.className = "rb-phase-pill is-recover";
      }
    }

    function enterPhase(nextPhase, seekSec) {
      phase = nextPhase;
      phaseStartTs = performance.now();
      fallbackTime = seekSec || 0;
      pauseAllVideos();
      hideForkDot();
      applyPhaseUI();

      if (phase === "prefix") {
        setTrackPos(fillFail, dotFail, haloFail, 0, false);
        setTrackPos(fillRecover, dotRecover, haloRecover, 0, false);
        try { vidFail.currentTime = 0; vidRecover.currentTime = 0; } catch {}
        try { vidPrefix.currentTime = seekSec || 0; } catch {}
        const r = (seekSec || 0) / DUR.prefix;
        updateProgressMeter("prefix", r);
        setTrackPos(fillPrefix, dotPrefix, haloPrefix, r, true);
        if (playing && inView) tryPlay(vidPrefix);
      } else if (phase === "fork_up") {
        updateProgressMeter("prefix", 1);
        setTrackPos(fillPrefix, dotPrefix, haloPrefix, 1, false);
      } else if (phase === "fail") {
        const r = (seekSec || 0) / DUR.fail;
        updateProgressMeter("fail", r);
        setTrackPos(fillPrefix, dotPrefix, haloPrefix, 1, false);
        setTrackPos(fillRecover, dotRecover, haloRecover, 0, false);
        try {
          if (vidPrefix.currentTime < DUR.prefix - 0.25) vidPrefix.currentTime = DUR.prefix - 0.08;
          vidFail.currentTime = seekSec || 0;
        } catch {}
        setTrackPos(fillFail, dotFail, haloFail, r, true);
        if (playing && inView) tryPlay(vidFail);
      } else if (phase === "fail_hold") {
        updateProgressMeter("fail", 1);
        setTrackPos(fillFail, dotFail, haloFail, 1, true);
      } else if (phase === "rewind") {
        updateProgressMeter("rewind", 1);
        setTrackPos(fillFail, dotFail, haloFail, 1, false);
      } else if (phase === "fork_down") {
        updateProgressMeter("rewind", 1);
      } else if (phase === "recover") {
        const r = (seekSec || 0) / DUR.recover;
        updateProgressMeter("recover", r);
        setTrackPos(fillPrefix, dotPrefix, haloPrefix, 1, false);
        setTrackPos(fillFail, dotFail, haloFail, 1, false);
        try {
          if (vidPrefix.currentTime < DUR.prefix - 0.25) vidPrefix.currentTime = DUR.prefix - 0.08;
          if (vidFail.currentTime < DUR.fail - 0.35) vidFail.currentTime = DUR.fail - 0.15;
          vidRecover.currentTime = seekSec || 0;
        } catch {}
        setTrackPos(fillRecover, dotRecover, haloRecover, r, true);
        if (playing && inView) tryPlay(vidRecover);
      } else if (phase === "success_hold") {
        updateProgressMeter("recover", 1);
        setTrackPos(fillRecover, dotRecover, haloRecover, 1, true);
      }
    }

    function readVideoProgress(vid, fallbackDur, dtSec) {
      const dur = (vid.duration && isFinite(vid.duration) && vid.duration > 0.2) ? vid.duration : fallbackDur;
      if (vid.ended) {
        return { ratio: 1, done: true };
      }
      if (!vid.paused && vid.readyState >= 2) {
        fallbackTime = vid.currentTime;
        return { ratio: Math.min(1, vid.currentTime / dur), done: vid.currentTime >= dur - 0.04 };
      }
      // Graceful fallback only if autoplay is blocked or video is paused while playback is active
      if (playBlocked || (performance.now() - phaseStartTs > 900 && vid.readyState < 2)) {
        fallbackTime += dtSec;
        return { ratio: Math.min(1, fallbackTime / dur), done: fallbackTime >= dur };
      }
      return { ratio: Math.min(1, fallbackTime / dur), done: false };
    }

    function tick(now) {
      const dtSec = Math.min(0.1, (now - lastRafTs) / 1000);
      lastRafTs = now;

      if (playing && inView) {
        if (phase === "prefix") {
          const st = readVideoProgress(vidPrefix, DUR.prefix, dtSec);
          setTrackPos(fillPrefix, dotPrefix, haloPrefix, st.ratio, true);
          updateProgressMeter("prefix", st.ratio);
          if (st.done) enterPhase("fork_up");
        } else if (phase === "fork_up") {
          const r = Math.min(1, (now - phaseStartTs) / TRANS_MS.fork_up);
          setForkDot(forkUp, r, "is-fail");
          if (r >= 1) enterPhase("fail");
        } else if (phase === "fail") {
          const st = readVideoProgress(vidFail, DUR.fail, dtSec);
          setTrackPos(fillFail, dotFail, haloFail, st.ratio, true);
          updateProgressMeter("fail", st.ratio);
          if (st.done) enterPhase("fail_hold");
        } else if (phase === "fail_hold") {
          if (now - phaseStartTs >= TRANS_MS.fail_hold) enterPhase("rewind");
        } else if (phase === "rewind") {
          const r = Math.min(1, (now - phaseStartTs) / TRANS_MS.rewind);
          setForkDot(forkRewind, r, "is-fail");
          if (r >= 1) enterPhase("fork_down");
        } else if (phase === "fork_down") {
          const r = Math.min(1, (now - phaseStartTs) / TRANS_MS.fork_down);
          setForkDot(forkDown, r, "is-recover");
          if (r >= 1) enterPhase("recover");
        } else if (phase === "recover") {
          const st = readVideoProgress(vidRecover, DUR.recover, dtSec);
          setTrackPos(fillRecover, dotRecover, haloRecover, st.ratio, true);
          updateProgressMeter("recover", st.ratio);
          if (st.done) enterPhase("success_hold");
        } else if (phase === "success_hold") {
          if (now - phaseStartTs >= TRANS_MS.success_hold) enterPhase("prefix", 0);
        }
      }

      requestAnimationFrame(tick);
    }

    function setPlaying(next) {
      playing = next;
      toggleBtn.textContent = playing ? "Pause" : "Play";
      if (!playing) {
        pauseAllVideos();
      } else {
        inView = true;
        phaseStartTs = performance.now();
        if (phase === "prefix") tryPlay(vidPrefix);
        else if (phase === "fail") tryPlay(vidFail);
        else if (phase === "recover") tryPlay(vidRecover);
      }
    }

    toggleBtn?.addEventListener("click", () => setPlaying(!playing));

    studio.querySelectorAll("[data-rb-phase]").forEach(el => {
      el.addEventListener("click", () => {
        const target = el.dataset.rbPhase;
        inView = true;
        hasEnteredView = true;
        playing = true;
        toggleBtn.textContent = "Pause";
        enterPhase(target, 0);
      });
    });

    snapCards.forEach(card => {
      card.addEventListener("click", () => {
        const sec = Number(card.dataset.snapSeek || 0);
        inView = true;
        hasEnteredView = true;
        playing = true;
        toggleBtn.textContent = "Pause";
        enterPhase("prefix", sec);
      });
    });

    [trackPrefix, trackFail, trackRecover].forEach(trackEl => {
      trackEl?.addEventListener("click", e => {
        const rect = trackEl.getBoundingClientRect();
        const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const which = trackEl.dataset.scrub;
        inView = true;
        hasEnteredView = true;
        playing = true;
        toggleBtn.textContent = "Pause";
        enterPhase(which, ratio * DUR[which]);
      });
    });

    // Respect reduced motion: default paused on Recovery view unless user clicks Play.
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) {
      playing = false;
      inView = true;
      toggleBtn.textContent = "Play";
      enterPhase("recover", 1.5);
    } else {
      enterPhase("prefix", 0);
      if ("IntersectionObserver" in window) {
        const visObs = new IntersectionObserver(entries => {
          entries.forEach(entry => {
            inView = entry.isIntersecting;
            if (inView) {
              layoutFork();
              if (!hasEnteredView) {
                hasEnteredView = true;
                enterPhase("prefix", 0);
              } else if (playing) {
                phaseStartTs = performance.now();
                if (phase === "prefix") tryPlay(vidPrefix);
                else if (phase === "fail") tryPlay(vidFail);
                else if (phase === "recover") tryPlay(vidRecover);
              }
            } else {
              pauseAllVideos();
            }
          });
        }, { threshold: 0.15 });
        visObs.observe(studio);
      } else {
        inView = true;
        hasEnteredView = true;
        enterPhase("prefix", 0);
      }
    }
    requestAnimationFrame(tick);
  }

  /* ========================================================================
     3. Table I Toggle
     ======================================================================== */
  const modeButtons = [...document.querySelectorAll("[data-table-mode]")];
  const detailRows = [...document.querySelectorAll("#recovery-table [data-detail-row]")];
  modeButtons.forEach(btn => {
    btn.addEventListener("click", () => {
      const mode = btn.dataset.tableMode;
      modeButtons.forEach(b => b.classList.toggle("is-active", b === btn));
      detailRows.forEach(row => row.classList.toggle("is-hidden-row", mode === "summary"));
    });
  });

  /* ========================================================================
     4. Lightbox Modal
     ======================================================================== */
  const lightbox = document.getElementById("lightbox");
  const lightboxImg = document.getElementById("lightbox-img");
  const lightboxCap = document.getElementById("lightbox-caption");
  const lightboxTitle = document.getElementById("lightbox-title");
  const lightboxClose = document.getElementById("lightbox-close");
  let lastTrigger = null;

  function openLightbox(trigger) {
    lastTrigger = trigger;
    const img = trigger.querySelector("img");
    lightboxImg.src = trigger.dataset.lightbox;
    lightboxImg.alt = img ? img.alt : (trigger.dataset.caption || "");
    lightboxCap.textContent = trigger.dataset.caption || "";
    lightboxTitle.textContent = trigger.dataset.title || "Figure Preview";
    lightbox.classList.add("is-open");
    lightbox.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    lightboxClose.focus();
  }

  function closeLightbox() {
    if (!lightbox.classList.contains("is-open")) return;
    lightbox.classList.remove("is-open");
    lightbox.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    if (lastTrigger) lastTrigger.focus();
  }

  document.querySelectorAll("[data-lightbox]").forEach(btn => {
    btn.addEventListener("click", () => openLightbox(btn));
  });
  lightboxClose?.addEventListener("click", closeLightbox);
  lightbox?.addEventListener("click", e => { if (e.target === lightbox) closeLightbox(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeLightbox(); });

  /* ========================================================================
     5. Embedded PDF Height Expander & BibTeX Copy
     ======================================================================== */
  const togglePdfBtn = document.getElementById("toggle-pdf-height");
  const pdfFrame = document.getElementById("paper-pdf-frame");
  togglePdfBtn?.addEventListener("click", () => {
    const expanded = pdfFrame.classList.toggle("is-expanded");
    togglePdfBtn.setAttribute("aria-pressed", String(expanded));
    togglePdfBtn.textContent = expanded ? "Compact" : "Expand";
  });

  const copyButton = document.getElementById("copy-bibtex");
  const copyLabel = document.getElementById("copy-label");
  const copyStatus = document.getElementById("copy-status");
  let copyTimer = null;

  copyButton?.addEventListener("click", async () => {
    const code = document.getElementById("bibtex-code");
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code.textContent);
      copyButton.classList.add("is-copied");
      copyLabel.textContent = "Copied";
      copyStatus.textContent = "BibTeX copied.";
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      copyStatus.textContent = "Citation selected. Press Ctrl+C or ⌘C to copy.";
    }
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => {
      copyButton.classList.remove("is-copied");
      copyLabel.textContent = "Copy";
    }, 2200);
  });

  /* ========================================================================
     6. Mutually Exclusive Spoken Videos (Overview vs Real-Robot) & Scroll Spy
     ======================================================================== */
  const spokenVideos = [overviewVideo, document.querySelector("#real-robot video")].filter(Boolean);
  spokenVideos.forEach(video => {
    video.addEventListener("play", () => {
      spokenVideos.forEach(other => { if (other !== video && !other.paused) other.pause(); });
    });
  });

  const navLinks = [...document.querySelectorAll(".nav-links a")];
  const sections = navLinks.map(l => document.querySelector(l.getAttribute("href"))).filter(Boolean);
  if (sections.length) {
    let navTicking = false;
    function updateActiveNav() {
      navTicking = false;
      let activeId = `#${sections[0].id}`;
      const offset = 180;
      for (const sec of sections) {
        if (sec.getBoundingClientRect().top <= offset) {
          activeId = `#${sec.id}`;
        }
      }
      navLinks.forEach(a => a.classList.toggle("is-active", a.getAttribute("href") === activeId));
    }
    window.addEventListener("scroll", () => {
      if (!navTicking) {
        navTicking = true;
        requestAnimationFrame(updateActiveNav);
      }
    }, { passive: true });
    updateActiveNav();
  }
})();
