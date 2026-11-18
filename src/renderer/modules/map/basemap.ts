import GeoJSON from 'ol/format/GeoJSON.js';
import VectorLayer from 'ol/layer/Vector.js';
import VectorSource from 'ol/source/Vector.js';
import { Circle, Fill, Stroke, Style, Text } from 'ol/style.js';

async function getSources() {
  const data = await window.cloudView.basemap();
  const geojson = await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  const features = new GeoJSON().readFeatures(geojson, { dataProjection: 'EPSG:4326', featureProjection: 'EPSG:4326' });
  const select = (kinds: string[]) => new VectorSource({ features: features.filter(feature => kinds.includes(feature.get('kind'))) });
  return { land: select(['land']), coast: select(['coast']), detail: select(['lake', 'river', 'boundary']), city: select(['city']) };
}

let cached: ReturnType<typeof getSources> | undefined;

export function offlineBasemap() {
  const terrain = new VectorLayer({ className: 'cloud-land',
    style: new Style({ fill: new Fill({ color: '#ede9db' }) }) });
  const lakes = new VectorLayer({ className: 'cloud-lakes',
    style: feature => feature.get('kind') === 'lake' ? lakeFill : undefined });
  const coastline = new VectorLayer({ className: 'cloud-coastline',
    style: new Style({ stroke: new Stroke({ color: '#456572', width: 1 }) }) });
  const details = new VectorLayer({ className: 'cloud-geography', minZoom: 3,
    style: feature => detailStyle.get(feature.get('kind')) });
  const cities = new VectorLayer({ className: 'cloud-cities', minZoom: 3.4, declutter: true,
    style: feature => cityStyle(feature.get('name'), feature.get('capital')) });

  return {
    underlay: [terrain, lakes], overlay: [coastline, details, cities],
    async load() {
      cached ??= getSources().catch(error => { cached = undefined; throw error; });
      const source = await cached;
      terrain.setSource(source.land);
      lakes.setSource(source.detail);
      coastline.setSource(source.coast);
      details.setSource(source.detail);
      cities.setSource(source.city);
    },
  };
}

const lakeFill = new Style({ fill: new Fill({ color: '#d9e9ec' }) });
const detailStyle = new Map([
  ['boundary', new Style({ stroke: new Stroke({ color: '#536366bf', width: 1, lineDash: [4, 3] }) })],
  ['river', new Style({ stroke: new Stroke({ color: '#3d8096aa', width: 0.9 }) })],
  ['lake', new Style({ stroke: new Stroke({ color: '#477b8a9e', width: 0.8 }) })],
]);
const cityStyles = new Map<string, Style>();
function cityStyle(name: string, capital: boolean) {
  const id = `${capital}:${name}`;
  const cached = cityStyles.get(id);
  if (cached) return cached;
  const ink = '#263d48';
  const style = new Style({
    image: new Circle({ radius: capital ? 3 : 2.2,
      fill: new Fill({ color: ink }), stroke: new Stroke({ color: '#fff', width: 1.1 }) }),
    text: new Text({ text: name, offsetY: -10, font: `${capital ? '600 ' : ''}11px Segoe UI, sans-serif`,
      fill: new Fill({ color: ink }), stroke: new Stroke({ color: '#fffffff0', width: 2.6 }) }),
  });
  cityStyles.set(id, style);
  return style;
}
