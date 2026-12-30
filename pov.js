// Góc nhìn của người đang kéo đàn: dựng cây violin trong không gian (đơn vị mm) rồi chiếu phối cảnh.
// Toạ độ: u = ngang (dương là bên phải người kéo, phía dây Mi), s = dọc dây tính từ gờ đầu cần về phía ngựa đàn,
// h = độ cao trên mặt đàn. Bề ngang cần đàn được phóng to cho dễ nhìn.
(function () {
  const SVG = 'http://www.w3.org/2000/svg';
  const W = 600;
  const H = 430;
  const CENTER_Y = 236;                 // dời hình xuống để chừa chỗ cho dòng chú thích
  const FOCAL = 720;
  const EYE = { s: 540, h: 420 };       // mắt người kéo
  const LOOK = { s: 140, h: 0 };        // điểm đang nhìn vào
  const LENGTH = Math.hypot(LOOK.s - EYE.s, LOOK.h - EYE.h);
  const DS = (LOOK.s - EYE.s) / LENGTH;
  const DH = (LOOK.h - EYE.h) / LENGTH;

  const STRING = 328;                   // chiều dài dây rung
  const BOW_AT = 300;                   // vĩ đặt giữa mặt phím và ngựa đàn
  const STRINGS = {
    G: { name: 'Sol', nut: -18, bridge: -28, height: 44, slope: 0.5, width: 3.2 },
    D: { name: 'Rê', nut: -6, bridge: -9.5, height: 49, slope: 0.16, width: 2.6 },
    A: { name: 'La', nut: 6, bridge: 9.5, height: 48, slope: -0.16, width: 2 },
    E: { name: 'Mi', nut: 18, bridge: 28, height: 42, slope: -0.5, width: 1.4 },
  };
  const COLORS = ['#2471c4', '#1f8a4c', '#b85f0c', '#8e44ad'];
  const NOTE_MS = 1000;

  function el(parent, tag, attrs, text) {
    const node = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs || {})) node.setAttribute(k, v);
    if (text !== undefined) node.textContent = text;
    parent.appendChild(node);
    return node;
  }

  function project(u, s, h) {
    const ds = s - EYE.s;
    const dh = h - EYE.h;
    const depth = ds * DS + dh * DH;
    const up = ds * DH - dh * DS;
    return { x: W / 2 + (FOCAL * u) / depth, y: CENTER_Y - (FOCAL * up) / depth, k: FOCAL / depth };
  }
  const at = (u, s, h) => {
    const p = project(u, s, h);
    return `${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
  };
  const shape = (points) => `M${points.map((p) => at(...p)).join(' L')} Z`;
  const curve = (points) => `M${points.map((p) => at(...p)).join(' L')}`;

  // Vị trí một dây tại khoảng cách s
  const stringPoint = (id, s) => {
    const st = STRINGS[id];
    const t = s / STRING;
    return [st.nut + (st.bridge - st.nut) * t, s, 24 + (st.height - 24) * t];
  };
  const stopAt = (semitone) => STRING * (1 - Math.pow(2, -semitone / 12));
  const boardHalf = (s) => 27 + (19 * s) / 270;
  const boardHeight = (s) => 18 + (14 * s) / 270;

  // Đường viền nửa thân đàn: [khoảng cách từ gốc cổ, nửa bề ngang]
  const BODY_START = 130;
  const HALF = [
    [[0, 55], [10, 82], [55, 84]], [[85, 84], [100, 76], [112, 82]], [[108, 64], [120, 56], [150, 56]],
    [[180, 56], [195, 66], [194, 94]], [[212, 90], [225, 106], [270, 106]], [[325, 106], [356, 66], [356, 0]],
  ];
  function bodyOutline(height, scale = 1) {
    const side = [];
    let from = [0, 0];
    for (const [a, b, end] of HALF) {
      for (let i = 1; i <= 14; i++) {
        const t = i / 14;
        const u = 1 - t;
        const mix = (k) => u * u * u * from[k] + 3 * u * u * t * a[k] + 3 * u * t * t * b[k] + t * t * t * end[k];
        side.push([mix(0), mix(1)]);
      }
      from = end;
    }
    const center = 190;
    const point = (sign) => ([s, w]) => [sign * w * scale, BODY_START + center + (s - center) * scale, height];
    return shape([...side.map(point(1)), ...side.slice().reverse().map(point(-1))]);
  }

  function drawViolin(g) {
    // Thành đàn (bề dày) rồi tới mặt đàn
    el(g, 'path', { d: bodyOutline(-32), fill: '#4a1e08' });
    el(g, 'path', { d: bodyOutline(0), fill: 'url(#pov-varnish)', stroke: '#3b1a09', 'stroke-width': 3 });
    el(g, 'path', { d: bodyOutline(1, 0.94), fill: 'none', stroke: '#2a1208', 'stroke-width': 1.2 });

    for (const side of [-1, 1]) {
      const f = [[36, 292], [44, 298], [46, 314], [48, 332], [52, 348], [60, 356]].map(([u, s]) => [side * u, s, 1]);
      el(g, 'path', { d: curve(f), fill: 'none', stroke: '#1c0d05', 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    }

    // Đầu đàn: cuộn, trục dây, hộp trục
    const scroll = project(0, -92, 20);
    el(g, 'circle', { cx: scroll.x, cy: scroll.y, r: 24 * scroll.k, fill: '#8a461c', stroke: '#3b1a09', 'stroke-width': 2 });
    el(g, 'circle', { cx: scroll.x, cy: scroll.y, r: 11 * scroll.k, fill: 'none', stroke: '#3b1a09', 'stroke-width': 2 });
    for (const [s, side] of [[-22, -1], [-38, 1], [-55, -1], [-68, 1]]) {
      el(g, 'path', { d: curve([[side * 14, s, 18], [side * 40, s, 18]]), stroke: '#1a110c', 'stroke-width': 5 });
      const knob = project(side * 44, s, 18);
      el(g, 'ellipse', { cx: knob.x, cy: knob.y, rx: 8 * knob.k, ry: 11 * knob.k, fill: '#17100c' });
    }
    el(g, 'path', { d: shape([[-20, -84, 20], [20, -84, 20], [29, 0, 18], [-29, 0, 18]]), fill: '#8a461c', stroke: '#3b1a09', 'stroke-width': 1.5 });

    // Cái giữ dây, chỗ tì cằm, ngựa đàn
    el(g, 'path', { d: shape([[-30, 368, 18], [30, 368, 18], [13, 455, 20], [-13, 455, 20]]), fill: '#17100c' });
    const chin = Array.from({ length: 30 }, (_, i) => {
      const a = (i / 30) * Math.PI * 2;
      return [-58 + 36 * Math.cos(a), 450 + 26 * Math.sin(a), 22];
    });
    el(g, 'path', { d: shape(chin), fill: '#1a120d', stroke: '#5a473a', 'stroke-width': 2 });
    el(g, 'path', {
      d: shape([[-36, 328, 0], [-33, 328, 40], [-28, 328, 43], [-9.5, 328, 48], [9.5, 328, 47], [28, 328, 41], [33, 328, 38], [36, 328, 0]]),
      fill: '#e8cf9f', stroke: '#8a6a3c', 'stroke-width': 1.5,
    });

    // Cổ và mặt phím
    el(g, 'path', { d: shape([[-29, 0, 6], [29, 0, 6], [36, 135, 4], [-36, 135, 4]]), fill: '#7a3c18' });
    el(g, 'path', {
      d: shape([[-boardHalf(0), 0, boardHeight(0)], [boardHalf(0), 0, boardHeight(0)], [boardHalf(270), 270, boardHeight(270)], [-boardHalf(270), 270, boardHeight(270)]]),
      fill: '#1f1611', stroke: '#3b2a1e', 'stroke-width': 1,
    });
    el(g, 'path', { d: curve([[-boardHalf(0), 0, 24], [boardHalf(0), 0, 24]]), stroke: '#e3d3b3', 'stroke-width': 4 });
  }

  window.createPov = function (svg) {
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const defs = el(svg, 'defs');
    const varnish = el(defs, 'radialGradient', { id: 'pov-varnish', cx: 0.5, cy: 0.55, r: 0.6 });
    for (const [offset, color] of [[0, '#e59a45'], [0.6, '#b35b1d'], [1, '#6b2a0c']]) el(varnish, 'stop', { offset, 'stop-color': color });

    // Đàn kê vai trái nên cần đàn chếch sang trái
    const tilted = el(svg, 'g', { transform: `rotate(-12 ${W / 2} ${H})` });
    drawViolin(tilted);
    const zone = el(tilted, 'g');     // vùng thế tay
    const strings = el(tilted, 'g');
    const bowLayer = el(tilted, 'g', { id: 'pov-bow' });
    const fingers = el(tilted, 'g', { id: 'pov-fingers' });

    // Mép dưới mờ dần, chỗ đàn khuất xuống dưới cằm
    const fade = el(defs, 'linearGradient', { id: 'pov-fade', x1: 0, y1: 0, x2: 0, y2: 1 });
    el(fade, 'stop', { offset: 0, 'stop-color': '#fffdf9', 'stop-opacity': 0 });
    el(fade, 'stop', { offset: 1, 'stop-color': '#fffdf9' });
    el(svg, 'rect', { x: 0, y: H - 48, width: W, height: 48, fill: 'url(#pov-fade)' });

    const caption = el(svg, 'text', { x: 10, y: 22, 'font-size': 18, 'font-weight': 700, fill: '#2a1f17' });
    const bowText = el(svg, 'text', { x: W - 10, y: 22, 'font-size': 16, 'text-anchor': 'end', fill: '#7a6a5c' });

    let frame = 0;
    let downBow = false;

    function drawStrings(active) {
      strings.replaceChildren();
      for (const [id, st] of Object.entries(STRINGS)) {
        const d = curve([stringPoint(id, 0), stringPoint(id, STRING), [st.bridge * 0.7, 368, 20]]);
        if (id === active) el(strings, 'path', { d, fill: 'none', stroke: '#ffd54a', 'stroke-width': st.width + 5, opacity: 0.6 });
        el(strings, 'path', { d, fill: 'none', stroke: id === active ? '#fff3c4' : '#cfd4da', 'stroke-width': st.width });
        const label = project(st.nut * 2, -10, 24);
        el(strings, 'text', { x: label.x, y: label.y + 4, 'font-size': 13, 'font-weight': 700, 'text-anchor': 'middle', fill: '#2a1f17', stroke: '#fffdf9', 'stroke-width': 3, 'paint-order': 'stroke' }, st.name);
      }
    }

    function drawZone(position) {
      zone.replaceChildren();
      const semitone = [2, 3, 5, 7, 9][position - 1];
      const from = stopAt(semitone - 1);
      const to = stopAt(semitone + 5);
      el(zone, 'path', {
        d: shape([[-boardHalf(from), from, boardHeight(from) + 1], [boardHalf(from), from, boardHeight(from) + 1],
          [boardHalf(to), to, boardHeight(to) + 1], [-boardHalf(to), to, boardHeight(to) + 1]]),
        fill: '#5aa9e6', opacity: 0.35,
      });
    }

    // Vĩ: dây đang kéo (null = nhấc vĩ), shift = quãng vĩ đã đi
    function drawBow(id, shift) {
      bowLayer.replaceChildren();
      const [u, , h] = id ? stringPoint(id, BOW_AT) : [0, 0, 74];
      const slope = id ? STRINGS[id].slope : 0;
      const hair = (x, lift) => [x, BOW_AT, h + 2 + slope * (x - u) + lift];
      const frog = u + 45 + shift;
      const tip = frog - 520;
      const opacity = id ? 1 : 0.45;
      el(bowLayer, 'path', { d: curve([hair(tip, 0), hair(frog, 0)]), stroke: '#f3ead6', 'stroke-width': 4, opacity });
      el(bowLayer, 'path', { d: curve([hair(tip, 3), hair(tip + 120, 12), hair(frog - 180, 12), hair(frog + 30, 17)]), fill: 'none', stroke: '#6b2f12', 'stroke-width': 5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity });
      el(bowLayer, 'path', { d: shape([hair(frog - 34, -1), hair(frog + 8, -1), hair(frog + 8, 18), hair(frog - 34, 14)]), fill: '#17100c', opacity });
    }

    function disc(u, s, h, finger, radius) {
      const p = project(u, s, h);
      el(fingers, 'circle', { cx: p.x, cy: p.y, r: radius, fill: COLORS[finger - 1], stroke: '#fff', 'stroke-width': 1.8 });
      el(fingers, 'text', { x: p.x, y: p.y + radius * 0.45, 'text-anchor': 'middle', 'font-size': radius * 1.3, 'font-weight': 700, fill: '#fff' }, String(finger));
      return p;
    }

    // notes: ngón 1–4 của thế trên dây đang bấm (từ Violin.handNotes)
    function press({ string, semitone, finger, position, notes, note }) {
      cancelAnimationFrame(frame);
      drawZone(position);
      drawStrings(string);
      fingers.replaceChildren();

      for (const h of notes) {
        if (!h.finger || h.finger === finger) continue;
        // Ngón đang nhấc nằm bên phải cần đàn, phía lòng bàn tay
        const s = stopAt(h.semitone);
        const spot = project(...stringPoint(string, s));
        const side = project(boardHalf(s) + (h.finger % 2 ? 17 : 34), s, boardHeight(s) + 20);
        el(fingers, 'line', { x1: spot.x, y1: spot.y, x2: side.x, y2: side.y, stroke: COLORS[h.finger - 1], 'stroke-width': 1.5, 'stroke-dasharray': '3 3' });
        disc(boardHalf(s) + (h.finger % 2 ? 17 : 34), s, boardHeight(s) + 20, h.finger, 11);
      }
      if (finger) {
        const s = stopAt(semitone);
        const [u, , h] = stringPoint(string, s);
        disc(u, s, h + 3, finger, 15);
        // Ngón cái tựa bên trái cần, đối diện ngón 1
        const s1 = stopAt(notes.find((n) => n.finger === 1).semitone) + 6;
        const t = project(-boardHalf(s1) - 9, s1, boardHeight(s1) - 6);
        el(fingers, 'circle', { cx: t.x, cy: t.y, r: 13, fill: '#8a6b52', stroke: '#fff', 'stroke-width': 1.5 });
        el(fingers, 'text', { x: t.x, y: t.y + 3.5, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700, fill: '#fff' }, 'cái');
      }

      downBow = !downBow;
      caption.textContent = `${note} · dây ${STRINGS[string].name} · ${finger ? `ngón ${finger}` : 'buông'}`;
      bowText.textContent = downBow ? 'Kéo vĩ xuống →' : '← Đẩy vĩ lên';
      const start = performance.now();
      const step = (now) => {
        const t = Math.min(1, Math.max(0, (now - start) / NOTE_MS));
        const eased = (1 - Math.cos(Math.PI * t)) / 2;
        drawBow(string, 230 * (downBow ? eased : 1 - eased));
        if (t < 1) frame = requestAnimationFrame(step);
      };
      drawBow(string, downBow ? 0 : 230);
      frame = requestAnimationFrame(step);
    }

    // Chờ sẵn ở một thế, chưa kéo dây nào
    function rest(position) {
      cancelAnimationFrame(frame);
      drawZone(position);
      drawStrings(null);
      drawBow(null, 60);
      fingers.replaceChildren();
      caption.textContent = `Tay đang ở thế ${position}`;
      bowText.textContent = '';
    }

    return { press, rest };
  };
})();
