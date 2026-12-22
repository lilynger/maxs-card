# Die Gruft des Schmieds

Weihnachtsrätsel für Max: ein Dungeon-Minesweeper auf einem 7×7-Raster.
Wer alle sicheren Platten aufdeckt, öffnet die Truhe mit dem Bambu Lab P2S
und dem Link zur Bedienungsanleitung.

## Was wo ist

| Datei | Inhalt |
|---|---|
| `src/config.js` | Zufall an/aus, Anzahl Fallen, festes Level, Gruß, Link zur Anleitung, Bildpfad |
| `src/generator.js` | Erzeugt zufällige Level und prüft mit einem Löser, dass sie ohne Raten lösbar sind |
| `src/App.vue` | Spielzustand (Aufdecken, Markieren, W20-Würfe, Sieg mit Tür und Wahrnehmungswurf) |
| `src/W20.vue` | Der 3D-W20 (Ikosaeder als SVG): antippen zum Werfen, rollt und bleibt auf der gewürfelten Zahl liegen |
| `src/style.css` | Fast alles Sichtbare: Mauerwerk, Fackellicht, Plattenflip, W20, Truhe, Ersatz-Drucker |
| `public/p2s.jpg` | **Leg hier ein Foto des P2S ab.** Fehlt es, erscheint ein animierter CSS-Drucker. |

Bei jedem Start und nach jeder Niederlage wird ein neues Level gewürfelt. Ein
Löser spielt es vorher durch und nimmt es nur, wenn es sich vom Eingang
aus komplett ohne Raten lösen lässt. Zu Beginn ist keine Platte aufgedeckt:
Das Level wird erst beim ersten Tipp gewürfelt, und die angetippte
Platte ist dann meist der Eingang (mit freier Fläche drumherum). Mit derselben
Wahrscheinlichkeit wie bei jeder anderen Platte (10 von 49) liegt darunter aber
eine Falle: Dann kommt sofort der Rettungswurf. Wer ihn schafft, landet auf dem
Eingang zwei Platten daneben, und ab dort ist das Level ohne Raten lösbar. Mit `ZUFALL = false` in
`src/config.js` gilt stattdessen immer das feste, von Hand gebaute Level.

Jede Falle gibt einen eigenen Rettungswurf, beliebig oft pro Spiel: Ab 11 ist die
Falle entschärft und es geht weiter, bei 10 oder weniger ist das Spiel verloren.

## Spielen

Das Spiel ist über GitHub Pages erreichbar:
**https://lilynger.github.io/maxs-card/**

Der Workflow `.github/workflows/pages.yml` baut die App bei jedem Push auf
`develop` und veröffentlicht sie dort. Max braucht nur den Link, egal in
welchem Netz sein Handy ist.

Einmalig einschalten: Repository → Settings → Pages → Source: **GitHub Actions**.
Danach unter Settings → Environments → `github-pages` den Branch `develop` bei
„Deployment branches“ erlauben.
(Bei einem privaten Repository geht Pages nur mit GitHub Pro; sonst das
Repository auf „Public“ stellen.)

## Lokal entwickeln

1. Node.js installieren (https://nodejs.org, LTS-Version).
2. Im Terminal in diesen Ordner wechseln und `npm install` ausführen.
3. Starten:
   ```
   npm run dev           # mit Live-Reload, auch im WLAN erreichbar
   ```
