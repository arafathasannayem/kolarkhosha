from .models import Product, Report, User
from .schemas import ProductOut, ReportOut, ReportUserOut

# Stable local placeholder assets served by /api/product-images/<slug>.svg.
# They guarantee every API product has a valid, renderable image URL.
CATEGORY_IMAGE_SLUGS = {
    "cpu": "cpu",
    "gpu": "gpu",
    "motherboard": "motherboard",
    "ram": "ram",
    "storage": "storage",
    "power supply": "power-supply",
    "case": "case",
    "cooling": "cooling",
    "peripherals": "peripherals",
    "monitor": "monitor",
}


def fallback_product_image(category: str | None) -> str:
    key = (category or "").strip().lower()
    slug = CATEGORY_IMAGE_SLUGS.get(key, "generic")
    return f"/api/product-images/{slug}.svg"


def product_to_out(product: Product) -> ProductOut:
    seller = product.seller
    seller_name = "Unknown seller"
    if seller is not None:
        seller_name = seller.shop_name or seller.full_name

    return ProductOut(
        id=product.id,
        seller_id=product.seller_id,
        seller_name=seller_name,
        name=product.name,
        description=product.description,
        category=product.category,
        price=product.price,
        stock=product.stock,
        image_url=product.image_url or fallback_product_image(product.category),
        rating=float(product.rating),
        is_active=product.is_active,
        created_at=product.created_at,
    )


def _report_user_out(user: User) -> ReportUserOut:
    return ReportUserOut(
        id=user.id,
        full_name=user.full_name,
        email=user.email,
        role=user.role,
        shop_name=user.shop_name,
        avatar_url=user.avatar_url,
        is_banned=user.is_banned,
        strike_count=user.strike_count,
    )


def report_to_out(report: Report) -> ReportOut:
    return ReportOut(
        id=report.id,
        reporter=_report_user_out(report.reporter) if report.reporter is not None else None,
        reporter_name=report.reporter_name,
        target=_report_user_out(report.target),
        reason=report.reason,
        description=report.description,
        status=report.status,
        strike_awarded=report.strike_awarded,
        review_note=report.review_note,
        reviewed_at=report.reviewed_at,
        created_at=report.created_at,
    )
