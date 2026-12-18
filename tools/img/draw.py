"""Draws the README pictures for HUDtv: the HUD layers over an invented game scene.

The layout, colors and sizes follow app/index.html, app/app.js and service/phone.js.
The game scene is made up here; no real game picture is used.
"""
import math, random, sys, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

OUT = sys.argv[1]
QR = open(sys.argv[2]).read().split()
W, H = 1920, 1080
F = '/usr/share/fonts/opentype/inter/'
DJ = '/usr/share/fonts/truetype/dejavu/'

def inter(size, w='Regular'):
    return ImageFont.truetype(F + 'Inter-%s.otf' % w, size)
def mono(size, bold=True):
    return ImageFont.truetype(DJ + ('DejaVuSansMono-Bold.ttf' if bold else 'DejaVuSansMono.ttf'), size)
def sym(size, bold=False):
    return ImageFont.truetype(DJ + ('DejaVuSans-Bold.ttf' if bold else 'DejaVuSans.ttf'), size)

def hexc(h, a=255):
    h = h.lstrip('#')
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)

# ---------- invented game scene ----------
def scene(seed=3):
    rnd = random.Random(seed)
    im = Image.new('RGB', (W, H))
    d = ImageDraw.Draw(im)
    horizon = 600
    top, mid, low = (22, 34, 58), (92, 86, 120), (232, 150, 92)
    for y in range(horizon):
        t = y / horizon
        if t < .6:
            k = t / .6; c = [int(top[i] + (mid[i] - top[i]) * k) for i in range(3)]
        else:
            k = (t - .6) / .4; c = [int(mid[i] + (low[i] - mid[i]) * k) for i in range(3)]
        d.line([(0, y), (W, y)], fill=tuple(c))
    d.ellipse([1290, 380, 1450, 540], fill=(255, 214, 150))
    # far and near ridges
    for layer, (base, amp, col) in enumerate([(470, 70, (70, 64, 96)), (540, 55, (48, 46, 70))]):
        pts = [(0, H)]
        x = 0
        y = base
        while x <= W + 60:
            y = base - amp * (0.5 + 0.5 * math.sin(x / (170 + layer * 60) + layer)) - rnd.randint(0, 25)
            pts.append((x, y)); x += 60
        pts.append((W, H))
        d.polygon(pts, fill=col)
    # ground with a perspective grid
    for y in range(horizon, H):
        t = (y - horizon) / (H - horizon)
        c = (int(38 + 30 * t), int(40 + 22 * t), int(46 + 10 * t))
        d.line([(0, y), (W, y)], fill=c)
    vx = 960
    for i in range(-14, 15):
        d.line([(vx + i * 30, horizon), (vx + i * 260, H)], fill=(70, 70, 82), width=2)
    for k in range(1, 12):
        y = horizon + (H - horizon) * (k / 12.0) ** 2
        d.line([(0, y), (W, y)], fill=(70, 70, 82), width=2)
    # blocky buildings and crates
    for bx, bw, bh in [(140, 220, 260), (420, 160, 190), (1500, 250, 300), (1790, 180, 210), (760, 120, 110)]:
        d.rectangle([bx, horizon - bh, bx + bw, horizon + 6], fill=(34, 36, 50))
        for wy in range(horizon - bh + 24, horizon - 20, 46):
            for wx in range(bx + 18, bx + bw - 30, 44):
                if rnd.random() < .45:
                    d.rectangle([wx, wy, wx + 20, wy + 24], fill=(255, 196, 110))
    for cx, cy, s in [(300, 860, 150), (1580, 830, 120), (1380, 940, 170), (980, 690, 70)]:
        d.rectangle([cx, cy - s, cx + s, cy], fill=(122, 86, 52), outline=(70, 46, 26), width=6)
        d.line([(cx, cy - s), (cx + s, cy)], fill=(70, 46, 26), width=6)
        d.line([(cx + s, cy - s), (cx, cy)], fill=(70, 46, 26), width=6)
    # a target figure near the middle
    d.ellipse([930, 470, 990, 530], fill=(150, 40, 48))
    d.rounded_rectangle([915, 525, 1005, 640], 18, fill=(120, 30, 40))
    return im.filter(ImageFilter.GaussianBlur(1.2)).convert('RGBA')

