from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from ..config import settings
from ..database import get_db
from ..models import Product, User
from ..schemas import CategoryOut, ProductListOut, ProductOut
from ..security import get_optional_catalog_viewer
from ..serializers import product_to_out

router = APIRouter(prefix="/products", tags=["products"])

SortOption = Literal["newest", "price_asc", "price_desc", "rating_desc", "name_asc"]


def _escape_like(term: str) -> str:
    return term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


@router.get("", response_model=ProductListOut)
def list_products(
    response: Response,
    search: str | None = Query(default=None, max_length=120),
    category: str | None = Query(default=None, max_length=80),
    min_price: float | None = Query(default=None, ge=0),
    max_price: float | None = Query(default=None, ge=0),
    min_rating: float | None = Query(default=None, ge=0, le=5),
    sort: SortOption = Query(default="newest"),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=12, ge=1, le=48),
    viewer: User | None = Depends(get_optional_catalog_viewer),
    db: Session = Depends(get_db),
):
    if min_price is not None and max_price is not None and min_price > max_price:
        raise HTTPException(status_code=422, detail="min_price cannot be greater than max_price")

    filters = [Product.is_active.is_(True)]

    if search and search.strip():
        term = _escape_like(search.strip())
        pattern = f"%{term}%"
        filters.append(
            or_(
                Product.name.ilike(pattern, escape="\\"),
                Product.description.ilike(pattern, escape="\\"),
                Product.category.ilike(pattern, escape="\\"),
            )
        )

    if category and category.strip():
        filters.append(func.lower(Product.category) == category.strip().lower())

    if min_price is not None:
        filters.append(Product.price >= min_price)
    if max_price is not None:
        filters.append(Product.price <= max_price)
    if min_rating is not None:
        filters.append(Product.rating >= min_rating)

    if sort == "price_asc":
        ordering = (Product.price.asc(), Product.id.asc())
    elif sort == "price_desc":
        ordering = (Product.price.desc(), Product.id.asc())
    elif sort == "rating_desc":
        ordering = (Product.rating.desc(), Product.price.asc(), Product.id.asc())
    elif sort == "name_asc":
        ordering = (func.lower(Product.name).asc(), Product.id.asc())
    else:
        ordering = (Product.created_at.desc(), Product.id.desc())

    total = db.scalar(select(func.count(Product.id)).where(*filters)) or 0
    products = db.scalars(
        select(Product)
        .options(joinedload(Product.seller))
        .where(*filters)
        .order_by(*ordering)
        .offset((page - 1) * limit)
        .limit(limit)
    ).all()

    response.headers["Cache-Control"] = (
        f"private, max-age={settings.catalog_cache_seconds}, stale-while-revalidate=30"
    )
    response.headers["Vary"] = "Cookie"
    return ProductListOut(
        items=[product_to_out(product) for product in products],
        page=page,
        limit=limit,
        total=total,
        has_more=page * limit < total,
    )


@router.get("/categories", response_model=list[CategoryOut])
def list_categories(
    response: Response,
    viewer: User | None = Depends(get_optional_catalog_viewer),
    db: Session = Depends(get_db),
):
    rows = db.execute(
        select(Product.category, func.count(Product.id))
        .where(Product.is_active.is_(True))
        .group_by(Product.category)
        .order_by(func.lower(Product.category))
    ).all()
    response.headers["Cache-Control"] = f"private, max-age={settings.catalog_cache_seconds}"
    response.headers["Vary"] = "Cookie"
    return [CategoryOut(name=name, count=count) for name, count in rows]


@router.get("/{product_id}", response_model=ProductOut)
def get_product(
    product_id: int,
    response: Response,
    viewer: User | None = Depends(get_optional_catalog_viewer),
    db: Session = Depends(get_db),
):
    product = db.scalar(
        select(Product)
        .options(joinedload(Product.seller))
        .where(Product.id == product_id, Product.is_active.is_(True))
    )
    if product is None:
        raise HTTPException(status_code=404, detail="Product not found")
    response.headers["Cache-Control"] = (
        f"private, max-age={settings.catalog_cache_seconds}, stale-while-revalidate=30"
    )
    response.headers["Vary"] = "Cookie"
    return product_to_out(product)
