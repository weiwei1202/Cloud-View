import { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import 'ol/ol.css';
import './styles.css';
import { descriptions, labels, variables } from '../shared/contracts';
import type { Calibration, Library, Region, Variable } from '../shared/contracts';
import { FourPanel } from './modules/four-panel/FourPanel';
import { CalibrationDialog } from './modules/map/CalibrationDialog';
import { presetCalibration } from './modules/map/calibration';
import { MapView } from './modules/map/MapView';
import { Playback } from './modules/map-playback/Playback';
import { dailySequence, displayUtc } from './modules/map-playback/timeline';

function LayerOptions({ value, onChange, label }: {
  value: Variable; onChange: (value: Variable) => void; label: string;
}) {
  return <label className="field">{label}<select aria-label={label} value={value} onChange={event => onChange(event.target.value as Variable)}>
    {variables.map(key => <option value={key} key={key}>{labels[key]} · {descriptions[key]}</option>)}
  </select></label>;
}

function MapWorkspace({ region, calibration, onCalibrate }: {
  region: Region; calibration: Calibration | null; onCalibrate: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [variable, setVariable] = useState<Variable>('CTH');
  const [opacity, setOpacity] = useState(88);
  const [ready, setReady] = useState(false);
  const frames = useMemo(() => dailySequence(region.observations), [region]);
  const currentFrame = Math.min(index, Math.max(0, frames.length - 1));
  const frame = frames[currentFrame];

  return <div className="view-area">
    <aside className="controls">
      <div className="control-group"><span className="overline">区域工作区</span><h2>{region.name}</h2>
        <p>{frames.length} 个每日时次{region.referenceUtc && ` · 参考 ${region.referenceUtc} UTC`}</p>
        <div className={`calibration-state${calibration ? '' : ' uncalibrated'}`}>
          {calibration ? (calibration.estimated ? '图轴估算配准' : '已保存区域配准') : '待配准'}
        </div>
        <button className="bottom-space" onClick={onCalibrate}>编辑配准</button>
        {calibration?.estimated && <small>范围来自 PNG 刻度，可通过配准设置校正。</small>}
      </div>
      <div className="control-group">
        <strong>图层</strong>
        <LayerOptions value={variable} onChange={setVariable} label="当前图层" />
        <label className="field"><span className="section-label">图层不透明度 <span>{opacity}%</span></span>
          <input type="range" min="10" max="100" value={opacity} onChange={event => setOpacity(Number(event.target.value))} /></label>
      </div>
      <div className="source-note"><strong>本地数据</strong><span title={region.sourcePath}>{region.sourcePath}</span></div>
    </aside>
    <main className="map-workspace">
      <MapView frame={frame} next={frames[currentFrame + 1] ?? frames[0]} calibration={calibration} approximateBounds={region.approximateBounds}
        templateLegend={Boolean(presetCalibration(region))}
        variable={variable} opacity={opacity} onReady={setReady} />
      <Playback frames={frames} index={currentFrame} onIndex={setIndex} enabled={Boolean(calibration && frame)} ready={ready} />
    </main>
  </div>;
}

function RegionWorkspace({ region, calibration, view, onSave }: {
  region: Region; calibration: Calibration | null; view: 'figures' | 'map';
  onSave: (data: Calibration) => Promise<void>;
}) {
  const [index, setIndex] = useState(0);
  const [editRequested, setEditRequested] = useState(false);
  const selected = region.observations[Math.min(index, region.observations.length - 1)];
  const reference = variables.map(key => selected.images[key]).find(Boolean);
  return <>
    {view === 'map' ? <MapWorkspace region={region} calibration={calibration} onCalibrate={() => setEditRequested(true)} /> :
      <main className="figure-workspace">
        <div className="figure-heading"><div><span className="overline">原图工作区</span><h2>{region.name}</h2></div>
          <label className="inline-field">观测时次<select aria-label="观测时次" value={index} onChange={event => setIndex(Number(event.target.value))}>
            {region.observations.map((frame, i) => <option key={frame.timestamp} value={i}>{displayUtc(frame.timestamp)}</option>)}
          </select></label>
        </div>
        <FourPanel observation={selected} />
      </main>}
    {editRequested && view === 'map' && <CalibrationDialog id={reference} current={calibration}
      onClose={() => setEditRequested(false)} onSave={onSave} />}
  </>;
}

function App() {
  const [library, setLibrary] = useState<Library>();
  const [activeId, setActiveId] = useState('');
  const [view, setView] = useState<'figures' | 'map'>('figures');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const region = library?.regions.find(item => item.id === activeId) ?? library?.regions[0];
  const calibration = useMemo(() => region ? library?.calibrations[region.id] ?? presetCalibration(region) : null, [library, region]);

  useEffect(() => {
    void window.cloudView.library().then(setLibrary, problem => setError(problem.message));
  }, []);

  async function openLocal() {
    setBusy(true);
    setError('');
    try {
      const result = await window.cloudView.openFolder();
      if (!result) return;
      const ids = new Set(library?.regions.map(item => item.id));
      const newest = result.regions.find(item => !ids.has(item.id));
      setLibrary(result);
      if (newest) setActiveId(newest.id);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message.replace(/^.*?Error: /, '') : '无法读取本地目录');
    } finally { setBusy(false); }
  }

  async function saveCalibration(data: Calibration) {
    if (!region) return;
    await window.cloudView.saveCalibration(region.id, data);
    setLibrary(previous => previous && ({ ...previous, calibrations: { ...previous.calibrations, [region.id]: data } }));
  }

  return <div className="application">
    <header className="app-header">
      <div className="product"><div className="product-mark" aria-hidden="true"><b /><b /><b /></div><h1>Cloud View</h1></div>
      <nav aria-label="工作区"><button aria-pressed={view === 'figures'} onClick={() => setView('figures')}>四联图</button>
        <button aria-pressed={view === 'map'} onClick={() => setView('map')}>地图</button></nav>
      <div className="header-actions">
        {library?.regions.length ? <label>区域 <select aria-label="区域" value={region?.id} onChange={event => setActiveId(event.target.value)}>
          {library.regions.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label> : null}
        <button className="primary" disabled={busy} onClick={() => void openLocal()}>{busy ? '正在读取…' : '打开本地数据'}</button>
      </div>
    </header>
    {(error || library?.warnings.length) ? <div className="banner" role="status">{error || library?.warnings.join(' · ')}</div> : null}
    {region ? <RegionWorkspace key={region.id} region={region} calibration={calibration} view={view} onSave={saveCalibration} /> :
      <div className="start-empty"><strong>{library ? '选择本地云图文件夹' : '正在读取资源索引…'}</strong>
        {library && <p>可以打开包含 catalog.json 的目录，或按变量和 UTC 时次命名的 PNG 目录。</p>}</div>}
  </div>;
}

createRoot(document.getElementById('root')!).render(<App />);
