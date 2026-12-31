"""sketches 의 선 그림에서 게임용 자료를 만든다.

  python -I -X utf8 tools/build_pictures.py [확인용 그림을 둘 폴더]

결과: src/pictures/lines/<id>.png (투명 바탕의 선), src/pictures/data.json (따라 그릴 획, 색칠 칸)
"""
import json
import sys
from pathlib import Path

import cv2
import numpy as np
from scipy import ndimage as ndi

ROOT = Path(__file__).resolve().parent.parent
PICTURES = [
    ("dog", "강아지", "animals"), ("cat", "고양이", "animals"), ("elephant", "코끼리", "animals"), ("lion", "사자", "animals"),
    ("fish", "물고기", "sea"), ("whale", "고래", "sea"), ("crab", "꽃게", "sea"), ("shark", "상어", "sea"), ("turtle", "거북이", "sea"),
    ("bird", "새", "birds"), ("chick", "병아리", "birds"), ("duck", "오리", "birds"),
    ("butterfly", "나비", "insects_etc"), ("bee", "꿀벌", "insects_etc"), ("ladybug", "무당벌레", "insects_etc"),
    ("car", "자동차", "vehicles"), ("train", "기차", "vehicles"), ("airplane", "비행기", "vehicles"),
    ("dino", "공룡", "dinos"),
    ("apple", "사과", "fruits"), ("strawberry", "딸기", "fruits"),
]
SIZE = 1000          # 게임 좌표
MARGIN = 60
LINE_WIDTH = 11      # 얇은 그림도 이 굵기로 맞춘다
GAP = 26             # 이만큼 벌어진 선 틈은 막힌 것으로 본다
MIN_REGION = 2600    # 이보다 작은 칸은 옆 칸에 합친다
MIN_STROKE = 28      # 교차점 잔가지·노이즈만 빼고 눈에 보이는 모든 선을 포함한다
EIGHT = np.ones((3, 3), int)


def disk(d):
    return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (d, d))


def load(path):
    """그림을 여백만 남기고 잘라 1000x1000 의 진하기(0~1)로."""
    gray = cv2.imdecode(np.fromfile(path, np.uint8), cv2.IMREAD_GRAYSCALE)
    ys, xs = np.where(gray < 128)
    side = max(np.ptp(xs), np.ptp(ys)) + 1
    scale = (SIZE - 2 * MARGIN) / side
    cx, cy = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2
    big = 2 * scale
    m = np.float32([[big, 0, SIZE - big * cx], [0, big, SIZE - big * cy]])
    up = cv2.warpAffine(gray, m, (2 * SIZE, 2 * SIZE), flags=cv2.INTER_CUBIC, borderValue=255)
    dark = up < 128
    thick = cv2.morphologyEx(dark.astype(np.uint8), cv2.MORPH_OPEN, disk(27)) > 0  # 눈·코
    inner = ndi.distance_transform_edt(dark)
    lines = dark & ~cv2.dilate(thick.astype(np.uint8), disk(9)).astype(bool)
    edge = lines & (inner < 1.5)
    width = 2 * lines.sum() / max(1, edge.sum())  # 넓이 / 한쪽 테두리 길이
    grow = max(0, (2 * LINE_WIDTH - width) / 2)
    signed = ndi.distance_transform_edt(~dark) - inner
    alpha = np.clip(grow + 1 - signed, 0, 2) / 2
    alpha = cv2.resize(alpha.astype(np.float32), (SIZE, SIZE), interpolation=cv2.INTER_AREA)
    return alpha, width / 2