def layer():
    return Image.new('RGBA', (W, H), (0, 0, 0, 0))

def comp(base, top):
    return Image.alpha_composite(base, top)

def shadow_box(base, box, radius, blur=40, alpha=150, dy=30):
    sh = layer(); d = ImageDraw.Draw(sh)
    x0, y0, x1, y1 = box
    d.rounded_rectangle([x0, y0 + dy, x1, y1 + dy], radius, fill=(0, 0, 0, alpha))
    return comp(base, sh.filter(ImageFilter.GaussianBlur(blur)))

def text_shadow(d, xy, txt, font, fill, anchor='la', r=3):
    x, y = xy
    for ox, oy in [(0, 2), (1, 1), (-1, 1), (0, 1)]:
        d.text((x + ox, y + oy), txt, font=font, fill=(0, 0, 0, 200), anchor=anchor)
    d.text((x, y), txt, font=font, fill=fill, anchor=anchor)

# ---------- crosshair (same geometry as xhairSvg) ----------
SIZE = {'s': .7, 'm': 1, 'l': 1.4, 'xl': 1.9}
def crosshair(im, style, color, size='m', opacity=.8, c=960, m=540, scale=1.0):
    S = 4  # draw big, then shrink, for smooth edges
    k = SIZE[size] * scale
    w = max(2, round(3 * k)); g = round(6 * k); L = round(16 * k)
    box = int((g + L + 30) * 2 + 20)
    big = Image.new('RGBA', (box * S, box * S), (0, 0, 0, 0))
    d = ImageDraw.Draw(big)
    o = box / 2.0
    parts = []
    if style in ('cross', 'crossdot', 'tee'):
        if style != 'tee': parts.append(('L', (o, o - g - L, o, o - g)))
        parts += [('L', (o, o + g, o, o + g + L)), ('L', (o - g - L, o, o - g, o)), ('L', (o + g, o, o + g + L, o))]
    if style == 'dot': parts.append(('D', max(3, round(4 * k))))
    if style in ('crossdot', 'tee'): parts.append(('D', max(2, round(2.2 * k))))
    if style == 'circle': parts += [('R', round(15 * k)), ('D', max(2, round(2 * k)))]
    if style == 'chevron': parts.append(('V', round(13 * k)))
    def draw(col, sw, extra):
        for kind, v in parts:
            if kind == 'L':
                x1, y1, x2, y2 = [p * S for p in v]
                hw = sw * S / 2.0
                if x1 == x2: d.rectangle([x1 - hw, min(y1, y2) - hw, x1 + hw, max(y1, y2) + hw], fill=col)
                else: d.rectangle([min(x1, x2) - hw, y1 - hw, max(x1, x2) + hw, y1 + hw], fill=col)
            if kind == 'D':
                r = (v + extra) * S; d.ellipse([o * S - r, o * S - r, o * S + r, o * S + r], fill=col)
            if kind == 'R':
                r = v * S; d.ellipse([o * S - r, o * S - r, o * S + r, o * S + r], outline=col, width=int(sw * S))
            if kind == 'V':
                d.line([((o - v) * S, (o + v) * S), (o * S, o * S), ((o + v) * S, (o + v) * S)], fill=col, width=int(sw * S), joint='curve')
    draw((0, 0, 0, 191), w + 3, 1.5)
    draw(hexc(color), w, 0)
    small = big.resize((box, box), Image.LANCZOS)
    if opacity < 1:
        a = small.getchannel('A').point(lambda p: int(p * opacity)); small.putalpha(a)
    top = layer(); top.paste(small, (int(c - o), int(m - o)), small)
    return comp(im, top)

