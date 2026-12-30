// Dữ liệu nốt nhạc, cần đàn violin và các thế tay. Không đụng tới giao diện.
(function (root) {
  const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  const SOLFEGE = ['Đô', 'Rê', 'Mi', 'Fa', 'Sol', 'La', 'Si'];
  const SEMITONE = [0, 2, 4, 5, 7, 9, 11];

  // letter: 0..6 (C..B), acc: -1 giáng, 0 thường, 1 thăng
  function makeNote(letter, acc, octave) {
    return {
      letter,
      acc,
      octave,
      midi: (octave + 1) * 12 + SEMITONE[letter] + acc,
      step: octave * 7 + letter, // vị trí trên khuông nhạc
      key: LETTERS[letter] + (acc === 1 ? '#' : acc === -1 ? 'b' : '') + octave,
    };
  }

  function parseKey(key) {
    const [, letter, sign, octave] = key.match(/^([A-G])([#b]?)(\d)$/);
    return makeNote(LETTERS.indexOf(letter), sign === '#' ? 1 : sign === 'b' ? -1 : 0, Number(octave));
  }

  const openString = (id, name, key) => {
    const note = parseKey(key);
    return { id, name, midi: note.midi, step: note.step };
  };
  // Từ dây trầm đến dây cao
  const STRINGS = [openString('G', 'Sol', 'G3'), openString('D', 'Rê', 'D4'), openString('A', 'La', 'A4'), openString('E', 'Mi', 'E5')];
  const POSITIONS = [1, 2, 3, 4, 5];
  const MAX_SEMITONE = 15; // nốt xa nhất của thế 5

  const accSign = (acc) => (acc === 1 ? '♯' : acc === -1 ? '♭' : '');
  const solfege = (note) => SOLFEGE[note.letter] + accSign(note.acc);
  const scientific = (note) => LETTERS[note.letter] + accSign(note.acc) + note.octave;

  // Mi♯, Si♯, Đô♭, Fa♭ không dùng trong app
  const isOdd = (letter, acc) => (acc === 1 && (letter === 2 || letter === 6)) || (acc === -1 && (letter === 0 || letter === 3));

  // Mọi cách viết của một cao độ
  function spellings(midi) {
    const out = [];
    for (let octave = 3; octave <= 6; octave++) {
      for (let letter = 0; letter < 7; letter++) {
        for (const acc of [0, 1, -1]) {
          const note = makeNote(letter, acc, octave);
          if (!isOdd(letter, acc) && note.midi === midi) out.push(note);
        }
      }
    }
    // Nốt thường có đúng một cách viết
    const natural = out.filter((n) => n.acc === 0);
    return natural.length ? natural : out;
  }

  // Cách bấm một nốt trên một dây ở thế `position`; null nếu không bấm được.
  // Trong thế p, ngón 1 giữ nốt cách dây buông p bậc, ngón 2, 3, 4 là các bậc tiếp theo.
  function fingering(note, stringId, position) {
    const s = STRINGS.find((x) => x.id === stringId);
    const degree = note.step - s.step;
    const semitone = note.midi - s.midi;
    let finger;
    if (position === 1 && degree === 0) {
      if (semitone === 0) finger = 0;
      else if (semitone === 1) finger = 1;
      else return null;
    } else {
      finger = degree - position + 1;
      if (finger < 1 || finger > 4 || semitone < 1) return null;
    }
    return { string: stringId, semitone, finger, position };
  }

  function positionsFor(note, position, enabled) {
    return STRINGS
      .filter((s) => !enabled || enabled.includes(s.id))
      .map((s) => fingering(note, s.id, position))
      .filter(Boolean);
  }

  function fingerName(f) {
    if (f.finger === 0) return 'dây buông';
    let name = `ngón ${f.finger}`;
    if (f.position === 1) {
      // Thế 1 gọi thêm thấp/cao như cách dạy thông thường
      const usual = { 1: [2], 2: [], 3: [5], 4: [7] }[f.finger];
      if (f.finger === 2) name += f.semitone <= 3 ? ' thấp' : ' cao';
      else if (f.semitone < usual[0]) name += ' thấp';
      else if (f.semitone > usual[0]) name += ' cao';
    }
    return name;
  }

  function describePosition(f) {
    const s = STRINGS.find((x) => x.id === f.string);
    return `dây ${s.name} (${s.id}), ${fingerName(f)}`;
  }

  // Thế tay cơ bản (không dấu hoá): ngón nào bấm nốt nào trên một dây.
  // Thế 1 có thêm dây buông (finger 0).
  function handNotes(stringId, position) {
    const s = STRINGS.find((x) => x.id === stringId);
    const fingers = position === 1 ? [0, 1, 2, 3, 4] : [1, 2, 3, 4];
    return fingers.map((finger) => {
      const step = s.step + (finger === 0 ? 0 : position + finger - 1);
      const note = makeNote(step % 7, 0, Math.floor(step / 7));
      return { note, finger, string: stringId, semitone: note.midi - s.midi };
    });
  }

  // Khoảng nửa cung mà bàn tay với tới trên một dây ở một thế
  function handRange(stringId, position, withAccidentals) {
    const s = STRINGS.find((x) => x.id === stringId);
    const semitoneOf = (finger) => {
      const step = s.step + position + finger - 1;
      return makeNote(step % 7, 0, Math.floor(step / 7)).midi - s.midi;
    };
    const extra = withAccidentals ? 1 : 0;
    return [Math.max(1, semitoneOf(1) - extra), semitoneOf(4) + extra];
  }

  // Danh sách câu hỏi: mỗi câu là một nốt kèm thế tay
  function buildPool(enabled, positions, withAccidentals) {
    const pool = [];
    for (const position of positions) {
      for (let midi = STRINGS[0].midi; midi <= STRINGS[3].midi + MAX_SEMITONE; midi++) {
        for (const note of spellings(midi)) {
          if (note.acc !== 0 && !withAccidentals) continue;
          if (!positionsFor(note, position, enabled).length) continue;
          pool.push({ ...note, position, id: `${position}:${note.key}` });
        }
      }
    }
    return pool;
  }

  // Nốt hay sai (weights lớn) sẽ xuất hiện nhiều hơn
  function pickNote(pool, weights, previousId, random = Math.random) {
    const choices = pool.length > 1 ? pool.filter((n) => n.id !== previousId) : pool;
    const w = choices.map((n) => 1 + 2 * (weights[n.id] || 0));
    let r = random() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < choices.length; i++) {
      r -= w[i];
      if (r < 0) return choices[i];
    }
    return choices[choices.length - 1];
  }

  const api = { STRINGS, POSITIONS, MAX_SEMITONE, makeNote, parseKey, solfege, scientific, spellings, fingering, positionsFor, fingerName, describePosition, handNotes, handRange,buildPool, pickNote };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Violin = api;
})(this);
