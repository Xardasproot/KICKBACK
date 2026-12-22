# REALISTIC_PLAN – der Modus REALISTIC wird zur Kriegssimulation

Branch: `realistic-milsim-overhaul`. `main` (die Online-Version) bleibt unverändert.

## 1. Bestandsaufnahme

### So hängt der Modus zusammen
- `src/match.js`: `MODES.real` mit dem Merkmal `real`. Dasselbe Merkmal tragen auch CONQUEST und BREAKTHROUGH.
- `src/config.js`: `realistic` (langsame Bewegung), `realism` (Schaden × 1,7, Hüftstreuung, Todeszeit), `weapons`.
- `src/weapons.js`, `src/camera-rig.js`, `src/game.js` (`onShot`): Feuern, Rückstoß, Treffer als sofortiger Strahl.
- `src/bots.js`: Bots sehen, laufen, schießen. `src/medic.js`, `src/tactics.js`: Wiederbeleben, Granaten, Unterstützung.

### Was schon realistisch ist
Langsame Bewegung, Teams mit festen Seiten, Gräben, MGs und Artillerie, Wiederbeleben, Rauch, Regen, Schadensfaktor, keine Killstreaks.

### Was noch nach Arcade aussieht
| Bereich | Problem |
|---|---|
| Kugeln | Treffen sofort, fallen nicht, durchschlagen nichts. Die Entfernung spielt keine Rolle. |
| Treffer | Nur Kopf oder Körper. Keine Weste, keine Arme und Beine, keine Folgen einer Verletzung. |
| Munition | Unendlich. Genaue Anzeige. Ein halbes Magazin wird beim Nachladen einfach voll. |
| Waffen | Super Shotgun mit vier Läufen, kein Feuermodus, Rückstoß rein zufällig. |
| Zielen | Nur das Zielfernrohr schwankt. Rennen kostet nichts. |
| Anzeige | Trefferkreuz, „+100 KILLED“, Lebensbalken, Dreiecke über Gegnern, „RAMPAGE“. |
| Bots | Bleiben beim Kontakt im Freien stehen, kennen keine Deckung, reagieren nicht auf Beschuss. |
| Figuren | Leuchtende Visiere, weiße Platten, Partyhüte. |

### Entscheidung zur Isolation
CONQUEST und BREAKTHROUGH sind eigene Modi und bleiben, wie sie sind. Alles Neue hängt deshalb an einem eigenen Merkmal
`sim`, das nur `MODES.real` trägt (`match.sim`, global `FPS.sim`). Grundwerte in `config.js` werden nie überschrieben:
`FPS.gun(id)` liefert im Modus REALISTIC die Werte aus `src/milsim-config.js`, sonst die alten.

## 2. Roadmap

### A. Waffen-Arsenal
- [ ] Eigene Werte im Modus: Kaliber, Mündungsgeschwindigkeit, Durchschlag, Gewicht, Feuermodi, Rückstoßmuster, Nachladen taktisch / leer
- [ ] Neu: AKM, MP5, FAMAS, MK14 (DMR), M590 (Pump), M17 (Pistole), jeweils mit Modell, Figur und Karte in der Waffenwahl
- [ ] Umgebaut: M4A1, M249, AWM, AT4, Deagle
- [ ] Zweitwaffe wählbar, Aufsätze gelten weiter

### B. Ballistik und Gunplay
- [ ] Geschosse mit Flugzeit, Luftwiderstand, Fall und Nullpunkt der Visierung
- [ ] Trefferzonen Kopf, Brust (Platte), Bauch, Arme, Beine; Helm und Platte verschleißen
- [ ] Durchschlag durch Holz, Putz, Sandsäcke, Blech; Querschläger
- [ ] Feuermodi Einzel / Feuerstoß / Dauerfeuer, feste Rückstoßmuster, Haltung und Zweibein dämpfen
- [ ] Schwanken nach Haltung, Gewicht, Ausdauer, Verletzung; Luft anhalten
- [ ] Magazine einzeln gezählt, Patrone im Lauf, Magazin prüfen statt Zähler
- [ ] Beschuss unterdrückt: Tunnelblick, Zittern

### C. Kriegs-Simulation
- [ ] Hinlegen, Lehnen, Ausdauer
- [ ] Blutung, verletzte Arme und Beine, Verband und Verbandskasten
- [ ] Reduzierte Anzeige: Kompass, Körperzustand, keine Trefferbestätigung
- [ ] Meldung „CONTACT“ mit Peilung statt Dreieck über dem Gegner
- [ ] Versorgungskisten statt Medipacks
- [ ] Ton: Überschallknall, Schuss kommt je nach Entfernung später, Taubheit nach Explosionen
- [ ] Gedeckte Uniformen, keine Hüte
- [ ] Bots: Entdecken braucht Zeit, Deckung suchen, abwechselnd feuern, Niederhalten, Flankieren, Verbinden, Rückzug

### D. Balance und Leistung
- [ ] Treffer bis zum Kill je Waffe gemessen, Bots gegen Bots ausgemessen
- [ ] Bildzeit vor und nach dem Umbau verglichen
- [ ] Alle anderen Modi laufen mit unveränderten Werten (automatischer Vergleich)

## 3. Zweiter Durchlauf
- [ ] Randfälle: leeres Magazin + Sprint + Verletzung, Tod beim Verbinden, Waffenwechsel beim Nachladen
- [ ] Zwei Tabs: Host und Gast
- [ ] README, `SCHOOL_REPORT.md`
