import { useRef, useState } from 'react';
import type { FormEvent, PointerEvent } from 'react';
import type { Calibration, Crop, Extent } from '../../../shared/contracts';
import { usePicture } from '../resource-import/images';

const areaNames = ['西边界', '南边界', '东边界', '北边界'] as const;
const cropNames = { x: '左边距', y: '上边距', width: '宽度', height: '高度' };

export function CalibrationDialog({ id, current, onClose, onSave }: {
  id?: string; current: Calibration | null; onClose: () => void; onSave: (data: Calibration) => Promise<void>;
}) {
  const pic = usePicture(id);
  const image = pic?.picture?.image;
  const imageWidth = image?.naturalWidth ?? 0;
  const imageHeight = image?.naturalHeight ?? 0;
  const [selection, setSelection] = useState<Crop | null>(current?.crop ?? null);
  const crop = selection ?? { x: 0, y: 0, width: imageWidth, height: imageHeight };
  const [bounds, setBounds] = useState(current?.bounds.map(value => String(Number(value.toFixed(6)))) ?? ['', '', '', '']);
  const [crs, setCrs] = useState<Calibration['crs']>(current?.crs ?? 'EPSG:4326');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const anchor = useRef<{ x: number; y: number } | null>(null);

  function point(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const within = (value: number) => Math.max(0, Math.min(1, value));
    return { x: Math.round(within((event.clientX - rect.left) / rect.width) * imageWidth),
      y: Math.round(within((event.clientY - rect.top) / rect.height) * imageHeight) };
  }

  function select(event: PointerEvent<HTMLDivElement>) {
    if (!anchor.current) return;
    const start = anchor.current;
    const end = point(event);
    setSelection({ x: Math.min(start.x, end.x), y: Math.min(start.y, end.y),
      width: Math.abs(end.x - start.x), height: Math.abs(end.y - start.y) });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!image || !crop.width || !crop.height || bounds.some(value => !value.trim())) {
      setError('请选择绘图区并填写四个坐标边界。');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave({ crop, imageWidth, imageHeight, bounds: bounds.map(Number) as Extent, crs, estimated: false });
      onClose();
    } catch {
      setError('请检查边界顺序、坐标单位和绘图区像素范围。');
      setSaving(false);
    }
  }

  return <div className="dialog-backdrop">
    <form className="calibration-dialog" onSubmit={submit} role="dialog" aria-modal="true" aria-labelledby="calibration-title">
      <header><div><span className="overline">区域设置</span><h2 id="calibration-title">地图配准</h2></div>
        <button type="button" onClick={onClose} aria-label="关闭配准">×</button></header>
      <p>拖动框出绘图区，或输入像素范围。填写该矩形的坐标边界，后续同尺寸、同模板的 PNG 共用此设置。</p>
      <div className="calibration-columns">
        <div className="crop-viewport">
          {pic?.picture && image ? <div className="crop-surface"
            onPointerDown={event => { anchor.current = point(event); event.currentTarget.setPointerCapture(event.pointerId); }}
            onPointerMove={select} onPointerUp={event => { select(event); anchor.current = null; }}
            onPointerCancel={() => { anchor.current = null; }}>
            <img alt="配准用 PNG" draggable={false} src={pic.picture.url} />
            <div className="crop-outline" style={{ left: `${crop.x / imageWidth * 100}%`, top: `${crop.y / imageHeight * 100}%`,
              width: `${crop.width / imageWidth * 100}%`, height: `${crop.height / imageHeight * 100}%` }} />
          </div> : <span>{pic?.error ?? (id ? '正在加载…' : '区域暂无可读图片')}</span>}
        </div>
        <div className="calibration-fields">
          <label>坐标系<select value={crs} onChange={event => setCrs(event.target.value as Calibration['crs'])}>
            <option value="EPSG:4326">EPSG:4326 · 经纬度（°）</option><option value="EPSG:3857">EPSG:3857 · 米</option>
          </select></label>
          <div className="field-grid">{areaNames.map((name, i) => <label key={name}>{name}<input aria-label={name}
            type="number" step="any" required value={bounds[i]} onChange={event => setBounds(previous => previous.map((value, index) =>
              index === i ? event.target.value : value))} /></label>)}</div>
          <div className="field-grid">{(Object.keys(cropNames) as Array<keyof Crop>).map(key => <label key={key}>{cropNames[key]} px
            <input type="number" min={key === 'width' || key === 'height' ? 1 : 0} step="1" required value={crop[key]}
              onChange={event => setSelection({ ...crop, [key]: Number(event.target.value) })} /></label>)}</div>
          {error && <span className="error-text" role="alert">{error}</span>}
        </div>
      </div>
      <footer><button type="button" onClick={onClose}>取消</button><button className="primary" disabled={!image || saving}>保存配准</button></footer>
    </form>
  </div>;
}
