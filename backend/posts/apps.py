from django.apps import AppConfig


class PostsConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'posts'
    verbose_name = '분실물/습득물 게시물'

    def ready(self):
        from . import signals  # noqa: F401  (#20 이미지 정리)
