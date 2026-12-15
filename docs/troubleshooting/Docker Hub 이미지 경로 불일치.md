#### 문제
- 개인 Fork에서 CI/CD 파이프라인을 설정하는 과정에서 Docker Hub 계정 이름과 이미지 경로가 일치하지 않는 문제가 발생하였다.

#### 원인
- Jenkinsfile의 Docker Hub 계정 값과 Kubernetes Deployment 매니페스트에 지정된 이미지 저장소 경로가 서로 달랐다.

#### 해결
- Jenkinsfile의 `DOCKERHUB_ID`를 실제 Docker Hub 계정에 맞게 수정
- Backend·Frontend Deployment의 이미지 경로를 동일한 계정으로 변경
- Jenkins Docker Hub Credential과 저장소 접근 권한 확인

#### 결과
- 파이프라인에서 생성하는 이미지 이름과 Kubernetes가 참조하는 이미지 경로를 일치시켰다.
