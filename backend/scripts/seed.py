"""Create database tables and seed demo accounts, catalog data, images and sales history.

Usage (from backend/):
    python scripts/seed.py            # create missing tables/rows (idempotent)
    python scripts/seed.py --reset    # drop all tables, recreate, then seed
"""

import argparse
import random
import re
import sys
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sqlalchemy import func, select, text  # noqa: E402

from app.database import Base, SessionLocal, engine  # noqa: E402
from app.models import Product, Sale, User  # noqa: E402
from app.security import hash_password  # noqa: E402

DEMO_USERS = [
    {
        "email": "admin@kolarkhosha.dev",
        "password": "Admin123!",
        "full_name": "Site Admin",
        "role": "admin",
        "shop_name": None,
        "shop_bio": None,
    },
    {
        "email": "seller1@kolarkhosha.dev",
        "password": "Seller123!",
        "full_name": "Rahim Uddin",
        "role": "seller",
        "shop_name": "Apex Components",
        "shop_bio": "Performance CPUs, graphics cards and custom builds since 2019.",
    },
    {
        "email": "seller2@kolarkhosha.dev",
        "password": "Seller123!",
        "full_name": "Sadia Rahman",
        "role": "seller",
        "shop_name": "Nova PC Supply",
        "shop_bio": "Storage, memory, cases and peripherals for every budget.",
    },
    {
        "email": "customer@kolarkhosha.dev",
        "password": "Customer123!",
        "full_name": "Demo Customer",
        "role": "customer",
        "shop_name": None,
        "shop_bio": None,
    },
]

PRODUCTS_BY_SELLER = {
    "Apex Components": [
        ("AMD Ryzen 7 7800X3D", "CPU", "399.99", 14, "4.8", "8-core gaming processor with 3D V-Cache and AM5 socket."),
        ("Intel Core i5-14600KF", "CPU", "249.99", 22, "4.6", "14-core unlocked desktop CPU for gaming and productivity."),
        ("AMD Ryzen 5 7600", "CPU", "199.99", 30, "4.5", "6-core AM5 processor with bundled Wraith Stealth cooler."),
        ("NVIDIA GeForce RTX 4070 Super", "GPU", "599.99", 8, "4.7", "12GB GDDR6X graphics card for 1440p high-refresh gaming."),
        ("AMD Radeon RX 7800 XT", "GPU", "499.99", 11, "4.4", "16GB GDDR6 graphics card with strong raster performance."),
        ("NVIDIA GeForce RTX 4060", "GPU", "289.99", 19, "4.2", "Compact 8GB graphics card for 1080p gaming builds."),
        ("ASUS ROG Strix B650E-F", "Motherboard", "259.99", 12, "4.6", "AM5 ATX motherboard with PCIe 5.0 and Wi-Fi 6E."),
        ("MSI MAG B760 Tomahawk", "Motherboard", "169.99", 16, "4.5", "Intel LGA1700 DDR4 ATX motherboard with robust VRMs."),
        ("Gigabyte X670 Aorus Elite", "Motherboard", "289.99", 0, "4.3", "AM5 enthusiast board with dual PCIe 5.0 M.2 slots."),
        ("Corsair Vengeance DDR5 32GB", "RAM", "109.99", 40, "4.7", "2x16GB DDR5-6000 CL30 memory kit with EXPO support."),
        ("G.Skill Trident Z5 RGB 32GB", "RAM", "139.99", 18, "4.6", "2x16GB DDR5-6400 CL32 RGB memory kit."),
        ("Kingston Fury Beast 16GB", "RAM", "54.99", 50, "4.4", "2x8GB DDR4-3200 CL16 memory kit."),
        ("NZXT Kraken 240 AIO", "Cooling", "139.99", 15, "4.5", "240mm liquid CPU cooler with LCD display and quiet fans."),
        ("Noctua NH-D15 Chromax", "Cooling", "119.99", 20, "4.9", "Dual-tower air cooler with excellent thermal and noise performance."),
    ],
    "Nova PC Supply": [
        ("Samsung 990 Pro 2TB NVMe", "Storage", "189.99", 25, "4.8", "PCIe 4.0 NVMe SSD with up to 7,450 MB/s sequential reads."),
        ("WD Black SN850X 1TB", "Storage", "99.99", 35, "4.7", "Gaming-grade PCIe 4.0 NVMe SSD with heatsink option."),
        ("Crucial P3 Plus 1TB", "Storage", "64.99", 60, "4.2", "Budget PCIe 4.0 NVMe SSD for fast everyday storage."),
        ("Seagate BarraCuda 4TB HDD", "Storage", "84.99", 28, "4.3", "3.5-inch 7200 RPM hard drive for bulk storage."),
        ("Corsair RM750e 750W Gold", "Power Supply", "119.99", 17, "4.7", "Fully modular 80 Plus Gold ATX 3.0 power supply."),
        ("Seasonic Focus GX-850", "Power Supply", "149.99", 12, "4.6", "850W 80 Plus Gold unit with 10-year warranty."),
        ("Lian Li Lancool 216", "Case", "109.99", 21, "4.8", "Airflow-focused mid-tower ATX case with two 160mm fans."),
        ("Fractal Design North", "Case", "129.99", 9, "4.6", "Compact ATX case with walnut wood front panel."),
        ("Logitech G Pro X Superlight 2", "Peripherals", "159.99", 24, "4.7", "Ultra-light wireless gaming mouse at 60 grams."),
        ("Keychron Q1 Pro Keyboard", "Peripherals", "199.99", 10, "4.6", "Wireless gasket-mounted 75% mechanical keyboard."),
        ("Dell Alienware AW2724DM", "Monitor", "329.99", 7, "4.4", "27-inch 1440p 180Hz Fast IPS gaming monitor."),
        ("LG UltraGear 27GR83Q", "Monitor", "299.99", 6, "4.5", "27-inch QHD 240Hz IPS gaming monitor with USB hub."),
    ],
}

