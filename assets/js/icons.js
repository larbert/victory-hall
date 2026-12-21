/* 内联线性图标：统一 24×24 viewBox，自动继承 currentColor，无外部请求。 */

const P = {
  share: '<path d="M12 15V3"/><path d="m7.5 7.5 4.5-4.5 4.5 4.5"/><path d="M5 12v6.5A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V12"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.1.1l2.2-2.2a5 5 0 0 0-7.1-7.1L11 5"/><path d="M14 11a5 5 0 0 0-7.1-.1l-2.2 2.2a5 5 0 0 0 7.1 7.1l1.2-1.2"/>',
  download: '<path d="M12 3v12"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  'arrow-right': '<path d="M4 12h16"/><path d="m14 6 6 6-6 6"/>',
  'arrow-up-right': '<path d="M7 17 17 7"/><path d="M8 7h9v9"/>',
  'arrow-down': '<path d="M12 4v16"/><path d="m6 14 6 6 6-6"/>',
  lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="1.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15.5" r="1.2" fill="currentColor" stroke="none"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M4 20h4l10.3-10.3a2.1 2.1 0 0 0 0-3L17 5.4a2.1 2.1 0 0 0-3 0L4 15.5V20Z"/><path d="m13 6.5 4.5 4.5"/>',
  trash: '<path d="M4 7h16"/><path d="M9 7V4.5h6V7"/><path d="m6.5 7 .8 12a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4l.8-12"/><path d="M10 11v5.5M14 11v5.5"/>',
  star: '<path d="m12 3 2.75 5.75 6.25.88-4.58 4.42 1.13 6.25L12 17.28 6.45 20.3l1.13-6.25L3 9.63l6.25-.88L12 3Z" fill="currentColor" stroke="none"/>',
  'star-line': '<path d="m12 3 2.75 5.75 6.25.88-4.58 4.42 1.13 6.25L12 17.28 6.45 20.3l1.13-6.25L3 9.63l6.25-.88L12 3Z"/>',
  trophy: '<path d="M7.5 4h9v5.2a4.5 4.5 0 0 1-9 0V4Z"/><path d="M7.5 5.5H4v1.8A3.2 3.2 0 0 0 7.2 10.5"/><path d="M16.5 5.5H20v1.8a3.2 3.2 0 0 1-3.2 3.2"/><path d="M12 13.7V18"/><path d="M8 21h8"/><path d="M8.5 18h7"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="2.5"/><circle cx="8.5" cy="8.5" r="1" fill="currentColor" stroke="none"/><circle cx="15.5" cy="8.5" r="1" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="8.5" cy="15.5" r="1" fill="currentColor" stroke="none"/><circle cx="15.5" cy="15.5" r="1" fill="currentColor" stroke="none"/>',
  mahjong: '<rect x="5" y="3" width="14" height="18" rx="2.4"/><circle cx="12" cy="8.4" r="2"/><circle cx="9.2" cy="15.2" r="1.35" fill="currentColor" stroke="none"/><circle cx="14.8" cy="15.2" r="1.35" fill="currentColor" stroke="none"/>',
  spade: '<path d="M12 2.8C8.2 6.6 4 9.5 4 13.3 4 15.9 5.9 17.7 8.2 17.7c1.4 0 2.8-.6 3.8-1.6-.2 2.1-1.1 3.4-2.8 4.8h5.6c-1.7-1.4-2.6-2.7-2.8-4.8 1 1 2.4 1.6 3.8 1.6 2.3 0 4.2-1.8 4.2-4.4 0-3.8-4.2-6.7-8-10.5Z" fill="currentColor" stroke="none"/>',
  gamepad: '<path d="M7.2 7.5h9.6A4.7 4.7 0 0 1 21.4 13l-.7 3.1a2.35 2.35 0 0 1-4.2 1.1L15 15H9l-1.5 2.2a2.35 2.35 0 0 1-4.2-1.1L2.6 13a4.7 4.7 0 0 1 4.6-5.5Z"/><path d="M8.2 10v3.6M6.4 11.8H10"/><circle cx="15.2" cy="10.9" r=".9" fill="currentColor" stroke="none"/><circle cx="17.3" cy="12.9" r=".9" fill="currentColor" stroke="none"/>',
  sparkle: '<path d="M12 3c.5 5 2.3 7.1 7.5 7.8-5.2.7-7 2.8-7.5 7.8-.5-5-2.3-7.1-7.5-7.8C9.7 10.1 11.5 8 12 3Z"/><path d="M19 16.5c.2 1.6.8 2.3 2.5 2.5-1.7.2-2.3.9-2.5 2.5-.2-1.6-.8-2.3-2.5-2.5 1.7-.2 2.3-.9 2.5-2.5Z" fill="currentColor" stroke="none"/>',
  flame: '<path d="M12 2.8c.8 3.1-.7 4.9-2.2 6.5C8.2 11 6.5 12.8 6.5 15.6A5.5 5.5 0 0 0 12 21.1a5.5 5.5 0 0 0 5.5-5.5c0-1.8-.8-3.3-1.9-4.5-.3 1.4-.9 2.3-1.8 3 .2-4.2-.5-8.2-1.8-11.3Z"/><path d="M12 21.1a3 3 0 0 0 3-3c0-1.4-.9-2.4-3-4.2-2.1 1.8-3 2.8-3 4.2a3 3 0 0 0 3 3Z"/>',
  crown: '<path d="m3.5 8 4.3 4L12 4.5 16.2 12l4.3-4-2 10.5H5.5L3.5 8Z"/><path d="M6 21h12"/>',
  users: '<circle cx="9" cy="8" r="3.2"/><path d="M2.8 20a6.2 6.2 0 0 1 12.4 0"/><path d="M16 5.2a3 3 0 0 1 0 5.8"/><path d="M17.5 14.1a6 6 0 0 1 3.7 5.9"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.2V12l3.3 2"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M7.5 3v4M16.5 3v4M3.5 10h17"/>',
  copy: '<rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2"/><path d="M15.5 8.5v-3a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3"/>',
  external: '<path d="M14 4h6v6"/><path d="M20 4 10 14"/><path d="M18 13.5V19a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 19V8a1.5 1.5 0 0 1 1.5-1.5H10"/>',
  refresh: '<path d="M20 7v5h-5"/><path d="M18.2 16a8 8 0 1 1 1.2-8l.6 4"/>',
  upload: '<path d="M12 16V4"/><path d="m7.5 8.5 4.5-4.5 4.5 4.5"/><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
  check: '<path d="m4.5 12.5 5 5 10-11"/>',
  'check-circle': '<circle cx="12" cy="12" r="9"/><path d="m8 12.3 2.8 2.8 5.2-6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5"/><circle cx="12" cy="7.6" r="1" fill="currentColor" stroke="none"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',
  save: '<path d="M5 3.5h11l3 3V19a1.5 1.5 0 0 1-1.5 1.5h-12A1.5 1.5 0 0 1 4 19V5A1.5 1.5 0 0 1 5 3.5Z"/><path d="M8 3.5v6h7v-6M8 20.5V14h8v6.5"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="m4 17 5-5 4 4 2.5-2.5L20 18"/>',
  shield: '<path d="M12 3 4.5 6v5.5c0 4.4 3 7.7 7.5 9.5 4.5-1.8 7.5-5.1 7.5-9.5V6L12 3Z"/><path d="m8.8 12 2.2 2.2 4.2-4.6"/>',
  github: '<path d="M9 19c-4.3 1.4-4.3-2.2-6-2.6m12 5.1v-3.2c0-.9.1-1.3-.4-1.8 3-.3 5.9-1.5 5.9-6.7a5.2 5.2 0 0 0-1.4-3.6 4.8 4.8 0 0 0-.1-3.6s-1.2-.4-3.8 1.4a13 13 0 0 0-6.8 0C6.1 2.2 4.9 2.6 4.9 2.6a4.8 4.8 0 0 0-.1 3.6A5.2 5.2 0 0 0 3.4 9.9c0 5.2 2.9 6.4 5.9 6.7-.4.4-.4.8-.4 1.4V22"/>',
  'chevron-down': '<path d="m6 9 6 6 6-6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m16.2 16.2 4.3 4.3"/>',
  bookmark: '<path d="M6 3.5h12v17l-6-4-6 4v-17Z"/>',
  eyeOff: '<path d="M3 3l18 18"/><path d="M10.6 6c.5-.1.9-.1 1.4-.1 6 0 9.5 6.1 9.5 6.1a16.8 16.8 0 0 1-2.7 3.5M6.4 7.4A16.5 16.5 0 0 0 2.5 12S6 18.1 12 18.1c1.4 0 2.7-.3 3.9-.8"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
};

export function icon(name, className = '') {
  const inner = P[name] ?? P.sparkle;
  return `<svg class="icon${className ? ` ${className}` : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${inner}</svg>`;
}

export function categoryIcon(category) {
  return { mahjong: 'mahjong', poker: 'spade', boardgame: 'dice', video: 'gamepad', other: 'sparkle' }[category] ?? 'sparkle';
}