# ---------- timer ----------
def timer(im, main, small, splits, state='run', pos='tr'):
    top = layer(); d = ImageDraw.Draw(top)
    fm, fs, fsp = mono(64), mono(40), mono(22, False)
    mw = d.textlength(main, font=fm) + d.textlength(small, font=fs)
    sw = max([d.textlength(s[0] + '  ' + s[1], font=fsp) for s in splits] or [0])
    bw = max(300, mw, sw) + 44
    bh = 14 + 70 + (len(splits) * 32 + 8 if splits else 0) + 14
    x1 = W - 48; x0 = x1 - bw; y0 = 40
    d.rounded_rectangle([x0, y0, x1, y0 + bh], 18, fill=(8, 10, 14, 184))
    col = {'run': '#39ff14', 'pause': '#ffb020', 'fin': '#00e5ff', 'idle': '#e6e9ee'}[state]
    tx = x1 - 22
    text_shadow(d, (tx, y0 + 12 + 64), small, fs, hexc(col), anchor='rs')
    text_shadow(d, (tx - d.textlength(small, font=fs), y0 + 12 + 64), main, fm, hexc(col), anchor='rs')
    y = y0 + 14 + 70 + 4
    for a, b in splits:
        bwid = d.textlength(b, font=fsp)
        d.text((tx, y), b, font=fsp, fill=hexc('#7c8796'), anchor='ra')
        d.text((tx - bwid - 14, y), a, font=fsp, fill=hexc('#b8c0cc'), anchor='ra')
        y += 32
    return comp(im, top)

# ---------- chat ----------
def chat(im, status, msgs, bg=.35):
    fz = 25; f, fb, fi = inter(fz, 'Medium'), inter(fz, 'Bold'), inter(fz, 'Medium')
    st = inter(18, 'Medium')
    top = layer(); d = ImageDraw.Draw(top)
    x0, wbox = 40, 560
    line_h = int(fz * 1.32) + 6
    # word wrap each message
    laid = []
    for name, color, text, extra in msgs:
        words = text.split(' ')
        lines, cur = [], ''
        first_w = d.textlength(name, font=fb) + 8 + (d.textlength(extra['paid'], font=fb) + 24 if extra.get('paid') else 0)
        avail = wbox - 32
        for wd in words:
            test = (cur + ' ' + wd).strip()
            lim = avail - (first_w if not lines else 0)
            if d.textlength(test, font=f) > lim and cur:
                lines.append(cur); cur = wd
            else:
                cur = test
        lines.append(cur)
        laid.append((name, color, lines, extra))
    total = 30 + sum(len(l[2]) for l in laid) * line_h + 20
    y0 = H - 40 - total
    d.rounded_rectangle([x0, y0, x0 + wbox, H - 40], 16, fill=(8, 10, 14, int(255 * bg)))
    text_shadow(d, (x0 + 16, y0 + 10), status, st, hexc('#9aa4b2'))
    y = y0 + 38
    for name, color, lines, extra in laid:
        x = x0 + 16
        if extra.get('paid'):
            pw = d.textlength(extra['paid'], font=fb) + 16
            d.rounded_rectangle([x, y + 1, x + pw, y + fz + 7], 6, fill=hexc('#1e88e5'))
            d.text((x + 8, y + 2), extra['paid'], font=fb, fill=(255, 255, 255, 255))
            x += pw + 8
        text_shadow(d, (x, y), name, fb, hexc(color))
        x += d.textlength(name, font=fb) + 8
        for i, ln in enumerate(lines):
            lx = x if i == 0 else x0 + 16
            if extra.get('emote') and i == len(lines) - 1:
                text_shadow(d, (lx, y), ln, f, hexc('#f2f4f7'))
                ex = lx + d.textlength(ln + ' ', font=f)
                d.ellipse([ex, y + 2, ex + 30, y + 32], fill=hexc('#ffcc33'), outline=(0, 0, 0, 255), width=2)
                d.ellipse([ex + 8, y + 10, ex + 12, y + 15], fill=(0, 0, 0, 255)); d.ellipse([ex + 18, y + 10, ex + 22, y + 15], fill=(0, 0, 0, 255))
                d.arc([ex + 7, y + 12, ex + 23, y + 26], 20, 160, fill=(0, 0, 0, 255), width=2)
            else:
                text_shadow(d, (lx, y), ln, f, hexc('#f2f4f7'))
            y += line_h
    return comp(im, top)

