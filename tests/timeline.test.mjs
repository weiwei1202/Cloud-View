import assert from 'node:assert/strict';
import test from 'node:test';
import { calendarGap, dailySequence, nextFrame } from '../src/renderer/modules/map-playback/timeline.ts';

test('plays selected observations in time order and reports the UTC date gap', () => {
  const first = { timestamp: '2021-04-30T04:10:00Z', dailyFrame: true, images: {} };
  const second = { timestamp: '2021-07-01T04:00:00Z', dailyFrame: true, images: {} };
  const extra = { timestamp: '2021-04-30T06:00:00Z', dailyFrame: false, images: {} };
  assert.deepEqual(dailySequence([second, extra, first]), [first, second]);
  assert.equal(calendarGap(first.timestamp, second.timestamp), 62);
  assert.equal(calendarGap('2024-02-28T23:50:00Z', '2024-03-01T00:00:00Z'), 2);
});

test('stops at the last frame, or loops to the first when enabled', () => {
  assert.equal(nextFrame(1, 2, false), null);
  assert.equal(nextFrame(1, 2, true), 0);
  assert.equal(nextFrame(0, 1, true), null);
});
