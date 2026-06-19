"""Media storage abstraction (dependency-injected).

A ``MediaStorage`` saves/loads binary blobs by key. ``LocalMediaStorage`` writes
under a configured directory; routes depend on the ``MediaStorage`` interface
via ``Depends(get_media_storage)``, so swapping to S3/MinIO later is a new class
plus a one-line provider change — no route edits.
"""
from pathlib import Path, PureWindowsPath
from typing import Protocol, runtime_checkable

from app.config import settings


@runtime_checkable
class MediaStorage(Protocol):
    def save(self, key: str, content: bytes, content_type: str) -> None: ...

    def load(self, key: str) -> bytes | None: ...

    def exists(self, key: str) -> bool: ...

    def delete_prefix(self, prefix: str) -> None: ...


def _safe_key(key: str) -> str:
    """Validate a forward-slash relative storage key, rejecting anything that
    could escape the storage root: traversal segments, backslashes, leading
    slashes, or a Windows drive. Reject rather than silently rewrite."""
    if (
        not key
        or "\\" in key
        or key.startswith("/")
        or ".." in key.split("/")
        or PureWindowsPath(key).drive
    ):
        raise ValueError(f"Invalid storage key: {key!r}")
    parts = [p for p in key.split("/") if p not in ("", ".")]
    if not parts:
        raise ValueError(f"Invalid storage key: {key!r}")
    return "/".join(parts)


class LocalMediaStorage:
    """Stores blobs as files under ``root``. content_type is accepted for
    interface parity (an S3 backend would use it) but isn't needed on disk."""

    def __init__(self, root: str) -> None:
        self.root = Path(root)

    def _path(self, key: str) -> Path:
        path = self.root / _safe_key(key)
        # Defense in depth: never resolve outside the storage root.
        if not path.resolve().is_relative_to(self.root.resolve()):
            raise ValueError(f"Storage key escapes root: {key!r}")
        return path

    def save(self, key: str, content: bytes, content_type: str) -> None:
        path = self._path(key)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(content)

    def load(self, key: str) -> bytes | None:
        path = self._path(key)
        return path.read_bytes() if path.is_file() else None

    def exists(self, key: str) -> bool:
        return self._path(key).is_file()

    def delete_prefix(self, prefix: str) -> None:
        """Delete every blob whose key starts with ``prefix`` (e.g. all currency
        variants of one hand's card image). Used to invalidate a cache on edit."""
        base = self._path(prefix)
        parent = base.parent
        if parent.is_dir():
            for p in parent.glob(f"{base.name}*"):
                p.unlink()


_storage: LocalMediaStorage | None = None


def get_media_storage() -> MediaStorage:
    """FastAPI dependency: a process-wide MediaStorage (local by default)."""
    global _storage
    if _storage is None:
        _storage = LocalMediaStorage(settings.media_dir)
    return _storage
