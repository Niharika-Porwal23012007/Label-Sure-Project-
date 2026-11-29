import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    app_env: str = os.getenv("APP_ENV", "development")
    port: int = int(os.getenv("PORT", "8000"))
    allowed_origins: str = os.getenv("ALLOWED_ORIGINS", "*")

    # PostgreSQL configuration
    postgres_host: str = os.getenv("POSTGRES_HOST", "postgres")
    postgres_port: int = int(os.getenv("POSTGRES_PORT", "5432"))
    postgres_db: str = os.getenv("POSTGRES_DB", "labelsure")
    postgres_user: str = os.getenv("POSTGRES_USER", "labelsure")
    postgres_password: str = os.getenv("POSTGRES_PASSWORD", "labelsure_dev_password")
    database_url: str = os.getenv("DATABASE_URL", "")

    # Object storage: 'minio' for local Docker/on-prem, 's3' for AWS deployment
    storage_provider: str = os.getenv("STORAGE_PROVIDER", "minio")
    minio_endpoint: str = os.getenv("MINIO_ENDPOINT", "minio:9000")
    minio_access_key: str = os.getenv("MINIO_ACCESS_KEY", "minioadmin")
    minio_secret_key: str = os.getenv("MINIO_SECRET_KEY", "minioadmin123")
    minio_secure: bool = os.getenv("MINIO_SECURE", "false").lower() == "true"
    storage_bucket: str = os.getenv("STORAGE_BUCKET", "labelsure-packages")

    # AWS configuration
    aws_region: str = os.getenv("AWS_REGION", "ap-south-1")
    aws_s3_bucket: str = os.getenv("AWS_S3_BUCKET", "labelsure-packages-prod")

    # AI / ML configuration
    tf_model_path: str = os.getenv("TF_MODEL_PATH", "/app/models/label_quality_mobilenetv2.keras")
    paddle_use_gpu: bool = os.getenv("PADDLE_USE_GPU", "false").lower() == "true"
    google_maps_api_key: str = os.getenv("VITE_GOOGLE_MAPS_API_KEY", os.getenv("GOOGLE_MAPS_API_KEY", ""))

    @property
    def sqlalchemy_database_uri(self) -> str:
        if self.database_url:
            return self.database_url
        return (
            f"postgresql+psycopg://{self.postgres_user}:{self.postgres_password}"
            f"@{self.postgres_host}:{self.postgres_port}/{self.postgres_db}"
        )


settings = Settings()
