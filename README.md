# Die Gruft des Schmieds

Weihnachtsrätsel für Max: ein Dungeon-Minesweeper auf einem 7×7-Raster.
Wer alle sicheren Platten aufdeckt, öffnet die Truhe mit dem Bambu Lab P2S
und dem Link zur Bedienungsanleitung.

## Was wo ist

| Datei | Inhalt |
|---|---|
| `src/config.js` | Zufall an/aus, Anzahl Fallen, festes Level, Gruß, Link zur Anleitung, Bildpfad |
| `src/generator.js` | Erzeugt zufällige Level und prüft mit einem Löser, dass sie ohne Raten lösbar sind |
| `src/App.vue` | Spielzustand (Aufdecken, Markieren, W20-Wurf, Sieg) |
| `src/style.css` | Fast alles Sichtbare: Mauerwerk, Fackellicht, Plattenflip, W20, Truhe, Ersatz-Drucker |
| `public/p2s.jpg` | **Leg hier ein Foto des P2S ab.** Fehlt es, erscheint ein animierter CSS-Drucker. |

Bei jedem Start und nach jeder Niederlage wird ein neues Level gewürfelt. Ein
Löser spielt es vorher durch und nimmt es nur, wenn es sich vom Eingang
aus komplett ohne Raten lösen lässt. Zu Beginn ist keine Platte aufgedeckt:
Das Level wird erst beim ersten Fackel-Tipp gewürfelt, und die angetippte
Platte ist dann meist der Eingang (mit freier Fläche drumherum). Mit derselben
Wahrscheinlichkeit wie bei jeder anderen Platte (10 von 49) liegt darunter aber
eine Falle: Dann kommt sofort der Rettungswurf. Wer ihn schafft, landet auf dem
Eingang zwei Platten daneben, und ab dort ist das Level ohne Raten lösbar. Mit `ZUFALL = false` in
`src/config.js` gilt stattdessen immer das feste, von Hand gebaute Level.

## Einmalig einrichten (Mac)

1. Node.js installieren (https://nodejs.org, LTS-Version).
2. Im Terminal in diesen Ordner wechseln und `npm install` ausführen.
3. **Feste IP für den Mac:** Im Router (z. B. FRITZ!Box: Heimnetz → Netzwerk →
   Gerät bearbeiten → „Diesem Netzwerkgerät immer die gleiche IPv4-Adresse
   zuweisen") eine feste Adresse vergeben. Die aktuelle IP zeigt
   `ipconfig getifaddr en0`.
4. **QR-Code erzeugen** (Beispiel-IP ersetzen):
   ```
   npm run qr -- http://192.168.1.50:8080
   ```
   Die SVG ist schwarz-weiß und lässt sich verlustfrei auf die Karte setzen.

## Am Weihnachtstag

```
npm run host          # baut die App und startet sie auf Port 8080
caffeinate -d         # in einem zweiten Terminalfenster: Mac bleibt wach
```

- Beim ersten Start fragt macOS, ob `node` eingehende Verbindungen annehmen
  darf: **Erlauben**.
- Max' Handy muss im selben WLAN sein (nicht im Gastnetz, das isoliert Geräte).
- Vorher mit einem anderen Handy den QR-Code testen.

## Zum Testen während der Entwicklung

```
npm run dev           # mit Live-Reload, ebenfalls im Netzwerk erreichbar
```

## Online über GitHub Pages

Statt den Mac als Server laufen zu lassen, kann das Spiel auch über GitHub Pages
online gehen. Der Workflow `.github/workflows/pages.yml` baut die App bei jedem
Push auf `develop` und veröffentlicht sie unter
**https://lilynger.github.io/maxs-card/**.

Einmalig einschalten: Repository → Settings → Pages → Source: **GitHub Actions**.
Danach unter Settings → Environments → `github-pages` den Branch `develop` bei
„Deployment branches“ erlauben.
(Bei einem privaten Repository geht Pages nur mit GitHub Pro; sonst das
Repository auf „Public“ stellen.)

QR-Code dafür:
```
npm run qr -- https://lilynger.github.io/maxs-card/
```
