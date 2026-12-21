# Konventionen

## Eintrag in games.json

```json
{
  "id": "beispiel-spiel",
  "title": "Beispiel",
  "description": "Kurzbeschreibung",
  "repo": "https://github.com/jbkunama1/beispiel-spiel",
  "play": "https://jbkunama1.github.io/beispiel-spiel/",
  "genre": "Arcade",
  "tech": ["HTML5", "JS"],
  "status": "prototype",
  "thumbnail": ""
}
```

- `status`: `idea` | `prototype` | `playable` | `released`
- Nur `https://`-URLs erlaubt.
- Pro Spiel ein eigenes Repo; hier nur Registry und Doku.
