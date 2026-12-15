"""업로드 파일 저장 경로 (#20)"""

import os
import uuid

from django.utils import timezone


def post_image_path(instance, filename):
    """
    posts/2026/11/<랜덤>.jpg

    - 원래 파일명을 그대로 쓰면 한글·공백·같은 이름 충돌 문제가 생기므로 uuid 로 바꿈
    - 날짜 폴더로 나눠서 버킷에서 찾기 쉽게 함
    """
    ext = os.path.splitext(filename)[1].lower()
    today = timezone.localdate()
    return f'posts/{today:%Y/%m}/{uuid.uuid4().hex}{ext}'
