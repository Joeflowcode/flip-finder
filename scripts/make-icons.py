from PIL import Image, ImageDraw

def make_icon(size, path):
    img = Image.new('RGBA', (size, size), (15, 23, 42, 255))
    draw = ImageDraw.Draw(img)
    cx, cy = size // 2, size // 2
    r = int(size * 0.32)
    # Outer circle (emerald)
    draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(16, 185, 129, 255))
    # Inner white circle
    draw.ellipse([cx - int(r*0.55), cy - int(r*0.55), cx + int(r*0.55), cy + int(r*0.55)], fill=(255, 255, 255, 255))
    # Center dot (emerald)
    draw.ellipse([cx - int(r*0.2), cy - int(r*0.2), cx + int(r*0.2), cy + int(r*0.2)], fill=(16, 185, 129, 255))
    img.save(path)

make_icon(192, './flip-finder/public/icon-192.png')
make_icon(512, './flip-finder/public/icon-512.png')
print('icons created')
