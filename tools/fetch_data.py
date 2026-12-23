"""Download survey data and convert it to local metres (x east, y north, h above sea level)."""
import json, math, os, random, subprocess, urllib.parse, urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
CACHE = os.path.join(ROOT, 'cache')
os.makedirs(CACHE, exist_ok=True)
W, E, S, N = 2.1608, 2.1704, 41.3602, 41.3658
LON0, LAT0 = 2.1662, 41.3633
KX, KY = 111320 * math.cos(math.radians(LAT0)), 111132


def get(name, url, data=None):
    path = os.path.join(CACHE, name)
    if not os.path.exists(path):
        req = urllib.request.Request(url, data=data, headers={'User-Agent': 'montjuic-3d/1.0'})
        body = urllib.request.urlopen(req, timeout=90).read()
        with open(path, 'wb') as f:
            f.write(body)
    with open(path, 'rb') as f:
        return f.read()


raw = get('mdt.asc', 'https://servicios.idee.es/wcs-inspire/mdt?SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCoverage'
          f'&COVERAGEID=Elevacion4258_5&SUBSET=Lat({S},{N})&SUBSET=Long({W},{E})&FORMAT=application/asc').decode('latin1')
tok = raw[raw.index('ncols'):].split()
# The service writes either "cellsize" or separate "dx"/"dy" depending on the crop.
head, i = {}, 0
while tok[i][0].isalpha():
    head[tok[i]] = float(tok[i + 1])
    i += 2
nc, nr = int(head['ncols']), int(head['nrows'])
x0, y0 = head['xllcorner'], head['yllcorner']
dx, dy = head.get('dx', head.get('cellsize')), head.get('dy', head.get('cellsize'))
dem = [round(float(t), 1) for t in tok[i:i + nc * nr]]
assert len(dem) == nc * nr

query = f'[out:json][timeout:60];way({S},{W},{N},{E});out geom;'
osm = json.loads(get('osm.json', 'https://overpass-api.de/api/interpreter',
                     urllib.parse.urlencode({'data': query}).encode()))
ways = {}
beds = []
roads = []
WIDTH = {'trunk': 9, 'tertiary': 7, 'residential': 6, 'service': 4.5, 'unclassified': 8, 'pedestrian': 4}
for e in osm['elements']:
    t = e.get('tags', {})
    g = [[round((p['lon'] - LON0) * KX, 2), round((p['lat'] - LAT0) * KY, 2)] for p in e['geometry']]
    ways[e['id']] = g
    if 'highway' in t and t.get('area') != 'yes':
        roads.append({'w': WIDTH.get(t['highway'], 2.2), 'p': g})
    if t.get('landuse') in ('flowerbed', 'grass') and g[0] == g[-1]:
        area = abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(g, g[1:]))) / 2
        if 6 < area < 700:
            beds.append(g[:-1])

NAMED = {'enclosure1': 385708593, 'enclosure2': 180752882, 'block': 61892175, 'courtyard': 111986236,
         'tower': 646482521, 'ravelin': 180752881, 'counterguard': 180752880, 'lunetteLand': 180753157,
         'lunetteSea': 180753158, 'moatWest': 464078536, 'moatEast': 466476916,
         'glacisEast': 1132204138, 'glacisWest': 1132204139, 'house': 243594655,
         'shedA': 259756619, 'shedB': 259756620}
out = {'dem': {'nc': nc, 'nr': nr, 'x0': (x0 + dx / 2 - LON0) * KX, 'dx': dx * KX,
               'yTop': (y0 + (nr - .5) * dy - LAT0) * KY, 'dy': dy * KY, 'h': dem},
       'bounds': {'w': (W - LON0) * KX, 'e': (E - LON0) * KX, 's': (S - LAT0) * KY, 'n': (N - LAT0) * KY},
       'ways': {k: ways[v] for k, v in NAMED.items()}, 'beds': beds, 'roads': roads}

b = out['bounds']
px = 4096
py = round(px * (b['n'] - b['s']) / (b['e'] - b['w']))
jpg = get('ortho.jpg', 'https://www.ign.es/wms-inspire/pnoa-ma?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap'
          '&LAYERS=OI.OrthoimageCoverage&STYLES=&CRS=EPSG:4326'
          f'&BBOX={S},{W},{N},{E}&WIDTH={px}&HEIGHT={py}&FORMAT=image/jpeg')
assert jpg[:2] == b'\xff\xd8', jpg[:300]
# Dark green pixels of the aerial photo tell where trees stand; the photo itself is not shipped.
tw, th = 400, round(400 * py / px)
rgb = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(CACHE, 'ortho.jpg'), '-vf', f'scale={tw}:{th}:flags=area',
                      '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
rng = random.Random(1751)
trees = []
y = b['s'] + 4
while y < b['n'] - 4:
    x = b['w'] + 4
    while x < b['e'] - 4:
        X, Y = x + rng.uniform(-2, 2), y + rng.uniform(-2, 2)
        i = 3 * (int((b['n'] - Y) / (b['n'] - b['s']) * th) * tw + int((X - b['w']) / (b['e'] - b['w']) * tw))
        r, g, bl = rgb[i:i + 3]
        if g > r * 1.04 and g > bl * 1.12 and (r + g + bl) / 3 < 92:
            trees.append([round(X, 1), round(Y, 1)])
        x += 5.6
    y += 5.6
out['trees'] = trees
with open(os.path.join(ROOT, 'site.json'), 'w') as f:
    json.dump(out, f, separators=(',', ':'))
print('bounds', {k: round(v) for k, v in b.items()}, 'dem', nc, nr, 'beds', len(beds), 'roads', len(roads), 'trees', len(trees))
for k, v in out['ways'].items():
    print(k, [(round(a), round(c)) for a, c in v][:40])
