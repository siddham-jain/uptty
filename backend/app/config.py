from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql+asyncpg://uptime:uptime@db:5432/uptime"

    check_interval_seconds: int = 60
    request_timeout_seconds: float = 10.0
    check_concurrency: int = 10

    seed_default_monitors: bool = False


settings = Settings()
