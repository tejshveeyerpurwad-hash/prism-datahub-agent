import os
import logging
from pydantic_settings import BaseSettings

logger = logging.getLogger("prism")

DEV_JWT_SECRET = "prism-dev-secret-change-in-production"


class Settings(BaseSettings):
    PROJECT_NAME: str = "PRISM"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api"

    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./prism_dev.db")
    REDIS_URL: str = os.getenv("REDIS_URL", "redis://localhost:6379/0")

    # LLM Settings
    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "mock-key")
    OPENAI_API_BASE: str = os.getenv("OPENAI_API_BASE", "https://api.openai.com/v1")
    LLM_MODEL: str = os.getenv("LLM_MODEL", "gpt-4-turbo")

    # DataHub Integration
    DATAHUB_GMS_URL: str = os.getenv("DATAHUB_GMS_URL", "http://localhost:8080")
    DATAHUB_GMS_TOKEN: str = os.getenv("DATAHUB_GMS_TOKEN", "")

    # Git Integration
    GITHUB_TOKEN: str = os.getenv("GITHUB_TOKEN", "")

    # JWT Authentication
    JWT_SECRET_KEY: str = os.getenv("JWT_SECRET_KEY", DEV_JWT_SECRET)
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    REMEMBER_ME_EXPIRE_DAYS: int = 30
    SESSION_TIMEOUT_MINUTES: int = 480

    # Email Verification
    EMAIL_VERIFICATION_REQUIRED: bool = False
    VERIFICATION_TOKEN_EXPIRE_HOURS: int = 48
    FRONTEND_URL: str = os.getenv("FRONTEND_URL", "http://localhost:5173")

    # Password Reset
    RESET_TOKEN_EXPIRE_HOURS: int = 1

    # SSO / OAuth
    SSO_GOOGLE_CLIENT_ID: str = os.getenv("SSO_GOOGLE_CLIENT_ID", "")
    SSO_GOOGLE_CLIENT_SECRET: str = os.getenv("SSO_GOOGLE_CLIENT_SECRET", "")
    SSO_MICROSOFT_CLIENT_ID: str = os.getenv("SSO_MICROSOFT_CLIENT_ID", "")
    SSO_MICROSOFT_CLIENT_SECRET: str = os.getenv("SSO_MICROSOFT_CLIENT_SECRET", "")
    SSO_MICROSOFT_TENANT_ID: str = os.getenv("SSO_MICROSOFT_TENANT_ID", "common")
    SSO_GITHUB_CLIENT_ID: str = os.getenv("SSO_GITHUB_CLIENT_ID", "")
    SSO_GITHUB_CLIENT_SECRET: str = os.getenv("SSO_GITHUB_CLIENT_SECRET", "")

    # Slack Integration
    SLACK_WEBHOOK_URL: str = os.getenv("SLACK_WEBHOOK_URL", "")
    SLACK_TOKEN: str = os.getenv("SLACK_TOKEN", "")

    # Microsoft Teams Integration
    TEAMS_WEBHOOK_URL: str = os.getenv("TEAMS_WEBHOOK_URL", "")

    # SMTP / Email
    SMTP_HOST: str = os.getenv("SMTP_HOST", "")
    SMTP_PORT: int = int(os.getenv("SMTP_PORT", "587"))
    SMTP_USER: str = os.getenv("SMTP_USER", "")
    SMTP_PASSWORD: str = os.getenv("SMTP_PASSWORD", "")
    SMTP_FROM: str = os.getenv("SMTP_FROM", "noreply@prism.ai")

    class Config:
        case_sensitive = True

    def check_secrets(self):
        if self.JWT_SECRET_KEY == DEV_JWT_SECRET:
            logger.warning("JWT_SECRET_KEY is using the development default. Set a strong secret in production.")
        if self.DATABASE_URL.startswith("sqlite"):
            logger.info("Using SQLite database (suitable for development only).")
        if self.OPENAI_API_KEY == "mock-key":
            logger.info("OPENAI_API_KEY is mock-key — LLM calls return deterministic mock responses.")
        if not self.DATAHUB_GMS_TOKEN or self.DATAHUB_GMS_URL == "http://localhost:8080":
            logger.info("DataHub client running in mock mode — no real DataHub connection.")


settings = Settings()
settings.check_secrets()
