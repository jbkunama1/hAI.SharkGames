# Security-Checkliste pro Spiel

- [ ] Keine Secrets/API-Keys im Repo (gitleaks-Scan, auch Historie)
- [ ] Abhängigkeiten geprüft (npm audit / Dependabot)
- [ ] Kein `eval`, kein ungeprüftes `innerHTML` mit Nutzerdaten
- [ ] Externe Ressourcen nur per HTTPS, möglichst lokal gebündelt
- [ ] Highscores/Online-Features serverseitig validiert
- [ ] Lizenz der Assets (Grafik, Sound, Fonts) dokumentiert
- [ ] Keine Tracker ohne Einwilligung (DSGVO)
- [ ] Jugendschutz/Altersangabe geklärt (Einsatz im Unterricht)
