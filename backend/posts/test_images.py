"""게시물 이미지 업로드 테스트 (#20)

실제 GCS 대신 임시 폴더(FileSystemStorage)에 저장해서 검사한다.
GCS 로 바뀌어도 Django Storage API 는 같으므로 동작은 동일하다.
"""

import io
import shutil
import tempfile

import pytest
from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import transaction
from django.urls import reverse
from django.utils import timezone
from PIL import Image
from rest_framework.test import APIClient

from .models import Post


@pytest.fixture(autouse=True)
def media_root(settings):
    path = tempfile.mkdtemp()
    settings.MEDIA_ROOT = path
    yield path
    shutil.rmtree(path, ignore_errors=True)


@pytest.fixture
def client_and_user(db):
    user = get_user_model().objects.create_user(username='yuri', password='pass1234!')
    client = APIClient()
    client.force_authenticate(user)
    return client, user


def make_image(name='wallet.jpg', fmt='JPEG', size=(20, 20)):
    buffer = io.BytesIO()
    Image.new('RGB', size, 'black').save(buffer, format=fmt)
    return SimpleUploadedFile(name, buffer.getvalue(), content_type=f'image/{fmt.lower()}')


def payload(**extra):
    data = {
        'post_type': 'LOST',
        'title': '검정 지갑',
        'category': 'WALLET',
        'color': 'BLACK',
        'location': 'SUNGSHIN',
        'event_date': str(timezone.localdate()),
    }
    data.update(extra)
    return data


def test_create_post_with_image(client_and_user):
    client, _ = client_and_user
    response = client.post(reverse('post-list'), payload(image=make_image()), format='multipart')

    assert response.status_code == 201
    post = Post.objects.get()
    # 원래 파일명 대신 posts/연/월/uuid.jpg 로 저장
    assert post.image.name.startswith('posts/')
    assert post.image.name.endswith('.jpg')
    assert 'wallet' not in post.image.name
    assert post.image.storage.exists(post.image.name)
    assert response.data['image'].endswith('.jpg')


def test_image_is_optional(client_and_user):
    client, _ = client_and_user
    response = client.post(reverse('post-list'), payload(), format='json')
    assert response.status_code == 201
    assert response.data['image'] is None


def test_wrong_extension_rejected(client_and_user):
    client, _ = client_and_user
    gif = make_image('wallet.gif', fmt='GIF')
    response = client.post(reverse('post-list'), payload(image=gif), format='multipart')
    assert response.status_code == 400
    assert 'image' in response.data


def test_not_an_image_rejected(client_and_user):
    client, _ = client_and_user
    fake = SimpleUploadedFile('virus.jpg', b'not an image', content_type='image/jpeg')
    response = client.post(reverse('post-list'), payload(image=fake), format='multipart')
    assert response.status_code == 400
    assert 'image' in response.data


def test_too_large_image_rejected(client_and_user, settings):
    settings.POST_IMAGE_MAX_SIZE = 100  # 테스트용으로 100바이트 제한
    client, _ = client_and_user
    response = client.post(reverse('post-list'), payload(image=make_image()), format='multipart')
    assert response.status_code == 400
    assert 'image' in response.data


def test_replacing_image_deletes_old_file(client_and_user, django_capture_on_commit_callbacks):
    client, _ = client_and_user
    post_id = client.post(reverse('post-list'), payload(image=make_image()), format='multipart').data['id']
    old_name = Post.objects.get(pk=post_id).image.name

    with django_capture_on_commit_callbacks(execute=True):
        response = client.patch(
            reverse('post-detail', args=[post_id]), {'image': make_image('new.png', fmt='PNG')}, format='multipart'
        )

    assert response.status_code == 200
    post = Post.objects.get(pk=post_id)
    assert post.image.name.endswith('.png')
    assert not post.image.storage.exists(old_name)


def test_old_image_kept_when_save_fails(client_and_user):
    # #67 리뷰: 저장이 실패(롤백)하면 예전 사진 파일은 지워지면 안 됨
    client, _ = client_and_user
    post_id = client.post(reverse('post-list'), payload(image=make_image()), format='multipart').data['id']
    post = Post.objects.get(pk=post_id)
    old_name = post.image.name

    class SaveFailed(Exception):
        pass

    with pytest.raises(SaveFailed):
        with transaction.atomic():
            post.image = make_image('new.png', fmt='PNG')
            post.save()
            raise SaveFailed  # 저장 도중 다른 오류가 나서 롤백되는 상황

    post.refresh_from_db()
    assert post.image.name == old_name           # DB 는 예전 경로 그대로
    assert post.image.storage.exists(old_name)   # 파일도 그대로 남아 있어야 함 (깨진 이미지 X)


def test_deleting_post_deletes_image(client_and_user, django_capture_on_commit_callbacks):
    client, _ = client_and_user
    post_id = client.post(reverse('post-list'), payload(image=make_image()), format='multipart').data['id']
    post = Post.objects.get(pk=post_id)
    name, storage = post.image.name, post.image.storage

    with django_capture_on_commit_callbacks(execute=True):
        assert client.delete(reverse('post-detail', args=[post_id])).status_code == 204
    assert not storage.exists(name)


def test_gcs_storage_selected_when_bucket_configured():
    # GS_BUCKET_NAME 이 있을 때 settings 가 GCS 백엔드를 고르는지 확인 (실제 접속은 하지 않음)
    import importlib
    import os

    from config import settings as project_settings

    os.environ['GS_BUCKET_NAME'] = 'test-bucket'
    try:
        reloaded = importlib.reload(project_settings)
        assert reloaded.STORAGES['default']['BACKEND'] == 'storages.backends.gcloud.GoogleCloudStorage'
        assert reloaded.STORAGES['default']['OPTIONS']['bucket_name'] == 'test-bucket'
    finally:
        del os.environ['GS_BUCKET_NAME']
        importlib.reload(project_settings)
