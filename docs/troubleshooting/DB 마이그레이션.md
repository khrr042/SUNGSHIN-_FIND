#### 문제 상황
- 게시물에 이미지 필드가 추가되면서 Django 모델과 실제 PostgreSQL 테이블 구조가 달라질 수 있다. 이 상태에서 게시물 조회를 수행하면 신규 컬럼이 없다는 데이터베이스 오류가 발생할 수 있다.

#### 원인
- 현재 Jenkins 배포 파이프라인은 Docker 이미지 업데이트와 Kubernetes Deployment 적용을 수행하지만, 데이터베이스 마이그레이션을 자동 실행하지 않는다.

#### 해결 방법
- 새 이미지가 배포된 후 다음 명령을 사용하여 마이그레이션을 적용한다.
- kubectl exec -n dev deploy/backend -- python manage.py migrate

#### 추가 개선 방향
- 향후 Jenkins 배포 파이프라인이나 Kubernetes Job을 활용하여 마이그레이션을 별도 단계로 관리할 필요가 있다. 실행 시점에는 신규·기존 애플리케이션 버전 간 데이터베이스 스키마 호환성도 고려해야 한다.

