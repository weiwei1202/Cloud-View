import { useEffect, useState } from 'react';
import type { Observation } from '../../../shared/contracts';
import { calendarGap, displayUtc, nextFrame } from './timeline';

export function Playback({ frames, index, onIndex, enabled, ready }: {
  frames: Observation[]; index: number; onIndex: (index: number) => void; enabled: boolean; ready: boolean;
}) {
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [loop, setLoop] = useState(true);
  const frame = frames[index];
  const gap = frame && index > 0 ? calendarGap(frames[index - 1].timestamp, frame.timestamp) : 0;
  const next = nextFrame(index, frames.length, loop);

  useEffect(() => {
    if (!playing || !enabled || !ready) return;
    const timer = window.setTimeout(() => {
      if (next === null) setPlaying(false);
      else onIndex(next);
    }, 1050 / speed);
    return () => window.clearTimeout(timer);
  }, [playing, enabled, ready, next, onIndex, speed]);

  useEffect(() => { if (!enabled) setPlaying(false); }, [enabled]);

  function toggle() {
    if (!playing && next === null) onIndex(0);
    setPlaying(value => !value);
  }

  return <section className="playback" aria-label="地图播放">
    <div className="playback-heading">
      <div><span className="overline">每日观测</span><strong data-testid="playback-time">{frame ? displayUtc(frame.timestamp) : '无时次'}</strong></div>
      {gap > 1 && <span className="gap" data-testid="date-gap">距上一帧相隔 {gap} 天</span>}
      <span className="frame-count">{frame ? index + 1 : 0} / {frames.length} 帧</span>
    </div>
    <div className="timeline-controls">
      <button aria-label="上一帧" disabled={!enabled || index < 1} onClick={() => onIndex(index - 1)}>‹</button>
      <button className="primary play-button" disabled={!enabled || frames.length < 2} onClick={toggle}>{playing ? 'Ⅱ 暂停' : '▶ 播放'}</button>
      <button aria-label="下一帧" disabled={!enabled || index >= frames.length - 1} onClick={() => onIndex(index + 1)}>›</button>
      <input aria-label="播放时次" type="range" min="0" max={Math.max(0, frames.length - 1)} value={index}
        disabled={!enabled || frames.length < 2} onChange={event => onIndex(Number(event.target.value))} />
      <select aria-label="播放倍速" value={speed} onChange={event => setSpeed(Number(event.target.value))}>
        <option value="0.5">0.5×</option><option value="1">1×</option><option value="2">2×</option>
      </select>
      <label className="check-inline"><input type="checkbox" checked={loop} onChange={event => setLoop(event.target.checked)} />循环</label>
    </div>
    <div className="timeline-endpoints"><span>{frames[0]?.timestamp.slice(0, 10)}</span><span>仅播放实际观测时次</span><span>{frames.at(-1)?.timestamp.slice(0, 10)}</span></div>
  </section>;
}
