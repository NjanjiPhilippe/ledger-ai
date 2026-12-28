// Same checks as .github/workflows/ci.yml, plus the container images. Needs a Jenkins with JDK 21, Node 24 and the Docker
// CLI: see jenkins/Dockerfile.
pipeline {
  agent any

  options {
    timestamps()
    disableConcurrentBuilds()
    timeout(time: 30, unit: 'MINUTES')
  }

  environment {
    CI = 'true'
    IMAGE_TAG = "${env.GIT_COMMIT?.take(7) ?: 'local'}"
  }

  stages {
    stage('Checks') {
      parallel {
        stage('Backend') {
          steps {
            // Most tests run on H2; the PostgreSQL ones need this database, new for each build.
            sh '''
              LEDGERAI_TEST_POSTGRES_URL=$(sh jenkins/test-postgres.sh start)
              export LEDGERAI_TEST_POSTGRES_URL
              cd backend
              ./mvnw -B -ntp verify
            '''
          }
          post {
            always {
              sh 'sh jenkins/test-postgres.sh stop'
              junit allowEmptyResults: true, testResults: 'backend/target/surefire-reports/*.xml'
            }
          }
        }
        stage('Frontend') {
          steps {
            dir('frontend') {
              sh 'npm ci'
              sh 'npm run format:check'
              sh 'npm run lint'
              sh 'npm run test:ci'
              sh 'npm run build'
              // The API types come from docs/api/openapi.json and must be up to date with it.
              sh 'npm run api:generate'
              sh 'git diff --exit-code -- src/app/core/api/schema.ts'
            }
          }
        }
      }
    }

    stage('Images') {
      steps {
        sh 'docker build -t ledgerai-backend:${IMAGE_TAG} -t ledgerai-backend:latest backend'
        sh 'docker build -t ledgerai-frontend:${IMAGE_TAG} -t ledgerai-frontend:latest frontend'
      }
    }
  }

  post {
    success { echo "Images built: ledgerai-backend:${env.IMAGE_TAG}, ledgerai-frontend:${env.IMAGE_TAG}" }
    failure { echo 'Build failed: see the stage that turned red.' }
  }
}
