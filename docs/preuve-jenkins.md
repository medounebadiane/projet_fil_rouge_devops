# Preuves du pipeline Jenkins

Jenkins tourne en local (http://localhost:9090), job `projet-fil-rouge`, pipeline déclaratif du fichier `Jenkinsfile`.
Toutes les preuves sont expurgées : aucun mot de passe, token ni contenu du fichier `.env`.

## Builds

| Build | Déclenchement | Résultat | Étapes observées |
|---|---|---|---|
| #2 | Manuel | Succès | Checkout, Build |
| #3 | Manuel | Succès | Checkout, Préparation de la configuration, Build, Deploy, Smoke test, Push, Post Actions |
| #4 | **Webhook GitHub** (« Started by GitHub push by medounebadiane ») | Succès | Mêmes étapes que #3 |
| Build en échec | À compléter | Échec | À compléter |

## Tags publiés sur Docker Hub

| Image | Tags |
|---|---|
| [medoune24/fil-rouge-vote](https://hub.docker.com/r/medoune24/fil-rouge-vote) | `3`, `4`, `latest` |
| [medoune24/fil-rouge-result](https://hub.docker.com/r/medoune24/fil-rouge-result) | `3`, `4`, `latest` |
| [medoune24/fil-rouge-worker](https://hub.docker.com/r/medoune24/fil-rouge-worker) | `3`, `4`, `latest` |

## URLs de smoke test

| Vérification | URL | Résultat attendu |
|---|---|---|
| Frontend (page de vote) | http://localhost:18080/ | Code 200 et bandeau « Bienvenue » |
| Point de santé de l'API | http://localhost:18081/health | `{"status":"ok"}` |

## Notifications et nettoyage

- Console : ligne `NOTIFICATION - [Jenkins] projet-fil-rouge #N : SUCCÈS` (ou `ÉCHEC`) à chaque build.
- E-mail : même sujet, avec le nom du job, le numéro du build, le résultat et le lien du build.
- Nettoyage (étape `cleanup`) : `docker logout` et suppression du `.env` ; en cas d'échec, `docker compose down -v`.

## Captures

Captures expurgées dans `docs/captures/` : Stage View du build réussi, déclenchement par webhook,
notification de succès, build en échec et sa notification (à compléter).
