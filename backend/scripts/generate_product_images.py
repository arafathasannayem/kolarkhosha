"""Generate local SVG product images for seeded catalog products.

Run from backend/:  python scripts/generate_product_images.py
The generated files live in backend/app/static/product-images and are served
by GET /api/product-images/<slug>.svg.
"""

import html
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from seed import PRODUCTS_BY_SELLER, product_slug  # noqa: E402

OUT_DIR = Path(__file__).resolve().parents[1] / "app" / "static" / "product-images"

PALETTES = {
    "CPU": ("#3b1d8f", "#7c3aed", "#c4b5fd"),
    "GPU": ("#7a103f", "#db2777", "#fda4af"),
    "Motherboard": ("#064e3b", "#059669", "#6ee7b7"),
    "RAM": ("#172554", "#2563eb", "#93c5fd"),
    "Storage": ("#713f12", "#d97706", "#fcd34d"),
    "Power Supply": ("#7f1d1d", "#dc2626", "#fca5a5"),
    "Case": ("#1f2937", "#475569", "#cbd5e1"),
    "Cooling": ("#164e63", "#0891b2", "#67e8f9"),
    "Peripherals": ("#581c87", "#9333ea", "#f0abfc"),
    "Monitor": ("#312e81", "#4f46e5", "#a5b4fc"),
}

DEFAULTS = [
    ("cpu", "CPU", "Processors"),
    ("gpu", "GPU", "Graphics Cards"),
    ("motherboard", "Motherboard", "Motherboards"),
    ("ram", "RAM", "Memory Kits"),
    ("storage", "Storage", "Storage"),
    ("power-supply", "Power Supply", "Power Supplies"),
    ("case", "Case", "PC Cases"),
    ("cooling", "Cooling", "Cooling"),
    ("peripherals", "Peripherals", "Peripherals"),
    ("monitor", "Monitor", "Monitors"),
    ("generic", "PC Parts", "Computer Parts"),
]


def art_svg(category: str, accent: str, light: str) -> str:
    """Return a simple stylised hardware illustration centered in the card."""
    c = category
    if c == "CPU":
        pins = "".join(
            f'<rect x="{250 + i * 16}" y="176" width="6" height="20" rx="2" fill="{light}" opacity=".55"/>'
            f'<rect x="{250 + i * 16}" y="304" width="6" height="20" rx="2" fill="{light}" opacity=".55"/>'
            for i in range(18)
        )
        return (
            f'{pins}<rect x="244" y="190" width="312" height="120" rx="16" fill="#0c0a18" stroke="{light}" stroke-width="4"/>'
            f'<rect x="276" y="216" width="248" height="68" rx="8" fill="{accent}" opacity=".65"/>'
            f'<text x="400" y="260" text-anchor="middle" font-family="Arial, sans-serif" font-size="34" font-weight="800" fill="#fff">CPU</text>'
        )
    if c == "GPU":
        return (
            f'<rect x="170" y="190" width="460" height="120" rx="18" fill="#0c0a18" stroke="{light}" stroke-width="4"/>'
            f'<circle cx="286" cy="250" r="40" fill="{accent}" opacity=".75"/>'
            f'<circle cx="430" cy="250" r="40" fill="{accent}" opacity=".75"/>'
            f'<circle cx="286" cy="250" r="13" fill="#0c0a18"/>'
            f'<circle cx="430" cy="250" r="13" fill="#0c0a18"/>'
            f'<rect x="170" y="302" width="26" height="42" rx="5" fill="{light}" opacity=".7"/>'
            f'<rect x="486" y="200" width="108" height="16" rx="7" fill="{light}" opacity=".55"/>'
        )
    if c == "Motherboard":
        slots = "".join(
            f'<rect x="{240 + i * 68}" y="204" width="36" height="98" rx="5" fill="{accent}" opacity=".65"/>'
            for i in range(5)
        )
        return (
            f'<rect x="206" y="172" width="388" height="164" rx="16" fill="#0c0a18" stroke="{light}" stroke-width="4"/>'
            f'{slots}<circle cx="540" cy="210" r="14" fill="{light}" opacity=".65"/>'
            f'<rect x="226" y="290" width="140" height="26" rx="5" fill="{accent}" opacity=".55"/>'
        )
    if c == "RAM":
        sticks = "".join(
            f'<rect x="{250 + i * 110}" y="180" width="62" height="140" rx="8" fill="#0c0a18" stroke="{light}" stroke-width="4"/>'
            + "".join(
                f'<rect x="{258 + i * 110}" y="{202 + j * 22}" width="46" height="12" rx="3" fill="{accent}" opacity=".7"/>'
                for j in range(4)
            )
            for i in range(3)
        )
        return sticks
    if c == "Storage":
        return (
            f'<rect x="194" y="196" width="412" height="108" rx="14" fill="#0c0a18" stroke="{light}" stroke-width="4"/>'
            f'<rect x="222" y="222" width="122" height="56" rx="7" fill="{accent}" opacity=".7"/>'
            f'<rect x="366" y="222" width="86" height="16" rx="5" fill="{light}" opacity=".55"/>'
            f'<rect x="366" y="250" width="146" height="16" rx="5" fill="{light}" opacity=".35"/>'
            f'<text x="283" y="258" text-anchor="middle" font-family="Arial, sans-serif" font-size="19" font-weight="800" fill="#fff">NVMe</text>'
        )
    if c == "Power Supply":
        return (
            f'<rect x="250" y="176" width="300" height="152" rx="16" fill="#0c0a18" stroke="{light}" stroke-width="4"/>'
            f'<circle cx="400" cy="252" r="50" fill="none" stroke="{accent}" stroke-width="8"/>'
            f'<circle cx="400" cy="252" r="20" fill="{light}" opacity=".6"/>'
            f'<path d="M400 202v26M450 252h-26M400 302v-26M350 252h26" stroke="{light}" stroke-width="5" opacity=".7"/>'
        )
    if c == "Case":
        return (
            f'<rect x="290" y="154" width="220" height="194" rx="14" fill="#0c0a18" stroke="{light}" stroke-width="4"/>'
            f'<rect x="318" y="180" width="164" height="142" rx="9" fill="{accent}" opacity=".45"/>'
            f'<circle cx="400" cy="224" r="27" fill="none" stroke="{light}" stroke-width="5" opacity=".75"/>'
            f'<circle cx="400" cy="294" r="27" fill="none" stroke="{light}" stroke-width="5" opacity=".75"/>'
            f'<circle cx="364" cy="174" r="3" fill="{light}"/><circle cx="378" cy="174" r="3" fill="{light}"/>'
        )
    if c == "Cooling":
        blades = "".join(
            f'<path d="M400 252 L400 200 Q430 210 424 240 Z" fill="{accent}" opacity=".75" transform="rotate({a} 400 252)"/>'
            for a in range(0, 360, 60)
        )
        return (
            f'<circle cx="400" cy="252" r="76" fill="#0c0a18" stroke="{light}" stroke-width="5"/>'
            f'{blades}<circle cx="400" cy="252" r="18" fill="{light}"/>'
        )
    if c == "Peripherals":
        return (
            f'<rect x="214" y="198" width="372" height="110" rx="16" fill="#0c0a18" stroke="{light}" stroke-width="4"/>'
            + "".join(
                f'<rect x="{238 + col * 34}" y="{218 + row * 30}" width="24" height="19" rx="5" fill="{accent}" opacity=".65"/>'
                for row in range(3)
                for col in range(8)
            )
            + f'<rect x="374" y="264" width="76" height="19" rx="5" fill="{light}" opacity=".55"/>'
        )
    if c == "Monitor":
        return (
            f'<rect x="220" y="168" width="360" height="156" rx="14" fill="#0c0a18" stroke="{light}" stroke-width="4"/>'
            f'<rect x="240" y="188" width="320" height="116" rx="6" fill="{accent}" opacity=".55"/>'
            f'<rect x="380" y="324" width="40" height="24" fill="{light}" opacity=".65"/>'
            f'<rect x="330" y="346" width="140" height="10" rx="5" fill="{light}" opacity=".55"/>'
        )
    return (
        f'<rect x="308" y="188" width="184" height="124" rx="18" fill="#0c0a18" stroke="{light}" stroke-width="5"/>'
        f'<text x="400" y="262" text-anchor="middle" font-family="Arial, sans-serif" font-size="30" font-weight="800" fill="{light}">PC</text>'
    )


