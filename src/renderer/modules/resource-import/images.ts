import { useEffect, useState } from 'react';
import type { Calibration } from '../../../shared/contracts';

type Picture = { url: string; image: HTMLImageElement };
type Raster = { url: string; legendUrl?: string };

function imageCache<Value>(limit: number, dispose: (value: Value) => void) {
  const cache = new Map<string, Promise<Value>>();
  return (key: string, load: () => Promise<Value>) => {
    const current = cache.get(key);
    cache.delete(key);
    const result = current ?? load();
    cache.set(key, result);
    if (!current) void result.catch(() => { if (cache.get(key) === result) cache.delete(key); });
    if (cache.size > limit) {
      const oldest = cache.keys().next().value!;
      const evicted = cache.get(oldest)!;
      cache.delete(oldest);
      void evicted.then(dispose, () => {});
    }
    return result;
  };
}

const pictures = imageCache<Picture>(14, picture => URL.revokeObjectURL(picture.url));
const rasters = imageCache<Raster>(12, raster => {
  URL.revokeObjectURL(raster.url);
  if (raster.legendUrl) URL.revokeObjectURL(raster.legendUrl);
});

export function readPicture(id: string) {
  return pictures(id, async () => {
    const buffer = await window.cloudView.image(id);
    const url = URL.createObjectURL(new Blob([buffer], { type: 'image/png' }));
    const image = new Image();
    image.src = url;
    try { await image.decode(); } catch (error) { URL.revokeObjectURL(url); throw error; }
    return { url, image };
  });
}

export function usePicture(id: string | undefined) {
  const [state, setState] = useState<{ id: string; picture?: Picture; error?: string }>();
  useEffect(() => {
    if (!id) return;
    let active = true;
    void readPicture(id).then(
      picture => { if (active) setState({ id, picture }); },
      () => { if (active) setState({ id, error: '无法读取 PNG' }); },
    );
    return () => { active = false; };
  }, [id]);
  return state?.id === id ? state : undefined;
}

function cropPicture(image: HTMLImageElement, x: number, y: number, width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('图像画布不可用');
  ctx.drawImage(image, x, y, width, height, 0, 0, width, height);
  return new Promise<string>((resolve, reject) => canvas.toBlob(blob => {
    if (blob) resolve(URL.createObjectURL(blob));
    else reject(new Error('无法裁剪图像'));
  }, 'image/png'));
}

export function readRaster(id: string, calibration: Calibration, hasTemplateLegend: boolean) {
  const { crop, imageWidth, imageHeight } = calibration;
  const key = JSON.stringify([id, crop, imageWidth, imageHeight, hasTemplateLegend]);
  return rasters(key, async () => {
    const { image } = await readPicture(id);
    if (image.naturalWidth !== imageWidth || image.naturalHeight !== imageHeight) {
      throw new Error('当前 PNG 尺寸与区域的配准模板不同');
    }
    const url = await cropPicture(image, crop.x, crop.y, crop.width, crop.height);
    const legendY = imageHeight === 1018 ? 911 : 1051;
    const legendUrl = hasTemplateLegend ? await cropPicture(image, 0, legendY, imageWidth, imageHeight - legendY)
      .catch(() => undefined) : undefined;
    return { url, legendUrl };
  });
}