# ---------- toast ----------
def toast(im, txt):
    top = layer(); d = ImageDraw.Draw(top)
    f = inter(26, 'SemiBold')
    tw = d.textlength(txt, font=f)
    x0 = 960 - tw / 2 - 28; x1 = 960 + tw / 2 + 28
    d.rounded_rectangle([x0, 56, x1, 56 + 62], 31, fill=(18, 22, 28, 240), outline=(255, 255, 255, 36), width=1)
    d.text((960, 56 + 31), txt, font=f, fill=hexc('#f2f4f7'), anchor='mm')
    return comp(im, top)

# ---------- menu ----------
def menu(im, rows, focus, ver='0.1.0'):
    pw, x1 = 700, W - 48
    x0 = x1 - pw
    heights = [44 if r[0] == 'sec' else 52 for r in rows]
    ph = 18 + 52 + sum(heights) + 44 + 18
    y0 = (H - ph) // 2
    im = shadow_box(im, (x0, y0, x1, y0 + ph), 26)
    top = layer(); d = ImageDraw.Draw(top)
    d.rounded_rectangle([x0, y0, x1, y0 + ph], 26, fill=(18, 22, 28, 245), outline=(255, 255, 255, 30), width=1)
    fh, fb = inter(30, 'Bold'), inter(20, 'Medium')
    d.text((x0 + 32, y0 + 20), 'HUD', font=fh, fill=hexc('#f2f4f7'))
    hx = x0 + 32 + d.textlength('HUD', font=fh)
    d.text((hx, y0 + 20), 'tv', font=fh, fill=hexc('#39ff14'))
    d.text((hx + d.textlength('tv', font=fh) + 10, y0 + 29), ver, font=fb, fill=hexc('#7c8796'))
    y = y0 + 18 + 52
    fr, fs = inter(26, 'Regular'), inter(18, 'Bold')
    for i, r in enumerate(rows):
        if r[0] == 'sec':
            d.text((x0 + 32, y + 16), ' '.join(r[1].upper()).replace('   ', '  '), font=fs, fill=hexc('#7c8796'))
            y += 44; continue
        label, val = r[1], r[2]
        foc = (i == focus)
        if foc:
            d.rounded_rectangle([x0 + 14, y, x1 - 14, y + 50], 14, fill=hexc('#f2f4f7'))
        col = hexc('#0b0d10') if foc else hexc('#f2f4f7')
        d.text((x0 + 32, y + 25), label, font=fr, fill=col, anchor='lm')
        if val is not None:
            vx = x1 - 32
            vcol = hexc('#0b0d10') if foc else hexc('#b8c0cc')
            if foc:
                d.text((vx, y + 25), '\u25B6', font=sym(20), fill=hexc('#7c8796'), anchor='rm'); vx -= 34
            if isinstance(val, tuple):  # color swatch
                d.ellipse([vx - 28, y + 11, vx - 2, y + 37], fill=hexc(val[1]), outline=(255, 255, 255, 128), width=2)
                vx -= 34
            else:
                d.text((vx, y + 25), val, font=fr, fill=vcol, anchor='rm')
                vx -= d.textlength(val, font=fr) + 12
            if foc:
                d.text((vx, y + 25), '\u25C0', font=sym(20), fill=hexc('#7c8796'), anchor='rm')
        y += 52
    hint = '\u25B2\u25BC choose  \u00B7  \u25C0\u25B6 change  \u00B7  OK  \u00B7  Back: close'
    d.text((x0 + 32, y + 14), hint, font=sym(19), fill=hexc('#7c8796'))
    return comp(im, top)

