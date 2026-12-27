from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Report, User
from ..schemas import ReportCreate, ReportOut, SellerPublicOut
from ..security import require_roles
from ..serializers import report_to_out

router = APIRouter(prefix="/reports", tags=["reports"])

REPORT_REASONS = {"fraud", "counterfeit", "abuse", "spam", "other"}


@router.get("/sellers", response_model=list[SellerPublicOut])
def list_reportable_sellers(
    current_user: User = Depends(require_roles("customer", "seller")),
    db: Session = Depends(get_db),
):
    query = select(User).where(User.role == "seller")
    if current_user.role == "seller":
        query = query.where(User.id != current_user.id)
    sellers = db.scalars(query.order_by(User.shop_name.asc().nulls_last(), User.full_name.asc())).all()
    return sellers


@router.post("", response_model=ReportOut, status_code=201)
def submit_report(
    payload: ReportCreate,
    current_user: User = Depends(require_roles("customer", "seller")),
    db: Session = Depends(get_db),
):
    target = db.get(User, payload.target_user_id)
    if target is None:
        raise HTTPException(status_code=404, detail="User not found")
    if target.id == current_user.id:
        raise HTTPException(status_code=400, detail="You cannot report your own account")
    if target.role != "seller":
        raise HTTPException(
            status_code=400, detail="Only seller accounts can be reported"
        )
    if payload.reason not in REPORT_REASONS:
        raise HTTPException(status_code=422, detail="Invalid report reason")

    existing = db.scalar(
        select(Report.id).where(
            Report.reporter_id == current_user.id,
            Report.target_user_id == target.id,
            Report.status == "pending",
        )
    )
    if existing is not None:
        raise HTTPException(
            status_code=409,
            detail="You already have a pending report against this seller",
        )

    report = Report(
        reporter_id=current_user.id,
        reporter_name=current_user.full_name,
        target_user_id=target.id,
        reason=payload.reason,
        description=payload.description,
        status="pending",
    )
    db.add(report)
    db.commit()
    db.refresh(report)
    report.reporter = current_user
    report.target = target
    return report_to_out(report)
