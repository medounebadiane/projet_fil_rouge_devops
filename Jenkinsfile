// Pipeline CI/CD du projet fil rouge - Application de vote de MEDOUNE BADIANE
// Déclenché par un webhook GitHub à chaque mise à jour de la branche main.
pipeline {
    agent any

    options {
        // Garde uniquement les 10 derniers builds
        buildDiscarder(logRotator(numToKeepStr: '10'))
        // Empêche deux builds de tourner en même temps (ils utiliseraient les mêmes ports)
        disableConcurrentBuilds()
    }

    environment {
        // Tag des images : le numéro du build Jenkins (identifiable et unique)
        IMAGE_TAG = "${env.BUILD_NUMBER}"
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
    }

    post {
        always {
            echo "Job ${env.JOB_NAME} - build #${env.BUILD_NUMBER} : ${currentBuild.currentResult}"
        }
    }
}