def thin(mask):
    """Zhang-Suen 세선화."""
    img = np.pad(mask, 1).astype(np.uint8)
    while True:
        changed = False
        for step in (0, 1):
            p = [np.roll(img, s, (0, 1)) for s in ((1, 0), (1, -1), (0, -1), (-1, -1), (-1, 0), (-1, 1), (0, 1), (1, 1))]
            n = sum(p)
            turns = sum((p[i] == 0) & (p[(i + 1) % 8] == 1) for i in range(8))
            a, b = (p[0] * p[2] * p[4], p[2] * p[4] * p[6]) if step == 0 else (p[0] * p[2] * p[6], p[0] * p[4] * p[6])
            kill = (img == 1) & (n >= 2) & (n <= 6) & (turns == 1) & (a == 0) & (b == 0)
            if kill.any():
                img[kill] = 0
                changed = True
        if not changed:
            return remove_corners(img)[1:-1, 1:-1].astype(bool)


def remove_corners(img):
    """계단 모서리 화소를 빼서 갈림길이 아닌 곳은 이웃이 둘뿐이게 한다."""
    for y, x in zip(*np.where(img)):
        n, e, so, w = img[y - 1, x], img[y, x + 1], img[y + 1, x], img[y, x - 1]
        ne, se, sw, nw = img[y - 1, x + 1], img[y + 1, x + 1], img[y + 1, x - 1], img[y - 1, x - 1]
        if (n and e and not (so or w or sw)) or (e and so and not (n or w or nw)) \
                or (so and w and not (n or e or ne)) or (w and n and not (so or e or se)):
            img[y, x] = 0
    return img


def find_eyes(dark):
    """눈·코처럼 두꺼운 검은 곳. 안의 하얀 반짝임도 포함한다."""
    core = cv2.morphologyEx(dark.astype(np.uint8), cv2.MORPH_OPEN, disk(LINE_WIDTH + 5))
    core = cv2.dilate(core, disk(5)) & dark
    out = np.zeros_like(dark)
    labels, n = ndi.label(core, EIGHT)
    for i, box in enumerate(ndi.find_objects(labels), 1):
        blob = np.pad(labels[box] == i, 20)
        filled = ndi.binary_fill_holes(ndi.binary_closing(blob, disk(15)))[20:-20, 20:-20]
        if filled.sum() < 1.6 * blob.sum() and filled.sum() < 6000:
            out[box] |= filled
    return out


# ---------- 획 ----------
def neighbors(p, pixels):
    y, x = p
    return [(y + dy, x + dx) for dy in (-1, 0, 1) for dx in (-1, 0, 1) if (dy or dx) and (y + dy, x + dx) in pixels]


def walk(component):
    """갈림길을 뺀 조각의 화소를 순서대로 늘어놓는다."""
    pixels = set(component)
    ends = [p for p in component if len(neighbors(p, pixels)) <= 1]
    path = [ends[0] if ends else component[0]]
    pixels.discard(path[0])
    while True:
        near = neighbors(path[-1], pixels)
        if not near:
            return path
        near.sort(key=lambda q: abs(q[0] - path[-1][0]) + abs(q[1] - path[-1][1]))
        path.append(near[0])
        pixels.discard(near[0])


def heading(path, at_end):
    p = path[::-1] if at_end else path
    q = p[min(len(p) - 1, 22)]
    v = np.subtract(p[0], q).astype(float)
    return v / (np.linalg.norm(v) or 1)


