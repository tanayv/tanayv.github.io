"""Bake the globe's albedo texture from Natural Earth land (world-atlas).

    npm pack world-atlas@2 && tar xzf world-atlas-*.tgz
    python3 scripts/bake-globe.py package/land-50m.json public/globe/earth.png

Equirectangular, 2048x1024, grayscale: mid-gray ocean with a faint graticule,
pale land, and a thin, soft coastline. The glyph renderer turns these values
into glyph density, so only the relative tones matter.
"""
import json
import sys

from PIL import Image, ImageDraw, ImageFilter

W, H = 2048, 1024
S = 4  # supersample, then downsample for smooth coasts

OCEAN, LAND, COAST, GRID = 150, 232, 112, 172


def decode(topo):
    sx, sy = topo["transform"]["scale"]
    tx, ty = topo["transform"]["translate"]
    arcs = []
    for arc in topo["arcs"]:
        x = y = 0
        pts = []
        for dx, dy in arc:
            x += dx
            y += dy
            pts.append((x * sx + tx, y * sy + ty))
        arcs.append(pts)

    def ring(idx):
        out = []
        for i in idx:
            pts = arcs[i] if i >= 0 else arcs[~i][::-1]
            out.extend(pts if not out else pts[1:])
        return out

    polys = []
    for g in topo["objects"]["land"]["geometries"]:
        if g["type"] == "Polygon":
            polys.append([ring(r) for r in g["arcs"]])
        elif g["type"] == "MultiPolygon":
            polys.extend([[ring(r) for r in p] for p in g["arcs"]])
    return polys


def to_px(lon, lat):
    return ((lon + 180) / 360 * W * S, (90 - lat) / 180 * H * S)


def unwrap(ring):
    """Make longitudes continuous across the antimeridian. A ring that
    circles a pole (Antarctica) is closed along that pole."""
    out = [ring[0]]
    for lon, lat in ring[1:]:
        prev = out[-1][0]
        while lon - prev > 180:
            lon -= 360
        while lon - prev < -180:
            lon += 360
        out.append((lon, lat))
    span = out[-1][0] - out[0][0]
    if abs(span) > 180:  # wraps the globe: close it through the pole
        pole = -90 if sum(p[1] for p in out) < 0 else 90
        out = out + [(out[-1][0], pole), (out[0][0], pole)]
    return out


def draw(d, ring, fill):
    ring = unwrap(ring)
    for k in (-360, 0, 360):  # copies either side catch the wrapped parts
        d.polygon([to_px(lon + k, lat) for lon, lat in ring], fill=fill)


def main(src, dst):
    polys = decode(json.load(open(src)))
    mask = Image.new("L", (W * S, H * S), 0)
    d = ImageDraw.Draw(mask)
    for rings in polys:
        draw(d, rings[0], 255)
        for hole in rings[1:]:
            draw(d, hole, 0)
    mask = mask.resize((W, H), Image.LANCZOS)

    # coastline: a thin, soft line along the mask's edge (alpha = edge strength)
    edge = mask.filter(ImageFilter.FIND_EDGES).filter(ImageFilter.GaussianBlur(0.6))
    edge = edge.point(lambda v: min(255, int(v * 1.6)))

    img = Image.new("L", (W, H), OCEAN)
    g = ImageDraw.Draw(img)
    for lon in range(-180, 180, 15):
        x = (lon + 180) / 360 * W
        g.line([(x, 0), (x, H)], fill=GRID, width=2)
    for lat in range(-75, 90, 15):
        y = (90 - lat) / 180 * H
        g.line([(0, y), (W, y)], fill=GRID, width=2)
    img.paste(LAND, mask=mask)
    img.paste(COAST, mask=edge)
    img.save(dst, optimize=True)
    print(dst, img.size)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
