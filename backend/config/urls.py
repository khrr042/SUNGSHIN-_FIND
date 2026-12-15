
from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from core.views import health_check

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/health', health_check, name='health-check'),
    path('api/', include('posts.urls')),
    path('api/users/', include('users.urls')),
    path('api/', include('notifications.urls')),
]
# 로컬 개발(DEBUG=True, GCS 미사용)일 때만 Django 가 업로드 이미지를 직접 제공 (#20)
# 배포 환경에서는 이미지 URL 이 GCS 주소라서 필요 없음
if settings.DEBUG and not settings.GS_BUCKET_NAME:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