BUYER_NAMES = [
    "Demo Customer",
    "Ayesha Karim",
    "Tanvir Hasan",
    "Nadia Chowdhury",
    "Imran Hossain",
    "Sara Ahmed",
    "Rafiul Islam",
    "Mehedi Hasan",
    "Farzana Akter",
    "Arif Mahmud",
]


def product_slug(name: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    return slug or "product"


def product_image_url(name: str) -> str:
    return f"/api/product-images/{product_slug(name)}.svg"


def apply_schema_updates() -> None:
    """Apply additive iteration-2 schema changes to existing databases."""
    Base.metadata.create_all(bind=engine)
    statements = [
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url VARCHAR(500)",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS is_banned BOOLEAN NOT NULL DEFAULT FALSE",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS banned_at TIMESTAMPTZ",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS ban_reason TEXT",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS strike_count INTEGER NOT NULL DEFAULT 0",
        "CREATE INDEX IF NOT EXISTS ix_users_is_banned ON users (is_banned)",
    ]
    with engine.begin() as conn:
        for statement in statements:
            conn.execute(text(statement))


def enable_search_indexes() -> None:
    try:
        with engine.begin() as conn:
            conn.execute(text("CREATE EXTENSION IF NOT EXISTS pg_trgm"))
            conn.execute(
                text(
                    "CREATE INDEX IF NOT EXISTS ix_products_name_trgm "
                    "ON products USING gin (lower(name) gin_trgm_ops)"
                )
            )
            conn.execute(
                text(
                    "CREATE INDEX IF NOT EXISTS ix_products_description_trgm "
                    "ON products USING gin (lower(description) gin_trgm_ops)"
                )
            )
    except Exception as exc:  # pragma: no cover - depends on DB privileges
        print(f"[warn] Could not create pg_trgm indexes (ILIKE search still works): {exc}")


def seed_sales(db) -> int:
    existing_sales = db.scalar(select(func.count(Sale.id))) or 0
    if existing_sales > 0:
        return 0

    products = db.scalars(select(Product).order_by(Product.id.asc())).all()
    if not products:
        return 0

    rng = random.Random(2026)
    now = datetime.now(timezone.utc)
    created = 0
    for index, product in enumerate(products):
        sale_count = 2 + (index % 4)
        for _ in range(sale_count):
            quantity = rng.randint(1, 3)
            unit_price = product.price
            total_amount = (unit_price * quantity).quantize(Decimal("0.01"))
            buyer = BUYER_NAMES[rng.randrange(len(BUYER_NAMES))]
            sold_at = now - timedelta(
                days=rng.randint(1, 120),
                hours=rng.randint(0, 23),
                minutes=rng.randint(0, 59),
            )
            db.add(
                Sale(
                    seller_id=product.seller_id,
                    product_id=product.id,
                    product_name=product.name,
                    category=product.category,
                    buyer_name=buyer,
                    quantity=quantity,
                    unit_price=unit_price,
                    total_amount=total_amount,
                    sold_at=sold_at,
                )
            )
            created += 1
    db.commit()
    return created


def seed(reset: bool = False) -> None:
    if reset:
        Base.metadata.drop_all(bind=engine)
        Base.metadata.create_all(bind=engine)
    apply_schema_updates()
    enable_search_indexes()

    with SessionLocal() as db:
        users_by_email: dict[str, User] = {}
        created_users = 0
        for demo in DEMO_USERS:
            user = db.scalar(select(User).where(User.email == demo["email"]))
            if user is None:
                user = User(
                    email=demo["email"],
                    password_hash=hash_password(demo["password"]),
                    full_name=demo["full_name"],
                    role=demo["role"],
                    shop_name=demo["shop_name"],
                    shop_bio=demo["shop_bio"],
                )
                db.add(user)
                db.flush()
                created_users += 1
            users_by_email[user.email] = user
        db.commit()

        created_products = 0
        updated_images = 0
        for shop_name, items in PRODUCTS_BY_SELLER.items():
            seller = next(
                user
                for user in users_by_email.values()
                if user.role == "seller" and user.shop_name == shop_name
            )
            for name, category, price, stock, rating, description in items:
                image_url = product_image_url(name)
                product = db.scalar(
                    select(Product).where(
                        Product.seller_id == seller.id, Product.name == name
                    )
                )
                if product is not None:
                    if not product.image_url:
                        product.image_url = image_url
                        updated_images += 1
                    continue
                db.add(
                    Product(
                        seller_id=seller.id,
                        name=name,
                        description=description,
                        category=category,
                        price=Decimal(price),
                        stock=stock,
                        image_url=image_url,
                        rating=Decimal(rating),
                        is_active=True,
                    )
                )
                created_products += 1
        db.commit()
        created_sales = seed_sales(db)

    print(
        f"Seed complete: {created_users} new users, {created_products} new products, "
        f"{updated_images} product images populated, {created_sales} sales records created."
    )
    print("Demo accounts:")
    for demo in DEMO_USERS:
        print(f"  {demo['role']:8s} {demo['email']} / {demo['password']}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Seed the Kolarkhosha database")
    parser.add_argument("--reset", action="store_true", help="Drop and recreate all tables first")
    args = parser.parse_args()
    seed(reset=args.reset)
