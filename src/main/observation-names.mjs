const variables = { cloud_mask: 'cloud_mask', cot: 'COT', cth: 'CTH', cer: 'CER' };

export function parsePngName(name) {
  const match = /^(cloud_mask|COT|CTH|CER)_(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})(?:UTC)?\.png$/i.exec(name);
  if (!match) throw new Error('PNG 名称未注明变量和时次');
  const [, field, year, month, day, hour, minute] = match;
  const date = `${year}-${month}-${day}`;
  const midnight = new Date(`${date}T00:00:00Z`);
  if (!Number.isFinite(midnight.getTime()) || midnight.toISOString().slice(0, 10) !== date || +hour > 23 || +minute > 59) {
    throw new Error('PNG 名称包含无效时次');
  }
  return { variable: variables[field.toLowerCase()], date, minutes: Number(hour) * 60 + Number(minute) };
}

export function selectDailyFrames(frames) {
  const byDate = new Map();
  for (const frame of frames) {
    const day = byDate.get(frame.date) ?? [];
    day.push(frame);
    byDate.set(frame.date, day);
  }
  const days = [...byDate.values()].sort((a, b) => a[0].date.localeCompare(b[0].date));
  for (const day of days) day.sort((a, b) => a.minutes - b.minutes);
  const times = frames.map(frame => frame.minutes).sort((a, b) => a - b);
  const median = (times[Math.floor((times.length - 1) / 2)] + times[Math.floor(times.length / 2)]) / 2;

  let referenceMinutes = 0;
  let bestScore = Infinity;
  for (let minute = 0; minute < 24 * 60; minute++) {
    const score = days.reduce((total, day) => total + Math.min(...day.map(frame => Math.abs(frame.minutes - minute))), 0);
    if (score < bestScore || (score === bestScore && Math.abs(minute - median) < Math.abs(referenceMinutes - median))) {
      referenceMinutes = minute;
      bestScore = score;
    }
  }
  return { referenceMinutes, frames: days.map(day => day.reduce((nearest, frame) =>
    Math.abs(frame.minutes - referenceMinutes) < Math.abs(nearest.minutes - referenceMinutes) ? frame : nearest)) };
}
