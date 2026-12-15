#### 문제
- Jenkins 컨테이너에 Google Cloud CLI와 kubectl을 설치하는 과정에서 기존 패키지 저장소 및 키 등록 명령이 정상 동작하지 않았다.

#### 원인
- 최신 Debian 환경에서 apt-key 명령이 제거됨
- 기존 Kubernetes 패키지 저장소(apt.kubernetes.io)의 지원 종료
- 강의자료의 패키지 설치 방식과 현재 배포 환경 사이에 차이 발생

#### 해결 방법
- gpg --dearmor를 사용한 GPG 키 등록 방식 적용
- signed-by 설정을 이용하여 Google Cloud SDK 패키지 저장소 등록
- 해당 저장소를 통해 Google Cloud CLI, kubectl, GKE 인증 플러그인 설치

#### 결과
- Jenkins 컨테이너에서 gcloud·kubectl 명령을 실행하고 GKE 클러스터 연결을 진행할 수 있었다.