# ---------- phone QR card ----------
def qrcard(im):
    cw, chh = 1080, 560
    x0, y0 = (W - cw) // 2, (H - chh) // 2
    im = shadow_box(im, (x0, y0, x0 + cw, y0 + chh), 28)
    top = layer(); d = ImageDraw.Draw(top)
    d.rounded_rectangle([x0, y0, x0 + cw, y0 + chh], 28, fill=(18, 22, 28, 247), outline=(255, 255, 255, 30), width=1)
    fh = inter(40, 'Bold')
    d.text((x0 + 48, y0 + 36), 'HUD', font=fh, fill=hexc('#f2f4f7'))
    hx = x0 + 48 + d.textlength('HUD', font=fh)
    d.text((hx, y0 + 36), 'tv', font=fh, fill=hexc('#39ff14'))
    d.text((hx + d.textlength('tv ', font=fh), y0 + 36), 'phone remote', font=fh, fill=hexc('#f2f4f7'))
    qx, qy = x0 + 48, y0 + 112
    d.rounded_rectangle([qx, qy, qx + 352, qy + 352], 18, fill=(255, 255, 255, 255))
    n = len(QR); cell = 320.0 / n
    for r in range(n):
        for c in range(n):
            if QR[r][c] == '1':
                d.rectangle([qx + 16 + c * cell, qy + 16 + r * cell, qx + 16 + (c + 1) * cell - .5, qy + 16 + (r + 1) * cell - .5], fill=(0, 0, 0, 255))
    tx = qx + 352 + 40
    ft = inter(27, 'Regular')
    para = 'Scan the code with your phone. The page controls the timer, crosshair and chat. Phone and TV must be on the same Wi-Fi.'
    words, lines, cur = para.split(), [], ''
    for wd in words:
        t = (cur + ' ' + wd).strip()
        if d.textlength(t, font=ft) > 560 and cur: lines.append(cur); cur = wd
        else: cur = t
    lines.append(cur)
    ty = qy + 30
    for ln in lines:
        d.text((tx, ty), ln, font=ft, fill=hexc('#f2f4f7')); ty += 40
    d.text((tx, ty + 14), 'http://192.168.1.20:8893/?k=Example1234abc', font=mono(20, False), fill=hexc('#9aa4b2'))
    d.text((x0 + 48, y0 + chh - 64), 'OK or Back: close  \u00B7  The link works until you make a new one.', font=inter(21, 'Regular'), fill=hexc('#9aa4b2'))
    return comp(im, top)

