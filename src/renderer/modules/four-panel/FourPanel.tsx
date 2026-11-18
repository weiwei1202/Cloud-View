import { useState } from 'react';
import type { PointerEvent, WheelEvent } from 'react';
import { descriptions, labels, variables } from '../../../shared/contracts';
import type { Observation, Variable } from '../../../shared/contracts';
import { usePicture } from '../resource-import/images';

type Position = { zoom: number; x: number; y: number };
const full = { zoom: 1, x: 0, y: 0 };

function Panel({ variable, id, position, onPan, onZoom }: {
  variable: Variable; id?: string; position: Position;
  onPan: (dx: number, dy: number) => void; onZoom: (direction: number) => void;
}) {
  const data = usePicture(id);
  function move(event: PointerEvent<HTMLDivElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    if (position.zoom > 1 && event.currentTarget.hasPointerCapture(event.pointerId)) {
      onPan(event.movementX / bounds.width, event.movementY / bounds.height);
    }
  }
  function wheel(event: WheelEvent<HTMLDivElement>) { onZoom(Math.sign(-event.deltaY)); }
  return <article className="figure-panel">
    <header><strong>{labels[variable]}</strong><span>{descriptions[variable]}</span></header>
    <div className="figure-surface" onWheel={wheel} onPointerMove={move}
      onPointerDown={event => { if (position.zoom > 1) event.currentTarget.setPointerCapture(event.pointerId); }}>
      {data?.picture ? <img alt={`${labels[variable]} 原图`} draggable={false} src={data.picture.url}
        style={{ transform: `translate(${position.x * 100}%, ${position.y * 100}%) scale(${position.zoom})` }} /> :
        <span className="empty-media">{data?.error ?? (id ? '正在加载…' : '该时次缺图')}</span>}
    </div>
  </article>;
}

export function FourPanel({ observation }: { observation: Observation }) {
  const [position, setPosition] = useState<Position>(full);
  const zoom = (direction: number) => setPosition(previous => {
    const next = Math.max(1, Math.min(8, previous.zoom * (direction > 0 ? 1.2 : 1 / 1.2)));
    return next === 1 ? full : { ...previous, zoom: next };
  });
  const pan = (dx: number, dy: number) => setPosition(previous => {
    const limit = (previous.zoom - 1) / 2;
    return { ...previous, x: Math.max(-limit, Math.min(limit, previous.x + dx)),
      y: Math.max(-limit, Math.min(limit, previous.y + dy)) };
  });
  return <section className="four-view">
    <div className="view-toolbar"><span>同步缩放和平移</span><div className="inline-actions">
      <button onClick={() => zoom(-1)} aria-label="缩小">−</button>
      <button onClick={() => zoom(1)} aria-label="放大">+</button>
      <button onClick={() => setPosition(full)}>适应窗口</button>
    </div></div>
    <div className="figure-grid">{variables.map(variable => <Panel key={variable} variable={variable}
      id={observation.images[variable]} position={position} onPan={pan} onZoom={zoom} />)}</div>
  </section>;
}
