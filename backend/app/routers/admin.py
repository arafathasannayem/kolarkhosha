from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from ..database import get_db
from ..models import Product, Report, User
from ..schemas import (
    AdminStatsOut,
    BanUpdate,
    ProductListOut,
    ReportListOut,
    ReportOut,
    ReportReview,
    ReportStatusFilter,
    RoleUpdate,
    UserListOut,
    UserOut,
)
from ..security import require_roles
from ..serializers import product_to_out, report_to_out

router = APIRouter(prefix="/admin", tags=["admin"])


def _escape_like(term: str) -> str:
    return term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def _load_report(db: Session, report_id: int) -> Report | None:
    return db.scalar(
        select(Report)
        .options(joinedload(Report.target), joinedload(Report.reporter))
        .where(Report.id == report_id)
    )


@router.get("/stats", response_model=AdminStatsOut)
def get_admin_stats(
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    total_users = db.scalar(select(func.count(User.id))) or 0
    banned_users = db.scalar(select(func.count(User.id)).where(User.is_banned.is_(True))) or 0
    total_products = db.scalar(select(func.count(Product.id))) or 0
    pending_reports = (
        db.scalar(select(func.count(Report.id)).where(Report.status == "pending")) or 0
    )
    total_reports = db.scalar(select(func.count(Report.id))) or 0
    return AdminStatsOut(
        total_users=int(total_users),
        banned_users=int(banned_users),
        total_products=int(total_products),
        pending_reports=int(pending_reports),
        total_reports=int(total_reports),
    )


@router.get("/users", response_model=UserListOut)
def list_users(
    search: str | None = Query(default=None, max_length=120),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=50, ge=1, le=100),
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    filters = []
    if search and search.strip():
        pattern = f"%{_escape_like(search.strip())}%"
        filters.append(
            or_(
                User.email.ilike(pattern, escape="\\"),
                User.full_name.ilike(pattern, escape="\\"),
                User.shop_name.ilike(pattern, escape="\\"),
            )
        )
    total = db.scalar(select(func.count(User.id)).where(*filters)) or 0
    users = db.scalars(
        select(User)
        .where(*filters)
        .order_by(User.id.asc())
        .offset((page - 1) * limit)
        .limit(limit)
    ).all()
    return UserListOut(
        items=[UserOut.model_validate(user) for user in users],
        page=page,
        limit=limit,
        total=total,
        has_more=page * limit < total,
    )


@router.patch("/users/{user_id}/role", response_model=UserOut)
def update_user_role(
    user_id: int,
    payload: RoleUpdate,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    if user_id == current_user.id:
        raise HTTPException(status_code=400, detail="You cannot change your own role")
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    user.role = payload.role
    db.commit()
    db.refresh(user)
    return user


@router.patch("/users/{user_id}/ban", response_model=UserOut)
def update_user_ban(
    user_id: int,
    payload: BanUpdate,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    if user_id == current_user.id:
        raise HTTPException(status_code=400, detail="You cannot ban your own account")
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    user.is_banned = payload.banned
    if payload.banned:
        user.banned_at = datetime.now(timezone.utc)
        user.ban_reason = payload.reason
    else:
        user.banned_at = None
        user.ban_reason = None
    db.commit()
    db.refresh(user)
    return user


@router.get("/reports", response_model=ReportListOut)
def list_reports(
    status: ReportStatusFilter = Query(default="all"),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=25, ge=1, le=100),
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    filters = []
    if status != "all":
        filters.append(Report.status == status)
    total = db.scalar(select(func.count(Report.id)).where(*filters)) or 0
    reports = db.scalars(
        select(Report)
        .options(joinedload(Report.target), joinedload(Report.reporter))
        .where(*filters)
        .order_by(Report.created_at.desc(), Report.id.desc())
        .offset((page - 1) * limit)
        .limit(limit)
    ).all()
    return ReportListOut(
        items=[report_to_out(report) for report in reports],
        page=page,
        limit=limit,
        total=total,
        has_more=page * limit < total,
    )


@router.patch("/reports/{report_id}", response_model=ReportOut)
def review_report(
    report_id: int,
    payload: ReportReview,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    report = _load_report(db, report_id)
    if report is None:
        raise HTTPException(status_code=404, detail="Report not found")
    if report.status != "pending":
        raise HTTPException(status_code=409, detail="Report has already been reviewed")

    target = db.get(User, report.target_user_id)
    if target is None:
        raise HTTPException(status_code=404, detail="Reported user not found")

    if payload.action == "strike":
        target.strike_count = (target.strike_count or 0) + 1
        report.status = "upheld"
        report.strike_awarded = True
    else:
        report.status = "dismissed"
        report.strike_awarded = False

    report.review_note = payload.note
    report.reviewed_by_id = current_user.id
    report.reviewed_at = datetime.now(timezone.utc)
    db.commit()

    refreshed = _load_report(db, report_id)
    return report_to_out(refreshed)


@router.get("/products", response_model=ProductListOut)
def list_all_products(
    search: str | None = Query(default=None, max_length=120),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=24, ge=1, le=100),
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    filters = []
    if search and search.strip():
        pattern = f"%{_escape_like(search.strip())}%"
        filters.append(
            or_(
                Product.name.ilike(pattern, escape="\\"),
                Product.category.ilike(pattern, escape="\\"),
            )
        )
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


@router.delete("/products/{product_id}", status_code=204)
def delete_any_product(
    product_id: int,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    product = db.get(Product, product_id)
    if product is None:
        raise HTTPException(status_code=404, detail="Product not found")
    db.delete(product)
    db.commit()
    return Response(status_code=204)
