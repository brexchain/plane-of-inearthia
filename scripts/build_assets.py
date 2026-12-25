"""Builds public/textures/*. Sources: AWS Terrain Tiles (terrarium, incl. ETOPO1 bathymetry),
NASA Blue Marble / night lights via the three-globe npm package, moon + clouds via three.js examples.
Usage: python3 -I scripts/build_assets.py <work_dir with tg/package/example/img, moon_1024.jpg, earth_clouds_1024.png>"""
import sys, os, math, subprocess, io
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
W = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'textures')
Z = 4; N = 1 << Z
def tile(xy):
    x, y = xy; p = f'{W}/tiles/{Z}_{x}_{y}.png'
    if not os.path.exists(p):
        subprocess.run(['curl', '-sf', '--retry', '3', '-o', p, f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png'], check=True)
    a = np.asarray(Image.open(p).convert('RGB')).astype(np.float32)
    return x, y, a[..., 0]*256 + a[..., 1] + a[..., 2]/256 - 32768
merc = np.zeros((N*256, N*256), np.float32)
with ThreadPoolExecutor(16) as ex:
    for x, y, h in ex.map(tile, [(x, y) for x in range(N) for y in range(N)]): merc[y*256:y*256+256, x*256:x*256+256] = h
H, WW = 1024, 2048
lat = 90 - (np.arange(H)+.5)*180/H
phi = np.radians(np.clip(lat, -85.05, 85.05))
row = (1 - np.log(np.tan(phi)+1/np.cos(phi))/math.pi)/2*N*256 - .5
row = np.clip(row, 0, N*256-1.001); r0 = row.astype(int); f = (row-r0)[:, None]
half = merc.reshape(N*256, WW, 2).mean(2)
eq = half[r0]*(1-f) + half[r0+1]*f
# Beyond 85 deg: fade each pole towards its measured elevation (N seabed -4261 m, S ice 2835 m)
for i, la in enumerate(lat):
    if abs(la) > 85.05:
        t = (abs(la)-85.05)/4.95
        eq[i] = eq[i]*(1-t) + (-4261 if la > 0 else 2835)*t
land = np.sqrt(np.clip(eq, 0, 8849)/8849); sea = np.sqrt(np.clip(-eq, 0, 10935)/10935)
gy, gx = np.gradient(eq); cl = np.cos(np.radians(lat))[:, None].clip(.15)
k = 1/900; nx = -gx*k/cl; ny = gy*k
shade = np.clip((nx*-.6 + ny*-.6*-1 + .75)/np.sqrt(nx**2+ny**2+1)/1.5+.0, 0, 1)
Image.fromarray((np.dstack([land, sea, shade])*255+.5).astype(np.uint8)).save(f'{OUT}/relief.webp', quality=92, method=5)
im = lambda n: Image.open(f'{W}/tg/package/example/img/{n}').convert('RGB')
im('earth-blue-marble.jpg').resize((4096, 2048), Image.LANCZOS).save(f'{OUT}/day.webp', quality=82)
im('earth-night.jpg').resize((2048, 1024), Image.LANCZOS).save(f'{OUT}/night.webp', quality=78)
Image.open(f'{W}/moon_1024.jpg').convert('RGB').save(f'{OUT}/moon.webp', quality=85)
c = np.asarray(Image.open(f'{W}/earth_clouds_1024.png').convert('RGBA'))
Image.fromarray(c[..., 3] if c[..., 3].min() < 250 else c[..., 0]).convert('L').save(f'{OUT}/clouds.webp', quality=80)
for name, (la, lo) in dict(everest=(27.99, 86.92), mariana=(11.35, 142.2), vienna=(48.2, 16.37), vostok=(-78.46, 106.84), atl=(0, -30)).items():
    print(name, eq[int((90-la)/180*H), int((lo+180)/360*WW)])
