# Sōlo

![Statut : Application publiée, validation fonctionnelle à poursuivre](https://img.shields.io/badge/Statut-Application%20publi%C3%A9e%2C%20validation%20fonctionnelle%20%C3%A0%20poursuivre-596780)
![Contribution : à préciser](https://img.shields.io/badge/Contribution-%C3%A0%20pr%C3%A9ciser-a78bfa)

Application statique pour les tâches, les notes, le calendrier, les rappels et les espaces partagés. Un manifeste et un service worker permettent un usage PWA.

[Contribution humaine et assistance IA](AI_USAGE.md) · [Portfolio](https://itssoren.github.io/)

## Découvrir

[Ouvrir Sōlo](https://itssoren.github.io/Solo/) · [Configuration Firebase et limites](FIREBASE_SETUP.md)

## Lancer en local

Depuis la racine : `python -m http.server 8000`, puis `http://localhost:8000/`. L’ouverture directe du fichier permet certains usages locaux ; HTTP/HTTPS est nécessaire aux fonctions qui dépendent du contexte navigateur et aux services connectés.

## Organisation

- `index.html`, `nova-app.js`, `nova-ux.js`, `nova.css` : interface actuelle.
- `planner-core.js`, `planner.js`, `planner.css` : planification et calendrier.
- `cloud-loader.js`, `cloud-compat.js`, `firebase-config.js`, `firestore.rules` : intégration Firebase.
- `sw.js`, `manifest.webmanifest` : fonctionnement PWA.
- `tests/planner.test.cjs` : tests du noyau de planification.

## Vérification

Avec Node.js : `node --test tests/planner.test.cjs`. Ces tests ne couvrent pas toute l’interface, la connexion Firebase ou la synchronisation entre appareils.

## Dépendance avec Flōw

Sōlo et Flōw utilisent le même projet Firebase/Auth. Sauvegarder et comparer les règles en ligne avant toute publication : ne pas remplacer leurs règles partagées par un extrait. Cette PR de documentation ne déploie aucune règle et ne modifie aucune donnée.
