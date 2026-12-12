const paths = {
  bath: 'M3 13h18v2a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5zM5 13V6a3 3 0 0 1 6 0M9 7h4M7 20v2M17 20v2',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3m0 3h.01',
  external: 'M6 18 18 6M6 6h12v12',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  key: 'M9 10a6.5 6.5 0 1 1 5 5L8 21H3v-5l6-6M16 8h.1',
  close: 'M6 6l12 12M6 18 18 6',
  pin: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  layers: 'm2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  down: 'm6 9 6 6 6-6',
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
  sort: 'M7 3v18M3 7l4-4 4 4M17 21V3m-4 14 4 4 4-4',
  tag: 'M3 3h9l10 10-9 9L3 12zM8 7.5v1',
  size: 'M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6M8 16l8-8M8 12v4h4m0-8h4v4',
  bed: 'M3 18V7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v11M3 12h18M2 20v-6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v6M2 17h20M6 12V9h5v3m2 0V9h5v3',
  download: 'M12 3v12m-5-5 5 5 5-5M3 15v5h18v-5',
  fit: 'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  plus: 'M4 12h16M12 4v16',
  minus: 'M4 12h16',
};
export function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', paths[name]);
  svg.append(path);
  return svg;
}
document.querySelectorAll('[data-icon]').forEach(node => node.replaceWith(icon(node.dataset.icon)));
