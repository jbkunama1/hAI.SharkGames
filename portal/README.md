# Portal – Deployment via Portainer

1. Portainer → Stacks → Add stack → **Repository**
2. Repository URL: `https://github.com/jbkunama1/hAI.SharkGames` (privates Repo: Authentication + GitHub-Token mit Leserecht)
3. Compose path: `portal/docker-compose.yml`
4. Optional Env: `PORTAL_PORT=8088`
5. Deploy → `http://<host>:8088`

Hinweis: Das Portal nutzt `games.json`. Vor dem Build wird `games/games.json` nach `portal/games.json` kopiert (siehe `portal/games.json`; bei Änderungen beide synchron halten oder Workflow nutzen).
