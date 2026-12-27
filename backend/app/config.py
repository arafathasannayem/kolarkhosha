from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BASE_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    database_url: str = (
        "postgresql+psycopg://kolarkhosha:kolarkhosha_dev@localhost:5433/kolarkhosha"
    )
    jwt_secret: str = "dev-secret-change-me"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 60 * 24 * 7

    cookie_name: str = "kolarkhosha_session"
    cookie_secure: bool = False

    enforce_https: bool = False
    trust_proxy_headers: bool = False
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    auth_rate_limit_max: int = 20
    auth_rate_limit_window_seconds: int = 300
    catalog_cache_seconds: int = 15

    upload_dir: str = str(BASE_DIR / "uploads")
    max_upload_bytes: int = 5 * 1024 * 1024

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
