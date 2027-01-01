// The NOVA TECH badge. Pure functions, no dependencies, no DOM access except in toDom().
// Used by the badge page in the browser and by scripts/generate.mjs in Node.

export const ORIGIN = 'https://nova-tech-footer-badges.netlify.app';

// textWidth pins the label's rendered width, so the badge keeps its shape
// whichever system font the visitor has.
export const LABELS = {
  built: { text: 'Built with', textWidth: 50, href: '/' },
  powered: { text: 'Powered by', textWidth: 58, href: '/' },
  supporter: { text: 'Supporter of', textWidth: 64, href: '/' },
  member: { text: 'Member of', textWidth: 56, href: '/transparency/#register' },
};

export const STYLES = {
  match: { name: 'Match', fg: 'currentColor' },
  ink: { name: 'Ink', bg: '#14241f', fg: '#fff', mark: '#ffc83d' },
  paper: { name: 'Paper', bg: '#fff', fg: '#14241f', edge: '#c3d0ca' },
  nova: { name: 'Nova', bg: '#ffc83d', fg: '#14241f' },
};

export const FORMATS = {
  inline: 'Inline SVG',
  image: 'Image',
  jsx: 'JSX',
  text: 'Text link',
};

export const HEIGHT = 28;
export const MARK = 'M1 18h22M12 18V7M12 18l-7.8-7.8M12 18l7.8-7.8';
export const WORDMARK =
  'M0 10V0l8 10V0M17 0a5 5 0 1 0 .01 0ZM25 0l4.5 10L34 0M37 10l4.5-10L46 10M38.6 6.6h5.8' +
  'M54 0h8M58 0v10M73 0h-7v10h7M66 5h6M85.5 1.5a5 5 0 1 0 0 7M90 0v10M98 0v10M90 5h8';

const node = (tag, attrs, children = []) => ({ tag, attrs, children });

export const title = (label) => `${LABELS[label].text} NOVA TECH`;

/** Describe the badge as a small node tree. Only attributes, never style="", so strict CSPs accept it. */
export function badge(label, style, { standalone = false } = {}) {
  const { text, textWidth } = LABELS[label];
  const { bg, fg, mark = fg, edge } = STYLES[style];
  const wordX = 31 + textWidth + 7;
  const width = wordX + 98;

  const children = [];
  if (bg) {
    children.push(
      node('rect', {
        ...(edge ? { x: 0.5, y: 0.5, width: width - 1, height: HEIGHT - 1 } : { width, height: HEIGHT }),
        rx: 5,
        fill: bg,
        ...(edge ? { stroke: edge } : {}),
      }),
    );
  }
  children.push(
    node('text', { x: 31, y: 18, fill: fg, 'font-family': 'system-ui,sans-serif', 'font-size': 11, textLength: textWidth }, [text]),
    node('g', { fill: 'none', stroke: fg, 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, [
      node('path', { d: MARK, transform: 'translate(7 5) scale(.75)', 'stroke-width': 2.2, ...(mark === fg ? {} : { stroke: mark }) }),
      node('path', { d: WORDMARK, transform: `translate(${wordX} 9.5) scale(.9)` }),
    ]),
  );

  return node(
    'svg',
    {
      ...(standalone ? { xmlns: 'http://www.w3.org/2000/svg' } : {}),
      role: 'img',
      'aria-label': title(label),
      width,
      height: HEIGHT,
      viewBox: `0 0 ${width} ${HEIGHT}`,
    },
    children,
  );
}

const camel = (name) => (name.startsWith('aria-') ? name : name.replace(/-(\w)/g, (_, c) => c.toUpperCase()));

export function toMarkup(n, { jsx = false } = {}) {
  if (typeof n === 'string') return n;
  const attrs = Object.entries(n.attrs)
    .map(([k, v]) => ` ${jsx ? camel(k) : k}="${v}"`)
    .join('');
  const inner = n.children.map((c) => toMarkup(c, { jsx })).join('');
  return inner ? `<${n.tag}${attrs}>${inner}</${n.tag}>` : `<${n.tag}${attrs}/>`;
}

/** Build real elements without innerHTML, which this site's Trusted Types policy forbids. */
export function toDom(n) {
  if (typeof n === 'string') return document.createTextNode(n);
  const el = document.createElementNS('http://www.w3.org/2000/svg', n.tag);
  for (const [k, v] of Object.entries(n.attrs)) el.setAttribute(k, v);
  el.append(...n.children.map(toDom));
  return el;
}

/**
 * The code a developer pastes. rel="nofollow" is deliberate: search engines
 * treat followed links in widely distributed footers and widgets as link spam.
 */
export function snippet(label, style, format) {
  const open = `<a href="${ORIGIN}${LABELS[label].href}" rel="nofollow">`;
  switch (format) {
    case 'inline':
      return `${open}${toMarkup(badge(label, style))}</a>`;
    case 'image': {
      const { width } = badge(label, style).attrs;
      return `${open}<img src="${ORIGIN}/badges/${label}-${style}.svg" alt="${title(label)}" width="${width}" height="${HEIGHT}" loading="lazy"></a>`;
    }
    case 'jsx':
      return `export function NovaBadge() {\n  return (\n    ${open}\n      ${toMarkup(badge(label, style), { jsx: true })}\n    </a>\n  );\n}`;
    case 'text':
      return `${open}${title(label)}</a>`;
  }
  throw new Error(`Unknown format: ${format}`);
}

export const byteLength = (text) => new TextEncoder().encode(text).length;
