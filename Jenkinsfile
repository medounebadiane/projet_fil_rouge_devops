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

        // Déploiement de test : projet Compose et ports séparés de l'application lancée à la main
        COMPOSE_PROJECT_NAME = 'fil-rouge-ci'
        VOTE_PORT   = '18080'
        RESULT_PORT = '18081'
        RESULT_URL  = 'http://localhost:18081'
        // Jenkins tourne dans un conteneur : la machine hôte est joignable sous ce nom
        SMOKE_HOST = 'host.docker.internal'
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

        stage('Préparation de la configuration') {
            steps {
                // Le fichier .env vient du credential Jenkins "fil-rouge-env" : il n'est jamais commité
                withCredentials([file(credentialsId: 'fil-rouge-env', variable: 'ENV_FILE')]) {
                    sh 'cp "$ENV_FILE" .env && chmod 600 .env'
                }
                echo 'Fichier .env fourni par Jenkins (contenu masqué)'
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

        stage('Deploy') {
            steps {
                // Lance l'application avec les images du build, et attend que les services soient prêts
                sh 'docker compose up -d --no-build --wait --wait-timeout 180'
                sh 'docker compose ps'
            }
        }

        stage('Smoke test') {
            steps {
                // Frontend : la page de vote répond et affiche le bandeau de bienvenue
                sh 'curl -fsS --retry 10 --retry-delay 3 --retry-all-errors http://$SMOKE_HOST:$VOTE_PORT/ | grep -q "Bienvenue"'
                echo "Frontend OK : http://localhost:${VOTE_PORT}/"
                // API : le point de santé du service result répond {"status":"ok"}
                sh 'curl -fsS --retry 10 --retry-delay 3 --retry-all-errors http://$SMOKE_HOST:$RESULT_PORT/health | grep -q "\\"status\\":\\"ok\\""'
                echo "API OK : http://localhost:${RESULT_PORT}/health"
            }
        }

        stage('Push') {
            steps {
                // Connexion à Docker Hub avec le credential "dockerhub-creds" (token jamais affiché)
                withCredentials([usernamePassword(credentialsId: 'dockerhub-creds',
                                                  usernameVariable: 'DOCKERHUB_LOGIN',
                                                  passwordVariable: 'DOCKERHUB_TOKEN')]) {
                    sh 'echo "$DOCKERHUB_TOKEN" | docker login -u "$DOCKERHUB_LOGIN" --password-stdin'
                }
                // Publication avec le tag du build, puis mise à jour du tag latest
                sh '''
                    for image in $VOTE_IMAGE $RESULT_IMAGE $WORKER_IMAGE; do
                        docker push $image:$IMAGE_TAG
                        docker tag $image:$IMAGE_TAG $image:latest
                        docker push $image:latest
                    done
                '''
            }
        }
    }

    post {
        always {
            echo "Job ${env.JOB_NAME} - build #${env.BUILD_NUMBER} : ${currentBuild.currentResult}"
        }
        success {
            script { notifier('SUCCÈS') }
        }
        failure {
            // En cas d'échec, on arrête le déploiement de test
            sh 'docker compose down -v --remove-orphans || true'
            script { notifier('ÉCHEC') }
        }
        cleanup {
            // Nettoyage systématique : déconnexion de Docker Hub et suppression du .env
            sh 'docker logout || true'
            sh 'rm -f .env'
        }
    }
}

// Notification : message clair dans la console et e-mail (nom du job, numéro du build, résultat).
// L'adresse est définie dans Jenkins (variable NOTIF_EMAIL), jamais dans le dépôt.
def notifier(String statut) {
    def sujet = "[Jenkins] ${env.JOB_NAME} #${env.BUILD_NUMBER} : ${statut}"
    def corps = "Job : ${env.JOB_NAME}\nBuild : #${env.BUILD_NUMBER}\nRésultat : ${statut}\nDétails : ${env.BUILD_URL}"
    echo "NOTIFICATION - ${sujet}"
    if (env.NOTIF_EMAIL) {
        try {
            mail to: env.NOTIF_EMAIL, subject: sujet, body: corps
            echo 'Notification envoyée par e-mail'
        } catch (err) {
            echo "E-mail non envoyé : ${err.message}"
        }
    } else {
        echo 'NOTIF_EMAIL non défini dans Jenkins : notification console uniquement'
    }
}
