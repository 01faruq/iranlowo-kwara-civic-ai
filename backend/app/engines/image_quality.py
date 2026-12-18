import cv2
import numpy as np

from app.schemas.documents import ImageQualityResult

MIN_LAPLACIAN_VARIANCE: float = 60.0
MIN_MEAN_BRIGHTNESS: float = 35.0
MAX_MEAN_BRIGHTNESS: float = 250.0


def evaluate_image_quality(image_bytes: bytes) -> ImageQualityResult:
    """Run deterministic OpenCV brightness and Laplacian-variance blur checks strictly in RAM."""
    if not image_bytes:
        return ImageQualityResult(
            passed=False,
            laplacian_variance=0.0,
            mean_brightness=0.0,
            issue="INVALID_IMAGE",
            detail="Uploaded file is empty or unreadable.",
        )

    buf = np.frombuffer(image_bytes, dtype=np.uint8)
    gray = cv2.imdecode(buf, cv2.IMREAD_GRAYSCALE)
    if gray is None or gray.size == 0:
        return ImageQualityResult(
            passed=False,
            laplacian_variance=0.0,
            mean_brightness=0.0,
            issue="INVALID_IMAGE",
            detail="Uploaded file could not be decoded as a valid image.",
        )

    mean_brightness = float(np.mean(gray))
    laplacian_variance = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    rounded_brightness = round(mean_brightness, 2)
    rounded_variance = round(laplacian_variance, 2)

    if mean_brightness < MIN_MEAN_BRIGHTNESS:
        return ImageQualityResult(
            passed=False,
            laplacian_variance=rounded_variance,
            mean_brightness=rounded_brightness,
            issue="TOO_DARK",
            detail=(
                "Photo is too dark or underexposed. "
                "Move to brighter light and retake the photo."
            ),
        )

    if mean_brightness > MAX_MEAN_BRIGHTNESS:
        return ImageQualityResult(
            passed=False,
            laplacian_variance=rounded_variance,
            mean_brightness=rounded_brightness,
            issue="OVEREXPOSED_GLARE",
            detail=(
                "Photo has severe glare or is washed out. "
                "Move out of direct flash/sunlight and retake."
            ),
        )

    if laplacian_variance < MIN_LAPLACIAN_VARIANCE:
        return ImageQualityResult(
            passed=False,
            laplacian_variance=rounded_variance,
            mean_brightness=rounded_brightness,
            issue="TOO_BLURRY",
            detail="Photo is too blurry to read clearly. Hold your camera steady and retake.",
        )

    return ImageQualityResult(
        passed=True,
        laplacian_variance=rounded_variance,
        mean_brightness=rounded_brightness,
        issue=None,
        detail="Image is sharp and well-lit.",
    )
