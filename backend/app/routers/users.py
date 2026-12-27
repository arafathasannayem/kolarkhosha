from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import User
from ..schemas import ProfileUpdate, UserOut
from ..security import get_current_user

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/me", response_model=UserOut)
def get_profile(current_user: User = Depends(get_current_user)):
    return current_user


@router.patch("/me", response_model=UserOut)
def update_profile(
    payload: ProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    data = payload.model_dump(exclude_unset=True)

    if current_user.role != "seller" and ("shop_name" in data or "shop_bio" in data):
        raise HTTPException(
            status_code=400, detail="Shop profile fields are only available to sellers"
        )

    if "email" in data:
        new_email = data["email"].strip().lower()
        duplicate = db.scalar(
            select(User).where(
                func.lower(User.email) == new_email, User.id != current_user.id
            )
        )
        if duplicate is not None:
            raise HTTPException(status_code=409, detail="That email is already in use")
        data["email"] = new_email

    if "full_name" in data:
        data["full_name"] = data["full_name"].strip()

    if "shop_name" in data:
        shop_name = (data["shop_name"] or "").strip()
        if not shop_name:
            raise HTTPException(status_code=422, detail="Shop name cannot be blank")
        data["shop_name"] = shop_name

    if "shop_bio" in data:
        shop_bio = (data["shop_bio"] or "").strip()
        data["shop_bio"] = shop_bio or None

    for field, value in data.items():
        setattr(current_user, field, value)

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="That email is already in use")
    db.refresh(current_user)
    return current_user
