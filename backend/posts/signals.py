"""게시물 이미지 정리 (#20)

사진을 바꾸거나 게시물을 지우면 예전 파일이 저장소(GCS)에 계속 남아 용량만 차지하므로 같이 삭제한다.

파일 삭제는 DB 저장이 "확정(commit)된 뒤"에만 한다. (#67 리뷰 반영)
- 처음에는 pre_save 에서 예전 사진을 바로 지웠는데, 그 뒤 DB 저장이 실패하면
  DB 에는 예전 경로가 남아 있고 파일은 이미 없는 상태(깨진 이미지)가 될 수 있었다.
- 그래서 pre_save 에서는 예전 경로만 기억해 두고,
  post_save / post_delete 에서 transaction.on_commit 으로 삭제를 예약한다.
  → 트랜잭션이 롤백되면 삭제도 실행되지 않는다.
"""

from django.db import transaction
from django.db.models.signals import post_delete, post_save, pre_save
from django.dispatch import receiver

from .models import Post


def _delete_file_on_commit(storage, name):
    if name:
        transaction.on_commit(lambda: storage.delete(name))


@receiver(pre_save, sender=Post)
def remember_old_image(sender, instance, **kwargs):
    """저장 전에 DB 에 있던 예전 사진 경로만 기억 (아직 지우지 않음)"""
    instance._old_image_name = None
    if instance.pk:
        instance._old_image_name = (
            Post.objects.filter(pk=instance.pk).values_list('image', flat=True).first()
        )


@receiver(post_save, sender=Post)
def delete_replaced_image(sender, instance, created, **kwargs):
    """사진이 바뀌었으면 저장이 확정된 뒤 예전 파일 삭제"""
    old = getattr(instance, '_old_image_name', None)
    if old and old != instance.image.name:
        _delete_file_on_commit(instance.image.storage, old)


@receiver(post_delete, sender=Post)
def delete_image_with_post(sender, instance, **kwargs):
    """게시물 삭제가 확정된 뒤 사진 파일 삭제"""
    if instance.image:
        _delete_file_on_commit(instance.image.storage, instance.image.name)
