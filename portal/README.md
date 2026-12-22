# Portal – Deployment via Portainer

1. Portainer → Stacks → Add stack → **Repository**
2. Repository URL: `https://github.com/jbkunama1/hAI.SharkGames` (privates Repo: Authentication + GitHub-Token mit Leserecht)
3. Compose path: `portal/docker-compose.yml`
4. Optional Env: `PORTAL_PORT=8180` (Standard 8180)
5. Das externe Netzwerk `highfishNetwork` muss existieren (`docker network create highfishNetwork`)
6. Deploy → `http://<host>:8180`

Features: Glass-Look, 5 Themes (Ocean, Neon, Aurora, Sunset, Light; Auswahl wird im Browser gespeichert), Suche, Genre-Filter, mobile-first.

Hinweis: Das Portal liest `portal/games.json`. Bei Änderungen `games/games.json` und `portal/games.json` synchron halten.
