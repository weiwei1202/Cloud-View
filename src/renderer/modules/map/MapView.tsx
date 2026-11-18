import { useEffect, useRef, useState } from 'react';
import OlMap from 'ol/Map.js';
import View from 'ol/View.js';
import { defaults as defaultControls } from 'ol/control/defaults.js';
import ImageLayer from 'ol/layer/Image.js';
import Graticule from 'ol/layer/Graticule.js';
import { transformExtent } from 'ol/proj.js';
import ImageStatic from 'ol/source/ImageStatic.js';
import { Stroke } from 'ol/style.js';
import type { Calibration, Extent, Observation, Variable } from '../../../shared/contracts';
import { labels } from '../../../shared/contracts';
import { readRaster } from '../resource-import/images';
import { offlineBasemap } from './basemap';

type LayerStatus = { detail?: string; legendUrl?: string };

export function MapView({ frame, next, calibration, approximateBounds, templateLegend, variable, opacity, onReady }: {
  frame: Observation | undefined; next: Observation | undefined; calibration: Calibration | null;
  approximateBounds: Extent | null; templateLegend: boolean; variable: Variable; opacity: number;
  onReady: (ready: boolean) => void;
}) {
  const target = useRef<HTMLDivElement>(null);
  const map = useRef<OlMap | null>(null);
  const raster = useRef<ImageLayer<ImageStatic> | null>(null);
  const [status, setStatus] = useState<LayerStatus>();
  const [position, setPosition] = useState('');
  const [loading, setLoading] = useState(false);
  const [mapDetails, setMapDetails] = useState<'pending' | 'ready' | 'error'>('pending');
  const id = frame?.images[variable];
  const nextId = next?.images[variable];

  useEffect(() => {
    const basemap = offlineBasemap();
    const grid = new Graticule({ showLabels: true, wrapX: false,
      strokeStyle: new Stroke({ color: '#64809370', width: 1, lineDash: [4, 5] }) });
    const image = new ImageLayer<ImageStatic>({ className: 'cloud-raster' });
    raster.current = image;
    const view = new View({ projection: 'EPSG:4326', center: [132, -20], zoom: 4, enableRotation: false });
    const instance = new OlMap({ target: target.current!, view, layers: [...basemap.underlay, image, grid, ...basemap.overlay],
      controls: defaultControls({ zoomOptions: { duration: 0, zoomInTipLabel: '放大地图', zoomOutTipLabel: '缩小地图' } }) });
    map.current = instance;
    const reportView = () => {
      const [lon, lat] = view.getCenter() ?? [0, 0];
      setPosition(`${lon.toFixed(2)}°, ${lat.toFixed(2)}° · ${view.getZoom()?.toFixed(1)}×`);
    };
    instance.on('moveend', reportView);
    view.on('change:resolution', reportView);
    reportView();
    let active = true;
    void basemap.load().then(() => { if (active) setMapDetails('ready'); }, () => { if (active) setMapDetails('error'); });
    return () => { active = false; instance.dispose(); map.current = null; raster.current = null; };
  }, []);

  useEffect(() => {
    const area = calibration ? transformExtent(calibration.bounds, calibration.crs, 'EPSG:4326') : approximateBounds;
    if (area) map.current?.getView().fit(area, { padding: [35, 40, 38, 40] });
  }, [calibration, approximateBounds]);

  useEffect(() => { raster.current?.setOpacity(opacity / 100); }, [opacity]);

  useEffect(() => {
    const layer = raster.current;
    if (!layer) return;
    layer.setSource(null);
    setStatus(undefined);
    setLoading(false);
    onReady(false);
    if (!calibration || !frame) return;
    if (!id) {
      setStatus({ detail: '该时次缺图' });
      onReady(true);
      return;
    }
    let current = true;
    setLoading(true);
    void readRaster(id, calibration, templateLegend).then(picture => {
      if (!current) return;
      const source = new ImageStatic({ url: picture.url, imageExtent: calibration.bounds,
        projection: calibration.crs, interpolate: variable !== 'cloud_mask' });
      source.once('imageloadend', () => {
        if (!current) return;
        setStatus({ legendUrl: picture.legendUrl });
        setLoading(false);
        onReady(true);
      });
      source.once('imageloaderror', () => {
        if (!current) return;
        setStatus({ detail: '地图图层读取失败' });
        setLoading(false);
        onReady(true);
      });
      layer.setSource(source);
      source.getImage(calibration.bounds, 1, 1, source.getProjection()!)?.load();
      map.current?.renderSync();
    }, error => {
      if (!current) return;
      setStatus({ detail: error instanceof Error ? error.message : '无法加载 PNG' });
      setLoading(false);
      onReady(true);
    });
    return () => { current = false; };
  }, [frame, calibration, templateLegend, id, variable, onReady]);

  useEffect(() => {
    if (calibration && nextId) void readRaster(nextId, calibration, templateLegend).catch(() => {});
  }, [calibration, nextId, templateLegend]);

  return <section className="map-shell" data-testid="map-shell">
    <div className="map" ref={target} aria-label="云观测地图" />
    {!calibration && <div className="map-notice">请先为这个区域设置绘图区和坐标范围。</div>}
    {loading && <div className="map-notice">正在读取该时次的图层…</div>}
    {!loading && status?.detail && <div className="map-notice" role="status">{labels[variable]} · {status.detail}</div>}
    {!loading && status && !status.detail && <div className="map-legend" aria-label="当前图层">
      <strong>{labels[variable]}</strong>{status.legendUrl && <img alt={`${labels[variable]} 原图色标`} src={status.legendUrl} />}
    </div>}
    <div className="map-position" data-testid="map-position">{position}</div>
    {mapDetails !== 'pending' && <div className="map-credit" data-basemap={mapDetails}>
      {mapDetails === 'ready' ? 'Natural Earth · 1:10m' : '离线底图加载失败'}
    </div>}
  </section>;
}
