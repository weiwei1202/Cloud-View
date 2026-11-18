import type { Calibration, Crop, Extent, Region } from '../../../shared/contracts';

type Tick = readonly [pixel: number, degrees: number];
type Template = { width: number; height: number; longitudes: Tick[]; latitudes: Tick[]; crop: Crop; area: Extent };

// Plot bounds from the labelled axes. Each template was checked against all four
// variables in one observation from each of the four available months.
const templates: Record<string, Template> = {
  xiao2021: { width: 1237, height: 1018,
    longitudes: [[391.5, 120], [601.5, 130], [811.5, 140], [1021.5, 150]],
    latitudes: [[180.5, -15], [389.5, -25], [599.5, -35]],
    crop: { x: 184, y: 77, width: 1045, height: 731 }, area: [110, -45, 160, -10] },
  wen2018: { width: 975, height: 1161,
    longitudes: [[286.5, 110], [480.5, 120], [675.5, 130], [870.5, 140]],
    latitudes: [[270.5, 35], [465.5, 25], [659.5, 15], [854.5, 5]],
    crop: { x: 190, y: 77, width: 777, height: 874 }, area: [105, 0, 145, 45] },
};

function fitAxis(ticks: Tick[]) {
  const meanPixel = ticks.reduce((sum, [pixel]) => sum + pixel, 0) / ticks.length;
  const meanDegrees = ticks.reduce((sum, [, degrees]) => sum + degrees, 0) / ticks.length;
  const denominator = ticks.reduce((sum, [pixel]) => sum + (pixel - meanPixel) ** 2, 0);
  const numerator = ticks.reduce((sum, [pixel, degrees]) => sum + (pixel - meanPixel) * (degrees - meanDegrees), 0);
  return (pixel: number) => meanDegrees + (pixel - meanPixel) * (numerator / denominator);
}

export function coordinatesOfCrop(crop: Crop, longitudes: Tick[], latitudes: Tick[]): Extent {
  const lon = fitAxis(longitudes);
  const lat = fitAxis(latitudes);
  return [lon(crop.x), lat(crop.y + crop.height), lon(crop.x + crop.width), lat(crop.y)];
}

export function presetCalibration(region: Region): Calibration | null {
  if (!region.templateId || !Object.hasOwn(templates, region.templateId)) return null;
  const template = templates[region.templateId];
  if (!template.area.every((value, i) => value === region.approximateBounds?.[i])) return null;
  return { crop: template.crop, imageWidth: template.width, imageHeight: template.height,
    bounds: coordinatesOfCrop(template.crop, template.longitudes, template.latitudes), crs: 'EPSG:4326', estimated: true };
}
