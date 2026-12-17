// Pipeline CI/CD du projet fil rouge - Application de vote de MEDOUNE BADIANE
// Déclenché par un webhook GitHub à chaque mise à jour de la branche main.
// Parcours : Checkout -> Build -> Push Docker Hub -> Secret K8s -> Manifestes -> Images du build
//            -> Attente des déploiements -> Smoke test -> Notification
pipeline {
    agent any

    options {
        // Garde uniquement les 10 derniers builds
        buildDiscarder(logRotator(numToKeepStr: '10'))
        // Empêche deux builds de tourner en même temps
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

        // Kubernetes
        K8S_NAMESPACE = 'fil-rouge'
        // Jenkins tourne dans un conteneur : la machine hôte (et ses NodePorts) est joignable sous ce nom
        SMOKE_HOST  = 'host.docker.internal'
        VOTE_PORT   = '31000'
        RESULT_PORT = '31001'
    }

    stages {
        stage('Checkout') {
            steps {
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
            }
        }

        stage('Push Docker Hub') {
            steps {
                // Les images sont publiées AVANT le déploiement, pour que le cluster puisse les télécharger
                withCredentials([usernamePassword(credentialsId: 'dockerhub-creds',
                                                  usernameVariable: 'DOCKERHUB_LOGIN',
                                                  passwordVariable: 'DOCKERHUB_TOKEN')]) {
                    sh 'echo "$DOCKERHUB_TOKEN" | docker login -u "$DOCKERHUB_LOGIN" --password-stdin'
                }
                sh '''
                    for image in $VOTE_IMAGE $RESULT_IMAGE $WORKER_IMAGE; do
                        docker push $image:$IMAGE_TAG
                        docker tag $image:$IMAGE_TAG $image:latest
                        docker push $image:latest
                    done
                '''
            }
        }

        stage('Secret Kubernetes') {
            steps {
                withCredentials([file(credentialsId: 'kubeconfig-local', variable: 'KUBECONFIG'),
                                 file(credentialsId: 'fil-rouge-env', variable: 'ENV_FILE')]) {
                    // Le Namespace doit exister avant le Secret
                    sh 'kubectl apply -f k8s/00-namespace.yaml'
                    // Seule la valeur sensible va dans le Secret ; elle n'apparaît jamais dans la console
                    sh '''
                        grep '^POSTGRES_PASSWORD=' "$ENV_FILE" > secret.env
                        kubectl create secret generic fil-rouge-secret -n $K8S_NAMESPACE \
                            --from-env-file=secret.env --dry-run=client -o yaml | kubectl apply -f -
                        rm -f secret.env
                    '''
                }
            }
        }

        stage('Manifestes Kubernetes') {
            steps {
                withCredentials([file(credentialsId: 'kubeconfig-local', variable: 'KUBECONFIG')]) {
                    // Ordre cohérent : configuration, base de données, applications, puis Services
                    sh '''
                        kubectl apply -f k8s/01-configmap.yaml
                        kubectl apply -f k8s/10-db-statefulset.yaml
                        kubectl apply -f k8s/11-redis-deployment.yaml
                        kubectl apply -f k8s/20-worker-deployment.yaml
                        kubectl apply -f k8s/21-vote-deployment.yaml
                        kubectl apply -f k8s/22-result-deployment.yaml
                        kubectl apply -f k8s/30-services.yaml
                    '''
                }
            }
        }

        stage('Images du build') {
            steps {
                withCredentials([file(credentialsId: 'kubeconfig-local', variable: 'KUBECONFIG')]) {
                    // Les Deployments utilisent les images taguées avec le numéro du build courant
                    sh '''
                        kubectl set image deployment/vote   vote=$VOTE_IMAGE:$IMAGE_TAG     -n $K8S_NAMESPACE
                        kubectl set image deployment/result result=$RESULT_IMAGE:$IMAGE_TAG -n $K8S_NAMESPACE
                        kubectl set image deployment/worker worker=$WORKER_IMAGE:$IMAGE_TAG -n $K8S_NAMESPACE
                    '''
                }
            }
        }

        stage('Attente des déploiements') {
            steps {
                withCredentials([file(credentialsId: 'kubeconfig-local', variable: 'KUBECONFIG')]) {
                    // Échec du pipeline si un déploiement n'est pas disponible à temps
                    sh '''
                        kubectl rollout status statefulset/db    -n $K8S_NAMESPACE --timeout=180s
                        kubectl rollout status deployment/redis  -n $K8S_NAMESPACE --timeout=120s
                        kubectl rollout status deployment/worker -n $K8S_NAMESPACE --timeout=180s
                        kubectl rollout status deployment/vote   -n $K8S_NAMESPACE --timeout=180s
                        kubectl rollout status deployment/result -n $K8S_NAMESPACE --timeout=180s
                        kubectl wait --for=condition=Available deployment --all -n $K8S_NAMESPACE --timeout=120s
                        kubectl get pods,pvc,svc -n $K8S_NAMESPACE -o wide
                    '''
                }
            }
        }

        stage('Smoke test') {
            steps {
                // Frontend : la page de vote répond et affiche le bandeau de bienvenue
                sh 'curl -fsS --retry 10 --retry-delay 3 --retry-all-errors http://$SMOKE_HOST:$VOTE_PORT/ | grep -q "Bienvenue"'
                echo "Frontend OK : http://localhost:${VOTE_PORT}/"
                // Backend / API : le point de santé du service result répond {"status":"ok"}
                sh 'curl -fsS --retry 10 --retry-delay 3 --retry-all-errors http://$SMOKE_HOST:$RESULT_PORT/health | grep -q "\\"status\\":\\"ok\\""'
                echo "API OK : http://localhost:${RESULT_PORT}/health"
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
            script { notifier('ÉCHEC') }
        }
        cleanup {
            // Nettoyage systématique : déconnexion de Docker Hub et fichiers temporaires
            sh 'docker logout || true'
            sh 'rm -f .env secret.env'
        }
    }
}

// Notification : message clair dans la console et e-mail (nom du job, numéro du build, résultat).
// L'adresse est définie dans Jenkins (variable NOTIF_EMAIL), jamais dans le dépôt.
def notifier(String statut) {
    def sujet = "[Jenkins] ${env.JOB_NAME} #${env.BUILD_NUMBER} : ${statut}"
    def corps = "Job : ${env.JOB_NAME}\nBuild : #${env.BUILD_NUMBER}\nRésultat : ${statut}\nImages : tag ${env.BUILD_NUMBER} (vote, result, worker)\nSmoke test : http://localhost:31000/ et http://localhost:31001/health\nDétails : ${env.BUILD_URL}"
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
