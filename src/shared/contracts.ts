export const variables = ['cloud_mask', 'COT', 'CTH', 'CER'] as const;
export type Variable = typeof variables[number];
export const labels: Record<Variable, string> = {
  cloud_mask: 'Cloud Mask', COT: 'COT', CTH: 'CTH', CER: 'CER',
};
export const descriptions: Record<Variable, string> = {
  cloud_mask: '云掩膜', COT: '云光学厚度', CTH: '云顶高度 · km', CER: '云粒子有效半径 · μm',
};

export type Extent = [number, number, number, number];
export type Crop = { x: number; y: number; width: number; height: number };
export type Calibration = {
  crop: Crop;
  imageWidth: number;
  imageHeight: number;
  bounds: Extent;
  crs: 'EPSG:4326' | 'EPSG:3857';
  estimated: boolean;
};

export type Observation = {
  timestamp: string;
  dailyFrame: boolean;
  images: Partial<Record<Variable, string>>;
};

export type Region = {
  id: string;
  name: string;
  templateId: string | null;
  sourcePath: string;
  referenceUtc: string;
  approximateBounds: Extent | null;
  observations: Observation[];
};

export type Library = { regions: Region[]; calibrations: Record<string, Calibration>; warnings: string[] };

export type DesktopAPI = {
  library(): Promise<Library>;
  openFolder(): Promise<Library | null>;
  image(id: string): Promise<ArrayBuffer>;
  basemap(): Promise<ArrayBuffer>;
  saveCalibration(id: string, calibration: Calibration): Promise<void>;
};

declare global {
  interface Window { cloudView: DesktopAPI }
}
