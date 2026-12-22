<div align="center">

# 🦈 hAI.SharkGames

### Spiele, gebaut mit KI. Spielen, ansehen, selber bauen.

*Zentrale Sammlung, Übersicht und Portal für alle hAI.SharkGames-Spiele – Strategie, Quiz, Shooter und Unterrichtsspiele.*

<p>
  <img alt="nginx" src="https://img.shields.io/badge/nginx-unprivileged-009639?style=for-the-badge&logo=nginx&logoColor=white" />
  <img alt="Docker" src="https://img.shields.io/badge/Docker-amd64%20%7C%20arm64-2496ED?style=for-the-badge&logo=docker&logoColor=white" />
  <img alt="Frontend" src="https://img.shields.io/badge/Frontend-Vanilla%20JS-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black" />
</p>

<p>
  <a href="https://github.com/jbkunama1/hAI.SharkGames/actions/workflows/docker-ghcr.yml"><img alt="GHCR Build" src="https://github.com/jbkunama1/hAI.SharkGames/actions/workflows/docker-ghcr.yml/badge.svg" /></a>
  <img alt="Themes" src="https://img.shields.io/badge/Themes-5-19C2C9?style=flat-square" />
  <img alt="Mobile first" src="https://img.shields.io/badge/Mobile--first-ja-39C37E?style=flat-square" />
</p>

<p>
  <a href="#-spiele"><b>🎮 Spiele</b></a>
  &nbsp;·&nbsp;
  <a href="#-portainer--docker-self-hosting">🐳 Portainer / Docker</a>
  &nbsp;·&nbsp;
  <a href="#-neues-spiel-aufnehmen">➕ Neues Spiel</a>
</p>

</div>

---

## 🎮 Was ist das?

hAI.SharkGames bündelt alle Spiele an einem Ort. Jedes Spiel hat ein eigenes GitHub-Repo; hier liegen Registry, Dokumentation und das Portal, das alle Spiele mit Vorschaubild, Beschreibung, Spiel-Link und „Selber bauen“-Link anzeigt.

---

## 🕹️ Spiele

