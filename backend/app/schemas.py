from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

RoleName = Literal["customer", "seller", "admin"]
ReportAction = Literal["dismiss", "strike"]
ReportStatusFilter = Literal["all", "pending", "upheld", "dismissed"]


def _clean_required(value: str, field_name: str) -> str:
    cleaned = value.strip()
    if not cleaned:
        raise ValueError(f"{field_name} cannot be blank")
    return cleaned


def _validate_image_url(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    if not (
        cleaned.startswith("http://")
        or cleaned.startswith("https://")
        or cleaned.startswith("/")
    ):
        raise ValueError("image_url must start with http://, https:// or /")
    return cleaned


class UserRegister(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=120)

    @field_validator("full_name")
    @classmethod
    def clean_full_name(cls, value: str) -> str:
        return _clean_required(value, "full_name")


class UserLogin(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr
    full_name: str
    role: str
    shop_name: str | None = None
    shop_bio: str | None = None
    avatar_url: str | None = None
    is_banned: bool = False
    banned_at: datetime | None = None
    ban_reason: str | None = None
    strike_count: int = 0
    created_at: datetime


class ProfileUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    email: EmailStr | None = None
    shop_name: str | None = Field(default=None, max_length=120)
    shop_bio: str | None = Field(default=None, max_length=2000)
    avatar_url: str | None = Field(default=None, max_length=500)

    @field_validator("full_name", "email")
    @classmethod
    def reject_null(cls, value):
        if value is None:
            raise ValueError("cannot be null")
        return value

    @field_validator("full_name")
    @classmethod
    def clean_full_name(cls, value: str | None) -> str | None:
        return _clean_required(value, "full_name") if value is not None else None

    @field_validator("avatar_url")
    @classmethod
    def clean_avatar_url(cls, value: str | None) -> str | None:
        return _validate_image_url(value)


class RoleUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    role: RoleName


class BanUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    banned: bool
    reason: str | None = Field(default=None, max_length=500)

    @field_validator("reason")
    @classmethod
    def clean_reason(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class ProductBase(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=2, max_length=200)
    description: str = Field(default="", max_length=5000)
    category: str = Field(min_length=2, max_length=80)
    price: Decimal = Field(ge=0, le=9_999_999, decimal_places=2)
    stock: int = Field(ge=0, le=1_000_000)
    image_url: str | None = Field(default=None, max_length=500)

    @field_validator("name", "category")
    @classmethod
    def clean_name_category(cls, value: str, info) -> str:
        return _clean_required(value, info.field_name)

    @field_validator("description")
    @classmethod
    def clean_description(cls, value: str) -> str:
        return value.strip()

    @field_validator("image_url")
    @classmethod
    def clean_image_url(cls, value: str | None) -> str | None:
        return _validate_image_url(value)


class ProductCreate(ProductBase):
    pass


class ProductUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, min_length=2, max_length=200)
    description: str | None = Field(default=None, max_length=5000)
    category: str | None = Field(default=None, min_length=2, max_length=80)
    price: Decimal | None = Field(default=None, ge=0, le=9_999_999, decimal_places=2)
    stock: int | None = Field(default=None, ge=0, le=1_000_000)
    image_url: str | None = Field(default=None, max_length=500)

    @field_validator("name", "category", "description", "price", "stock")
    @classmethod
    def reject_nulls(cls, value):
        if value is None:
            raise ValueError("cannot be null")
        return value

    @field_validator("name", "category")
    @classmethod
    def clean_name_category(cls, value: str | None) -> str | None:
        return _clean_required(value, "field") if value is not None else None

    @field_validator("description")
    @classmethod
    def clean_description(cls, value: str | None) -> str | None:
        return value.strip() if value is not None else None

    @field_validator("image_url")
    @classmethod
    def clean_image_url(cls, value: str | None) -> str | None:
        return _validate_image_url(value)


class ProductOut(BaseModel):
    id: int
    seller_id: int
    seller_name: str
    name: str
    description: str
    category: str
    price: Decimal
    stock: int
    image_url: str | None = None
    rating: float
    is_active: bool
    created_at: datetime


class ProductListOut(BaseModel):
    items: list[ProductOut]
    page: int
    limit: int
    total: int
    has_more: bool


class CategoryOut(BaseModel):
    name: str
    count: int


class UserListOut(BaseModel):
    items: list[UserOut]
    page: int
    limit: int
    total: int
    has_more: bool


class ImageUploadOut(BaseModel):
    url: str
    filename: str
    content_type: str
    size: int


class SaleOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    product_id: int | None = None
    product_name: str
    category: str
    buyer_name: str
    quantity: int
    unit_price: Decimal
    total_amount: Decimal
    sold_at: datetime


class SaleListOut(BaseModel):
    items: list[SaleOut]
    page: int
    limit: int
    total: int
    has_more: bool


class SellerStatsOut(BaseModel):
    total_sales: int
    total_revenue: Decimal
    units_sold: int
    products_count: int


class AdminStatsOut(BaseModel):
    total_users: int
    banned_users: int
    total_products: int
    pending_reports: int
    total_reports: int


class SellerPublicOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    shop_name: str | None = None
    avatar_url: str | None = None
    is_banned: bool = False


class ReportCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    target_user_id: int = Field(gt=0)
    reason: Literal["fraud", "counterfeit", "abuse", "spam", "other"]
    description: str = Field(min_length=10, max_length=2000)

    @field_validator("description")
    @classmethod
    def clean_description(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 10:
            raise ValueError("description must be at least 10 characters")
        return cleaned


class ReportReview(BaseModel):
    model_config = ConfigDict(extra="forbid")

    action: ReportAction
    note: str | None = Field(default=None, max_length=1000)

    @field_validator("note")
    @classmethod
    def clean_note(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class ReportUserOut(BaseModel):
    id: int
    full_name: str
    email: EmailStr
    role: str
    shop_name: str | None = None
    avatar_url: str | None = None
    is_banned: bool = False
    strike_count: int = 0


class ReportOut(BaseModel):
    id: int
    reporter: ReportUserOut | None = None
    reporter_name: str
    target: ReportUserOut
    reason: str
    description: str
    status: str
    strike_awarded: bool = False
    review_note: str | None = None
    reviewed_at: datetime | None = None
    created_at: datetime


class ReportListOut(BaseModel):
    items: list[ReportOut]
    page: int
    limit: int
    total: int
    has_more: bool
