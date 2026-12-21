# hAI.SharkGames

Zentrale Sammlung, Übersicht und Portal für alle hAI.SharkGames-Spiele.

## Struktur

| Pfad | Inhalt |
|---|---|
| `games/games.json` | Registry aller Spiele (Single Source of Truth) |
| `docs/` | Konventionen, Security-Checkliste, Design-Guide |
| `portal/` | Portalseite + Docker-Stack (Portainer) |

## Spiele

<!-- GAMES:START -->
_Noch keine Spiele eingetragen. Neue Spiele in `games/games.json` ergänzen._
<!-- GAMES:END -->

## Neues Spiel aufnehmen

1. Eintrag in `games/games.json` hinzufügen (Schema siehe `docs/CONVENTIONS.md`).
2. Security-Check nach `docs/SECURITY.md` durchführen.
3. Commit & Push – das Portal liest die Registry beim Laden.

## Portal deployen (Portainer)

Siehe `portal/README.md`.
