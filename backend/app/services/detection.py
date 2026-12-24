"""Shared image-upload validation + PokerVision detection.

Both the public guest-winner route and the authenticated hand-logger route run
an uploaded photo through this one path, differing only in how they map the raw
detector response into their own response shape. The detector applies the
validated YOLOv11 settings (conf=0.35, agnostic_nms=True, imgsz=1280) server-side
in the PokerVision service; PokerNight's /upload contract sends only the image,
so those settings are owned by the service and aren't passed from here.
"""
from fastapi import HTTPException, UploadFile, status

from app.config import settings
from app.services import pokervision

# Best-effort content-type allowlist; octet-stream is allowed because mobile/HEIC
# uploads often arrive that way. The size cap below is the real DoS guard.
ALLOWED_CONTENT_TYPES = {
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/heic",
    "image/heif",
    "application/octet-stream",
}


def detect_upload(file: UploadFile) -> dict:
    """Validate an uploaded image and run it through PokerVision.

    Returns the raw detector dict. Raises HTTPException 415 (bad type) / 400
    (empty) / 413 (too large) on a bad upload, and 502 when the detector is
    unreachable or errors.
    """
    if file.content_type and file.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Please upload an image (JPEG, PNG, WebP, or HEIC).",
        )
    # Read at most max_upload_bytes + 1 so an oversized body never fully buffers.
    content = file.file.read(settings.max_upload_bytes + 1)
    if not content:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Empty upload")
    if len(content) > settings.max_upload_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Image is too large (max 10 MB).",
        )
    try:
        return pokervision.detect_from_image(file.filename, content, file.content_type)
    except pokervision.PokerVisionError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc
