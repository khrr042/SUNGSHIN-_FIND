# 🖼️ 게시물 이미지 업로드 - GCS 연동 (#20)

코드: `backend/posts/models.py` (image 필드), `validators.py`, `storage_paths.py`, `signals.py`
설정: `backend/config/settings.py` (Media / STORAGES) · 배포: `k8s/backend/deployment.yml`
테스트: `backend/posts/test_images.py`

## 1. 문제 상황 (왜 GCS가 필요한가)

백엔드는 `replicas: 2` + HPA로 **Pod가 여러 개** 떠 있다.
이미지를 Pod 안의 디스크(`/app/media`)에 저장하면 다음 문제가 생긴다.

| 상황 | 결과 |
|---|---|
| Pod A로 업로드 요청이 감 | 사진이 **Pod A 디스크에만** 저장됨 |
| 이미지 조회 요청이 Pod B로 감 | Pod B에는 파일이 없어서 **404 (이미지 깨짐)** |
| 재배포 / Pod 재시작 / 스케일 인 | 컨테이너 디스크가 사라져서 **사진이 전부 사라짐** |

→ 모든 Pod가 **같은 외부 저장소**를 바라보도록 Google Cloud Storage(GCS) 버킷에 저장한다.

## 2. 구조

```
사용자 ──(multipart 업로드)──> Ingress ──> backend Pod (아무거나)
                                              │ django-storages
                                              ▼
                                   GCS 버킷 (모든 Pod 공용)
                                              │ 공개 URL
사용자 <──────── 이미지 직접 조회 ─────────────┘
```

- `GS_BUCKET_NAME` 환경변수가 있으면 → GCS 저장 (배포 환경)
- 없으면 → `backend/media/` 로컬 저장 (로컬 개발, 테스트)
- API 응답의 `image` 값이 GCS 공개 URL이라 이미지 조회는 백엔드를 거치지 않음

## 3. 업로드 제한

| 항목 | 값 | 이유 |
|---|---|---|
| 용량 | 5MB 이하 | 휴대폰 사진 원본 크기 고려 + 버킷 비용 |
| 확장자 | jpg, jpeg, png, webp | 사진 형식만 허용 |
| 내용 검사 | Pillow로 실제 이미지인지 확인 | 확장자만 `.jpg`로 바꾼 다른 파일 차단 |
| 파일명 | `posts/연/월/uuid.확장자` | 한글·공백 파일명 문제, 같은 이름 덮어쓰기 방지 |

- 사진을 바꾸거나 게시물을 지우면 예전 파일도 버킷에서 삭제 (용량 낭비 방지)
  - 삭제는 DB 저장이 확정된 뒤(`transaction.on_commit`)에만 실행 → 저장이 실패해도 예전 사진이 깨지지 않음
- Ingress / nginx 기본 요청 크기 제한이 **1MB**라서 5MB 사진이 `413 Request Entity Too Large`로 막힘 → 6MB로 늘림

## 4. GCP 설정 (최초 1회)

> 키 파일(JSON)은 **절대 Git에 커밋하지 않는다.** (`.gitignore`에 `*-key.json`, `gcp-*.json` 등록됨)

```bash
PROJECT_ID=iron-area-514720-j0
BUCKET=sungshin-find-images        # 버킷 이름은 전 세계에서 유일해야 함 (겹치면 뒤에 숫자 추가)

# 1) 버킷 생성 (서울 리전)
gcloud storage buckets create gs://$BUCKET --project=$PROJECT_ID \
  --location=asia-northeast3 --uniform-bucket-level-access

# 2) 이미지를 누구나 볼 수 있도록 읽기만 공개
gcloud storage buckets add-iam-policy-binding gs://$BUCKET \
  --member=allUsers --role=roles/storage.objectViewer

# 3) 백엔드 전용 서비스 계정 생성 + 이 버킷에만 쓰기 권한
gcloud iam service-accounts create sungshin-find-storage --project=$PROJECT_ID
gcloud storage buckets add-iam-policy-binding gs://$BUCKET \
  --member=serviceAccount:sungshin-find-storage@$PROJECT_ID.iam.gserviceaccount.com \
  --role=roles/storage.objectAdmin

# 4) 키 발급 (로컬에만 저장)
gcloud iam service-accounts keys create gcs-key.json \
  --iam-account=sungshin-find-storage@$PROJECT_ID.iam.gserviceaccount.com

# 5) k8s Secret 으로 등록 (네임스페이스마다)
kubectl create secret generic gcs-secret -n dev \
  --from-literal=GS_BUCKET_NAME=$BUCKET \
  --from-file=credentials.json=gcs-key.json

# 6) 키 파일 삭제 후 재배포
rm gcs-key.json
kubectl rollout restart deployment/backend -n dev
```

- `gcs-secret`이 없으면 `optional: true` 덕분에 배포는 그대로 성공하고, 로컬 디스크 저장으로 동작한다.
- 서비스 계정 권한은 **이 버킷의 객체 관리**로만 제한 (프로젝트 전체 권한 X)

## 5. 확인 방법 (완료 조건: Pod 재시작·스케일 아웃 후에도 이미지 정상 표시)

```bash
# 1) 이미지가 있는 게시물 등록 후 응답의 image URL 확인 (storage.googleapis.com/... 이어야 함)
# 2) Pod 강제 재시작
kubectl rollout restart deployment/backend -n dev
# 3) Pod 늘리기
kubectl scale deployment/backend -n dev --replicas=4
# 4) 다시 게시물 조회 → 같은 이미지 URL 이 그대로 열리면 성공
kubectl get pods -n dev
```

## 6. 트러블슈팅 로그 소재

| 증상 | 원인 | 해결 |
|---|---|---|
| 새로고침할 때마다 이미지가 보였다 안 보였다 함 | Pod 로컬 디스크 저장 + 로드밸런싱 | GCS 공용 버킷으로 저장소 분리 |
| 재배포 후 기존 사진 전부 사라짐 | 컨테이너 디스크는 Pod 와 함께 삭제됨 | 위와 동일 |
| 큰 사진 업로드 시 `413` | ingress-nginx / nginx 기본 1MB 제한 | `proxy-body-size`, `client_max_body_size` 6m |
| 키 파일을 이미지에 넣으면 유출 위험 | Docker Hub 이미지에 비밀 정보 포함 | k8s Secret 을 파일로 마운트 (`/var/secrets/gcs`) |
| (리뷰에서 발견) 사진 교체 중 저장이 실패하면 이미지가 깨질 수 있음 | 저장 **전**(pre_save)에 예전 파일을 먼저 삭제 | 예전 경로만 기억하고 저장 확정 후(`on_commit`) 삭제 |
