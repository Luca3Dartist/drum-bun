(() => {
  const RUN_LENGTH = 7;
  const BASE = 850;
  const BONUS = 150;
  const TIME_LIMIT = 30;
  const PASS_CORRECT = 6;
  const PASS_METERS = PASS_CORRECT * BASE;
  const MAX_METERS = RUN_LENGTH * (BASE + BONUS);
  const STORE_KEY = "drumbun.v1";
  const KEYS = ["A", "B", "C", "D"];
  const TOPICS = {
    signs: "Signs & signals",
    priority: "Priority",
    speed: "Speed",
    moves: "Manoeuvres",
    parking: "Stopping & parking",
    lights: "Lights",
    rules: "Rules & documents",
    penalties: "Penalties",
    safety: "Safety & first aid",
    car: "Car & eco-driving"
  };
  const TOPIC_SHARE = {
    signs: 0.27,
    priority: 0.13,
    speed: 0.07,
    moves: 0.11,
    parking: 0.06,
    lights: 0.04,
    rules: 0.08,
    penalties: 0.06,
    safety: 0.11,
    car: 0.07
  };
  const FREQ_WEIGHT = { 3: 1, 2: 0.4, 1: 0.1 };
  const BANK = window.QUESTION_BANK || [];
  const BY_ID = new Map(BANK.map((q) => [q.id, q]));
  const freq = (q) => FREQ_WEIGHT[q.f || 3] || 1;
  const TOPIC_MASS = {};
  BANK.forEach((q) => {
    TOPIC_MASS[q.c] = (TOPIC_MASS[q.c] || 0) + freq(q);
  });

  const $ = (id) => document.getElementById(id);
  const fmt = (n) => Math.round(n).toLocaleString("en-US");
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  const blank = () => ({
    runs: 0,
    totalMeters: 0,
    totalCorrect: 0,
    totalAnswered: 0,
    bestMeters: 0,
    bestCorrect: 0,
    passes: 0,
    perfects: 0,
    streak: 0,
    bestStreak: 0,
    perfectStreak: 0,
    bestPerfectStreak: 0,
    seen: {},
    mistakes: null,
    settings: { timer: true, sound: true, cartoon: true, topic: "all", unseen: false }
  });

  const load = () => {
    const base = blank();
    try {
      const data = JSON.parse(localStorage.getItem(STORE_KEY) || "{}");
      const seen = data.seen || {};
      const mistakes = data.mistakes || {};
      if (!data.mistakes) {
        Object.keys(seen).forEach((id) => {
          if (seen[id][1] > 0 && !seen[id][2]) mistakes[id] = 1;
        });
      }
      return { ...base, ...data, seen, mistakes, settings: { ...base.settings, ...(data.settings || {}) } };
    } catch (err) {
      return { ...base, mistakes: {} };
    }
  };

  let store = load();
  let run = null;
  let toastTimer = 0;
  let timerLast = 0;

  const save = () => {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(store));
    } catch (err) {
      return;
    }
  };

  const progress = () => {
    const copy = { ...store };
    delete copy.settings;
    return copy;
  };

  const hasProgress = (data) => Boolean(data && (data.totalAnswered > 0 || Object.keys(data.seen || {}).length > 0));

  const saveProgress = () => {
    store.updatedAt = Date.now();
    save();
    Sync.push(progress());
  };

  const Sound = (() => {
    let ctx = null;
    const ensure = () => {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
      }
      if (ctx.state === "suspended") ctx.resume();
      return ctx;
    };
    const tone = (freq, at, dur, type = "triangle", vol = 0.15, slideTo = 0) => {
      const c = ensure();
      if (!c) return;
      const osc = c.createOscillator();
      const gain = c.createGain();
      const t = c.currentTime + at;
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(vol, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain).connect(c.destination);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    };
    const sets = {
      correct: () => {
        [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.07, 0.24));
        tone(80, 0.05, 1.1, "sawtooth", 0.05, 210);
      },
      wrong: () => {
        tone(220, 0, 0.18, "square", 0.08, 150);
        tone(150, 0.17, 0.36, "square", 0.08, 85);
      },
      checkpoint: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.08, 0.28, "triangle", 0.13)),
      finish: () => [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, i * 0.11, 0.45, "triangle", 0.14)),
      start: () => tone(70, 0, 0.7, "sawtooth", 0.05, 180),
      tick: () => tone(880, 0, 0.05, "square", 0.035)
    };
    return {
      play: (name) => {
        if (store.settings.sound && sets[name]) sets[name]();
      }
    };
  })();

  const shuffle = (list) => {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };

  const pool = () => (store.settings.topic === "all" ? BANK : BANK.filter((q) => q.c === store.settings.topic));

  const mistakeList = () => Object.keys(store.mistakes).map((id) => BY_ID.get(id)).filter(Boolean);

  const pickQuestions = (mode) => {
    if (mode === "mistakes") return shuffle(mistakeList()).slice(0, RUN_LENGTH);
    const balanced = store.settings.topic === "all";
    const ranked = pool().map((q) => {
      const seen = store.seen[q.id];
      const history = !seen ? 3 : seen[2] ? 1 : 5;
      const share = balanced ? (TOPIC_SHARE[q.c] || 0.05) / TOPIC_MASS[q.c] : 1;
      return { q, rank: Math.pow(Math.random(), 1 / (history * freq(q) * share * 100)) };
    });
    ranked.sort((a, b) => b.rank - a.rank);
    if (store.settings.unseen) ranked.sort((a, b) => Number(Boolean(store.seen[a.q.id])) - Number(Boolean(store.seen[b.q.id])));
    return ranked.slice(0, RUN_LENGTH).map((item) => item.q);
  };

  const average = () => (store.runs ? Math.round(store.totalMeters / store.runs) : 0);

  const buildCheckpoints = (mode, count) => {
    if (mode === "mistakes") return [{ m: 0, kind: "start", label: "MISTAKES", sub: `${count} to fix` }];
    const list = [
      { m: 0, kind: "start", label: "START", sub: `${RUN_LENGTH} questions` },
      { m: PASS_METERS, kind: "pass", label: "PASS LINE", sub: `${fmt(PASS_METERS)} m` }
    ];
    const avg = average();
    if (avg > 0) list.push({ m: avg, kind: "avg", label: "YOUR AVERAGE", sub: `${fmt(avg)} m` });
    if (store.bestMeters > 0) list.push({ m: store.bestMeters, kind: "best", label: "PERSONAL BEST", sub: `${fmt(store.bestMeters)} m` });
    list.push({ m: MAX_METERS, kind: "finish", label: "FULL TANK", sub: `${fmt(MAX_METERS)} m` });
    return list;
  };

  const show = (name) => {
    document.body.dataset.screen = name;
    ["home", "game", "results"].forEach((id) => {
      $(id).hidden = id !== name;
    });
  };

  const toast = (message) => {
    const node = $("toast");
    node.textContent = message;
    node.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => node.classList.remove("show"), 2000);
  };

  const renderDots = () => {
    const dots = $("hud-dots");
    dots.replaceChildren();
    const total = run ? run.length : RUN_LENGTH;
    for (let i = 0; i < total; i++) {
      const dot = el("span");
      const result = run && run.results[i];
      if (result) dot.className = result.correct ? "ok" : "bad";
      else if (run && i === run.index) dot.className = "now";
      dots.appendChild(dot);
    }
  };

  const renderStreak = (bump) => {
    const pill = $("hud-streak-pill");
    $("hud-streak").textContent = store.streak;
    pill.classList.toggle("hot", store.streak >= 3);
    if (bump) {
      pill.classList.remove("bump");
      void pill.offsetWidth;
      pill.classList.add("bump");
    }
  };

  const renderStats = () => {
    const seenCount = BANK.filter((q) => store.seen[q.id]).length;
    const accuracy = store.totalAnswered ? Math.round((store.totalCorrect / store.totalAnswered) * 100) : null;
    const passRate = store.runs ? Math.round((store.passes / store.runs) * 100) : 0;
    const tiles = [
      { label: "Personal best", value: fmt(store.bestMeters), unit: "m", sub: store.runs ? `Most correct in a run: ${store.bestCorrect}/${RUN_LENGTH}` : "No runs yet", tone: "var(--yellow)" },
      { label: "Average run", value: fmt(average()), unit: "m", sub: `${store.runs} ${store.runs === 1 ? "run" : "runs"} driven`, tone: "var(--blue)" },
      { label: "Answer streak", value: store.streak, unit: "", sub: `Streak best: ${store.bestStreak}`, tone: "var(--coral)" },
      { label: "Perfect-run streak", value: store.perfectStreak, unit: "", sub: `Best: ${store.bestPerfectStreak} · ${store.perfects} perfect in total`, tone: "var(--violet)" },
      { label: "Pass rate", value: passRate, unit: "%", sub: `${store.passes} of ${store.runs} runs at ${PASS_CORRECT}/${RUN_LENGTH} or better`, tone: "var(--green)" },
      { label: "Questions seen", value: seenCount, unit: `/ ${BANK.length}`, sub: accuracy === null ? "Start driving to fill this in" : `${accuracy}% answered correctly`, tone: "var(--teal)" }
    ];
    const grid = $("stats");
    grid.replaceChildren();
    tiles.forEach((tile) => {
      const card = el("div", "stat");
      card.style.setProperty("--tone", tile.tone);
      const value = el("div", "stat-value", String(tile.value));
      if (tile.unit) value.appendChild(el("small", "", tile.unit));
      card.append(el("div", "stat-label", tile.label), value, el("div", "stat-sub", tile.sub));
      grid.appendChild(card);
    });
  };

  const renderTopics = () => {
    const wrap = $("topics");
    wrap.replaceChildren();
    const listed = store.settings.unseen ? BANK.filter((q) => !store.seen[q.id]) : BANK;
    const entries = [["all", "All topics", listed.length]].concat(
      Object.entries(TOPICS).map(([key, label]) => [key, label, listed.filter((q) => q.c === key).length])
    );
    entries.forEach(([key, label, count]) => {
      const button = el("button", "topic", label);
      button.type = "button";
      button.setAttribute("role", "radio");
      button.setAttribute("aria-checked", String(store.settings.topic === key));
      button.appendChild(el("small", "", String(count)));
      button.addEventListener("click", () => {
        store.settings.topic = key;
        save();
        renderTopics();
      });
      wrap.appendChild(button);
    });
  };

  const renderToggles = () => {
    $("opt-timer").setAttribute("aria-pressed", String(store.settings.timer));
    $("opt-sound").setAttribute("aria-pressed", String(store.settings.sound));
    $("opt-font").setAttribute("aria-pressed", String(store.settings.cartoon));
    $("opt-unseen").setAttribute("aria-pressed", String(store.settings.unseen));
    document.body.dataset.font = store.settings.cartoon ? "cartoon" : "plain";
    $("fuel").hidden = !store.settings.timer;
  };

  const goHome = () => {
    run = null;
    Scene.jump(0);
    Scene.setCheckpoints(buildCheckpoints());
    renderStats();
    renderTopics();
    renderToggles();
    renderDots();
    renderStreak(false);
    const pending = mistakeList().length;
    $("mistakes-count").textContent = pending;
    $("btn-mistakes").disabled = pending === 0;
    show("home");
    $("btn-start").focus({ preventScroll: true });
  };

  const renderSync = () => {
    const info = Sync.info();
    const on = Sync.enabled();
    const busy = info.status === "busy";
    const node = $("sync-status");
    node.textContent = info.message || (on ? "Progress is synced with your GitHub account." : "Progress is saved on this device only.");
    node.dataset.state = info.message && !busy ? "error" : info.status;
    $("sync-toggle").textContent = on ? "Turn off sync" : "Set up sync";
    $("sync-toggle").disabled = busy && !on;
    $("sync-connect").disabled = busy;
    if (on) $("sync-form").hidden = true;
  };

  const adopt = (remote) => {
    store = { ...blank(), ...remote, seen: remote.seen || {}, mistakes: remote.mistakes || {}, settings: store.settings };
    save();
    goHome();
    toast("Progress loaded from sync");
  };

  const settle = (remote, asking) => {
    if (run) return;
    const localAt = store.updatedAt || 0;
    const remoteAt = remote ? remote.updatedAt || 0 : -1;
    let useRemote = remoteAt > localAt;
    if (asking && hasProgress(remote) && hasProgress(store) && remoteAt !== localAt) {
      useRemote = window.confirm("Both this device and your synced copy have progress.\n\nOK: use the synced copy on this device.\nCancel: keep this device's progress and overwrite the synced copy.");
    }
    if (useRemote) {
      adopt(remote);
      return;
    }
    if (hasProgress(store) && (asking || remoteAt < localAt)) {
      if (asking || !store.updatedAt) {
        store.updatedAt = Date.now();
        save();
      }
      Sync.push(progress(), true);
    }
  };

  const reconcile = async () => {
    if (!Sync.enabled() || run) return;
    const result = await Sync.pull();
    if (result.ok) settle(result.remote, false);
  };

  const updateFuel = () => {
    const share = run.remaining / TIME_LIMIT;
    const bar = $("fuel-bar");
    bar.style.width = `${Math.max(2, share * 100)}%`;
    bar.classList.toggle("mid", share < 0.5 && share >= 0.25);
    bar.classList.toggle("low", share < 0.25);
    const bonus = Math.round((BONUS * share) / 10) * 10;
    $("fuel-label").textContent = `${Math.ceil(run.remaining)} s · +${bonus} m speed bonus`;
    const whole = Math.ceil(run.remaining);
    if (whole <= 5 && whole !== run.lastTick && whole > 0) {
      run.lastTick = whole;
      Sound.play("tick");
    }
  };

  const showQuestion = () => {
    const q = run.questions[run.index];
    run.options = shuffle(q.a.map((text, i) => ({ text, correct: i === 0 })));
    run.locked = false;
    run.remaining = TIME_LIMIT;
    run.lastTick = 0;
    $("q-count").textContent = `${run.mode === "mistakes" ? "Mistake" : "Question"} ${run.index + 1} / ${run.length}`;
    $("q-topic").textContent = TOPICS[q.c] || "";
    const media = $("q-media");
    if (q.sign || q.scene) {
      media.hidden = false;
      media.className = q.scene ? "q-media wide" : "q-media sign";
      media.innerHTML = q.scene ? SignArt.scene(q.scene) : SignArt.img(q.sign);
    } else {
      media.hidden = true;
      media.replaceChildren();
    }
    $("q-text").textContent = q.q;
    const answers = $("answers");
    answers.replaceChildren();
    run.options.forEach((option, i) => {
      const button = el("button", "answer");
      button.type = "button";
      button.append(el("span", "key", KEYS[i]), el("span", "label", option.text));
      button.addEventListener("click", () => answer(i));
      answers.appendChild(button);
    });
    $("feedback").hidden = true;
    renderToggles();
    if (store.settings.timer) updateFuel();
    renderDots();
  };

  const onPass = (cp) => {
    const messages = {
      pass: "Pass line crossed!",
      avg: "Past your average!",
      best: "New personal best!",
      finish: "Full tank — maximum distance!"
    };
    if (!messages[cp.kind]) return;
    toast(messages[cp.kind]);
    Sound.play("checkpoint");
  };

  const answer = (index) => {
    if (!run || run.locked) return;
    run.locked = true;
    const q = run.questions[run.index];
    const chosen = index >= 0 ? run.options[index] : null;
    const correct = Boolean(chosen && chosen.correct);
    const bonus = correct && store.settings.timer ? Math.round((BONUS * run.remaining) / TIME_LIMIT / 10) * 10 : 0;
    const gain = correct ? BASE + bonus : 0;
    const rightIndex = run.options.findIndex((option) => option.correct);

    Array.from($("answers").children).forEach((button, i) => {
      button.disabled = true;
      if (i === rightIndex) button.classList.add("correct");
      else if (i === index) button.classList.add("wrong");
      else button.classList.add("dim");
    });

    const seen = store.seen[q.id] || [0, 0, 0];
    store.seen[q.id] = [seen[0] + 1, seen[1] + (correct ? 0 : 1), correct ? 1 : 0];
    store.totalAnswered += 1;
    if (correct) {
      store.totalCorrect += 1;
      store.streak += 1;
      store.bestStreak = Math.max(store.bestStreak, store.streak);
      if (run.mode === "mistakes") delete store.mistakes[q.id];
    } else {
      store.streak = 0;
      store.mistakes[q.id] = 1;
    }
    saveProgress();

    run.results.push({ q, correct, chosen: chosen ? chosen.text : null, gain });
    run.bonus += bonus;
    run.meters += gain;
    renderDots();
    renderStreak(correct);

    const feedback = $("feedback");
    feedback.classList.toggle("bad", !correct);
    $("fb-title").textContent = correct ? "Correct!" : index < 0 ? "Out of time" : "Not quite";
    $("fb-gain").textContent = correct ? (bonus ? `+${fmt(gain)} m (${BASE} + ${bonus} speed bonus)` : `+${fmt(gain)} m`) : "+0 m";
    const answerLine = $("fb-answer");
    answerLine.hidden = correct;
    answerLine.textContent = `Correct answer: ${KEYS[rightIndex]} · ${run.options[rightIndex].text}`;
    $("fb-explain").textContent = correct && run.mode === "mistakes" ? `${q.e} Removed from your mistakes list.` : q.e;
    const next = $("btn-next");
    next.textContent = run.index + 1 >= run.length ? "See results" : "Next question";
    feedback.hidden = false;
    next.focus({ preventScroll: true });
    feedback.scrollIntoView({ block: "nearest", behavior: "smooth" });

    if (correct) {
      Sound.play("correct");
      Scene.floatText(`+${fmt(gain)} m`, "#7dffb0");
      Scene.confetti(22);
      Scene.driveTo(run.meters, { onPass });
    } else {
      Sound.play("wrong");
      Scene.stall();
    }
  };

  const countUp = (node, target) => {
    const started = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - started) / 900);
      node.textContent = fmt(target * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  const addBadge = (text, tone) => {
    const badge = el("span", "badge", text);
    badge.style.setProperty("--tone", tone);
    $("res-badges").appendChild(badge);
  };

  const fillGrid = (cells) => {
    const grid = $("res-grid");
    grid.replaceChildren();
    cells.forEach(([value, label]) => {
      const cell = el("div", "res-cell");
      cell.append(el("b", "", value), el("span", "", label));
      grid.appendChild(cell);
    });
  };

  const finishMistakes = (correct) => {
    const left = mistakeList().length;
    $("res-kicker").textContent = left === 0 ? "Mistakes list cleared!" : correct === run.length ? "All fixed in this run" : `${correct} of ${run.length} fixed`;
    if (correct) addBadge(`${correct} removed from the list`, "var(--green)");
    addBadge(left ? `${left} still on the list` : "Nothing left to fix", left ? "#d9d5ee" : "var(--yellow)");
    fillGrid([
      [`${correct}/${run.length}`, "Fixed"],
      [`+${fmt(run.bonus)} m`, "Speed bonus"],
      [String(left), "Left on the list"],
      [String(store.streak), "Answer streak"]
    ]);
    $("res-checkpoints").closest(".card").hidden = true;
    $("btn-again").textContent = left ? "Another mistakes run" : "Start a normal run";
    run.nextMode = left ? "mistakes" : "normal";
    return { celebrate: left === 0 && correct > 0, message: "Mistakes list cleared!" };
  };

  const finishNormal = (correct) => {
    const perfect = correct === RUN_LENGTH;
    const passed = correct >= PASS_CORRECT;
    const prevBest = store.bestMeters;
    const prevAvg = store.runs ? average() : null;
    const newBest = run.meters > prevBest;

    store.runs += 1;
    store.totalMeters += run.meters;
    store.bestMeters = Math.max(store.bestMeters, run.meters);
    store.bestCorrect = Math.max(store.bestCorrect, correct);
    if (passed) store.passes += 1;
    if (perfect) {
      store.perfects += 1;
      store.perfectStreak += 1;
      store.bestPerfectStreak = Math.max(store.bestPerfectStreak, store.perfectStreak);
    } else {
      store.perfectStreak = 0;
    }
    saveProgress();

    $("res-kicker").textContent = perfect ? "Perfect run!" : passed ? "Pass line crossed — nicely driven" : correct >= 4 ? "Close — a bit more practice" : "Back to the books";
    if (newBest) addBadge("New personal best", "var(--yellow)");
    if (perfect) addBadge(`Perfect-run streak: ${store.perfectStreak}`, "var(--violet)");
    if (passed) addBadge("Exam pace reached", "var(--green)");
    else addBadge(`Below the pass line (needs ${PASS_CORRECT}/${RUN_LENGTH})`, "#d9d5ee");
    if (store.streak >= 5) addBadge(`Answer streak: ${store.streak}`, "var(--coral)");
    if (store.streak >= 5 && store.streak === store.bestStreak) addBadge("Streak record", "var(--teal)");

    const diff = prevAvg === null ? null : run.meters - prevAvg;
    fillGrid([
      [`${correct}/${RUN_LENGTH}`, "Correct"],
      [`+${fmt(run.bonus)} m`, "Speed bonus"],
      [diff === null ? "—" : `${diff >= 0 ? "+" : "−"}${fmt(Math.abs(diff))} m`, "vs. your average"],
      [String(store.streak), "Answer streak"]
    ]);

    const rows = [
      { label: "Pass line", note: `${fmt(PASS_METERS)} m · ${PASS_CORRECT} of ${RUN_LENGTH} correct, like 22 of 26 in the exam`, hit: passed },
      { label: "Your average", note: prevAvg === null ? "Set after your first run" : `${fmt(prevAvg)} m`, hit: prevAvg !== null && prevAvg > 0 && run.meters >= prevAvg },
      { label: "Personal best", note: prevBest > 0 ? `${fmt(prevBest)} m before this run` : "Set by this run", hit: newBest },
      { label: "Full tank", note: `${fmt(MAX_METERS)} m · all correct, answered instantly`, hit: run.meters >= MAX_METERS }
    ];
    const list = $("res-checkpoints");
    list.replaceChildren();
    rows.forEach((row) => {
      const item = el("li", row.hit ? "hit" : "");
      item.append(el("span", "tick", row.hit ? "✓" : "·"), el("span", "", row.label), el("small", "", row.note));
      list.appendChild(item);
    });
    list.closest(".card").hidden = false;
    $("btn-again").textContent = "Drive again";
    run.nextMode = "normal";
    if (!perfect && newBest) Sound.play("checkpoint");
    return { celebrate: perfect, message: "Perfect run!" };
  };

  const finish = () => {
    const correct = run.results.filter((r) => r.correct).length;
    $("res-badges").replaceChildren();
    const outcome = run.mode === "mistakes" ? finishMistakes(correct) : finishNormal(correct);
    countUp($("res-distance"), run.meters);

    const review = $("res-review");
    review.replaceChildren();
    run.results.forEach((result, i) => {
      const item = el("li", result.correct ? "" : "bad");
      item.appendChild(el("div", "r-q", `${i + 1}. ${result.q.q}`));
      const right = el("div", "r-a");
      right.append(el("b", "", result.correct ? "✓ " : "Correct: "), document.createTextNode(result.q.a[0]));
      item.appendChild(right);
      if (!result.correct) {
        item.appendChild(el("div", "r-a", result.chosen ? `Your answer: ${result.chosen}` : "No answer in time"));
        item.appendChild(el("div", "r-e", result.q.e));
      }
      review.appendChild(item);
    });

    show("results");
    window.scrollTo({ top: 0, behavior: "smooth" });
    $("btn-again").focus({ preventScroll: true });
    if (outcome.celebrate) {
      Sound.play("finish");
      Scene.confetti(70);
      toast(outcome.message);
    }
  };

  const startRun = (mode) => {
    const questions = pickQuestions(mode);
    if (!questions.length || (mode !== "mistakes" && questions.length < RUN_LENGTH)) return;
    run = { mode, length: questions.length, questions, index: 0, meters: 0, bonus: 0, results: [], options: [], locked: false, remaining: TIME_LIMIT, lastTick: 0 };
    SignArt.preload(questions.flatMap((q) => (q.sign ? [q.sign] : [])));
    Scene.jump(0);
    Scene.setCheckpoints(buildCheckpoints(mode, questions.length));
    show("game");
    showQuestion();
    Sound.play("start");
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (mode !== "mistakes" && store.settings.unseen) {
      const fresh = questions.filter((q) => !store.seen[q.id]).length;
      if (fresh === 0) toast("No unseen questions left here");
      else if (fresh < questions.length) toast(`Only ${fresh} unseen left here`);
    }
  };

  const tick = (now) => {
    const dt = Math.min(0.1, (now - timerLast) / 1000);
    timerLast = now;
    if (run && !run.locked && store.settings.timer && !$("game").hidden) {
      run.remaining = Math.max(0, run.remaining - dt);
      updateFuel();
      if (run.remaining <= 0) answer(-1);
    }
    requestAnimationFrame(tick);
  };

  $("btn-start").addEventListener("click", () => startRun("normal"));
  $("btn-mistakes").addEventListener("click", () => startRun("mistakes"));
  $("btn-again").addEventListener("click", () => startRun(run && run.nextMode === "mistakes" ? "mistakes" : "normal"));
  $("btn-home").addEventListener("click", goHome);
  $("btn-quit").addEventListener("click", goHome);
  $("btn-next").addEventListener("click", () => {
    if (!run || !run.locked) return;
    if (run.index + 1 >= run.length) {
      finish();
    } else {
      run.index += 1;
      showQuestion();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  });
  $("opt-timer").addEventListener("click", () => {
    store.settings.timer = !store.settings.timer;
    save();
    renderToggles();
  });
  $("opt-sound").addEventListener("click", () => {
    store.settings.sound = !store.settings.sound;
    save();
    renderToggles();
    Sound.play("checkpoint");
  });
  $("opt-font").addEventListener("click", () => {
    store.settings.cartoon = !store.settings.cartoon;
    save();
    renderToggles();
  });
  $("opt-unseen").addEventListener("click", () => {
    store.settings.unseen = !store.settings.unseen;
    save();
    renderToggles();
    renderTopics();
  });
  $("btn-reset").addEventListener("click", () => {
    if (!window.confirm("Reset all saved stats, streaks and question history?")) return;
    const settings = store.settings;
    store = blank();
    store.mistakes = {};
    store.settings = settings;
    saveProgress();
    goHome();
  });
  $("sync-toggle").addEventListener("click", () => {
    if (Sync.enabled()) {
      if (window.confirm("Turn off sync on this device? Your progress stays here and in your Gist.")) Sync.disconnect();
      return;
    }
    const form = $("sync-form");
    form.hidden = !form.hidden;
    if (!form.hidden) $("sync-token").focus();
  });
  $("sync-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const token = $("sync-token").value.trim();
    if (!token) return;
    $("sync-token").value = "";
    const result = await Sync.connect(token);
    if (result.ok) settle(result.remote, true);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") reconcile();
  });
  document.addEventListener("keydown", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (!run || run.locked || $("game").hidden) return;
    const key = event.key.toLowerCase();
    const index = "1234".includes(key) && key.length === 1 ? Number(key) - 1 : "abcd".indexOf(key);
    if (key.length === 1 && index >= 0) {
      event.preventDefault();
      answer(index);
    }
  });

  Scene.init($("scene"));
  Scene.onMeters = (m) => {
    $("hud-distance").textContent = fmt(m);
  };
  goHome();
  Sync.listen(renderSync);
  renderSync();
  reconcile();
  requestAnimationFrame((now) => {
    timerLast = now;
    requestAnimationFrame(tick);
  });
})();
