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
     2. Interactive Lift Pot Progress Graph + Real RoboTwin Camera Frame Viewer
     ======================================================================== */
  const STAGES = {
    s0: {
      img: "static/images/pg/prep.webp",
      badge: "Initial State",
      badgeTone: "",
      title: "Gripper Preparation (σ_init)",
      predicate: "Retains initial simulator state σ_init as final fallback",
      visitedNodes: ["s0"],
      visitedEdges: [],
      activeNode: "s0",
      failedNode: null,
      restoredNode: null,
      regActive: false,
      recoverActive: false,
      savedSnaps: ["s0"],
      restoredSnap: null,
      eq: "B_t = { σ_init }",
    },
    s1l: {
      img: "static/images/pg/approach.webp",
      badge: "Left Approach",
      badgeTone: "",
      title: "Left Arm Approaches Pot Handle",
      predicate: "d_L(t) < θ_app,L → retain approach snapshot σ_1L",
      visitedNodes: ["s0", "s1l"],
      visitedEdges: ["edge-s0-s1l"],
      activeNode: "s1l",
      failedNode: null,
      restoredNode: null,
      regActive: false,
      recoverActive: false,
      savedSnaps: ["s0", "s1"],
      restoredSnap: null,
      eq: "B_t = { σ_init, σ_1L }",
    },
    s1r: {
      img: "static/images/pg/approach.webp",
      badge: "Right Approach",
      badgeTone: "",
      title: "Right Arm Approaches Pot Handle",
      predicate: "d_R(t) < θ_app,R → retain approach snapshot σ_1R",
      visitedNodes: ["s0", "s1l", "s1r"],
      visitedEdges: ["edge-s0-s1l", "edge-s0-s1r"],
      activeNode: "s1r",
      failedNode: null,
      restoredNode: null,
      regActive: false,
      recoverActive: false,
      savedSnaps: ["s0", "s1"],
      restoredSnap: null,
      eq: "B_t = { σ_init, σ_1L, σ_1R }",
    },
    s2: {
      img: "static/images/pg/join.webp",
      badge: "Bimanual Join",
      badgeTone: "",
      title: "Both Arms Aligned at Handles",
      predicate: "d_L(t) < θ_app,L ∧ d_R(t) < θ_app,R → retain σ_2",
      visitedNodes: ["s0", "s1l", "s1r", "s2"],
      visitedEdges: ["edge-s0-s1l", "edge-s0-s1r", "edge-s1l-s2", "edge-s1r-s2"],
      activeNode: "s2",
      failedNode: null,
      restoredNode: null,
      regActive: false,
      recoverActive: false,
      savedSnaps: ["s0", "s1", "s2"],
      restoredSnap: null,
      eq: "B_t = { σ_init, σ_1, σ_2 }",
    },
    s3: {
      img: "static/images/pg/grasp.webp",
      badge: "Snapshot σ_3 Saved",
      badgeTone: "is-teal",
      title: "Bimanual Grasp Secured",
      predicate: "Both handles grasped → retain latest stage snapshot σ_3",
      visitedNodes: ["s0", "s1l", "s1r", "s2", "s3"],
      visitedEdges: ["edge-s0-s1l", "edge-s0-s1r", "edge-s1l-s2", "edge-s1r-s2", "edge-s2-s3"],
      activeNode: "s3",
      failedNode: null,
      restoredNode: null,
      regActive: false,
      recoverActive: false,
      savedSnaps: ["s0", "s1", "s2", "s3"],
      restoredSnap: null,
      eq: "B_t = { σ_init, σ_1, σ_2, σ_3 }",
    },
    s4: {
      img: "static/images/pg/lift.webp",
      badge: "Coordinated Lift",
      badgeTone: "",
      title: "Both Arms Lift the Pot",
      predicate: "Monitoring grasp retention: d_L(t), d_R(t) ≤ θ_loss",
      visitedNodes: ["s0", "s1l", "s1r", "s2", "s3", "s4"],
      visitedEdges: ["edge-s0-s1l", "edge-s0-s1r", "edge-s1l-s2", "edge-s1r-s2", "edge-s2-s3", "edge-s3-s4"],
      activeNode: "s4",
      failedNode: null,
      restoredNode: null,
      regActive: false,
      recoverActive: false,
      savedSnaps: ["s0", "s1", "s2", "s3", "s4"],
      restoredSnap: null,
      eq: "B_t = { σ_init, σ_1, σ_2, σ_3, σ_4 }",
    },
    ok: {
      img: "static/images/pg/lift.webp",
      badge: "Task Success",
      badgeTone: "is-teal",
      title: "Autonomous Rollout Succeeded",
      predicate: "Success criterion satisfied → logged to D_succ",
      visitedNodes: ["s0", "s1l", "s1r", "s2", "s3", "s4", "ok"],
      visitedEdges: ["edge-s0-s1l", "edge-s0-s1r", "edge-s1l-s2", "edge-s1r-s2", "edge-s2-s3", "edge-s3-s4", "edge-s4-ok"],
      activeNode: "ok",
      failedNode: null,
      restoredNode: null,
      regActive: false,
      recoverActive: false,
      savedSnaps: ["s0", "s1", "s2", "s3", "s4"],
      restoredSnap: null,
      eq: "τ ∈ D_succ",
    },
    failure_detect: {
      img: "static/images/pg/loss.webp",
      badge: "Right Grasp Loss",
      badgeTone: "is-amber",
      title: "Rollout Failure — Grasp Lost During Lift",
      predicate: "d_R(t) > θ_loss triggers regression → restore latest snapshot",
      visitedNodes: ["s0", "s1l", "s1r", "s2", "s3"],
      visitedEdges: ["edge-s0-s1l", "edge-s0-s1r", "edge-s1l-s2", "edge-s1r-s2", "edge-s2-s3", "edge-s3-s4"],
      activeNode: null,
      failedNode: "s4",
      restoredNode: null,
      regActive: true,
      recoverActive: false,
      savedSnaps: ["s0", "s1", "s2", "s3"],
      restoredSnap: null,
      eq: "τ⁻ ∈ D_fail → query B_t",
    },
    rollback_recover: {
      img: "static/images/pg/lift.webp",
      badge: "Recovered via σ_3",
      badgeTone: "is-teal",
      title: "CuRobo Recovery from Bimanual Grasp (σ_3)",
      predicate: "Restore σ_3 ∈ B_t → CuRobo completes lift → τ⁺ = τ⁻_<t ⊕ τᴱ_t",
      visitedNodes: ["s0", "s1l", "s1r", "s2", "ok"],
      visitedEdges: ["edge-s0-s1l", "edge-s0-s1r", "edge-s1l-s2", "edge-s1r-s2", "edge-s2-s3"],
      activeNode: "ok",
      failedNode: "s4",
      restoredNode: "s3",
      regActive: true,
      recoverActive: true,
      savedSnaps: ["s0", "s1", "s2", "s3"],
      restoredSnap: "s3",
      eq: "τ⁺ = τ⁻_<t ⊕ τᴱ_t ∈ D_corr",
    },
  };

  const nodeEls = [...document.querySelectorAll(".pg-node")];
  const edgeEls = [...document.querySelectorAll(".pg-edge")];
  const regEdge = document.getElementById("edge-reg-r");
  const recoverEdge = document.getElementById("edge-recover");
  const frameImg = document.getElementById("pg-frame-img");
  const badgeEl = document.getElementById("pg-badge");
  const titleEl = document.getElementById("pg-title");
  const predEl = document.getElementById("pg-predicate");
  const eqEl = document.getElementById("pg-eq");
  const snapChips = [...document.querySelectorAll(".snap-chip")];
  let seqTimer = null;

  function stopSeq() {
    if (seqTimer !== null) {
      clearTimeout(seqTimer);
      seqTimer = null;
    }
  }

  function renderStage(key) {
    const st = STAGES[key];
    if (!st) return;

    nodeEls.forEach(node => {
      const id = node.dataset.stage;
      node.classList.toggle("is-visited", st.visitedNodes.includes(id));
      node.classList.toggle("is-active", st.activeNode === id);
      node.classList.toggle("is-failed", st.failedNode === id);
      node.classList.toggle("is-restored", st.restoredNode === id);
    });

    edgeEls.forEach(edge => {
      const visited = st.visitedEdges.includes(edge.id);
      edge.classList.toggle("is-visited", visited);
      edge.setAttribute("marker-end", visited ? "url(#arrow-teal)" : "url(#arrow-base)");
    });

    regEdge?.classList.toggle("is-active", st.regActive);
    recoverEdge?.classList.toggle("is-active", st.recoverActive);

    if (frameImg) {
      frameImg.src = st.img;
      frameImg.alt = st.title;
    }
    badgeEl.textContent = st.badge;
    badgeEl.className = "pg-frame-badge" + (st.badgeTone ? " " + st.badgeTone : "");
    titleEl.textContent = st.title;
    predEl.textContent = st.predicate;
    eqEl.textContent = st.eq;

    snapChips.forEach(chip => {
      const s = chip.dataset.snap;
      chip.classList.toggle("is-saved", st.savedSnaps.includes(s));
      chip.classList.toggle("is-restored", st.restoredSnap === s);
    });
  }

  function playSeq(steps, ms) {
    stopSeq();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      renderStage(steps[steps.length - 1]);
      return;
    }
    let idx = 0;
    const tick = () => {
      renderStage(steps[idx]);
      idx += 1;
      if (idx < steps.length) seqTimer = setTimeout(tick, ms);
      else seqTimer = null;
    };
    tick();
  }

  nodeEls.forEach(node => {
    const activate = () => { stopSeq(); renderStage(node.dataset.stage); };
    node.addEventListener("click", activate);
    node.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); activate(); }
    });
  });

  document.getElementById("pg-play-failure")?.addEventListener("click", () => {
    playSeq(["s0", "s1r", "s2", "s3", "failure_detect", "rollback_recover"], 900);
  });
  document.getElementById("pg-play-nominal")?.addEventListener("click", () => {
    playSeq(["s0", "s1l", "s2", "s3", "s4", "ok"], 750);
  });
  document.getElementById("pg-reset")?.addEventListener("click", () => {
    stopSeq();
    renderStage("s0");
  });

  renderStage("rollback_recover");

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
     6. Mutually Exclusive Video Playback & Scroll Spy
     ======================================================================== */
  const videos = [...document.querySelectorAll("video")];
  videos.forEach(video => {
    video.addEventListener("play", () => {
      videos.forEach(other => { if (other !== video && !other.paused) other.pause(); });
    });
  });

  const navLinks = [...document.querySelectorAll(".nav-links a")];
  const sections = navLinks.map(l => document.querySelector(l.getAttribute("href"))).filter(Boolean);
  if ("IntersectionObserver" in window && sections.length) {
    const observer = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          const id = `#${entry.target.id}`;
          navLinks.forEach(a => a.classList.toggle("is-active", a.getAttribute("href") === id));
        });
      },
      { rootMargin: "-22% 0px -65% 0px", threshold: 0 }
    );
    sections.forEach(sec => observer.observe(sec));
  }
})();
