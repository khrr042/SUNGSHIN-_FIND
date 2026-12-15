"""게시물 이미지 업로드 검증 (#20)"""

import os

from django.conf import settings
from django.core.exceptions import ValidationError


def validate_image_size(file):
    limit = settings.POST_IMAGE_MAX_SIZE
    if file.size > limit:
        raise ValidationError(f'이미지는 {limit // (1024 * 1024)}MB 이하만 올릴 수 있어요.')


def validate_image_extension(file):
    ext = os.path.splitext(file.name)[1].lower().lstrip('.')
    allowed = settings.POST_IMAGE_EXTENSIONS
    if ext not in allowed:
        raise ValidationError(f"{', '.join(allowed)} 파일만 올릴 수 있어요.")
