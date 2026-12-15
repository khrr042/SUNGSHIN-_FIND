#### 문제
- Windows Git Bash에서 gcloud --version 등의 명령을 실행했을 때 정상적인 버전 정보가 출력되지 않고 Python 관련 문제가 발생하였다.

#### 원인
- Git Bash가 Google Cloud SDK에 포함된 Python이 아닌 다른 Python 실행 파일을 참조하는 환경 경로 문제였다.

#### 해결 방법
- CLOUDSDK_PYTHON 환경변수에 Google Cloud SDK의 Python 실행 경로 지정
- 필요 시 gcloud.cmd를 사용하거나 PowerShell에서 명령 실행

#### 결과
- 로컬 환경에서 Google Cloud CLI 명령을 실행할 수 있도록 설정을 수정하였다.