def find_strokes(skeleton):
    """갈림길에서 가장 곧게 이어지는 쪽끼리 이어 손으로 그은 듯한 긴 획을 만든다."""
    count = ndi.convolve(skeleton.astype(int), EIGHT, mode="constant") - 1
    junction = ndi.binary_dilation(skeleton & (count >= 3), EIGHT)
    spots, n_spots = ndi.label(junction, EIGHT)
    pieces, n = ndi.label(skeleton & ~junction, EIGHT)
    paths = []
    for i, box in enumerate(ndi.find_objects(pieces), 1):
        ys, xs = np.where(pieces[box] == i)
        paths.append(walk([(int(y + box[0].start), int(x + box[1].start)) for y, x in zip(ys, xs)]))

    def spot_at(p):
        y, x = p
        around = spots[max(0, y - 2):y + 3, max(0, x - 2):x + 3]
        return int(around.max())

    ends = {}
    for i, path in enumerate(paths):
        for at_end in (False, True):
            s = spot_at(path[-1] if at_end else path[0])
            if s and not (len(path) < 14):
                ends.setdefault(s, []).append((i, at_end))
    link = {}
    for group in ends.values():
        pairs = sorted(
            (float(np.dot(heading(paths[a[0]], a[1]), heading(paths[b[0]], b[1]))), a, b)
            for k, a in enumerate(group) for b in group[k + 1:] if a[0] != b[0])
        for dot, a, b in pairs:
            if dot < -0.6 and a not in link and b not in link:
                link[a], link[b] = b, a

    used, out = set(), []
    for start in sorted(range(len(paths)), key=lambda i: ((i, False) in link) + ((i, True) in link)):
        if start in used:
            continue
        chain, i, at_end = [], start, (start, True) not in link and (start, False) in link
        while i not in used:
            used.add(i)
            chain += paths[i][::-1] if at_end else paths[i]
            nxt = link.get((i, not at_end))
            if not nxt:
                break
            i, at_end = nxt
        out.append(np.array(chain, float)[:, ::-1])
    return out


def length(p):
    return float(np.hypot(*np.diff(p, axis=0).T).sum()) if len(p) > 1 else 0.0


def tidy(p, keep_dir=False):
    closed = length(p) > 200 and np.hypot(*(p[0] - p[-1])) < 25
    mode = "wrap" if closed else "nearest"
    sigma = min(4.0, max(1.0, len(p) / 6.0))
    s = ndi.gaussian_filter1d(p, sigma, axis=0, mode=mode)
    if closed:
        s = np.roll(s, -int(np.argmin(s[:, 1])), axis=0)
    else:
        s[0], s[-1] = p[0], p[-1]
        if not keep_dir and s[-1][1] < s[0][1]:
            s = s[::-1]
    walked = np.r_[0, np.cumsum(np.hypot(*np.diff(s, axis=0).T))]
    n = max(4, int(walked[-1] / 14))
    at = np.linspace(0, walked[-1], n, endpoint=not closed)
    pts = np.c_[np.interp(at, walked, s[:, 0]), np.interp(at, walked, s[:, 1])]
    return {"closed": bool(closed), "points": np.round(pts).astype(int).tolist()}


def order_strokes(paths, from_outside):
    """큰 바깥 윤곽선부터 시작해, 남은 선은 직전 획 끝점과 가까운 순으로 이어지게 정렬한다."""
    if not paths:
        return []

    def is_outer(p):
        on_edge = np.mean(from_outside[p[:, 1].astype(int), p[:, 0].astype(int)] < LINE_WIDTH)
        return on_edge > 0.6 and length(p) >= 150

    outer = sorted([p for p in paths if is_outer(p)], key=length, reverse=True)
    rest = [p for p in paths if not is_outer(p)]
    if not outer:
        rest.sort(key=length, reverse=True)
        outer = [rest.pop(0)]

    ordered = [outer[0]]
    pool = outer[1:] + rest
    # 바깥 윤곽선을 먼저 다 그리고, 그다음 안쪽 선을 가까운 순으로 이어 간다.
    for group in (outer[1:], rest):
        rem = list(group)
        while rem:
            cur = ordered[-1][-1]
            best_i, best_d, flip = 0, float("inf"), False
            for idx, cand in enumerate(rem):
                d0 = float(np.hypot(*(cand[0] - cur)))
                d1 = float(np.hypot(*(cand[-1] - cur)))
                if d0 < best_d:
                    best_i, best_d, flip = idx, d0, False
                if d1 < best_d:
                    best_i, best_d, flip = idx, d1, True
            nxt = rem.pop(best_i)
            closed = length(nxt) > 200 and np.hypot(*(nxt[0] - nxt[-1])) < 25
            ordered.append(nxt[::-1] if (flip and not closed) else nxt)
    return ordered


