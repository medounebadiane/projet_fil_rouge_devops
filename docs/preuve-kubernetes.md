# Preuves du déploiement Kubernetes

Jenkins tourne en local (http://localhost:9090), job `projet-fil-rouge`, pipeline déclaratif du fichier [`Jenkinsfile`](../Jenkinsfile).
Toutes les preuves sont expurgées : aucun mot de passe, token, kubeconfig ni contenu du fichier `.env`.

## Cluster utilisé

| Élément | Valeur |
|---|---|
| Cluster | Kubernetes de Docker Desktop (mode kubeadm) |
| Nœuds | 1 nœud `docker-desktop` (control-plane), état `Ready` |
| Version | v1.36.1 |
| Namespace | `fil-rouge` |
| Accès depuis Jenkins | `kubectl` dans l'image Jenkins, credential `kubeconfig-local` (serveur `https://kubernetes.docker.internal:6443`) |

## Builds

| Build | Déclenchement | Résultat | Détail |
|---|---|---|---|
| #7 | Manuel | **Succès** | Les 8 étapes réussies, notification console et e-mail de succès |
| #8 | Rejoué depuis #7 (*Replay*), smoke test volontairement faussé | **Échec** | Arrêt à l'étape Smoke test, notification console et e-mail d'échec |
| #9 | Manuel | **Succès** | Retour à la normale après l'échec, notification console et e-mail de succès |

Étapes observées dans chaque build réussi : Checkout, Build, Push Docker Hub, Secret Kubernetes, Manifestes Kubernetes,
Images du build, Attente des déploiements, Smoke test, puis Post Actions (notification et nettoyage).

Pour le build en échec, le mot attendu par le smoke test (`Bienvenue`) a été remplacé par `TEXTE_INEXISTANT` dans un
*Replay*, sans modifier le dépôt : le smoke test a échoué, le pipeline s'est arrêté et la notification d'échec est partie.

## Tags des images

Les images sont publiées sur Docker Hub **avant** le déploiement, avec le numéro du build et le tag `latest` :

| Image | Tags publiés |
|---|---|
| [medoune24/fil-rouge-vote](https://hub.docker.com/r/medoune24/fil-rouge-vote) | `7`, `8`, `9`, `latest` |
| [medoune24/fil-rouge-result](https://hub.docker.com/r/medoune24/fil-rouge-result) | `7`, `8`, `9`, `latest` |
| [medoune24/fil-rouge-worker](https://hub.docker.com/r/medoune24/fil-rouge-worker) | `7`, `8`, `9`, `latest` |

L'étape « Images du build » met à jour les Deployments avec le tag du build courant (`kubectl set image`).

## Ressources observées

| Ressource | État observé |
|---|---|
| Deployment `vote` (frontend) | 2/2 Pods prêts |
| Deployment `result` (frontend et API) | 2/2 Pods prêts |
| Deployment `worker` (backend) | 2/2 Pods prêts |
| Deployment `redis` | 1/1 Pod prêt |
| StatefulSet `db` (PostgreSQL) | 1/1 Pod prêt (`db-0`) |
| PersistentVolumeClaim `db-data-db-0` | `Bound`, 1Gi, ReadWriteOnce, StorageClass `hostpath` |
| Service `db` | Headless (ClusterIP `None`), port 5432 |
| Service `redis` | ClusterIP, port 6379 |
| Service `vote` | NodePort `80:31000` |
| Service `result` | NodePort `80:31001` |
| ConfigMap `fil-rouge-config` | Paramètres non sensibles |
| Secret `fil-rouge-secret` | Créé par Jenkins depuis le credential `fil-rouge-env` (valeur jamais affichée) |

## Résultat des vérifications

| Vérification | Résultat |
|---|---|
| `kubectl rollout status` (db, redis, worker, vote, result) | Tous les déploiements disponibles |
| `kubectl wait --for=condition=Available deployment --all` | Réussi |
| Smoke test frontend : http://localhost:31000/ | Code 200 et bandeau « Bienvenue » présent |
| Smoke test API : http://localhost:31001/health | `{"status":"ok"}` |
| Parcours fonctionnel | Vote sur la page de vote, puis vote affiché sur la page des résultats |
| Notification de succès | Console et e-mail (`[Jenkins] projet-fil-rouge #N : SUCCÈS`) |
| Notification d'échec | Console et e-mail (`[Jenkins] projet-fil-rouge #8 : ÉCHEC`) |

## Captures

### Build réussi

![Stage View du build réussi #7](captures/k8s-stage-view-succes.png)

![Stage View du build réussi #9, après l'échec](captures/k8s-stage-view-succes-apres-echec.png)

![Notification de succès dans la console](captures/k8s-console-notification-succes.png)

![E-mail de succès](captures/k8s-email-succes.png)

### Build en échec

![Stage View du build en échec #8](captures/k8s-build-echec.png)

![Détail de l'erreur du smoke test](captures/k8s-smoke-test-echec.png)

![Notification d'échec dans la console](captures/k8s-console-notification-echec.png)

![E-mail d'échec](captures/k8s-email-echec.png)

### Ressources Kubernetes

![Pods prêts](captures/k8s-pods-prets.png)

![Volume persistant](captures/k8s-volume-persistant.png)

![Deployments, StatefulSet et Services](captures/k8s-deployments-services.png)

### Parcours fonctionnel

![Vote sur la page de vote](captures/k8s-parcours-vote.png)

![Vote affiché sur la page des résultats](captures/k8s-parcours-resultats.png)
