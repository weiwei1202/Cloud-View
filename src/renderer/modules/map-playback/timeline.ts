import type { Observation } from '../../../shared/contracts';

const dayMilliseconds = 86_400_000;

export function dailySequence(observations: Observation[]) {
  return observations.filter(frame => frame.dailyFrame).sort((a, b) => a.timestamp.localeCompare(b.timestamp));
}

export function calendarGap(before: string, after: string) {
  return (Date.parse(after.slice(0, 10)) - Date.parse(before.slice(0, 10))) / dayMilliseconds;
}

export function nextFrame(current: number, length: number, loop: boolean): number | null {
  if (length < 2) return null;
  if (current + 1 < length) return current + 1;
  return loop ? 0 : null;
}

export function displayUtc(timestamp: string) {
  return `${timestamp.slice(0, 10)} ${timestamp.slice(11, 16)} UTC`;
}
