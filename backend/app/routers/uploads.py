import re
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.responses import FileResponse

from ..config import settings
from ..models import User
from ..schemas import ImageUploadOut
from ..security import get_current_user, require_roles

router = APIRouter(tags=["media"])

UPLOAD_NAME_RE = re.compile(r"^[a-f0-9]{32}\.(jpg|png|webp|gif)$")
STATIC_IMAGE_RE = re.compile(r"^[a-z0-9-]+\.svg$")

CONTENT_TYPES = {
    "jpg": "image/jpeg",
    "png": "image/png",
    "webp": "image/webp",
    "gif": "image/gif",
}
STATIC_IMAGES_DIR = Path(__file__).resolve().parent.parent / "static" / "product-images"


def _detect_image(data: bytes) -> tuple[str, str] | None:
    """Identify supported raster image formats by magic bytes only."""
    if len(data) >= 3 and data[:3] == b"\xff\xd8\xff":
        return "jpg", "image/jpeg"
    if len(data) >= 8 and data[:8] == b"\x89PNG\r\n\x1a\n":
        return "png", "image/png"
    if len(data) >= 6 and data[:6] in (b"GIF87a", b"GIF89a"):
        return "gif", "image/gif"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "webp", "image/webp"
    return None


async def _save_image(file: UploadFile) -> ImageUploadOut:
    limit = settings.max_upload_bytes
    data = await file.read(limit + 1)
    await file.close()
    if not data:
        raise HTTPException(status_code=400, detail="The uploaded file is empty")
    if len(data) > limit:
        max_mb = limit / (1024 * 1024)
        raise HTTPException(
            status_code=413,
            detail=f"Image is too large. Maximum size is {max_mb:.0f} MB.",
        )
    detected = _detect_image(data)
    if detected is None:
        raise HTTPException(
            status_code=415,
            detail="Unsupported image type. Use JPEG, PNG, WebP or GIF.",
        )
    extension, content_type = detected
    filename = f"{uuid.uuid4().hex}.{extension}"
    upload_dir = Path(settings.upload_dir)
    upload_dir.mkdir(parents=True, exist_ok=True)
    (upload_dir / filename).write_bytes(data)
    return ImageUploadOut(
        url=f"/api/uploads/{filename}",
        filename=filename,
        content_type=content_type,
        size=len(data),
    )


@router.post("/uploads/product", response_model=ImageUploadOut, status_code=201)
async def upload_product_image(
    file: UploadFile = File(...),
    current_user: User = Depends(require_roles("seller")),
):
    return await _save_image(file)


@router.post("/uploads/profile", response_model=ImageUploadOut, status_code=201)
async def upload_profile_image(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
):
    return await _save_image(file)


@router.get("/uploads/{filename}", include_in_schema=False)
def get_uploaded_image(filename: str):
    if not UPLOAD_NAME_RE.fullmatch(filename):
        raise HTTPException(status_code=404, detail="Image not found")
    path = Path(settings.upload_dir) / filename
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Image not found")
    extension = filename.rsplit(".", 1)[-1]
    return FileResponse(
        path,
        media_type=CONTENT_TYPES[extension],
        headers={"Cache-Control": "public, max-age=31536000, immutable"},
    )


@router.get("/product-images/{filename}", include_in_schema=False)
def get_product_image(filename: str):
    if not STATIC_IMAGE_RE.fullmatch(filename):
        raise HTTPException(status_code=404, detail="Image not found")
    path = STATIC_IMAGES_DIR / filename
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Image not found")
    return FileResponse(
        path,
        media_type="image/svg+xml",
        headers={"Cache-Control": "public, max-age=86400"},
    )
