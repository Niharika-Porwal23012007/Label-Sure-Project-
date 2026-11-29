import io
from typing import Protocol
from .config import settings


class ObjectStorageClient(Protocol):
    def ensure_bucket(self) -> None: ...
    def put_bytes(self, object_key: str, data: bytes, content_type: str) -> str: ...
    def get_bytes(self, object_key: str) -> tuple[bytes, str]: ...


class MinioObjectStorage:
    """S3-compatible MinIO storage adapter for local Docker and private cloud."""

    def __init__(self) -> None:
        from minio import Minio

        self.bucket = settings.storage_bucket
        self.client = Minio(
            settings.minio_endpoint,
            access_key=settings.minio_access_key,
            secret_key=settings.minio_secret_key,
            secure=settings.minio_secure,
        )

    def ensure_bucket(self) -> None:
        if not self.client.bucket_exists(self.bucket):
            self.client.make_bucket(self.bucket)

    def put_bytes(self, object_key: str, data: bytes, content_type: str) -> str:
        self.ensure_bucket()
        self.client.put_object(
            self.bucket,
            object_key,
            io.BytesIO(data),
            length=len(data),
            content_type=content_type,
        )
        return f"/api/storage/objects/{object_key}"

    def get_bytes(self, object_key: str) -> tuple[bytes, str]:
        resp = self.client.get_object(self.bucket, object_key)
        try:
            payload = resp.read()
            ctype = resp.headers.get("Content-Type", "application/octet-stream")
            return payload, ctype
        finally:
            resp.close()
            resp.release_conn()


class AwsS3ObjectStorage:
    """AWS S3 storage adapter for ECS / EKS production deployment."""

    def __init__(self) -> None:
        import boto3

        self.bucket = settings.aws_s3_bucket
        self.client = boto3.client("s3", region_name=settings.aws_region)

    def ensure_bucket(self) -> None:
        try:
            self.client.head_bucket(Bucket=self.bucket)
        except Exception:
            if settings.aws_region == "us-east-1":
                self.client.create_bucket(Bucket=self.bucket)
            else:
                self.client.create_bucket(
                    Bucket=self.bucket,
                    CreateBucketConfiguration={"LocationConstraint": settings.aws_region},
                )

    def put_bytes(self, object_key: str, data: bytes, content_type: str) -> str:
        self.client.put_object(
            Bucket=self.bucket,
            Key=object_key,
            Body=data,
            ContentType=content_type,
            ServerSideEncryption="AES256",
        )
        return f"/api/storage/objects/{object_key}"

    def get_bytes(self, object_key: str) -> tuple[bytes, str]:
        obj = self.client.get_object(Bucket=self.bucket, Key=object_key)
        return obj["Body"].read(), obj.get("ContentType", "application/octet-stream")


def build_storage_client() -> ObjectStorageClient:
    if settings.storage_provider.lower() == "s3":
        return AwsS3ObjectStorage()
    return MinioObjectStorage()
