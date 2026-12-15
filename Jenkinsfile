// =====================================================================
// SUNGSHIN FIND - Jenkins 파이프라인 (#12 PR 자동 검사, #13 자동 배포)
// ---------------------------------------------------------------------
// 강의자료 10주차 47~48p "간단한 node.js 애플리케이션 - Jenkinsfile" 구조를 그대로 따름
//   Checkout code -> Build image -> Test image -> Push image -> Deploy to GKE
//   (Test image 단계는 강의자료 8주차 36p 의 app.inside { ... } 방식)
//
// 동작 방식 (Multibranch Pipeline)
//   - 작업 브랜치 / PR : Checkout -> Build -> Test        (검사만)
//   - main 브랜치      : 위 단계 + Push -> Deploy to GKE (when { branch 'main' })
// =====================================================================

pipeline {
  agent any

  environment {
    // ---- GKE 정보 (README "GKE 클러스터 접속 가이드" 값) ----
    PROJECT_ID   = 'iron-area-514720-j0'
    CLUSTER_NAME = 'sungshin-find-cluster'
    LOCATION     = 'asia-northeast3-a'

    // Jenkins 에 GKE Credential 을 추가하면 생기는 ID (강의자료 10주차 47p, 53~54p)
    // "Google Service Account from private key" 로 등록하면 보통 프로젝트 이름이 ID 가 됨
    // -> Jenkins Credentials 목록에서 실제 ID 가 다르면 그 값으로 바꿀 것
    CREDENTIALS_ID = '60f20754-7d16-4d1f-bd5b-413e90fb1c29'

    // Docker Hub 아이디 (강의자료 8주차 34p 에서 저장소 만든 계정)
    // 중앙 레포: #43 에서 k8s 매니페스트가 slwnt31/sungshin-find-*:latest 로 바뀌었으므로 slwnt31
    // 개인 Fork 연습 시: 본인 Docker Hub 아이디로 변경 (+ 본인 fork 의 k8s 매니페스트 image 도 같이 변경)
    DOCKERHUB_ID = 'haram2'

    // 배포할 네임스페이스
    // 중앙 레포: dev  /  개인 Fork 연습 시: dev-본인이름 (예: dev-yuri)
    NAMESPACE = 'dev-haram'
  }

  stages {

    // 1) GitHub 코드 가져오기 (Multibranch 가 현재 브랜치/PR 을 알아서 checkout)
    stage("Checkout code") {
      steps {
        checkout scm
      }
    }

    // 2) 도커 이미지 빌드
    //    강의자료: myapp = docker.build("pjbear/hello:${env.BUILD_ID}")
    //    우리는 backend / frontend 두 개라서 두 번 빌드 (두 번째 인자 = Dockerfile 이 있는 폴더)
    //    frontend Dockerfile 안에서 npm run build 가 돌기 때문에 프론트 빌드 오류도 여기서 걸림
    stage("Build image") {
      steps {
        script {
          // GKE 노드가 amd64 라서 이미지도 linux/amd64 로 빌드
          //  -> Apple Silicon(M1~M4) 맥의 개인 Jenkins 에서 그냥 빌드하면 arm64 이미지가 만들어지고
          //     GKE 에서 파드가 exec format error 로 CrashLoopBackOff (docs/ci-cd-guide.md 10번 표 11번)
          //  -> 중앙 Jenkins(GCP VM, amd64)는 원래 amd64 라 결과가 같음
          backend  = docker.build("${DOCKERHUB_ID}/sungshin-find-backend:${env.BUILD_ID}",  "--platform linux/amd64 ./backend")
          frontend = docker.build("${DOCKERHUB_ID}/sungshin-find-frontend:${env.BUILD_ID}", "--platform linux/amd64 ./frontend")
        }
      }
    }

    // 3) 테스트 (강의자료 8주차 36p: app.inside { sh 'make test' })
    stage("Test image") {
      steps {
        script {
          // 백엔드: 방금 만든 이미지 안에서 실행
          //  - 지금 main 의 backend 는 app.py 스텁 -> import 되는지만 확인
          //  - Django(#3) 머지 후에는 manage.py 가 생기므로 자동으로 'manage.py check' 실행
          backend.inside {
            sh 'cd /app && if [ -f manage.py ]; then python manage.py check; else python -c "import app"; fi'
          }
          // 프론트엔드: 최종 이미지가 nginx 라 npm 이 없으므로 node 이미지 안에서 lint 실행
          //  --cache: 컨테이너 안 홈 폴더에 쓰기 권한이 없어서 npm 캐시를 작업 폴더에 둠
          docker.image('node:20-alpine').inside {
            sh 'cd frontend && npm ci --cache .npm-cache && npm run lint'
          }
        }
      }
    }

    // 4) Docker Hub 에 push (강의자료 10주차 48p 그대로)
    //    'dockerhub' = Jenkins 에 등록한 DockerHub Credential 의 ID (강의자료 10주차 51~52p)
    //    main 에서만 push (PR 빌드가 운영 이미지를 덮어쓰지 않도록)
    //    + Jenkins 가 올린 태그 커밋([skip ci])으로 다시 돈 빌드면 건너뜀 -> 무한 반복 방지 (#27)
    stage("Push image") {
      when {
        allOf {
          branch 'main'
          not { changelog '.*\\[skip ci\\].*' }
        }
      }
      steps {
        script {
          docker.withRegistry('https://registry.hub.docker.com', 'dockerhub') {
            backend.push("latest")
            backend.push("${env.BUILD_ID}")
            frontend.push("latest")
            frontend.push("${env.BUILD_ID}")
          }
        }
      }
    }

    
    // 5) GKE 직접 배포 (#27 이전 방식)
    stage('Deploy to GKE') {
      when {
        branch 'main'
      }
      steps {
        // 이미지 태그를 이번 빌드 번호로 변경
        // GitHub에는 커밋하지 않고 Jenkins 작업 공간에서만 수정
        sh "sed -i 's#sungshin-find-backend:latest#sungshin-find-backend:${env.BUILD_ID}#g' k8s/backend/deployment.yml"

        sh "sed -i 's#sungshin-find-frontend:latest#sungshin-find-frontend:${env.BUILD_ID}#g' k8s/frontend/deployment.yml"

        // Backend 직접 배포
        catchError(buildResult: 'FAILURE', stageResult: 'FAILURE') {
          step([$class: 'KubernetesEngineBuilder',
                projectId: env.PROJECT_ID,
                clusterName: env.CLUSTER_NAME,
                location: env.LOCATION,
                namespace: env.NAMESPACE,
                manifestPattern: 'k8s/backend/deployment.yml',
                credentialsId: env.CREDENTIALS_ID,
                verifyDeployments: true])
        }

        // Frontend 직접 배포
        catchError(buildResult: 'FAILURE', stageResult: 'FAILURE') {
          step([$class: 'KubernetesEngineBuilder',
                projectId: env.PROJECT_ID,
                clusterName: env.CLUSTER_NAME,
                location: env.LOCATION,
                namespace: env.NAMESPACE,
                manifestPattern: 'k8s/frontend/deployment.yml',
                credentialsId: env.CREDENTIALS_ID,
                verifyDeployments: true])
        }
      }
    }
  }
}
