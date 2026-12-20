"""Animated banners for the bot's DM embeds -> services/bot/assets/*.gif (the bot attaches them, so they work from any host).
run: python tools/embed-banners.py   (needs Pillow; fonts are Windows' Segoe UI Black)"""
import math, random
from PIL import Image, ImageDraw, ImageFont
W, H, N = 900, 240, 14
KINDS = {  # file: (title, subtitle, top colour, bottom colour, motif)
  'welcome':  ('you are in', 'your spot in line is saved', (58, 12, 40), (240, 130, 170), 'heart'),
  'quote':    ('your quote is ready', 'take a look when you can', (52, 36, 8), (245, 195, 91), 'tag'),
  'message':  ('she wrote to you', 'reply right here', (44, 14, 52), (240, 160, 184), 'bubble'),
  'paid':     ('payment received', 'thank you, she can start', (10, 46, 30), (127, 227, 160), 'check'),
  'preview':  ('your preview is ready', 'two rounds of changes included', (30, 22, 64), (182, 156, 255), 'frame'),
  'done':     ('it is yours', 'enjoy it, you earned it', (10, 46, 30), (245, 160, 190), 'heart'),
  'update':   ('order update', 'something moved', (58, 12, 40), (240, 160, 184), 'dot'),
}
F = lambda s: ImageFont.truetype('C:/Windows/Fonts/seguibl.ttf', s)
def star(d, x, y, r, c):
    d.polygon([(x, y - r), (x + r * .25, y - r * .25), (x + r, y), (x + r * .25, y + r * .25), (x, y + r), (x - r * .25, y + r * .25), (x - r, y), (x - r * .25, y - r * .25)], fill=c)
def motif(d, kind, cx, cy, s, t, c):
    if kind == 'heart':
        r = s * (1 + .06 * math.sin(t * 2 * math.pi))
        d.ellipse([cx - r, cy - r * .9, cx, cy + r * .1], fill=c); d.ellipse([cx, cy - r * .9, cx + r, cy + r * .1], fill=c)
        d.polygon([(cx - r * .98, cy - r * .3), (cx + r * .98, cy - r * .3), (cx, cy + r * 1.05)], fill=c)
    elif kind == 'tag':
        d.polygon([(cx - s, cy - s * .6), (cx + s * .4, cy - s * .6), (cx + s, cy), (cx + s * .4, cy + s * .6), (cx - s, cy + s * .6)], fill=c); d.ellipse([cx + s * .45 - 8, cy - 8, cx + s * .45 + 8, cy + 8], fill=(40, 20, 10))
    elif kind == 'bubble':
        d.rounded_rectangle([cx - s, cy - s * .7, cx + s, cy + s * .5], radius=22, fill=c); d.polygon([(cx - s * .5, cy + s * .45), (cx - s * .2, cy + s * .45), (cx - s * .6, cy + s * .95)], fill=c)
        for k in range(3): d.ellipse([cx - s * .45 + k * s * .45 - 7, cy - 7 - 8 * math.sin(t * 6.283 + k), cx - s * .45 + k * s * .45 + 7, cy + 7 - 8 * math.sin(t * 6.283 + k)], fill=(60, 20, 70))
    elif kind == 'check':
        d.ellipse([cx - s, cy - s, cx + s, cy + s], fill=c); d.line([(cx - s * .45, cy), (cx - s * .1, cy + s * .35), (cx + s * .5, cy - s * .35)], fill=(10, 50, 30), width=14, joint='curve')
    elif kind == 'frame':
        d.rounded_rectangle([cx - s, cy - s * .75, cx + s, cy + s * .75], radius=12, outline=c, width=8); d.polygon([(cx - s * .7, cy + s * .55), (cx - s * .15, cy - s * .1), (cx + s * .2, cy + s * .3), (cx + s * .45, cy), (cx + s * .8, cy + s * .55)], fill=c)
    else:
        d.ellipse([cx - s * .6, cy - s * .6, cx + s * .6, cy + s * .6], fill=c)
for name, (title, sub, top, bot, kind) in KINDS.items():
    random.seed(name)
    bg = Image.new('RGB', (W, H)); bd = ImageDraw.Draw(bg)
    for y in range(H):
        k = y / H; bd.line([(0, y), (W, y)], fill=tuple(int(top[i] + (bot[i] - top[i]) * k * k) for i in range(3)))
    sp = [(random.random() * W, random.random() * H, random.random() * 6.283, 5 + random.random() * 9) for _ in range(26)]
    frames = []
    for f in range(N):
        t = f / N; im = bg.copy(); d = ImageDraw.Draw(im)
        for x, y, ph, r in sp:
            a = .5 + .5 * math.sin(t * 6.283 + ph)
            if a > .25: star(d, x, y, r * a, (255, 240, 246))
        motif(d, kind, W - 170, H // 2, 62, t, (255, 245, 248))
        d.text((54, 62), title, font=F(54), fill=(255, 255, 255)); d.text((56, 138), sub, font=F(26), fill=(255, 226, 236))
        frames.append(im.convert('P', palette=Image.ADAPTIVE, colors=128))
    frames[0].save(f'services/bot/assets/{name}.gif', save_all=True, append_images=frames[1:], duration=90, loop=0, optimize=True)
    print(name)
