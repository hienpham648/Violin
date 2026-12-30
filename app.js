(function () {
  const V = window.Violin;
  const $ = (id) => document.getElementById(id);
  const SVG = 'http://www.w3.org/2000/svg';
  const ALL_STRINGS = ['G', 'D', 'A', 'E'];

  function el(parent, tag, attrs, text) {
    const node = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs || {})) node.setAttribute(k, v);
    if (text !== undefined) node.textContent = text;
    parent.appendChild(node);
    return node;
  }

  // ---------- Lưu trữ ----------
  const STORE = 'violin-notes-v1';
  const defaults = {
    settings: {
      strings: ['A'], positions: [1], accidentals: false, highlight: true, fingers: true,
      tapes: true, showHand: true, showPov: true, names: false, flip: false, sound: true, mode: 'quiz', learnPosition: 1,
    },
    score: { correct: 0, total: 0, streak: 0, best: 0 },
    weights: {},
  };
  let data = structuredClone(defaults);
  try {
    const saved = JSON.parse(localStorage.getItem(STORE));
    if (saved) {
      data = {
        settings: { ...data.settings, ...saved.settings },
        score: { ...data.score, ...saved.score },
        // Bản đầu tiên chỉ có thế 1 và lưu theo tên nốt
        weights: Object.fromEntries(Object.entries(saved.weights || {}).map(([k, w]) => [k.includes(':') ? k : `1:${k}`, w])),
      };
    }
  } catch (e) { /* dữ liệu hỏng hoặc trình duyệt chặn lưu: dùng mặc định */ }
  const save = () => {
    try { localStorage.setItem(STORE, JSON.stringify(data)); } catch (e) { /* bỏ qua */ }
  };
  const settings = data.settings;

  // ---------- Âm thanh ----------
  let audio;
  function play(midi) {
    if (!settings.sound) return;
    audio = audio || new AudioContext();
    audio.resume();
    const t = audio.currentTime;
    const freq = 440 * Math.pow(2, (midi - 69) / 12);

    const osc = audio.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = freq;

    const vibrato = audio.createOscillator();
    const depth = audio.createGain();
    vibrato.frequency.value = 5.5;
    depth.gain.value = freq * 0.006;
    vibrato.connect(depth).connect(osc.frequency);

    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = Math.min(freq * 5, 6000);

    const gain = audio.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.18, t + 0.08);
    gain.gain.setValueAtTime(0.18, t + 0.6);
    gain.gain.linearRampToValueAtTime(0, t + 1);

    osc.connect(filter).connect(gain).connect(audio.destination);
    for (const o of [osc, vibrato]) { o.start(t); o.stop(t + 1); }
  }

  // ---------- Khuông nhạc ----------
  const BOTTOM_Y = 160;      // dòng kẻ dưới cùng (Mi4)
  const GAP = 18;            // khoảng cách giữa hai dòng kẻ
  const BOTTOM_STEP = 30;    // Mi4
  const INK = '#2a1f17';
  const stepY = (step) => BOTTOM_Y - (step - BOTTOM_STEP) * (GAP / 2);
  const line = (parent, x1, y1, x2, y2, width = 1.4, color = INK) =>
    el(parent, 'line', { x1, y1, x2, y2, stroke: color, 'stroke-width': width });

  function drawStaffLines(svg, width) {
    svg.replaceChildren();
    for (let i = 0; i < 5; i++) line(svg, 10, BOTTOM_Y - i * GAP, width - 10, BOTTOM_Y - i * GAP);
    // Khoá Sol: vòng xoắn nằm quanh dòng Sol (dòng thứ 2)
    el(svg, 'text', {
      x: 24, y: BOTTOM_Y + 6, 'font-size': 92, fill: INK,
      'font-family': '"Segoe UI Symbol", "Noto Music", serif',
    }, '\u{1D11E}');
  }

  function drawNote(parent, note, x, color = INK) {
    const y = stepY(note.step);
    // Dòng kẻ phụ phía dưới và phía trên khuông
    for (let s = 28; s >= note.step; s -= 2) line(parent, x - 17, stepY(s), x + 17, stepY(s));
    for (let s = 40; s <= note.step; s += 2) line(parent, x - 17, stepY(s), x + 17, stepY(s));

    el(parent, 'ellipse', { cx: x, cy: y, rx: 11.5, ry: 8.2, fill: color, transform: `rotate(-18 ${x} ${y})` });
    const up = note.step < 34; // dưới dòng Si: đuôi quay lên
    if (up) line(parent, x + 10.5, y - 2, x + 10.5, y - 62, 2, color);
    else line(parent, x - 10.5, y + 2, x - 10.5, y + 62, 2, color);

    if (note.acc) {
      el(parent, 'text', {
        x: x - 34, y: y + (note.acc === 1 ? 10 : 8), 'font-size': 32, fill: color,
        'font-family': '"Segoe UI Symbol", serif', 'text-anchor': 'middle',
      }, note.acc === 1 ? '♯' : '♭');
    }
  }

  function drawStaff(note) {
    const svg = $('staff');
    drawStaffLines(svg, 360);
    if (note) drawNote(svg, note, 220);
  }

  // ---------- Cần đàn (nằm ngang, cuộn đàn bên trái) ----------
  const NUT_X = 105;
  const OPEN_X = 75;
  const SCALE = 1500;
  const ROW_Y = [52, 98, 144, 190];
  const WIDTH = { G: 4.5, D: 3.5, A: 2.5, E: 1.6 };
  // Khoảng cách các nửa cung theo đúng tỉ lệ đàn thật
  const fretX = (semitone) => NUT_X + SCALE * (1 - Math.pow(2, -semitone / 12));
  const spotX = (semitone) => (semitone === 0 ? OPEN_X : fretX(semitone));
  const spots = new Map();
  let hand = null;   // bàn tay trái
  let dots = null;   // chấm thường, nằm dưới bàn tay
  let marks = null;  // chấm đã đánh dấu, nằm trên bàn tay
  const rowOrder = () => (settings.flip ? ['G', 'D', 'A', 'E'] : ['E', 'A', 'D', 'G']);
  const rowY = (id) => ROW_Y[rowOrder().indexOf(id)];

  function buildBoard() {
    const svg = $('board');
    svg.replaceChildren();
    spots.clear();
    const rows = Object.fromEntries(ALL_STRINGS.map((id) => [id, rowY(id)]));
    window.drawViolin(svg, { rows, widths: WIDTH, flip: settings.flip });
    el(svg, 'g', { id: 'hand' });

    const tapes = el(svg, 'g', { class: 'tapes' });
    const tapeLabels = el(document.createElementNS(SVG, 'g'), 'g', { class: 'tapes' });
    [2, 4, 5, 7].forEach((semitone, i) => {
      const x = fretX(semitone);
      line(tapes, x, 24, x, 218, 4, '#e9c46a').setAttribute('opacity', 0.75);
      el(tapeLabels, 'text', { x, y: 9, 'font-size': 14, fill: '#7a6a5c', 'text-anchor': 'middle' }, `vạch ${i + 1}`);
    });
    el(svg, 'text', { x: OPEN_X, y: 234, 'font-size': 13, fill: '#7a6a5c', 'text-anchor': 'middle' }, 'buông');

    dots = el(svg, 'g', {});
    svg.appendChild(tapeLabels);
    hand = window.createHand(svg, settings.flip);
    marks = el(svg, 'g', {});

    for (const s of V.STRINGS) {
      const y = rowY(s.id);
      el(svg, 'rect', { x: -2, y: y - 11, width: 60, height: 22, rx: 11, fill: '#fffdf9' });
      el(svg, 'text', { x: 28, y: y + 5, 'font-size': 14, 'font-weight': 700, fill: INK, 'text-anchor': 'middle' }, `${s.name} (${s.id})`);
      for (let semitone = 0; semitone <= V.MAX_SEMITONE; semitone++) {
        const x = spotX(semitone);
        const g = el(dots, 'g', {
          class: semitone === 0 ? 'spot open' : 'spot', tabindex: 0, role: 'button',
          'aria-label': `dây ${s.name}, ${semitone === 0 ? 'buông' : `nửa cung thứ ${semitone}`}`,
          'data-string': s.id, 'data-semitone': semitone,
        });
        el(g, 'circle', { cx: x, cy: y, r: 17 });
        const label = el(g, 'text', { x, y });
        const choose = () => onPick({ string: s.id, semitone });
        g.addEventListener('click', choose);
        g.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); choose(); }
        });
        spots.set(s.id + semitone, { g, label, x, y, midi: s.midi + semitone });
      }
    }
  }

  const spotAt = (pos) => spots.get(pos.string + pos.semitone);

  // Nhãn trong chấm: một dòng, hoặc số ngón ở trên và tên nốt ở dưới
  function setLabel(spot, main, sub) {
    spot.label.textContent = '';
    if (sub === undefined) { spot.label.textContent = main; return; }
    el(spot.label, 'tspan', { x: spot.x, y: spot.y - 6 }, main);
    el(spot.label, 'tspan', { x: spot.x, y: spot.y + 8, class: 'sub' }, sub);
  }

  // Tô vùng bàn tay với tới ở một thế
  function drawHand() {
    const layer = $('hand');
    layer.replaceChildren();
    let position, strings, extra;
    if (settings.mode === 'quiz' && settings.highlight && current) {
      [position, strings, extra] = [current.position, settings.strings, settings.accidentals];
    } else if (settings.mode === 'learn') {
      [position, strings, extra] = [settings.learnPosition, ALL_STRINGS, false];
    } else return;
    for (const id of strings) {
      const [from, to] = V.handRange(id, position, extra);
      el(layer, 'rect', {
        x: fretX(from) - 20, y: rowY(id) - 21, width: fretX(to) - fretX(from) + 40, height: 42,
        rx: 21, fill: '#5aa9e6', opacity: 0.38,
      });
    }
  }

  function resetSpot(spot) {
    spot.g.classList.remove('good', 'bad', 'hint', 'active', 'pressed', 'f0', 'f1', 'f2', 'f3', 'f4');
    setLabel(spot, '');
    dots.appendChild(spot.g);
  }
  const clearBoard = () => spots.forEach(resetSpot);

  function mark(pos, kind, main, sub) {
    const spot = spotAt(pos);
    resetSpot(spot);
    spot.g.classList.add(kind);
    setLabel(spot, main, sub);
    marks.appendChild(spot.g);
  }

  // Số ngón 1–4 của thế đang hỏi (không ghi tên nốt)
  function drawFingerHints() {
    for (const spot of spots.values()) {
      if (spot.g.classList.contains('hint')) resetSpot(spot);
    }
    if (settings.mode !== 'quiz' || !settings.fingers || !current || solved) return;
    for (const id of settings.strings) {
      for (const h of V.handNotes(id, current.position)) {
        const spot = spotAt(h);
        if (h.finger === 0 || spot.g.classList.contains('bad')) continue;
        spot.g.classList.add('hint');
        setLabel(spot, String(h.finger));
        marks.appendChild(spot.g);
      }
    }
  }

  // ---------- Bàn tay ----------
  // Dây Mi ở trên thì giữ nguyên, đảo dây thì lật lại để tính tư thế
  const handY = (string) => (settings.flip ? ROW_Y[0] + ROW_Y[3] - rowY(string) : rowY(string));

  // Ngón và thế phù hợp nhất để bấm một chỗ, ưu tiên thế đang học
  function chooseFingering(string, semitone, preferred) {
    if (semitone === 0) return { finger: 0, position: preferred };
    const midi = V.STRINGS.find((s) => s.id === string).midi + semitone;
    const positions = [...V.POSITIONS].sort((a, b) => Math.abs(a - preferred) - Math.abs(b - preferred));
    for (const position of positions) {
      for (const note of V.spellings(midi)) {
        const f = V.fingering(note, string, position);
        if (f) return f;
      }
    }
    return { finger: 4, position: V.POSITIONS[V.POSITIONS.length - 1] };
  }

  // Đưa tay tới thế cần thiết và ấn đúng ngón; dây buông thì các ngón đều nhấc
  function pressHand(string, semitone, fingering) {
    const y = handY(string);
    const tips = V.handNotes(string, fingering.position)
      .filter((h) => h.finger)
      .map((h) => ({ x: fretX(h.semitone), y, down: false }));
    const i = fingering.finger - 1;
    if (i >= 0) {
      tips[i] = { x: fretX(semitone), y, down: true };
      // Các ngón khác không được chồng lên ngón đang bấm
      for (let k = i - 1; k >= 0; k--) tips[k].x = Math.min(tips[k].x, tips[k + 1].x - 34);
      for (let k = i + 1; k < 4; k++) tips[k].x = Math.max(tips[k].x, tips[k - 1].x + 34);
    }
    for (const spot of spots.values()) spot.g.classList.remove('pressed');
    const pressed = spotAt({ string, semitone }).g;
    pressed.classList.add('pressed');
    marks.appendChild(pressed);
    hand.moveTo({ tips, position: fingering.position });

    // Cùng cách viết thăng/giáng với đề đang hỏi
    const names = V.spellings(V.STRINGS.find((s) => s.id === string).midi + semitone);
    const note = names.find((n) => current && n.acc === current.acc) || names[0];
    pov.press({
      string, semitone, finger: fingering.finger, position: fingering.position,
      notes: V.handNotes(string, fingering.position), note: V.solfege(note),
    });
  }

  // Tay chờ sẵn ở thế đang học, chưa chỉ vào dây nào
  function restHand(position) {
    const tips = [1, 2, 3, 4].map((finger) => {
      const semitones = ALL_STRINGS.map((id) => V.handNotes(id, position).find((h) => h.finger === finger).semitone);
      return { x: fretX(semitones.reduce((a, b) => a + b, 0) / 4), y: 0, down: false };
    });
    hand.moveTo({ tips, position });
    pov.rest(position);
  }

  // ---------- Luyện tập ----------
  let current = null;   // câu đang hỏi: nốt kèm thế tay
  let solved = false;   // đã trả lời xong câu này
  let missed = false;   // đã tính sai cho câu này
  let timer = null;

  const fullName = (note) => `${V.solfege(note)} (${V.scientific(note)})`;
  const answers = () => V.positionsFor(current, current.position, settings.strings);

  function feedback(text, kind) {
    $('feedback').textContent = text;
    $('feedback').className = kind || '';
  }

  function showPrompt() {
    const name = settings.names || solved ? ` ${fullName(current)}` : ' này';
    $('prompt').innerHTML = `<b>Thế ${current.position}</b>: nốt${name} nằm ở đâu trên cần đàn?`;
  }

  function nextQuestion() {
    clearTimeout(timer);
    const pool = V.buildPool(settings.strings, settings.positions, settings.accidentals);
    current = V.pickNote(pool, data.weights, current && current.id);
    solved = false;
    missed = false;
    clearBoard();
    drawHand();
    drawFingerHints();
    restHand(current.position);
    drawStaff(current);
    showPrompt();
    feedback('Bấm vào vị trí trên cần đàn.');
  }

  function record(ok) {
    const s = data.score;
    s.total++;
    if (ok) {
      s.correct++;
      s.streak++;
      s.best = Math.max(s.best, s.streak);
      if (data.weights[current.id]) data.weights[current.id]--;
    } else {
      s.streak = 0;
      data.weights[current.id] = Math.min((data.weights[current.id] || 0) + 2, 6);
    }
    save();
    showStats();
  }

  // Sau khi trả lời: hiện cả bàn tay trên dây đó và đánh dấu đáp án
  function showAnswer(found, focus) {
    clearBoard();
    for (const h of V.handNotes(focus.string, current.position)) {
      if (h.finger) mark(h, 'hint', String(h.finger), V.solfege(h.note));
    }
    for (const f of found) {
      if (f.finger) mark(f, 'good', String(f.finger), V.solfege(current));
      else mark(f, 'good', V.solfege(current));
    }
    const string = V.STRINGS.find((s) => s.id === focus.string);
    const hand = V.handNotes(focus.string, current.position)
      .filter((h) => h.finger)
      .map((h) => `ngón ${h.finger} ${V.solfege(h.note)}`);
    return `Thế ${current.position} trên dây ${string.name}: ${hand.join(' · ')}`;
  }

  // Cách bấm của một chỗ trên cần đàn ở mọi thế
  function explore(pos, midi) {
    const names = V.spellings(midi);
    const lines = names.map((note) => {
      const uses = V.POSITIONS
        .map((p) => V.fingering(note, pos.string, p))
        .filter(Boolean)
        .map((f) => (f.finger === 0 ? 'dây buông' : `thế ${f.position} ${V.fingerName(f)}`));
      return `${fullName(note)}: ${uses.join(' · ') || 'ngoài phạm vi thế 1–5'}`;
    });
    clearBoard();
    drawStaff(names[0]);
    for (const s of V.STRINGS) {
      const semitone = midi - s.midi;
      if (semitone >= 0 && semitone <= V.MAX_SEMITONE) mark({ string: s.id, semitone }, 'good', V.solfege(names[0]));
    }
    pressHand(pos.string, pos.semitone, chooseFingering(pos.string, pos.semitone, 1));
    const string = V.STRINGS.find((s) => s.id === pos.string);
    feedback(`Dây ${string.name} (${string.id})\n${lines.join('\n')}`, 'good');
  }

  function onPick(pos) {
    const spot = spotAt(pos);
    play(spot.midi);

    if (settings.mode === 'explore') { explore(pos, spot.midi); return; }
    if (settings.mode === 'learn') { selectLearn(pos.string, pos.semitone); return; }

    if (solved) return;
    const found = answers();
    const hit = found.find((f) => f.string === pos.string && f.semitone === pos.semitone);
    if (hit) {
      solved = true;
      if (!missed) record(true);
      const others = found.filter((f) => f !== hit);
      const summary = showAnswer(found, hit);
      pressHand(hit.string, hit.semitone, hit);
      const more = others.length ? `\nCũng bấm được ở ${others.map(V.describePosition).join('; ')}.` : '';
      feedback(`Đúng! ${fullName(current)}: ${V.describePosition(hit)}.${more}\n${summary}`, 'good');
      showPrompt();
      // Chuyển nốt ngay khi tiếng đàn (1 giây) vừa dứt; tắt tiếng thì chỉ chờ đủ để thấy chấm xanh
      timer = setTimeout(nextQuestion, settings.sound ? 1000 : 500);
      return;
    }

    if (!missed) { missed = true; record(false); }
    // Cùng cách viết thăng/giáng với đề để dễ so sánh
    const names = V.spellings(spot.midi);
    const picked = names.find((n) => n.acc === current.acc) || names[0];
    mark(pos, 'bad', V.solfege(picked));
    pressHand(pos.string, pos.semitone, chooseFingering(pos.string, pos.semitone, current.position));
    if (spot.midi !== current.midi) {
      feedback(`Chưa đúng, đó là ${fullName(picked)}. Thử lại nhé!`, 'bad');
    } else if (pos.semitone === 0) {
      feedback(`Đúng cao độ, nhưng ở thế ${current.position} hãy bấm ngón, không dùng dây buông.`, 'bad');
    } else {
      feedback(`Đúng cao độ, nhưng chỗ đó không thuộc thế ${current.position}. Thử dây khác nhé!`, 'bad');
    }
  }

  function showStats() {
    const s = data.score;
    $('correct').textContent = s.correct;
    $('total').textContent = s.total;
    $('rate').textContent = s.total ? Math.round((s.correct / s.total) * 100) + '%' : '–';
    $('streak').textContent = s.streak;
    $('best').textContent = s.best;

    const weak = Object.entries(data.weights)
      .filter(([, w]) => w > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([id]) => {
        const [position, key] = id.split(':');
        return `${fullName(V.parseKey(key))} thế ${position}`;
      });
    $('weak').textContent = weak.length ? 'Cần ôn thêm: ' + weak.join(', ') : '';
  }

  // ---------- Học thế tay ----------
  const PLACEMENT = {
    1: 'Ngón 1 đặt ở vạch 1, cách đầu cần một cung. Riêng dây Mi, nốt Fa: lùi ngón 1 về gần đầu cần (chỉ cách nửa cung). Ngón cái tựa nhẹ bên hông cần, gần đầu cần đàn.',
    2: 'Đưa cả bàn tay (cả ngón cái) lên một bậc. Dây Sol: ngón 1 đặt ở vạch 2. Dây Rê, La, Mi: ngón 1 đặt giữa vạch 1 và vạch 2.',
    3: 'Ngón 1 đặt ở vạch 3 (chỗ ngón 3 của thế 1), giống nhau trên cả bốn dây. Cổ tay chạm nhẹ vào thân đàn, dùng làm mốc để tìm lại thế 3.',
    4: 'Ngón 1 đặt ở vạch 4 (chỗ ngón 4 của thế 1), giống nhau trên cả bốn dây. Ngón cái nằm ở hõm cuối cần đàn.',
    5: 'Dây Sol, Rê: ngón 1 cao hơn vạch 4 một cung. Dây La, Mi: cao hơn vạch 4 nửa cung. Ngón cái giữ ở hõm cần, khuỷu tay đưa vào trong để các ngón vươn qua vai đàn.',
  };
  const FINGER_TITLES = ['Buông', 'Ngón 1 (trỏ)', 'Ngón 2 (giữa)', 'Ngón 3 (áp út)', 'Ngón 4 (út)'];
  let learnNotes = [];  // 4 dây, mỗi dây 4 ngón (thế 1 thêm dây buông)

  function drawLearnStaff(active) {
    const svg = $('learn-staff');
    drawStaffLines(svg, 1000);
    const groupWidth = 870 / 4;
    learnNotes.forEach((h) => {
      const group = ALL_STRINGS.indexOf(h.string);
      const perString = learnNotes.length / 4;
      const index = learnNotes.filter((x) => x.string === h.string).indexOf(h);
      const x = 112 + group * groupWidth + (index + 0.5) * (groupWidth / perString);
      const on = active && active.string === h.string && active.semitone === h.semitone;
      const g = el(svg, 'g', { class: 'learn-note', 'data-key': h.string + h.semitone });
      el(g, 'rect', { x: x - 20, y: 18, width: 40, height: 244, fill: on ? '#f3dfc4' : 'transparent', rx: 8 });
      // Vẽ lại dòng kẻ đè lên ô tô màu
      if (on) for (let i = 0; i < 5; i++) line(g, x - 20, BOTTOM_Y - i * GAP, x + 20, BOTTOM_Y - i * GAP);
      drawNote(g, h.note, x);
      el(g, 'circle', { cx: x, cy: 228, r: 11, class: `badge f${h.finger}` });
      el(g, 'text', { x, y: 233, class: 'badge-text' }, String(h.finger));
      el(g, 'text', { x, y: 255, class: 'note-name' }, V.solfege(h.note));
      g.addEventListener('click', () => { play(h.note.midi); selectLearn(h.string, h.semitone); });
    });
    V.STRINGS.forEach((s, i) => {
      if (i) line(svg, 112 + i * groupWidth, 40, 112 + i * groupWidth, 200, 1, '#c9bba8');
      el(svg, 'text', { x: 112 + (i + 0.5) * groupWidth, y: 13, class: 'group-name' }, `Dây ${s.name}`);
    });
  }

  // Làm nổi một nốt trên cả khuông nhạc và cần đàn
  function selectLearn(string, semitone) {
    drawLearnStaff({ string, semitone });
    for (const spot of spots.values()) spot.g.classList.remove('active');
    spotAt({ string, semitone }).g.classList.add('active');
    pressHand(string, semitone, chooseFingering(string, semitone, settings.learnPosition));
  }

  function drawChart(position) {
    const table = $('chart');
    table.replaceChildren();
    const fingers = position === 1 ? [0, 1, 2, 3, 4] : [1, 2, 3, 4];
    const row = (cells, tag) => {
      const tr = table.insertRow();
      for (const { text, sub, className } of cells) {
        const cell = document.createElement(tag || 'td');
        cell.textContent = text;
        if (sub) cell.appendChild(document.createElement('small')).textContent = ` ${sub}`;
        if (className) cell.className = className;
        tr.appendChild(cell);
      }
    };
    row([{ text: 'Dây' }, ...fingers.map((f) => ({ text: FINGER_TITLES[f], className: `f${f}` })), { text: 'Hai ngón đặt sát nhau' }], 'th');
    for (const id of rowOrder()) {
      const hand = V.handNotes(id, position);
      const close = [];
      for (let i = 1; i < hand.length; i++) {
        if (hand[i].semitone - hand[i - 1].semitone !== 1) continue;
        close.push(hand[i - 1].finger === 0 ? 'ngón 1 sát đầu cần' : `${hand[i - 1].finger} và ${hand[i].finger}`);
      }
      const s = V.STRINGS.find((x) => x.id === id);
      row([
        { text: `${s.name} (${id})` },
        ...hand.map((h) => ({ text: V.solfege(h.note), sub: V.scientific(h.note) })),
        { text: close.join(', ') || 'không có' },
      ]);
    }
  }

  function showLearn() {
    const position = settings.learnPosition;
    for (const b of document.querySelectorAll('#learn-positions button')) {
      b.classList.toggle('primary', Number(b.dataset.position) === position);
    }
    $('placement').textContent = PLACEMENT[position];
    learnNotes = ALL_STRINGS.flatMap((id) => V.handNotes(id, position));
    clearBoard();
    drawHand();
    for (const h of learnNotes) {
      if (h.finger) mark(h, `f${h.finger}`, String(h.finger), V.solfege(h.note));
      else mark(h, 'f0', V.solfege(h.note));
    }
    restHand(position);
    drawLearnStaff();
    drawChart(position);
  }

  // ---------- Chế độ và tuỳ chọn ----------
  function applySettings() {
    const { mode } = settings;
    const quiz = mode === 'quiz';
    for (const b of document.querySelectorAll('nav button')) b.classList.toggle('active', b.dataset.mode === mode);
    for (const id of ['listen', 'reveal', 'next', 'howto', 'stats']) $(id).hidden = !quiz;
    $('question-card').hidden = mode === 'learn';
    $('settings-row').hidden = mode === 'learn';
    $('learn-card').hidden = mode !== 'learn';
    $('chart-card').hidden = mode !== 'learn';
    for (const g of document.querySelectorAll('#board .tapes')) g.style.display = settings.tapes ? '' : 'none';
    hand.layer.style.display = settings.showHand ? '' : 'none';
    $('pov-card').hidden = !settings.showPov;
    for (const { g } of spots.values()) g.classList.toggle('off', quiz && !settings.strings.includes(g.dataset.string));
    drawHand();
  }

  function start() {
    clearTimeout(timer);
    if (settings.mode !== 'quiz') current = null;
    applySettings();
    if (settings.mode === 'quiz') {
      nextQuestion();
    } else if (settings.mode === 'learn') {
      showLearn();
    } else {
      clearBoard();
      restHand(1);
      drawStaff(null);
      $('prompt').textContent = 'Bấm một vị trí bất kỳ để xem nốt và cách bấm ở từng thế.';
      feedback('');
    }
  }

  // Nhóm ô chọn nhiều, luôn giữ ít nhất một ô
  function bindGroup(name, key, parse) {
    const boxes = [...document.querySelectorAll(`input[name="${name}"]`)];
    for (const box of boxes) {
      box.checked = settings[key].includes(parse(box.value));
      box.addEventListener('change', () => {
        const chosen = boxes.filter((b) => b.checked).map((b) => parse(b.value));
        if (!chosen.length) { box.checked = true; return; }
        settings[key] = chosen;
        save();
        start();
      });
    }
  }

  const pov = window.createPov($('pov'));
  buildBoard();
  bindGroup('string', 'strings', String);
  bindGroup('position', 'positions', Number);

  for (const b of document.querySelectorAll('nav button')) {
    b.addEventListener('click', () => { settings.mode = b.dataset.mode; save(); start(); });
  }
  for (const b of document.querySelectorAll('#learn-positions button')) {
    b.addEventListener('click', () => { settings.learnPosition = Number(b.dataset.position); save(); showLearn(); });
  }
  $('howto').addEventListener('click', () => {
    settings.learnPosition = current.position;
    settings.mode = 'learn';
    save();
    start();
  });
  for (const key of ['accidentals', 'highlight', 'fingers', 'tapes', 'showHand', 'showPov', 'names', 'flip', 'sound']) {
    $(key).checked = settings[key];
    $(key).addEventListener('change', () => {
      settings[key] = $(key).checked;
      save();
      if (key === 'flip') buildBoard();
      if (key === 'accidentals' || key === 'flip') start();
      else {
        applySettings();
        if (settings.mode === 'quiz') { showPrompt(); drawFingerHints(); }
      }
    });
  }

  $('next').addEventListener('click', nextQuestion);
  $('listen').addEventListener('click', () => play(current.midi));
  $('reveal').addEventListener('click', () => {
    if (solved) return;
    solved = true;
    if (!missed) record(false);
    const found = answers();
    const summary = showAnswer(found, found[0]);
    pressHand(found[0].string, found[0].semitone, found[0]);
    feedback(`${fullName(current)}: ${found.map(V.describePosition).join('; hoặc ')}.\n${summary}`);
    showPrompt();
  });
  // Bấm hai lần để xoá (không dùng hộp thoại của trình duyệt vì bản web chặn nó)
  let resetTimer = null;
  $('reset').addEventListener('click', () => {
    const button = $('reset');
    const armed = resetTimer !== null;
    clearTimeout(resetTimer);
    resetTimer = null;
    button.textContent = 'Xoá điểm';
    if (!armed) {
      button.textContent = 'Bấm lần nữa để xoá';
      resetTimer = setTimeout(() => { resetTimer = null; button.textContent = 'Xoá điểm'; }, 4000);
      return;
    }
    data.score = { ...defaults.score };
    data.weights = {};
    save();
    showStats();
  });

  showStats();
  start();
})();
