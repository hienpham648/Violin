// Bốn ngón tay trái dạng nút tròn. Toạ độ tính theo khi dây Mi ở trên; nếu đảo dây thì lật lại.
// Ngón đang nhấc xếp trên một hàng ngoài cần đàn, ngón bấm trượt xuống đúng chỗ.
(function () {
  const SVG = 'http://www.w3.org/2000/svg';
  const CY = 121;       // trục giữa cần đàn
  const LANE = -18;     // hàng chờ của các ngón đang nhấc
  const BAR = -52;      // thanh "bàn tay" nối bốn ngón
  const COLORS = ['#2471c4', '#1f8a4c', '#b85f0c', '#8e44ad']; // cùng màu với tab Học thế tay
  const MOVE_MS = 220;

  function el(parent, tag, attrs, text) {
    const node = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs || {})) node.setAttribute(k, v);
    if (text !== undefined) node.textContent = text;
    parent.appendChild(node);
    return node;
  }

  const mix = (a, b, t) => a + (b - a) * t;

  // pose: { tips: [{x, y, down}] (4 ngón), position }
  window.createHand = function (svg, flip) {
    const layer = el(svg, 'g', { id: 'left-hand', 'pointer-events': 'none' });
    const Y = (y) => (flip ? 2 * CY - y : y);
    let pose = null;
    let frame = 0;

    function number(parent, x, y, finger, r, size) {
      el(parent, 'circle', { cx: x, cy: y, r, fill: COLORS[finger], stroke: '#fff', 'stroke-width': 2 });
      el(parent, 'text', { x, y: y + size * 0.36, 'text-anchor': 'middle', 'font-size': size, 'font-weight': 700, fill: '#fff' }, String(finger + 1));
    }

    function render(p, ripple) {
      layer.replaceChildren();
      const left = p.tips[0].x - 24;
      const right = p.tips[3].x + 24;

      p.tips.forEach((tip, i) => {
        el(layer, 'line', {
          x1: tip.x, y1: Y(BAR), x2: tip.x, y2: Y(tip.y),
          stroke: COLORS[i], 'stroke-width': tip.down ? 5 : 2.5, 'stroke-linecap': 'round', opacity: tip.down ? 0.9 : 0.6,
        });
      });

      el(layer, 'rect', { x: left, y: Y(BAR) - 12, width: right - left, height: 24, rx: 12, fill: '#4a3728' });
      el(layer, 'text', {
        x: (left + right) / 2, y: Y(BAR) + 5, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 700, fill: '#fff',
      }, `Tay trái · thế ${p.position}`);

      p.tips.forEach((tip, i) => {
        if (!tip.down) { number(layer, tip.x, Y(tip.y), i, 14, 15); return; }
        // Vòng màu quanh chấm nốt, số ngón nằm ở góc
        el(layer, 'circle', { cx: tip.x, cy: Y(tip.y), r: 21, fill: COLORS[i], stroke: '#fff', 'stroke-width': 2.5 });
        number(layer, tip.x + 20, Y(tip.y) - 18, i, 11, 14);
        if (ripple) el(layer, 'circle', { cx: tip.x, cy: Y(tip.y), r: 22, class: 'ripple' });
      });
    }

    function moveTo(target) {
      cancelAnimationFrame(frame);
      const goal = { position: target.position, tips: target.tips.map((t) => ({ ...t, y: t.down ? t.y : LANE })) };
      const from = pose;
      if (!from) { pose = goal; render(pose, true); return; }
      const start = performance.now();
      const step = (now) => {
        const raw = Math.min(1, Math.max(0, (now - start) / MOVE_MS));
        const t = 1 - (1 - raw) ** 3;
        pose = {
          position: goal.position,
          tips: goal.tips.map((tip, i) => ({
            x: mix(from.tips[i].x, tip.x, t),
            y: mix(from.tips[i].y, tip.y, t),
            down: tip.down && raw === 1,
          })),
        };
        render(pose, raw === 1);
        if (raw < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    }

    return { moveTo, layer };
  };
})();
