// Pipeline CI/CD du projet fil rouge - Application de vote de MEDOUNE BADIANE
// Déclenché par un webhook GitHub à chaque mise à jour de la branche main.
pipeline {
    agent any

    options {
        // Garde uniquement les 10 derniers builds
        buildDiscarder(logRotator(numToKeepStr: '10'))
        // Empêche deux builds de tourner en même temps (ils utiliseraient les mêmes ports)
        disableConcurrentBuilds()
        // Le dépôt est récupéré une seule fois, dans l'étape Checkout
        skipDefaultCheckout()
    }

    environment {
        // Compte Docker Hub qui recevra les images
        DOCKERHUB_USER = 'medoune24'
        // Tag des images : le numéro du build Jenkins (identifiable et unique)
        IMAGE_TAG = "${env.BUILD_NUMBER}"
        VOTE_IMAGE   = "${DOCKERHUB_USER}/fil-rouge-vote"
        RESULT_IMAGE = "${DOCKERHUB_USER}/fil-rouge-result"
        WORKER_IMAGE = "${DOCKERHUB_USER}/fil-rouge-worker"
    }

    stages {
        stage('Checkout') {
            steps {
                // Récupère le dépôt GitHub configuré dans le job (Pipeline script from SCM)
                script {
                    def scmVars = checkout scm
                    echo "Dépôt récupéré : branche ${scmVars.GIT_BRANCH}, commit ${scmVars.GIT_COMMIT}"
                }
            }
        }

        stage('Build') {
            steps {
                echo "Construction des images avec le tag ${IMAGE_TAG}"
                // Frontend : page de vote (étape de production du Dockerfile)
                sh 'docker build --target final -t $VOTE_IMAGE:$IMAGE_TAG ./vote'
                // Frontend : page des résultats
                sh 'docker build -t $RESULT_IMAGE:$IMAGE_TAG ./result'
                // Backend : worker
                sh 'docker build -t $WORKER_IMAGE:$IMAGE_TAG ./worker'
                sh 'docker images --filter "reference=$DOCKERHUB_USER/fil-rouge-*"'
            }
        }
    }

    post {
        always {
            echo "Job ${env.JOB_NAME} - build #${env.BUILD_NUMBER} : ${currentBuild.currentResult}"
        }
    }
}
