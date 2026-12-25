/** CPU-side lookup into public/textures/relief.webp (R = sqrt(land/8849), G = sqrt(depth/10935), B = hillshade). Lead-owned. */
let W = 0, H = 0, data: Uint8ClampedArray | null = null;
export function loadElevation(img: CanvasImageSource): void {
  W = 1024; H = 512;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) return;
  g.drawImage(img, 0, 0, W, H); data = g.getImageData(0, 0, W, H).data;
}
const texel = (x: number, y: number): number => {
  const i = (y * W + ((x % W) + W) % W) * 4, d = data!, r = d[i]! / 255, g = d[i + 1]! / 255;
  return r * r * 8849 - g * g * 10935;
};
/** Bilinear elevation in metres, negative below sea level. */
export function elevationM(lat: number, lon: number): number {
  if (!data) return 0;
  const u = ((lon + 180) / 360) * W - 0.5, v = Math.min(H - 1.001, Math.max(0, ((90 - lat) / 180) * H - 0.5));
  const x = Math.floor(u), y = Math.floor(v), fx = u - x, fy = v - y;
  return (texel(x, y) * (1 - fx) + texel(x + 1, y) * fx) * (1 - fy) + (texel(x, y + 1) * (1 - fx) + texel(x + 1, y + 1) * fx) * fy;
}