# ---------- phone page ----------
def phone_page():
    S = 2
    pw, ph = 390, 820
    page = Image.new('RGBA', (pw * S, ph * S), hexc('#0b0d10'))
    d = ImageDraw.Draw(page)
    def T(x, y, s, size, col='#f2f4f7', w='Regular', anchor='la', font=None):
        d.text((x * S, y * S), s, font=font or inter(size * S, w), fill=hexc(col), anchor=anchor)
    def box(x0, y0, x1, y1, r, fill, outline=None):
        d.rounded_rectangle([x0 * S, y0 * S, x1 * S, y1 * S], r * S, fill=hexc(fill), outline=hexc(outline) if outline else None, width=S)
    def btn(x0, y0, x1, y1, label, fill='#232a34', size=16, col='#f2f4f7', r=14):
        box(x0, y0, x1, y1, r, fill)
        T((x0 + x1) / 2.0, (y0 + y1) / 2.0, label, size, col, 'SemiBold', 'mm')
    y = 18
    T(14, y, 'HUDtv remote', 18, '#9aa4b2', 'SemiBold'); y += 36
    box(14, y, 376, y + 312, 18, '#151a21', '#232a34')
    d.text((195 * S, (y + 50) * S), '12:47.38', font=mono(54 * S), fill=hexc('#39ff14'), anchor='mm')
    T(195, y + 92, '3: 12:47.38   2: 8:02.11   1: 3:55.70', 13, '#9aa4b2', anchor='mm', font=mono(13 * S, False))
    btn(26, y + 112, 364, y + 176, 'Start / Split', '#2563eb', 22)
    bw = (338 - 16) / 3.0
    labels = ['Pause', 'Finish', 'Undo split']
    for i, l in enumerate(labels):
        bx = 26 + i * (bw + 8); btn(bx, y + 184, bx + bw, y + 236, l, size=15)
    btn(26, y + 244, 364, y + 296, 'Reset', size=15)
    y += 312 + 22
    d.text((14 * S, y * S), 'C R O S S H A I R', font=inter(13 * S, 'SemiBold'), fill=hexc('#9aa4b2')); y += 26
    box(14, y, 376, y + 236, 18, '#151a21', '#232a34')
    btn(26, y + 12, 364, y + 58, 'Show: \u2713', '#2563eb', 16)
    d.text((26 * S, (y + 70) * S), 'Style', font=inter(14 * S), fill=hexc('#9aa4b2'))
    cx = 26
    for i, s in enumerate(['cross', 'dot', 'crossdot', 'circle', 'tee', 'chevron']):
        f = inter(15 * S, 'SemiBold'); wdt = d.textlength(s, font=f) / S + 28
        if cx + wdt > 364: cx = 26; y += 48
        btn(cx, y + 92, cx + wdt, y + 132, s, '#2563eb' if s == 'crossdot' else '#232a34', 15)
        cx += wdt + 8
    d.text((26 * S, (y + 142) * S), 'Color', font=inter(14 * S), fill=hexc('#9aa4b2'))
    for i, col in enumerate(['#39ff14', '#ff3b3b', '#00e5ff', '#ffe600', '#ffffff', '#ff4fd8']):
        sx = 26 + i * 52
        d.rounded_rectangle([sx * S, (y + 164) * S, (sx + 44) * S, (y + 208) * S], 14 * S, fill=hexc(col), outline=(255, 255, 255, 255) if i == 0 else None, width=3 * S)
    return page.resize((pw, ph), Image.LANCZOS) if False else page

def phone_frame(page):
    pw, ph = page.size
    bez = 28
    fw, fh = pw + bez * 2, ph + bez * 2 + 40
    fr = Image.new('RGBA', (fw, fh), (0, 0, 0, 0))
    d = ImageDraw.Draw(fr)
    d.rounded_rectangle([0, 0, fw - 1, fh - 1], 110, fill=hexc('#20242c'))
    d.rounded_rectangle([10, 10, fw - 11, fh - 11], 100, fill=hexc('#050608'))
    mask = Image.new('L', page.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, pw - 1, ph - 1], 80, fill=255)
    fr.paste(page, (bez, bez + 40), mask)
    d.rounded_rectangle([fw / 2 - 70, 34, fw / 2 + 70, 66], 16, fill=hexc('#050608'))
    return fr

def save(im, name, size=(1280, 720)):
    im.convert('RGB').resize(size, Image.LANCZOS).save(os.path.join(OUT, name), optimize=True)

def menu_rows():
    return [('sec', 'Crosshair'), ('row', 'Show', 'On'), ('row', 'Style', 'Cross + dot'), ('row', 'Color', ('sw', '#39ff14')),
            ('row', 'Size', 'M'), ('row', 'Opacity', '80%'), ('sec', 'Speedrun timer'), ('row', 'Show', 'On'), ('row', 'Position', 'Top right'),
            ('row', 'Splits', 'On'), ('sec', 'Chat'), ('row', 'Show', 'On'),
            ('row', 'Source', 'Twitch'), ('row', 'Channel', 'speedrunner42'), ('sec', 'TV'), ('row', 'HDMI input', 'HDMI 2'), ('row', 'Phone remote', None)]