| Spiel | Genre | Status | Spielen | Selber bauen |
|---|---|---|---|---|
| KIM – Korean Impossible Mission | Strategie | playable | [▶](https://jbkunama1.github.io/hAI.KIM/) | [GitHub](https://github.com/jbkunama1/hAI.KIM) |
| Technik Jeopardy | Quiz | playable | [▶](https://jbkunama1.github.io/trt.TechnikJeopardy/) | [GitHub](https://github.com/jbkunama1/trt.TechnikJeopardy) |
| Blackout Lab | Escape-Game | playable | – | [GitHub](https://github.com/jbkunama1/hAI.BlackOutLab) |
| NUKE EM 3D | Shooter | prototype | – | [GitHub](https://github.com/jbkunama1/hAI.DukeIt) |
| ANSTOSS Studio | Sport-Manager | prototype | – | [GitHub](https://github.com/jbkunama1/hAI.AnstossStudio) |
| Razzia Quiz | Quiz | playable | – | [GitHub](https://github.com/jbkunama1/trt.RazziaQuiz) |
| Interiordesigner – The Game | – | prototype | [▶](https://interiordesigner-the-game.ai.studio) | folgt |
| hAI Weltreise | – | prototype | [▶](https://hai-weltreise.ai.studio) | folgt |
| hAI Globetrotter | – | prototype | [▶](https://hai-globetrotter.ai.studio) | folgt |
| Taktik:RetroStrike | Taktik | prototype | [▶](https://labs.google.com/pillowfort/g/f5d17d46-53dd-4e94-ae91-6735246ef589) | folgt |

Quelle der Wahrheit ist `games/games.json`. Die Tabelle wird manuell gepflegt.

---

## ✨ Portal-Features

| Bereich | Inhalt |
|---|---|
| 🪟 **Glass-Look** | Halbtransparente Karten mit Blur, animierter Hintergrund (respektiert `prefers-reduced-motion`) |
| 🎨 **5 Themes** | Ocean, Neon, Aurora, Sunset, Light – Auswahl wird im Browser gespeichert |
| 🔎 **Suche & Filter** | Volltextsuche und Genre-Chips |
| 📱 **Mobile-first** | Responsives Raster, 44-px-Touch-Ziele, Safe-Areas |
| 🔒 **Security** | Strikte CSP, nur `https://`-Links, Texte per `textContent`, Non-Root, Read-only-Dateisystem |

---

## 🐳 Portainer & Docker (Self-Hosting)

Das Multi-Arch-Image (`linux/amd64` + `linux/arm64`) wird bei jedem Push auf `main` automatisch per GitHub Actions nach **`ghcr.io/jbkunama1/hai-sharkgames`** gebaut. Beim Build wird `games/games.json` automatisch ins Portal übernommen.

### Voraussetzungen

```bash
docker network create highfishNetwork   # falls noch nicht vorhanden
```

Ist das Repo (und damit das GHCR-Paket) privat, vorher einmalig anmelden – Token mit Scope `read:packages`:

```bash
echo <TOKEN> | docker login ghcr.io -u jbkunama1 --password-stdin
```

### Option A: Portainer-Stack direkt aus GitHub

1. In Portainer: **Stacks → Add stack**.
2. **Build method:** `Repository`
   - **Repository URL:** `https://github.com/jbkunama1/hAI.SharkGames`
   - **Compose path:** `docker-compose.yml`
   - Bei privatem Repo: Authentication aktivieren (GitHub-Token mit Leserecht).
3. Optionale **Environment Variables**:
   - `PORTAL_PORT` (Standard: `8180`)
   - `IMAGE_TAG` (Standard: `latest`)
4. **Deploy the stack**.

### Option B: Docker Compose

```bash
docker compose pull
docker compose up -d
curl -fsS http://127.0.0.1:8180/ >/dev/null && echo ok
```

Danach erreichbar unter `http://<host>:8180`.

### Update nach neuem Build

```bash
docker compose pull && docker compose up -d
```

### Sicherheitseigenschaften des Containers

- Non-Root-Runtime (`nginxinc/nginx-unprivileged`, intern Port `8080`)
- `read_only: true` mit eng begrenzten `tmpfs`-Mounts (`/tmp`, `/var/cache/nginx`)
- `cap_drop: ALL`, `no-new-privileges:true` und Ressourcenlimits (`128 MB` RAM, `0.50` CPU)
- Strikte Content-Security-Policy, Security-Header
- Trivy-Scan (CRITICAL/HIGH) im CI vor dem Push
- Healthcheck über `/`

> 💡 **Hinweis für Cloudflare DNS / Reverse-Proxy:** Container lauscht auf Port `8180`. Schalte davor Nginx, Traefik, Cloudflare Tunnel oder Plesk und stelle bei Cloudflare SSL/TLS auf **Full (strict)**.

---

## ➕ Neues Spiel aufnehmen

1. Eintrag in `games/games.json` ergänzen (Schema: `docs/CONVENTIONS.md`).
2. Security-Check nach `docs/SECURITY.md`.
3. Optional Screenshot nach `portal/assets/` legen.
4. Commit & Push auf `main` – der Workflow validiert die Registry, baut und pusht das Image.
5. `docker compose pull && docker compose up -d`.

---

## 🧱 Projektstruktur

```text
.
├── .github/workflows/docker-ghcr.yml   # Validierung, Multi-Arch-Build, Trivy, Push nach GHCR
├── docs/                               # Konventionen, Security-Checkliste, Design-Guide
├── games/games.json                    # Registry aller Spiele (Single Source of Truth)
├── portal/                             # Portalseite (HTML/CSS/JS, nginx.conf, Dockerfile, assets/)
└── docker-compose.yml                  # Stack: Image aus GHCR, Port 8180, highfishNetwork
```

---

## 📄 Lizenz

Die einzelnen Spiele haben eigene Repos und Lizenzen (siehe jeweiliges Repo). Für dieses Repo ist noch keine Lizenz festgelegt.
