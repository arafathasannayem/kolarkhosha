from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from ..database import get_db
from ..models import Product, Sale, User
from ..schemas import (
    ProductCreate,
    ProductListOut,
    ProductOut,
    ProductUpdate,
    SaleListOut,
    SaleOut,
    SellerStatsOut,
)
from ..security import require_roles
from ..serializers import product_to_out

router = APIRouter(prefix="/seller", tags=["seller"])


@router.get("/stats", response_model=SellerStatsOut)
def get_seller_stats(
    current_user: User = Depends(require_roles("seller")),
    db: Session = Depends(get_db),
):
    totals = db.execute(
        select(
            func.count(Sale.id),
            func.coalesce(func.sum(Sale.total_amount), 0),
            func.coalesce(func.sum(Sale.quantity), 0),
        ).where(Sale.seller_id == current_user.id)
    ).one()
    products_count = (
        db.scalar(select(func.count(Product.id)).where(Product.seller_id == current_user.id))
        or 0
    )
    return SellerStatsOut(
        total_sales=int(totals[0] or 0),
        total_revenue=Decimal(str(totals[1] or 0)),
        units_sold=int(totals[2] or 0),
        products_count=int(products_count),
    )


@router.get("/sales", response_model=SaleListOut)
def list_seller_sales(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=10, ge=1, le=100),
    current_user: User = Depends(require_roles("seller")),
    db: Session = Depends(get_db),
):
    filters = [Sale.seller_id == current_user.id]
    total = db.scalar(select(func.count(Sale.id)).where(*filters)) or 0
    sales = db.scalars(
        select(Sale)
        .where(*filters)
        .order_by(Sale.sold_at.desc(), Sale.id.desc())
        .offset((page - 1) * limit)
        .limit(limit)
    ).all()
    return SaleListOut(
        items=[SaleOut.model_validate(sale) for sale in sales],
        page=page,
        limit=limit,
        total=total,
        has_more=page * limit < total,
    )


@router.get("/products", response_model=ProductListOut)
def list_own_products(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=24, ge=1, le=100),
    current_user: User = Depends(require_roles("seller")),
    db: Session = Depends(get_db),
):
    filters = [Product.seller_id == current_user.id]
    total = db.scalar(select(func.count(Product.id)).where(*filters)) or 0
    products = db.scalars(
        select(Product)
        .options(joinedload(Product.seller))
        .where(*filters)
        .order_by(Product.created_at.desc(), Product.id.desc())
        .offset((page - 1) * limit)
        .limit(limit)
    ).all()
    return ProductListOut(
        items=[product_to_out(product) for product in products],
        page=page,
        limit=limit,
        total=total,
        has_more=page * limit < total,
    )


@router.post("/products", response_model=ProductOut, status_code=201)
def create_product(
    payload: ProductCreate,
    current_user: User = Depends(require_roles("seller")),
    db: Session = Depends(get_db),
):
    product = Product(
        seller_id=current_user.id,
        name=payload.name.strip(),
        description=payload.description.strip(),
        category=payload.category.strip(),
        price=payload.price,
        stock=payload.stock,
        image_url=payload.image_url,
        rating=Decimal("0.0"),
        is_active=True,
    )
    db.add(product)
    db.commit()
    product = db.scalar(
        select(Product).options(joinedload(Product.seller)).where(Product.id == product.id)
    )
    return product_to_out(product)


@router.patch("/products/{product_id}", response_model=ProductOut)
def update_product(
    product_id: int,
    payload: ProductUpdate,
    current_user: User = Depends(require_roles("seller")),
    db: Session = Depends(get_db),
):
    product = db.scalar(
        select(Product)
        .options(joinedload(Product.seller))
        .where(Product.id == product_id, Product.seller_id == current_user.id)
    )
    if product is None:
        raise HTTPException(status_code=404, detail="Product not found")

    data = payload.model_dump(exclude_unset=True)
    for field in ("name", "category", "description"):
        if field in data:
            data[field] = data[field].strip()

    for field, value in data.items():
        setattr(product, field, value)

    db.commit()
    product = db.scalar(
        select(Product).options(joinedload(Product.seller)).where(Product.id == product.id)
    )
    return product_to_out(product)


@router.delete("/products/{product_id}", status_code=204)
def delete_product(
    product_id: int,
    current_user: User = Depends(require_roles("seller")),
    db: Session = Depends(get_db),
):
    product = db.scalar(
        select(Product).where(
            Product.id == product_id, Product.seller_id == current_user.id
        )
    )
    if product is None:
        raise HTTPException(status_code=404, detail="Product not found")
    db.delete(product)
    db.commit()
    return Response(status_code=204)
