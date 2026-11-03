"""Pack the reviewed painted atlas into five small, circular offline UI assets."""
from pathlib import Path
from PIL import Image, ImageDraw

SOURCE = Path("../generated-artifacts/needs-icons-sheet-20261103.png")
OUT = Path("public/art/needs")

def main():
    atlas = Image.open(SOURCE).convert("RGB")
    # The reviewed atlas has three rows; only the first five cells are needed.
    cells = [("housing", 0, 0), ("jobs", 1, 0), ("services", 2, 0),
             ("food", 0, 1), ("leisure", 1, 1)]
    OUT.mkdir(parents=True, exist_ok=True)
    for name, col, row in cells:
        cell = atlas.crop((col*atlas.width//3, row*atlas.height//3,
                           (col+1)*atlas.width//3, (row+1)*atlas.height//3))
        mask = Image.new("L", cell.size)
        mask.putdata([255 if r > 140 and g > 85 and b < g*.8 and r > g*1.1 else 0
                      for r, g, b in cell.get_flattened_data()])
        bounds = mask.getbbox()
        if not bounds:
            raise ValueError(f"Missing gold medallion for {name}")
        x0, y0, x1, y1 = bounds
        side = max(x1-x0, y1-y0)+10
        cx, cy = (x0+x1)/2, (y0+y1)/2
        icon = cell.crop((round(cx-side/2), round(cy-side/2),
                          round(cx+side/2), round(cy+side/2))).convert("RGBA")
        icon = icon.resize((128, 128), Image.Resampling.LANCZOS)
        alpha = Image.new("L", (512, 512))
        ImageDraw.Draw(alpha).ellipse((0, 0, 511, 511), fill=255)
        icon.putalpha(alpha.resize((128, 128), Image.Resampling.LANCZOS))
        icon.save(OUT/f"{name}.webp", quality=92, method=6)
        print(name, (OUT/f"{name}.webp").stat().st_size)

if __name__ == "__main__":
    main()
