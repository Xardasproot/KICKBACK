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
- [x] Eigene Werte im Modus: Kaliber, Mündungsgeschwindigkeit, Durchschlag, Gewicht, Feuermodi, Rückstoßmuster, Nachladen taktisch / leer
- [x] Neu: AKM, MP5, FAMAS, MK14 (DMR), M590 (Pump), M17 (Pistole), jeweils mit Modell, Figur und Karte in der Waffenwahl
- [x] Umgebaut: M4A1, M249, AWM, AT4, Deagle
- [x] Zweitwaffe wählbar, Aufsätze gelten weiter

### B. Ballistik und Gunplay
- [x] Geschosse mit Flugzeit, Luftwiderstand, Fall und Nullpunkt der Visierung
- [x] Trefferzonen Kopf, Brust (Platte), Bauch, Arme, Beine; Helm und Platte verschleißen
- [x] Durchschlag durch Holz, Putz, Sandsäcke, Blech; Querschläger
- [x] Feuermodi Einzel / Feuerstoß / Dauerfeuer, feste Rückstoßmuster, Haltung und Zweibein dämpfen
- [x] Schwanken nach Haltung, Gewicht, Ausdauer, Verletzung; Luft anhalten
- [x] Magazine einzeln gezählt, Patrone im Lauf, Magazin prüfen statt Zähler
- [x] Beschuss unterdrückt: Tunnelblick, Zittern

### C. Kriegs-Simulation
- [x] Hinlegen, Lehnen, Ausdauer
- [x] Blutung, verletzte Arme und Beine, Verband und Verbandskasten
- [x] Reduzierte Anzeige: Kompass, Körperzustand, keine Trefferbestätigung
- [x] Meldung „CONTACT“ mit Peilung statt Dreieck über dem Gegner
- [x] Versorgungskisten statt Medipacks
- [x] Ton: Überschallknall, Schuss kommt je nach Entfernung später, Taubheit nach Explosionen
- [x] Gedeckte Uniformen, keine Hüte
- [x] Bots: Entdecken braucht Zeit, Deckung suchen, abwechselnd feuern, Niederhalten, Flankieren, Verbinden, Rückzug

### D. Balance und Leistung
- [x] Treffer bis zum Kill je Waffe gemessen, Bots gegen Bots ausgemessen
- [x] Bildzeit vor und nach dem Umbau verglichen
- [x] Alle anderen Modi laufen mit unveränderten Werten (automatischer Vergleich)

## 3. Zweiter Durchlauf
- [x] Randfälle: leeres Magazin + Sprint + Verletzung, Tod beim Verbinden, Waffenwechsel beim Nachladen
- [x] Zwei Tabs: Host und Gast
- [x] README, `SCHOOL_REPORT.md`

## 4. Dritter Durchlauf: mehr Inhalt und Spaß

### Waffen
- [x] Moderne Waffen: SCAR, Kar98k, P90, AMR, AS VAL, AA-12, MG 42, M79, Revolver, Glock 18
- [x] Zweiter Weltkrieg: M1 Garand (Ladestreifen springt mit „Ping“ heraus), StG 44, BAR, MP 40, Thompson, P08
- [x] Osten und leise: PPSh-41, SVD, PKM, Armbrust, abgesägte Flinte als Zweitwaffe
- [x] Messer mit Rücken- und Sturmstich, Rohr wird heiß und klemmt

### Modi (alle mit den Regeln der Simulation)
- [x] MAYHEM: alle Waffen frei, eigene Spaßwaffen, alle 30 Sekunden ein Kriegsereignis
- [x] LAST STAND: Stellung gegen acht Wellen halten
- [x] NIGHT OF THE DEAD: zehn Wellen Untote
- [x] ONE LIFE: Runden ohne Wiedereinstieg
- [x] SABOTAGE: Ladung legen oder entschärfen
- [x] CONVOY: Lastwagen begleiten oder aufhalten
- [x] FIRING RANGE: alle Waffen in Ruhe ausprobieren

### Maps und Leben auf den Maps
- [x] Neu: Stadt, Landungsstrand, Schneemap, Dschungel (GREEN HELL), Bohrinsel (BLACK GOLD), U-Bahn (LAST STOP)
- [x] IRON VALLEY und FRONTLINE mit mehr Kulisse, Treibstofffässer
- [x] Krähen und Möwen fliegen bei Schüssen auf und verraten Stellungen
- [x] Rollen, Trupp mit Befehlen und Funk, Claymores, FPV-Drohne, Nacht und Nebel als Regeln
- [x] Todesbericht: Schütze, Körperstelle, Kaliber, Entfernung
- [x] Geräusche kommen aus ihrer Richtung (Stereo), Schritte der anderen je nach Untergrund und Tempo
- [x] MAYHEM: Glatteis, Platztausch, Erdbeben, Glasknochen, Eisstrahler, Staubsauger; wer still hockt, wird zur Kiste
- [x] DEAD CITY, BLACK BEACH und WHITEOUT mit mehr Kulisse: Hubschrauberwrack, Plakatwände, Kräne; Kriegsschiffe, Sperrballons, Leuchtturm; Radar, Skilift, Feuerstellen
- [x] LAST EXPRESS: Gefecht auf zwei fahrenden Panzerzügen, mit Dächern, Planken und niedrigen Brücken
- [x] ARMS RACE: jeder gegen jeden durch 13 Waffen, Messerkill wirft das Opfer eine Stufe zurück
- [x] MAYHEM: Fallschirmabsprung, Magnet und Wodka (27 Ereignisse)
- [x] MAYHEM: Bowlingkugel und Hornissennest
- [x] LAST EXPRESS: Host gibt den Takt der Brücke vor, damit sie bei allen gleichzeitig kommt
- [x] Geschosse suchen Treffer im Raster der Kugeln (30 Hühner: 7,2 → 0,8 ms pro Bild)
- [x] Map IRON KEEP: Burg mit Wehrgang, Breschen, Bergfried und Brücken
