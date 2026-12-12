if (!window.L) await import('./vendor/leaflet.js');

const credit = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>';
const bounds = L.latLngBounds([
  [-34.88593094, -58.88671875],
  [-34.30714386, -58.0078125],
]);
const demoLayer = L.imageOverlay('buenos-aires.webp', bounds, {
  attribution:
    '<a href="https://openfreemap.org/">OpenFreeMap</a> · <a href="https://openmaptiles.org/">© OpenMapTiles</a> · ' +
    credit,
});
const liveLayer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: credit,
  updateWhenIdle: true,
  referrerPolicy: 'strict-origin-when-cross-origin',
});
const map = L.map('map', {
  zoomControl: false,
  zoomSnap: 0.05,
  minZoom: 3,
  maxZoom: 18,
  maxBoundsViscosity: 1,
});
map.attributionControl.setPrefix(false);
const pins = L.layerGroup().addTo(map);
const popup = L.popup({ minWidth: 246, maxWidth: 246, autoPanPaddingTopLeft: [14, 78], autoPanPaddingBottomRight: [60, 96] });
let items = [],
  center,
  selected,
  demo;
let markers = new Map();

function fit() {
  map.closePopup();
  if (demo) {
    // Keep the whole viewport on the local map, even after rotating the device.
    map.setMinZoom(3);
    map.setMinZoom(map.getBoundsZoom(bounds, true));
  }
  const points = items.map(i => i.point);
  if (!points.length) return map.setView(center, 13);
  const mobile = map.getSize().x < 600;
  const toolbar = document.querySelector('.toolbar');
  const top = toolbar.offsetTop + toolbar.offsetHeight + 32;
  map.fitBounds(points, {
    paddingTopLeft: [mobile ? 42 : 85, top],
    paddingBottomRight: [mobile ? 64 : 125, 104],
    maxZoom: 15,
    animate: false,
  });
}

function draw() {
  pins.clearLayers();
  markers.clear();
  const labels = [];
  for (const item of items) {
    const { row, point, text, tone, activate } = item;
    // Keep the true location. Replace labels that collide with smaller dots.
    const pos = map.latLngToLayerPoint(point);
    const width = Math.max(54, text.length * 8 + 16);
    const box = L.bounds(pos.subtract([width / 2 + 3, 17]), pos.add([width / 2 + 3, 17]));
    const small = labels.some(b => b.intersects(box));
    if (!small) labels.push(box);
    const icon = L.divIcon({
      className: 'pin ' + tone + (small ? ' small' : ''),
      html: text,
      iconSize: small ? [14, 14] : [width, 30],
    });
    const marker = L.marker(point, {
      icon,
      zIndexOffset: small ? 0 : 1500,
      riseOnHover: true,
      riseOffset: 3000,
    })
      .on('click', activate)
      .addTo(pins);
    marker.getElement().setAttribute('aria-label', text + ' · ' + row.address);
    marker.getElement().classList.toggle('selected', selected === row);
    markers.set(row, marker);
  }
}

export function showMap(data, city, isDemo, reset) {
  items = data
    .filter(i => i.row.latitude !== null)
    .map(i => ({ ...i, point: [i.row.latitude, i.row.longitude] }));
  if (!center) map.invalidateSize({ pan: false });
  center = city.center;
  map.closePopup();
  const switching = demo !== isDemo;
  if (switching) {
    demo = isDemo;
    map.removeLayer(demo ? liveLayer : demoLayer);
    map.setMaxBounds(demo ? bounds : null);
    if (!demo) map.setMinZoom(3);
    map.setMaxZoom(demo ? 16 : 18);
  }
  if (reset) fit();
  // Position the map before connecting the live layer to avoid fetching the previous view.
  if (switching) (demo ? demoLayer : liveLayer).addTo(map);
  draw();
}

export function showProperty(row, content) {
  map.closePopup();
  selected = row;
  const marker = markers.get(row);
  if (!marker || map.getSize().y < 425 || map.getSize().x < 365) {
    document.getElementById('unmappedBody').replaceChildren(content);
    document.getElementById('unmapped').showModal();
    return;
  }
  marker.getElement().classList.add('selected');
  popup.setLatLng(marker.getLatLng()).setContent(content).openOn(map);
}

// Two-finger scroll moves the map. Keep Leaflet's native pinch and modified-wheel zoom.
map.getContainer().addEventListener('wheel', event => {
  if (event.ctrlKey || event.metaKey) return;
  event.preventDefault();
  event.stopPropagation();
  const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? map.getSize().y : 1;
  map.panBy([event.deltaX * unit, event.deltaY * unit], { animate: false });
}, { capture: true, passive: false });

map.on('popupclose', () => {
  markers.get(selected)?.getElement().classList.remove('selected');
  selected = null;
  document.querySelector('.record.selected')?.classList.remove('selected');
});
map.whenReady(() => map.on('zoomend', draw));
map.on('resize', fit);
document.querySelector('#fit').onclick = fit;
document.querySelector('#plus').onclick = () => map.zoomIn();
document.querySelector('#minus').onclick = () => map.zoomOut();
