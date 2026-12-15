#### 문제
CI/CD 연동을 위한 저장소 관리 권한 설정과 GitHub App 설치 과정에서 계정 및 Organization 권한 문제가 발생하였다.

#### 원인
- 기존 개인 저장소에서는 팀원에게 필요한 관리 권한을 부여하기 어려웠음
- GitHub App의 설치 범위를 개인 계정 전용으로 지정하면 Organization 저장소에 설치할 수 없음
- 저장소 이전 이후 기존 원격 URL 및 Jenkins 설정을 갱신해야 함

#### 해결
- 저장소를 GitHub Organization으로 이전
- 필요한 팀원에게 저장소 관리 권한 부여
- 중앙 GitHub App 설치 범위를 Organization에서 설치할 수 있도록 설정
- 로컬 Git remote 및 Jenkins 저장소 URL 수정

#### 결과
- GitHub Organization을 기준으로 CI/CD 연동과 협업 권한을 관리할 수 있게 되었다. 저장소의 기존 Issue, PR 및 커밋 기록은 유지하였다.
