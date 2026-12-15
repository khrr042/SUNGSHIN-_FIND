#### 문제
- Backend를 2개 Replica로 운영할 때 업로드한 이미지를 Pod 내부 디스크에 저장하면, 요청을 처리한 Pod에만 이미지가 존재하게 된다.
- 이후 다른 Pod가 이미지 조회 요청을 처리하거나 기존 Pod가 재시작되면 이미지가 표시되지 않을 수 있다.

#### 원인
- 컨테이너의 로컬 파일 시스템은 서로 공유되지 않으며, Pod 재생성 과정에서 파일이 사라질 수 있다.

#### 해결 설계
- 'django-storages'를 이용해 Google Cloud Storage(GCS) 연동
- 모든 Backend Pod가 동일한 GCS 버킷 사용
- 버킷 접근 권한을 가진 서비스 계정 구성
- 서비스 계정 키를 Kubernetes Secret('gcs-secret')으로 관리
- 이미지 업로드 크기 5MB 제한 및 실제 파일 형식 검증
- Ingress/Nginx 요청 크기 제한을 6MB로 확대하여 '413 Request Entity Too Large' 방지
- 사진 교체·삭제 시 기존 파일 정리
- DB 트랜잭션이 확정된 후 기존 이미지 삭제하도록 처리

#### 결과
- 이미지 업로드 및 GCS 연동 코드가 반영되었다. 실제 GCS 버킷·Secret 적용과 Pod 재시작·스케일아웃 이후 이미지 유지 여부는 별도로 검증해야 한다.