def find_outline(dark):
    """그림의 맨 바깥 윤곽선 1개를 선 중심에 맞춰 닫힌 경로로 뽑는다."""
    white, _ = ndi.label(~dark)
    silhouette = (white != white[0, 0]).astype(np.uint8)
    inset = cv2.erode(silhouette, disk(LINE_WIDTH))
    cnts, _ = cv2.findContours(inset, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    if not cnts:
        cnts, _ = cv2.findContours(silhouette, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    biggest = max(cnts, key=lambda c: cv2.arcLength(c, True))[:, 0, :].astype(float)
    s = ndi.gaussian_filter1d(biggest, 4.0, axis=0, mode="wrap")
    s = np.roll(s, -int(np.argmin(s[:, 1])), axis=0)
    loop = np.vstack([s, s[0]])
    walked = np.r_[0, np.cumsum(np.hypot(*np.diff(loop, axis=0).T))]
    n = max(80, int(walked[-1] / 18))
    at = np.linspace(0, walked[-1], n, endpoint=False)
    pts = np.c_[np.interp(at, walked, loop[:, 0]), np.interp(at, walked, loop[:, 1])]
    return {"closed": True, "points": np.round(pts).astype(int).tolist()}


# ---------- 칸 ----------
def find_regions(dark, eyes, ends):
    """선으로 둘러싸인 칸. 바깥은 0. 선 위의 화소는 가까운 칸에 나눠 준다."""
    wall = dark | eyes
    # 벌어진 선 끝을 가까운 선까지 이어 바깥과 새지 않게 한다.
    bridge = wall.astype(np.uint8)
    parts, _ = ndi.label(wall, EIGHT)
    for (x, y), (vx, vy) in ends:
        for far in range(4, GAP + LINE_WIDTH):
            px, py = int(round(x + vx * far)), int(round(y + vy * far))
            if not (0 <= px < SIZE and 0 <= py < SIZE):
                break
            if far > LINE_WIDTH and wall[py, px]:
                cv2.line(bridge, (int(x), int(y)), (px, py), 1, 4)
                break
    white, n = ndi.label(bridge == 0)
    outside = white[0, 0]
    labels = np.where(white == outside, 0, white)
    labels[bridge > 0] = -1
    inside_eye = np.unique(labels[eyes & (labels > 0)])
    labels[np.isin(labels, inside_eye[[(labels == i).sum() < 1500 for i in inside_eye]] if len(inside_eye) else [])] = -1

    def spread(lab):
        idx = ndi.distance_transform_edt(lab < 0, return_distances=False, return_indices=True)
        return lab[tuple(idx)]

    full = spread(labels)
    while True:
        ids, areas = np.unique(full[full > 0], return_counts=True)
        small = [(a, i) for a, i in zip(areas, ids) if a < MIN_REGION]
        if not small:
            break
        _, i = min(small)
        ring = ndi.binary_dilation(full == i, EIGHT) & (full != i)
        around, counts = np.unique(full[ring], return_counts=True)
        inner = [(c, a) for c, a in zip(counts, around) if a > 0]
        full[full == i] = max(inner)[1] if inner else 0
    return full


def rings_of(mask):
    contours, _ = cv2.findContours(np.pad(mask, 1).astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    out = []
    for c in contours:
        if cv2.contourArea(c) < 60:
            continue
        c = cv2.approxPolyDP(c, 1.2, True)[:, 0, :] - 1
        if len(c) >= 3:
            out.append(c.tolist())
    return out


def build(pid, name, folder, debug):
    alpha, width = load(ROOT / "sketches" / folder / f"{pid}.png")
    dark = alpha > 0.5
    eyes = find_eyes(dark)
    skeleton = thin(dark & ~ndi.binary_dilation(eyes, disk(7)))
    raw = find_strokes(skeleton)
    ends = []
    for p in raw:
        if len(p) > 14:
            for q in (p, p[::-1]):
                v = q[0] - q[12]
                ends.append((q[0], v / np.linalg.norm(v)))
    regions = find_regions(dark, eyes, ends)
    strokes = [find_outline(dark)]
    ids = [i for i in np.unique(regions) if i > 0]
    data = {"id": pid, "name": name, "strokes": strokes,
            "regions": [{"id": f"r{k}", "rings": rings_of(regions == i)} for k, i in enumerate(ids)]}

    # 선은 먹색, 눈 속 반짝임은 흰색으로 남긴다.
    rgba = np.zeros((SIZE, SIZE, 4), np.uint8)
    shade = np.where(eyes, alpha, 1)[..., None]
    rgba[..., :3] = (shade * np.array([0x2B, 0x31, 0x37]) + (1 - shade) * 255).round()
    rgba[..., 3] = (np.maximum(alpha, eyes) * 255).round()
    target = ROOT / "src/pictures/lines"
    target.mkdir(parents=True, exist_ok=True)
    cv2.imencode(".png", rgba, [cv2.IMWRITE_PNG_COMPRESSION, 9])[1].tofile(target / f"{pid}.png")
    print(f"{pid:10} 원래 굵기 {width:4.1f}  윤곽선 점 {len(strokes[0]['points'])}개  칸 {len(ids)}")

    if debug:
        rng = np.random.default_rng(3)
        palette = rng.integers(130, 250, (regions.max() + 1, 3))
        palette[0] = 255
        view = palette[regions] * (1 - alpha[..., None] * 0.55)
        view = np.ascontiguousarray(view.astype(np.uint8))
        colors = [(0, 0, 230), (230, 90, 0), (0, 140, 0), (200, 0, 200), (0, 130, 240), (110, 110, 0)]
        for idx, s in enumerate(strokes):
            c = colors[idx % len(colors)]
            pts = np.array(s["points"], np.int32)
            cv2.polylines(view, [pts], s["closed"], c, 9, cv2.LINE_AA)
            cv2.circle(view, tuple(int(v) for v in pts[0]), 15, c, -1)
        return data, cv2.resize(view, (400, 400), interpolation=cv2.INTER_AREA)
    return data, None


def make_icons(chick):
    """앱 아이콘: 색을 칠한 병아리."""
    line = cv2.imdecode(np.fromfile(ROOT / "src/pictures/lines/chick.png", np.uint8), cv2.IMREAD_UNCHANGED).astype(float)
    art = np.full((SIZE, SIZE, 3), (0xDD, 0xDC, 0xB9), np.uint8)
    rings = [np.array(r, np.int32) for region in chick["regions"] for r in region["rings"]]
    cv2.drawContours(art, rings, -1, (0x5C, 0xDD, 0xFF), -1)
    a = line[..., 3:] / 255
    art = (art * (1 - a) + line[..., :3] * a).astype(np.uint8)
    for size in (180, 192, 512):
        icon = cv2.resize(art, (size, size), interpolation=cv2.INTER_AREA)
        cv2.imencode(".png", icon)[1].tofile(ROOT / f"public/icon-{size}.png")


def main():
    debug = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    built = [build(*p, debug) for p in PICTURES]
    (ROOT / "src/pictures/data.json").write_text(json.dumps([d for d, _ in built], ensure_ascii=False, separators=(",", ":")), "utf-8")
    (ROOT / "public").mkdir(exist_ok=True)
    make_icons(next(d for d, _ in built if d["id"] == "chick"))
    if debug:
        tiles = [v for _, v in built]
        sheet = np.vstack([np.hstack(tiles[i:i + 5]) for i in range(0, 15, 5)])
        cv2.imencode(".png", sheet)[1].tofile(debug / "pictures.png")


main()
