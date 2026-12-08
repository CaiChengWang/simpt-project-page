"use strict";

(() => {
  /* ========================================================================
     1. Interactive Unified Buffer -> Multi-Algorithm Testbed Explorer
     ======================================================================== */
  const ALGOS = {
    hg_dagger: {
      family: "Interactive Imitation Learning",
      score: "Held-out 7-task mean: 82.14%",
      title: "HG-DAgger — Direct Expert Correction Supervision",
      desc: "Aggregates expert recovery segments with initial demonstrations and updates the π0.5 flow policy via behavior cloning, without conditioning on autonomous rollout outcomes.",
      insight: "<strong>Diagnostic takeaway in SimPT:</strong> Achieves the highest 7-task mean (82.14%, best on 5/7 tasks) because expert actions provide clean, direct supervision—serving as a strong reference when debugging autonomous-experience learners.",
      segments: {
        d_succ: { state: "is-unused", role: "Not used" },
        d_fail: { state: "is-unused", role: "Not used" },
        d_corr: { state: "is-used", role: "Direct BC supervision" },
        paired: { state: "is-unused", role: "Not required" },
      },
    },
    recap: {
      family: "Value-Based RL Post-Training",
      score: "76.50% → 79.36% (RECAP-CF-LPF)",
      title: "RECAP — Advantage-Conditioned Policy Learning",
      desc: "Trains a value critic on successful and failed trajectories to compute return advantages, then conditions policy training on advantage indicators across autonomous and recovered paths.",
      insight: "<strong>Diagnostic takeaway in SimPT:</strong> Gains +9.86 pp when switched from Naive to PG data (66.64% → 76.50%), while value-curve inspection exposes small-data overfitting and frame jitter—leading directly to RECAP-CF-LPF (79.36% sim, 96% real).",
      segments: {
        d_succ: { state: "is-used", role: "Value + policy training" },
        d_fail: { state: "is-used-amber", role: "Value failure supervision" },
        d_corr: { state: "is-used", role: "Positive advantage segments" },
        paired: { state: "is-used", role: "Complete τ⁺ trajectories" },
      },
    },
    flowpro: {
      family: "Proximal Preference Optimization",
      score: "Held-out 7-task mean: 71.86%",
      title: "FlowPRO — Regularized Flow-Matching Preference Learning",
      desc: "Constructs preference pairs from failed rollouts and corrective trajectories without a separate value critic, adding a proximal regularizer to constrain implicit reward magnitudes.",
      insight: "<strong>Diagnostic takeaway in SimPT:</strong> Proximal regularization stabilizes training (+8.72 pp over DPO+SFT, best on Beat Block Hammer), while revealing that interpolating toward recovery chunks ignores object contact feasibility at failure states.",
      segments: {
        d_succ: { state: "is-unused", role: "Not required" },
        d_fail: { state: "is-used-amber", role: "Rejected suffix τ⁻_≥t" },
        d_corr: { state: "is-used", role: "Preferred recovery target" },
        paired: { state: "is-used", role: "Preference pairs (τ⁻, τ⁺)" },
      },
    },
    dpo_sft: {
      family: "Direct Preference Optimization",
      score: "Held-out 7-task mean: 63.14%",
      title: "DPO+SFT — Flow-Matching DPO with SFT Regularization",
      desc: "Combines a flow-matching direct preference optimization objective over failure–correction pairs with a supervised fine-tuning loss on positive trajectories.",
      insight: "<strong>Diagnostic takeaway in SimPT:</strong> Performs strongly on Place Empty Cup, but without proximal reward regularization falls below the 67.29% SFT parent overall—highlighting how sensitive preference objectives are to reward hacking.",
      segments: {
        d_succ: { state: "is-unused", role: "Not required" },
        d_fail: { state: "is-used-amber", role: "Rejected suffix τ⁻_≥t" },
        d_corr: { state: "is-used", role: "Preferred SFT + DPO target" },
        paired: { state: "is-used", role: "Preference pairs (τ⁻, τ⁺)" },
      },
    },
  };

  const algoTabs = [...document.querySelectorAll(".algo-tab")];
  const algoFamily = document.getElementById("algo-family");
  const algoScore = document.getElementById("algo-score");
  const algoTitle = document.getElementById("algo-title");
  const algoDesc = document.getElementById("algo-desc");
  const algoInsight = document.getElementById("algo-insight");

  function renderAlgo(key) {
    const cfg = ALGOS[key];
    if (!cfg) return;
    algoTabs.forEach(tab => {
      const active = tab.dataset.algo === key;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", String(active));
    });
    algoFamily.textContent = cfg.family;
    algoScore.textContent = cfg.score;
    algoTitle.textContent = cfg.title;
    algoDesc.textContent = cfg.desc;
    algoInsight.innerHTML = cfg.insight;

    Object.entries(cfg.segments).forEach(([segKey, segInfo]) => {
      const box = document.querySelector(`[data-seg="${segKey}"]`);
      const role = document.querySelector(`[data-seg-role="${segKey}"]`);
      if (box) {
        box.className = `buffer-segment ${segInfo.state}`;
      }
      if (role) {
        role.textContent = segInfo.role;
      }
    });
  }

  algoTabs.forEach(tab => {
    tab.addEventListener("click", () => renderAlgo(tab.dataset.algo));
  });
  renderAlgo("recap");

  /* ========================================================================
     2. Interactive Lift Pot Progress Graph & Rollback Studio
     ======================================================================== */
  const STAGES = {
    s0: {
      pill: "S0 · INIT",
      pillTone: "",
      title: "Gripper Preparation & Initial Snapshot",
      desc: "Before rollout begins, SimPT records σ_init as the guaranteed fallback state. Deterministic privileged-state checks then track task progress at every step with zero VLM query latency.",
      predicate: "Predicate: task initialized · Snapshot σ_init retained in B_t",
      visitedNodes: ["s0"],
      visitedEdges: [],
      activeNode: "s0",
      failedNode: null,
      restoredNode: null,
      regActive: false,
      recoverActive: false,
      savedSnaps: ["s0"],
      restoredSnap: null,
      eq: "B_t = { σ_init } · Waiting for dual-arm approach",
    },
    s1l: {
      pill: "S1-L · REACH",
      pillTone: "",
      title: "Left Arm Approach to Handle",
      desc: "The left gripper moves toward the left pot handle. Once calibrated distance d_L(t) falls below θ_app,L, SimPT saves a stable approach snapshot σ_1L.",
      predicate: "Predicate: d_L(t) < θ_app,L (calibrated upper quantile from expert demos)",
      visitedNodes: ["s0", "s1l"],
      visitedEdges: ["edge-s0-s1l"],
      activeNode: "s1l",
      failedNode: null,
      restoredNode: null,
      regActive: false,
      recoverActive: false,
      savedSnaps: ["s0", "s1"],
      restoredSnap: null,
      eq: "B_t = { σ_init, σ_1L } · Parallel approach branch",
    },
    s1r: {
      pill: "S1-R · REACH",
      pillTone: "",
      title: "Right Arm Approach to Handle",
      desc: "The right gripper approaches the right handle. Crossing d_R(t) < θ_app,R records stable snapshot σ_1R, preparing for synchronized bimanual join.",
      predicate: "Predicate: d_R(t) < θ_app,R (calibrated upper quantile from expert demos)",
      visitedNodes: ["s0", "s1l", "s1r"],
      visitedEdges: ["edge-s0-s1l", "edge-s0-s1r"],
      activeNode: "s1r",
      failedNode: null,
      restoredNode: null,
      regActive: false,
      recoverActive: false,
      savedSnaps: ["s0", "s1"],
      restoredSnap: null,
      eq: "B_t = { σ_init, σ_1L, σ_1R } · Both arms approaching",
    },
    s2: {
      pill: "S2 · ALIGN",
      pillTone: "",
      title: "Bimanual Join at Handles",
      desc: "Both grippers satisfy their approach predicates simultaneously. SimPT retains σ_2 as a clean pre-grasp checkpoint before contact dynamics begin.",
      predicate: "Predicate: d_L(t) < θ_app,L ∧ d_R(t) < θ_app,R",
      visitedNodes: ["s0", "s1l", "s1r", "s2"],
      visitedEdges: ["edge-s0-s1l", "edge-s0-s1r", "edge-s1l-s2", "edge-s1r-s2"],
      activeNode: "s2",
      failedNode: null,
      restoredNode: null,
      regActive: false,
      recoverActive: false,
      savedSnaps: ["s0", "s1", "s2"],
      restoredSnap: null,
      eq: "B_t = { σ_init, σ_1, σ_2 } · Pre-grasp snapshot secured",
    },
    s3: {
      pill: "S3 · GRASP",
      pillTone: "is-teal",
      title: "Bimanual Grasp Secured",
      desc: "Both grippers close securely around the left and right pot handles. Snapshot σ_3 captures this high-progress state—the ideal rollback anchor if lifting later slips.",
      predicate: "Predicate: bimanual handle grasp active ∧ contact stable",
      visitedNodes: ["s0", "s1l", "s1r", "s2", "s3"],
      visitedEdges: ["edge-s0-s1l", "edge-s0-s1r", "edge-s1l-s2", "edge-s1r-s2", "edge-s2-s3"],
      activeNode: "s3",
      failedNode: null,
      restoredNode: null,
      regActive: false,
      recoverActive: false,
      savedSnaps: ["s0", "s1", "s2", "s3"],
      restoredSnap: null,
      eq: "B_t = { σ_init, σ_1, σ_2, σ_3 } · Highest stable pre-lift anchor",
    },
    s4: {
      pill: "S4 · LIFT",
      pillTone: "",
      title: "Coordinated Bimanual Lift",
      desc: "Both arms elevate the pot together toward target height while remaining monitored for grasp-loss regression (d_L > θ_loss or d_R > θ_loss).",
      predicate: "Predicate: z_pot(t) rising ∧ d_L(t) ≤ θ_loss ∧ d_R(t) ≤ θ_loss",
      visitedNodes: ["s0", "s1l", "s1r", "s2", "s3", "s4"],
      visitedEdges: ["edge-s0-s1l", "edge-s0-s1r", "edge-s1l-s2", "edge-s1r-s2", "edge-s2-s3", "edge-s3-s4"],
      activeNode: "s4",
      failedNode: null,
      restoredNode: null,
      regActive: false,
      recoverActive: false,
      savedSnaps: ["s0", "s1", "s2", "s3", "s4"],
      restoredSnap: null,
      eq: "B_t = { σ_init, σ_1, σ_2, σ_3, σ_4 } · Approaching completion",
    },
    ok: {
      pill: "SUCCESS",
      pillTone: "is-teal",
      title: "Autonomous Rollout Succeeded",
      desc: "The VLA policy satisfies the task success criterion without intervention. The completed trajectory is added to D_succ in the shared post-training buffer.",
      predicate: "Predicate: task success criterion satisfied · No expert takeover required",
      visitedNodes: ["s0", "s1l", "s1r", "s2", "s3", "s4", "ok"],
      visitedEdges: ["edge-s0-s1l", "edge-s0-s1r", "edge-s1l-s2", "edge-s1r-s2", "edge-s2-s3", "edge-s3-s4", "edge-s4-ok"],
      activeNode: "ok",
      failedNode: null,
      restoredNode: null,
      regActive: false,
      recoverActive: false,
      savedSnaps: ["s0", "s1", "s2", "s3", "s4"],
      restoredSnap: null,
      eq: "Logged τ ∈ D_succ (no rollback needed)",
    },
    failure_detect: {
      pill: "REGRESSION · FAILURE",
      pillTone: "is-amber",
      title: "Right Grasp Loss Detected During Lift",
      desc: "During Coordinated Lift (S4), the right gripper slips past θ_loss and the rollout terminates in failure. SimPT logs τ⁻ ∈ D_fail and queries its retained buffer B_t starting from the most advanced valid stage.",
      predicate: "Regression fired: d_R(t) > θ_loss → Terminal failure recorded",
      visitedNodes: ["s0", "s1l", "s1r", "s2", "s3"],
      visitedEdges: ["edge-s0-s1l", "edge-s0-s1r", "edge-s1l-s2", "edge-s1r-s2", "edge-s2-s3", "edge-s3-s4"],
      activeNode: null,
      failedNode: "s4",
      restoredNode: null,
      regActive: true,
      recoverActive: false,
      savedSnaps: ["s0", "s1", "s2", "s3"],
      restoredSnap: null,
      eq: "Failed rollout: τ⁻ = τ⁻_<t ⊕ τ⁻_≥t → Searching B_t from latest stage",
    },
    rollback_recover: {
      pill: "ROLLBACK · RECOVERED",
      pillTone: "is-teal",
      title: "Snapshot σ_3 Restored → CuRobo Suffix Recovery",
      desc: "SimPT restores simulator state σ_3 (Bimanual Grasp) and invokes the CuRobo programmatic expert to finish lifting cleanly—producing automated corrective trajectories without human takeover.",
      predicate: "Restored σ_3 ∈ B_t → CuRobo suffix τᴱ_t succeeded (1.21 attempts/rec on Lift Pot)",
      visitedNodes: ["s0", "s1l", "s1r", "s2", "ok"],
      visitedEdges: ["edge-s0-s1l", "edge-s0-s1r", "edge-s1l-s2", "edge-s1r-s2", "edge-s2-s3"],
      activeNode: "ok",
      failedNode: "s4",
      restoredNode: "s3",
      regActive: true,
      recoverActive: true,
      savedSnaps: ["s0", "s1", "s2", "s3"],
      restoredSnap: "s3",
      eq: "Paired sample built: τ⁺ = τ⁻_<t ⊕ τᴱ_t  →  Stored in D_corr",
    },
  };

  const nodeEls = [...document.querySelectorAll(".pg-node")];
  const edgeEls = [...document.querySelectorAll(".pg-edge")];
  const regEdge = document.getElementById("edge-reg-r");
  const recoverEdge = document.getElementById("edge-recover");
  const pillEl = document.getElementById("pg-pill");
  const titleEl = document.getElementById("pg-title");
  const descEl = document.getElementById("pg-desc");
  const predEl = document.getElementById("pg-predicate");
  const countEl = document.getElementById("pg-buffer-count");
  const eqEl = document.getElementById("pg-eq");
  const snapChips = [...document.querySelectorAll(".snap-chip")];

  let sequenceTimer = null;

  function stopSequence() {
    if (sequenceTimer !== null) {
      clearTimeout(sequenceTimer);
      sequenceTimer = null;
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

    if (regEdge) regEdge.classList.toggle("is-active", st.regActive);
    if (recoverEdge) recoverEdge.classList.toggle("is-active", st.recoverActive);

    pillEl.textContent = st.pill;
    pillEl.className = "pg-stage-pill" + (st.pillTone ? " " + st.pillTone : "");
    titleEl.textContent = st.title;
    descEl.textContent = st.desc;
    predEl.textContent = st.predicate;
    eqEl.textContent = st.eq;

    countEl.textContent = `${st.savedSnaps.length} / 5 stored`;
    snapChips.forEach(chip => {
      const s = chip.dataset.snap;
      chip.classList.toggle("is-saved", st.savedSnaps.includes(s));
      chip.classList.toggle("is-restored", st.restoredSnap === s);
    });
  }

  function playSequence(steps, intervalMs) {
    stopSequence();
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) {
      renderStage(steps[steps.length - 1]);
      return;
    }
    let idx = 0;
    const stepNext = () => {
      renderStage(steps[idx]);
      idx += 1;
      if (idx < steps.length) {
        sequenceTimer = setTimeout(stepNext, intervalMs);
      } else {
        sequenceTimer = null;
      }
    };
    stepNext();
  }

  nodeEls.forEach(node => {
    const activate = () => {
      stopSequence();
      renderStage(node.dataset.stage);
    };
    node.addEventListener("click", activate);
    node.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        activate();
      }
    });
  });

  document.getElementById("pg-play-failure")?.addEventListener("click", () => {
    playSequence(["s0", "s1r", "s2", "s3", "failure_detect", "rollback_recover"], 950);
  });

  document.getElementById("pg-play-nominal")?.addEventListener("click", () => {
    playSequence(["s0", "s1l", "s2", "s3", "s4", "ok"], 750);
  });

  document.getElementById("pg-reset")?.addEventListener("click", () => {
    stopSequence();
    renderStage("s0");
  });

  renderStage("rollback_recover");

  /* ========================================================================
     3. Table I Detail Mode Toggle (Aggregate Summary default / All 7 Tasks)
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
     4. High-Resolution Figure Lightbox
     ======================================================================== */
  const lightbox = document.getElementById("lightbox");
  const lightboxImg = document.getElementById("lightbox-img");
  const lightboxCap = document.getElementById("lightbox-caption");
  const lightboxTitle = document.getElementById("lightbox-title");
  const lightboxClose = document.getElementById("lightbox-close");
  let lastTrigger = null;

  function openLightbox(trigger) {
    lastTrigger = trigger;
    const src = trigger.dataset.lightbox;
    const cap = trigger.dataset.caption || "";
    const img = trigger.querySelector("img");
    lightboxImg.src = src;
    lightboxImg.alt = img ? img.alt : cap;
    lightboxCap.textContent = cap;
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
  lightbox?.addEventListener("click", e => {
    if (e.target === lightbox) closeLightbox();
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") closeLightbox();
  });

  /* ========================================================================
     5. Embedded PDF Reader Height Expander
     ======================================================================== */
  const togglePdfBtn = document.getElementById("toggle-pdf-height");
  const pdfFrame = document.getElementById("paper-pdf-frame");
  togglePdfBtn?.addEventListener("click", () => {
    const expanded = pdfFrame.classList.toggle("is-expanded");
    togglePdfBtn.setAttribute("aria-pressed", String(expanded));
    togglePdfBtn.textContent = expanded ? "Compact Reader" : "Expand Reader";
  });

  /* ========================================================================
     6. BibTeX Clipboard Copy
     ======================================================================== */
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
      copyStatus.textContent = "BibTeX citation copied to clipboard.";
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      copyStatus.textContent = "Citation selected — press Ctrl+C or ⌘C to copy.";
    }
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => {
      copyButton.classList.remove("is-copied");
      copyLabel.textContent = "Copy BibTeX";
    }, 2400);
  });

  /* ========================================================================
     7. Mutually Exclusive Video Playback
     ======================================================================== */
  const videos = [...document.querySelectorAll("video")];
  videos.forEach(video => {
    video.addEventListener("play", () => {
      videos.forEach(other => {
        if (other !== video && !other.paused) other.pause();
      });
    });
  });

  /* ========================================================================
     8. Scroll-Spy Active Navigation Highlight
     ======================================================================== */
  const navLinks = [...document.querySelectorAll(".nav-links a")];
  const sections = navLinks
    .map(link => document.querySelector(link.getAttribute("href")))
    .filter(Boolean);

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
