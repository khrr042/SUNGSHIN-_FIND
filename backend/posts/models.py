from django.conf import settings
from django.db import models

from .choices import Category, Color, Location, PostStatus, PostType
from .storage_paths import post_image_path
from .validators import validate_image_extension, validate_image_size


class Post(models.Model):
    """분실물 / 습득물 게시물 (#17)"""

    post_type = models.CharField('유형', max_length=10, choices=PostType.choices)
    title = models.CharField('제목', max_length=100)

    # 매칭(#21)에 쓰이는 표준화 필드
    category = models.CharField('물건 종류', max_length=20, choices=Category.choices)
    color = models.CharField('색상', max_length=20, choices=Color.choices)
    location = models.CharField('장소(건물)', max_length=20, choices=Location.choices)
    event_date = models.DateField('분실/습득 날짜')

    # 매칭에는 쓰지 않는 자유 입력 필드
    location_detail = models.CharField('상세 장소', max_length=100, blank=True)
    description = models.TextField('상세 설명', blank=True)

    # 물건 사진 (#20) - 선택 입력. 저장 위치는 settings.STORAGES (배포: GCS, 로컬: media/)
    image = models.ImageField(
        '사진',
        upload_to=post_image_path,
        blank=True,
        validators=[validate_image_size, validate_image_extension],
    )

    status = models.CharField(
        '상태', max_length=10, choices=PostStatus.choices, default=PostStatus.OPEN
    )

    # settings.AUTH_USER_MODEL 을 써야 #14 에서 커스텀 User 로 바뀌어도 그대로 동작함
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='posts',
        verbose_name='작성자',
    )

    created_at = models.DateTimeField('작성일', auto_now_add=True)
    updated_at = models.DateTimeField('수정일', auto_now=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            # 매칭할 때 "반대 유형 + 진행중 + 같은 종류" 로 후보를 좁히기 위한 인덱스
            models.Index(fields=['post_type', 'status', 'category']),
        ]

    def __str__(self):
        return f'[{self.get_post_type_display()}] {self.title}'


class Match(models.Model):
    """분실물 ↔ 습득물 매칭 후보 (#21). 점수 계산은 posts/matching.py"""

    lost = models.ForeignKey(
        Post, on_delete=models.CASCADE, related_name='matches_as_lost', verbose_name='분실물'
    )
    found = models.ForeignKey(
        Post, on_delete=models.CASCADE, related_name='matches_as_found', verbose_name='습득물'
    )
    score = models.PositiveSmallIntegerField('매칭 점수')
    # 점수 근거 예: ["같은 종류 (지갑) +40", "같은 색상 (검정) +25"]
    reasons = models.JSONField('점수 근거', default=list)
    created_at = models.DateTimeField('계산 시각', auto_now_add=True)

    class Meta:
        ordering = ['-score', '-created_at']
        constraints = [
            models.UniqueConstraint(fields=['lost', 'found'], name='unique_lost_found_match'),
        ]

    def __str__(self):
        return f'{self.lost_id} ↔ {self.found_id} ({self.score}점)'
