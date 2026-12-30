// Hình vẽ cây violin nằm ngang (cuộn đàn bên trái), làm nền cho cần đàn.
// Tỉ lệ được cách điệu: cần đàn phóng to để dễ bấm, thân đàn thu ngắn.
(function () {
  const SVG = 'http://www.w3.org/2000/svg';
  const CY = 121;          // trục giữa đàn, trùng giữa cần đàn
  const BRIDGE_X = 1112;
  const TAIL_X = 1205;     // chỗ dây buộc vào cái giữ dây

  function el(parent, tag, attrs) {
    const node = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs || {})) node.setAttribute(k, v);
    parent.appendChild(node);
    return node;
  }

  // Nửa trên của thân đàn: mỗi đoạn là [điểm điều khiển 1, điểm điều khiển 2, điểm cuối], y tính từ trục giữa
  const START = [790, 0];
  const HALF = [
    [[790, -95], [815, -158], [885, -158]],   // vai trên
    [[935, -158], [965, -138], [988, -146]],  // góc nhọn trên
    [[978, -122], [1000, -112], [1055, -112]], // eo
    [[1105, -112], [1140, -128], [1135, -164]], // góc nhọn dưới
    [[1165, -158], [1185, -188], [1268, -188]], // bụng dưới
    [[1365, -188], [1420, -110], [1420, 0]],
  ];

  function outline() {
    const p = ([x, y]) => `${x} ${CY + y}`;
    const m = ([x, y]) => `${x} ${CY - y}`;
    let d = `M${p(START)}`;
    for (const [a, b, end] of HALF) d += ` C${p(a)}, ${p(b)}, ${p(end)}`;
    // Nửa dưới: đi ngược lại và lật qua trục giữa
    for (let i = HALF.length - 1; i >= 0; i--) {
      const [a, b] = HALF[i];
      const end = i ? HALF[i - 1][2] : START;
      d += ` C${m(b)}, ${m(a)}, ${m(end)}`;
    }
    return d + ' Z';
  }

  function gradient(defs, id, stops, attrs) {
    const g = el(defs, attrs.r ? 'radialGradient' : 'linearGradient', { id, ...attrs });
    for (const [offset, color] of stops) el(g, 'stop', { offset, 'stop-color': color });
  }

  // Khe chữ f, side = -1 (phía trên) hoặc 1 (phía dưới)
  function fHole(parent, side) {
    const g = el(parent, 'g', { transform: `translate(0 ${CY}) scale(1 ${side})` });
    el(g, 'path', {
      d: 'M1062 88 C1078 74, 1092 80, 1108 90 S1142 104, 1160 92',
      fill: 'none', stroke: '#1c0d05', 'stroke-width': 6, 'stroke-linecap': 'round',
    });
    el(g, 'circle', { cx: 1062, cy: 88, r: 6.5, fill: '#1c0d05' });
    el(g, 'circle', { cx: 1160, cy: 92, r: 8, fill: '#1c0d05' });
    el(g, 'path', { d: 'M1108 82 V98', stroke: '#1c0d05', 'stroke-width': 2 });
  }

  function drawHead(svg) {
    // Cuộn đàn (xoắn ốc)
    el(svg, 'circle', { cx: -108, cy: CY, r: 46, fill: 'url(#wood)', stroke: '#3b1a09', 'stroke-width': 2 });
    el(svg, 'path', {
      d: `M-68 ${CY - 8} C-72 ${CY - 52}, -148 ${CY - 44}, -142 ${CY + 4} C-137 ${CY + 40}, -84 ${CY + 36}, -88 ${CY + 2}
          C-90 ${CY - 22}, -124 ${CY - 20}, -122 ${CY + 2} C-120 ${CY + 16}, -102 ${CY + 14}, -104 ${CY + 2}`,
      fill: 'none', stroke: '#3b1a09', 'stroke-width': 3.5, 'stroke-linecap': 'round',
    });
    // Trục chỉnh dây
    for (const [x, edge, dir] of [[-62, 66, -1], [-25, 45, -1], [-45, 186, 1], [-8, 207, 1]]) {
      el(svg, 'rect', { x: x - 5, y: dir < 0 ? edge - 30 : edge - 4, width: 10, height: 34, fill: '#2b2019' });
      el(svg, 'ellipse', { cx: x, cy: edge + dir * 36, rx: 14, ry: 19, fill: '#17100c', stroke: '#6b5444', 'stroke-width': 1.5 });
    }
    // Hộp trục
    el(svg, 'path', {
      d: 'M98 22 L-5 34 C-38 42, -62 62, -82 82 V160 C-62 180, -38 200, -5 208 L98 220 Z',
      fill: 'url(#wood)', stroke: '#3b1a09', 'stroke-width': 2,
    });
    el(svg, 'path', { d: 'M62 56 L-52 98 V144 L62 186 Z', fill: '#2a1309', opacity: 0.7 });
  }

  // rows: toạ độ y của bốn dây trên cần đàn; flip: dây Sol nằm trên
  function draw(svg, { rows, widths, flip }) {
    const defs = el(svg, 'defs');
    gradient(defs, 'varnish', [['0', '#e59a45'], ['0.55', '#b9601f'], ['1', '#6b2a0c']], { cx: 0.55, cy: 0.5, r: 0.62 });
    gradient(defs, 'wood', [['0', '#a8602b'], ['0.5', '#8a461c'], ['1', '#5f2b10']], { x1: 0, y1: 0, x2: 0, y2: 1 });

    const d = outline();
    el(svg, 'path', { d, fill: '#3b1a09', transform: 'translate(6 9)', opacity: 0.22 }); // bóng đổ
    el(svg, 'path', { d, fill: 'url(#varnish)', stroke: '#3b1a09', 'stroke-width': 4 });
    el(svg, 'path', { d, fill: 'none', stroke: '#2a1208', 'stroke-width': 2, transform: `translate(1105 ${CY}) scale(0.955 0.935) translate(-1105 ${-CY})` }); // viền chỉ

    fHole(svg, -1);
    fHole(svg, 1);

    // Cổ đàn
    el(svg, 'path', { d: 'M98 22 L800 17 V225 L98 220 Z', fill: 'url(#wood)' });
    drawHead(svg);

    // Chỗ tì cằm nằm phía dây Sol
    const side = flip ? -1 : 1;
    el(svg, 'ellipse', { cx: 1345, cy: CY + side * 102, rx: 56, ry: 40, fill: '#1a120d', stroke: '#5a473a', 'stroke-width': 3, transform: `rotate(${-28 * side} 1345 ${CY + side * 102})` });
    el(svg, 'ellipse', { cx: 1345, cy: CY + side * 102, rx: 36, ry: 22, fill: '#2b2019', transform: `rotate(${-28 * side} 1345 ${CY + side * 102})` });

    // Cái giữ dây và nút đuôi
    el(svg, 'path', { d: `M1192 ${CY - 52} L1345 ${CY - 24} Q1366 ${CY} 1345 ${CY + 24} L1192 ${CY + 52} Q1180 ${CY} 1192 ${CY - 52} Z`, fill: '#17100c' });
    el(svg, 'line', { x1: 1356, y1: CY, x2: 1420, y2: CY, stroke: '#17100c', 'stroke-width': 5 });
    el(svg, 'circle', { cx: 1422, cy: CY, r: 7, fill: '#17100c' });

    // Ngựa đàn
    el(svg, 'rect', { x: BRIDGE_X - 7, y: CY - 86, width: 14, height: 172, rx: 7, fill: '#e8cf9f', stroke: '#8a6a3c', 'stroke-width': 2 });

    // Cần đàn (mặt phím) và gờ đầu cần
    el(svg, 'path', { d: 'M105 30 L996 24 V218 L105 212 Z', fill: '#211712' });
    el(svg, 'rect', { x: 96, y: 30, width: 10, height: 182, rx: 3, fill: '#e3d3b3' });

    // Dây: từ trục, qua đầu cần, qua ngựa đàn, tới cái giữ dây
    const pegs = [[-62, 80], [-25, 62], [-45, 176], [-8, 192]]; // theo thứ tự hàng từ trên xuống
    const order = Object.entries(rows).sort((a, b) => a[1] - b[1]);
    order.forEach(([id, y], i) => {
      const tailY = CY + (y - CY) * 0.55;
      el(svg, 'path', {
        d: `M${pegs[i][0]} ${pegs[i][1]} L62 ${y} H${BRIDGE_X} L${TAIL_X} ${tailY}`,
        fill: 'none', stroke: '#cfd4da', 'stroke-width': widths[id],
      });
    });
  }

  window.drawViolin = draw;
})();
