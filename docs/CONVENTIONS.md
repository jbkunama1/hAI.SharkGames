# Konventionen

## Eintrag in games.json

```json
{
  "id": "beispiel-spiel",
  "title": "Beispiel",
  "description": "Kurzbeschreibung in 1-2 Sätzen",
  "screenshot": "assets/beispiel-spiel.png",
  "repo": "https://github.com/jbkunama1/beispiel-spiel",
  "play": "https://jbkunama1.github.io/beispiel-spiel/",
  "apk": "https://github.com/jbkunama1/beispiel-spiel/releases/latest",
  "genre": "Arcade",
  "tech": ["HTML5", "JS"],
  "status": "prototype"
}
```

## Felder

| Feld | Pflicht | Bedeutung | Button im Portal |
|---|---|---|---|
| `title` | ja | Spielname | – |
| `description` | ja | Beschreibung | – |
| `screenshot` | empfohlen | `assets/<datei>` im Portal oder https-URL (16:9) | Vorschaubild |
| `repo` | ja | GitHub-Repo zum Selberbauen | Selber bauen |
| `play` | optional | öffentliche Web-Version | Spielen |
| `apk` | optional | APK-Download (z. B. GitHub Release) | APK |
| `genre`, `tech`, `status` | optional | Filter/Anzeige | Tag |

- `status`: `idea` | `prototype` | `playable` | `released`
- Links nur `https://`. Screenshots: `assets/...` oder https.
- Pro Spiel ein eigenes Repo; hier nur Registry und Doku.
- Nach Änderungen `games/games.json` und `portal/games.json` synchron halten.
