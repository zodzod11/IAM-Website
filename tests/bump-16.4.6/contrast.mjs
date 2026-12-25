// In-page WCAG contrast audit. Returns every rendered text node with its
// measured contrast ratio against its composited background.
export const CONTRAST_SCRIPT = String.raw`
(() => {
  const parse = (c) => {
    if (!c) return null;
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[,\s\/]+/).filter(Boolean).map(Number);
    if (p.length < 3 || p.some((n) => Number.isNaN(n))) return null;
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const over = (fg, bg) => {
    const a = fg.a + bg.a * (1 - fg.a);
    if (a === 0) return { r: 0, g: 0, b: 0, a: 0 };
    return {
      r: (fg.r * fg.a + bg.r * bg.a * (1 - fg.a)) / a,
      g: (fg.g * fg.a + bg.g * bg.a * (1 - fg.a)) / a,
      b: (fg.b * fg.a + bg.b * bg.a * (1 - fg.a)) / a,
      a,
    };
  };
  const lum = (c) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  const ratio = (a, b) => {
    const l1 = lum(a), l2 = lum(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };

  const hidden = (el) => {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return true;
    if (parseFloat(cs.opacity) === 0) return true;
    if (cs.clipPath && cs.clipPath !== 'none') return true;
    if (cs.clip && cs.clip !== 'auto') return true;
    const rects = el.getClientRects();
    if (rects.length === 0) return true;
    for (const r of rects) {
      if (r.width > 2 && r.height > 2 && r.right > -1 && r.left < window.innerWidth + 2000) return false;
    }
    return true;
  };

  const bgOf = (el) => {
    // Composite every ancestor background from the root down.
    const chain = [];
    let node = el;
    while (node && node !== document.documentElement.parentNode) {
      chain.unshift(node);
      node = node.parentElement;
    }
    let acc = { r: 255, g: 255, b: 255, a: 1 }; // canvas default
    let hasImage = false;
    let imageOwner = null;
    for (const n of chain) {
      const cs = getComputedStyle(n);
      const c = parse(cs.backgroundColor);
      if (c && c.a > 0) acc = over(c, acc);
      if (cs.backgroundImage && cs.backgroundImage !== 'none' && !hasImage) {
        hasImage = true;
        imageOwner = n.tagName.toLowerCase() + (n.className ? '.' + String(n.className).split(' ')[0] : '');
      }
    }
    return { color: acc, hasImage, imageOwner };
  };

  const out = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.nodeValue && n.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
  });
  let tn;
  while ((tn = walker.nextNode())) {
    const el = tn.parentElement;
    if (!el) continue;
    const tag = el.tagName.toLowerCase();
    if (tag === 'script' || tag === 'style' || tag === 'noscript' || tag === 'title') continue;
    if (hidden(el)) continue;

    const cs = getComputedStyle(el);
    const fg = parse(cs.color);
    if (!fg) continue;
    const bg = bgOf(el);
    const composed = over(fg, bg.color);
    let r;
    try { r = ratio(composed, bg.color); } catch (e) { continue; }
    const size = parseFloat(cs.fontSize);
    const weight = parseInt(cs.fontWeight, 10) || 400;
    const isLarge = size >= 24 || (size >= 18.66 && weight >= 700);
    const required = isLarge ? 3 : 4.5;
    const region = el.closest('nav, header') ? 'nav' : el.closest('main') ? 'main' : 'footer/other';
    out.push({
      text: tn.nodeValue.trim().slice(0, 60),
      selector: tag + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ').filter(Boolean).slice(0, 3).join('.') : ''),
      color: cs.color,
      bg: 'rgb(' + Math.round(bg.color.r) + ',' + Math.round(bg.color.g) + ',' + Math.round(bg.color.b) + ')',
      ratio: Math.round(r * 100) / 100,
      required,
      isLarge,
      pass: r >= required,
      pass45: r >= 4.5,
      gradientBg: bg.hasImage,
      gradientOwner: bg.imageOwner,
      region,
    });
  }
  const content = out.filter((n) => n.region !== 'nav');
  return {
    total: out.length,
    below45: out.filter((n) => !n.pass45).length,
    below45Content: content.filter((n) => !n.pass45).length,
    contentTotal: content.length,
    belowWCAG: out.filter((n) => !n.pass).length,
    unmeasurableGradient: out.filter((n) => n.gradientBg).length,
    failures45: out.filter((n) => !n.pass45).map((n) => ({ text: n.text, selector: n.selector, color: n.color, bg: n.bg, ratio: n.ratio, region: n.region })),
    failures45Content: content.filter((n) => !n.pass45).map((n) => ({ text: n.text, selector: n.selector, ratio: n.ratio, region: n.region })),
    failuresWCAG: out.filter((n) => !n.pass).map((n) => ({ text: n.text, selector: n.selector, ratio: n.ratio, region: n.region })),
  };
})()
`;