def make_svg(title: str, category: str, subtitle: str = "") -> str:
    start, end, light = PALETTES.get(category, ("#2e1065", "#7c3aed", "#ddd6fe"))
    safe_title = html.escape(title)
    words = safe_title.split()
    lines = []
    current = ""
    for word in words:
        if len(current) + len(word) + 1 <= 28:
            current = f"{current} {word}".strip()
        else:
            lines.append(current)
            current = word
    if current:
        lines.append(current)
    lines = lines[:2]
    title_svg = "".join(
        f'<text x="56" y="{386 + i * 42}" font-family="Arial, Helvetica, sans-serif" font-size="34" font-weight="800" fill="#ffffff">{html.escape(line)}</text>'
        for i, line in enumerate(lines)
    )
    safe_category = html.escape(category.upper())
    safe_sub = html.escape(subtitle or "KOLARKHOSHA MARKETPLACE")
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500" role="img" aria-label="{safe_title}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="{start}"/>
      <stop offset="55%" stop-color="{end}"/>
      <stop offset="100%" stop-color="#0b0a16"/>
    </linearGradient>
    <radialGradient id="glow" cx="78%" cy="22%" r="55%">
      <stop offset="0%" stop-color="{light}" stop-opacity=".45"/>
      <stop offset="100%" stop-color="{light}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="800" height="500" fill="url(#bg)"/>
  <rect width="800" height="500" fill="url(#glow)"/>
  <circle cx="684" cy="82" r="128" fill="{light}" opacity=".12"/>
  <circle cx="112" cy="122" r="72" fill="{light}" opacity=".08"/>
  <g transform="translate(0 6)">{art_svg(category, end, light)}</g>
  <rect x="48" y="42" width="196" height="32" rx="16" fill="#0b0a16" opacity=".6"/>
  <text x="146" y="63" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="15" font-weight="700" letter-spacing="1.5" fill="{light}">{safe_category}</text>
  {title_svg}
  <text x="56" y="466" font-family="Arial, Helvetica, sans-serif" font-size="16" font-weight="600" letter-spacing="1.2" fill="#ffffff" opacity=".7">{safe_sub}</text>
</svg>
'''


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    count = 0
    for category_items in PRODUCTS_BY_SELLER.values():
        for name, category, _price, _stock, _rating, _description in category_items:
            path = OUT_DIR / f"{product_slug(name)}.svg"
            path.write_text(make_svg(name, category, "KOLARKHOSHA  •  PC PARTS"), encoding="utf-8")
            count += 1
    for slug, category, label in DEFAULTS:
        path = OUT_DIR / f"{slug}.svg"
        path.write_text(make_svg(label, category, "KOLARKHOSHA  •  PC PARTS"), encoding="utf-8")
        count += 1
    print(f"Generated {count} product images in {OUT_DIR}")


if __name__ == "__main__":
    main()
