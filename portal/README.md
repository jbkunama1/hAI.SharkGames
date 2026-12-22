# Portal

Statische Portalseite (nginx-unprivileged) für hAI.SharkGames.

- Quelle der Spieleliste: `games/games.json` im Repo-Root. Der CI-Workflow kopiert sie beim Build nach `portal/games.json`.
- Deployment: Image aus GHCR (`ghcr.io/jbkunama1/hai-sharkgames`) über die `docker-compose.yml` im Repo-Root, siehe Haupt-README.
- Lokal bauen: `docker build -t hai-sharkgames ./portal`
- Screenshots: `portal/assets/` (siehe `docs/CONVENTIONS.md`)
- Schriften (optional): `portal/assets/fonts/`
