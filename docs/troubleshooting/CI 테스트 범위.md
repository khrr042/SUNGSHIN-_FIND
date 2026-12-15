#### 문제
- GitHub에서 Jenkins CI가 성공하더라도 모든 Django 단위 테스트가 실행된 것은 아님

#### 원인
- 현재 Jenkinsfile의 Backend Test 단계는 'python manage.py check'를 실행한다. 이 명령은 Django 설정 및 시스템 검사를 수행하지만 'pytest' 테스트 케이스를 실행하지는 않는다.

#### 개선 방향
- CI 환경에 테스트용 데이터베이스 구성
- Jenkins Test 단계에 'pytest' 실행 추가
- 테스트 실패 시 PR 검사를 실패로 처리
- 기존 Django 시스템 검사와 단위 테스트를 분리하여 결과 확인