SPLITS = [('3: 12:47.38', '4:45.27'), ('2:  8:02.11', '4:06.41'), ('1:  3:55.70', '3:55.70')]
MSGS = [
    ('pixelfox', '#ff7f50', 'that jump was clean', {}),
    ('Ruya_GG', '#9acd32', 'sub 13 incoming', {'emote': True}),
    ('mod_kerem', '#1e90ff', 'remember: no spoilers in chat please', {}),
    ('tolgafan', '#da70d6', 'gg, see you next run', {'paid': '\u20BA50'}),
    ('nightowl', '#00e5ff', 'what route is this?', {}),
]

def main():
    base = scene()
    # 1. hero: everything together
    im = crosshair(base, 'crossdot', '#39ff14')
    im = timer(im, '12:47', '.38', SPLITS, 'run')
    im = chat(im, 'Twitch \u00B7 connected', MSGS)
    save(im, 'hero.png')
    # 2. crosshair styles: six styles, six colors, on the scene
    im = base.copy()
    styles = ['cross', 'dot', 'crossdot', 'circle', 'tee', 'chevron']
    cols = ['#39ff14', '#ff3b3b', '#00e5ff', '#ffe600', '#ffffff', '#ff4fd8']
    names = ['Cross', 'Dot', 'Cross + dot', 'Circle', 'T', 'Chevron']
    top = layer(); d = ImageDraw.Draw(top)
    d.rounded_rectangle([150, 300, 1770, 780], 28, fill=(8, 10, 14, 150))
    im = comp(im, top)
    d = ImageDraw.Draw(im)
    for i, (s, c, n) in enumerate(zip(styles, cols, names)):
        cx = 150 + 135 + i * 270
        im = crosshair(im, s, c, 'xl', 1, cx, 500)
        d = ImageDraw.Draw(im)
        text_shadow(d, (cx, 650), n, inter(30, 'SemiBold'), hexc('#f2f4f7'), anchor='mm')
        d.text((cx, 700), c, font=mono(22, False), fill=hexc('#9aa4b2'), anchor='mm')
    save(im, 'crosshair.png')
    # 3. timer with a split toast
    im = timer(base, '12:47', '.38', SPLITS, 'run')
    im = toast(im, 'Split 3')
    save(im, 'timer.png')
    # 4. chat
    im = chat(base, 'Twitch \u00B7 connected', MSGS, bg=.6)
    save(im, 'chat.png')
    # 5. menu
    im = crosshair(base, 'crossdot', '#39ff14')
    im = menu(im, menu_rows(), 2)
    save(im, 'menu.png')
    # 6. phone remote: QR card on the TV and the phone page beside it
    tv = qrcard(crosshair(base, 'crossdot', '#39ff14'))
    tvs = tv.resize((1280, 720), Image.LANCZOS)
    canvas = Image.new('RGBA', (1900, 900), hexc('#0d1117'))
    d = ImageDraw.Draw(canvas)
    d.rounded_rectangle([40, 70, 40 + 1280 + 24, 70 + 720 + 24], 18, fill=hexc('#1b1f26'))
    canvas.paste(tvs, (52, 82))
    d.rectangle([40 + 560, 70 + 744, 40 + 764, 70 + 790], fill=hexc('#1b1f26'))
    ph = phone_frame(phone_page())
    scale = 820.0 / ph.size[1]
    ph = ph.resize((int(ph.size[0] * scale), 820), Image.LANCZOS)
    canvas.paste(ph, (1900 - ph.size[0] - 70, 40), ph)
    canvas.convert('RGB').resize((1280, int(900 * 1280 / 1900.0)), Image.LANCZOS).save(os.path.join(OUT, 'phone.png'), optimize=True)

main()
