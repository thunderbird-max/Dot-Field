/**
 * Community Presets Registry
 *
 * Want to contribute a preset? Open a PR adding an entry to `COMMUNITY_PRESETS`
 * with `{ id, name, author, svg }`. Keep SVGs monochrome on a 256x256 viewBox
 * using bright stops so shapes remain legible at higher contrast thresholds.
 */

function svgToDataUri(svg) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

export const COMMUNITY_PRESETS = [
  {
    id: 'bust',
    name: 'Bust',
    author: 'dot-field',
    svg: `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
        <defs>
          <radialGradient id="bust-head" cx="40%" cy="35%" r="55%">
            <stop offset="0%" stop-color="#ffffff" />
            <stop offset="65%" stop-color="#d4d4dc" />
            <stop offset="100%" stop-color="#8c8c98" />
          </radialGradient>
          <linearGradient id="bust-shoulders" x1="20%" y1="0%" x2="85%" y2="100%">
            <stop offset="0%" stop-color="#ffffff" />
            <stop offset="60%" stop-color="#c8c8d2" />
            <stop offset="100%" stop-color="#7a7a86" />
          </linearGradient>
        </defs>
        <path d="M36 232 C42 170 76 146 128 146 C180 146 214 170 220 232 Z" fill="url(#bust-shoulders)" />
        <rect x="108" y="118" width="40" height="42" rx="14" fill="url(#bust-shoulders)" />
        <ellipse cx="128" cy="84" rx="46" ry="56" fill="url(#bust-head)" />
        <circle cx="128" cy="84" r="76" fill="none" stroke="#ffffff" stroke-opacity="0.55" stroke-width="2" stroke-dasharray="3 9" />
      </svg>
    `
  },
  {
    id: 'prism',
    name: 'Prism',
    author: 'dot-field',
    svg: `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
        <defs>
          <linearGradient id="prism-left" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#ffffff" />
            <stop offset="100%" stop-color="#c8c8d4" />
          </linearGradient>
          <linearGradient id="prism-right" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#e4e4ec" />
            <stop offset="100%" stop-color="#8e8e9c" />
          </linearGradient>
        </defs>
        <polygon points="128,24 44,186 128,224" fill="url(#prism-left)" />
        <polygon points="128,24 212,186 128,224" fill="url(#prism-right)" />
        <polygon points="128,24 44,186 128,224 212,186" fill="none" stroke="#ffffff" stroke-width="3" stroke-opacity="0.95" />
        <line x1="128" y1="24" x2="128" y2="224" stroke="#ffffff" stroke-width="2.5" stroke-opacity="0.95" />
      </svg>
    `
  },
  {
    id: 'wave',
    name: 'Wave',
    author: 'dot-field',
    svg: `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
        <g fill="none" stroke="#ffffff" stroke-linecap="round">
          <path d="M16 72 Q72 24 128 72 T240 72" stroke-width="10" stroke-opacity="0.98" />
          <path d="M16 104 Q72 56 128 104 T240 104" stroke-width="12" stroke-opacity="0.9" />
          <path d="M16 136 Q72 88 128 136 T240 136" stroke-width="14" stroke-opacity="0.82" />
          <path d="M16 168 Q72 120 128 168 T240 168" stroke-width="10" stroke-opacity="0.74" />
          <path d="M16 200 Q72 152 128 200 T240 200" stroke-width="6" stroke-opacity="0.66" />
        </g>
      </svg>
    `
  },
  {
    id: 'orbit',
    name: 'Orbit',
    author: 'dot-field',
    svg: `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
        <circle cx="128" cy="128" r="28" fill="#ffffff" />
        <ellipse cx="128" cy="128" rx="98" ry="34" transform="rotate(-28 128 128)" fill="none" stroke="#ffffff" stroke-width="8" stroke-opacity="0.95" />
        <ellipse cx="128" cy="128" rx="98" ry="34" transform="rotate(28 128 128)" fill="none" stroke="#ebebef" stroke-width="6" stroke-opacity="0.85" />
        <circle cx="128" cy="128" r="88" fill="none" stroke="#d8d8e0" stroke-width="4" stroke-dasharray="4 10" stroke-opacity="0.8" />
        <circle cx="204" cy="86" r="9" fill="#ffffff" />
        <circle cx="54" cy="170" r="7" fill="#ebebef" />
      </svg>
    `
  }
];

export const PRESETS = Object.fromEntries(
  COMMUNITY_PRESETS.map((preset) => [preset.name, svgToDataUri(preset.svg)])
);
