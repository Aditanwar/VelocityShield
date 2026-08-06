import os
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    DATABASE_URL: str = os.getenv("DATABASE_URL", "postgresql://postgres:postgres_password_shield@postgres:5432/velocityshield")
    REDIS_URL: str = os.getenv("REDIS_URL", "redis://redis:6379/0")
    REDIS_HOST: str = os.getenv("REDIS_HOST", "redis")
    REDIS_PORT: int = int(os.getenv("REDIS_PORT", 6379))
    JWT_SECRET: str = os.getenv("JWT_SECRET", "super_secret_velocityshield_token_key_12345")
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development")
    API_PORT: int = int(os.getenv("API_PORT", 8000))
    ALGORITHM: str = "HS256"

    class Config:
        env_file = ".env"
        extra = "ignore"

settings = Settings()
