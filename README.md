# KICKBACK – Low-Poly-FPS

## Starten

`index.html` doppelklicken. Kein Build, keine Installation. Für Three.js (CDN) wird eine Internetverbindung gebraucht.

## Steuerung

| Taste | Aktion |
|---|---|
| WASD | Bewegen |
| Shift (halten) | Sprint |
| C | Am Boden mit Tempo: Slide · langsam: Ducken · in der Luft: Slam |
| Q | Dash (2 Ladungen) |
| Maus | Zielen |
| Leertaste | Springen, in der Luft Doppelsprung; an einer Wand: Absprung vom Wallrun; halten = Bunnyhop |
| Linksklick | Schießen (Supernova / RAGNARÖK: halten = aufladen, loslassen = feuern) |
| Rechtsklick (halten) | ADS / Zielfernrohr |
| R | Nachladen |
| G | Gunship rufen (nach 10 Abschüssen) |
| Tab / ESC | Zurück zur Waffenauswahl |

## Aufbau

| Datei | Inhalt |
|---|---|
| `src/config.js` | Alle Werte: Waffen, Recoil, Streuung, Bewegung |
| `src/util.js` | Mathe-Helfer, Feder, Flat-Shading-Material |
| `src/audio.js` | Synthetisierte Sounds (Web Audio) |
| `src/input.js` | Tastatur, Maus, Pointer Lock |
| `src/world.js` | Arena, Movement-Parcours, Sprungpads, Licht, Kollisionsboxen |
| `src/effects.js` | Partikel, Rauch, Leuchtspur, Einschüsse, Mündungsfeuer |
| `src/viewmodels.js` | Waffenmodelle |
| `src/scope-optic.js` | 3D-Zielfernrohr der Sniper (Tubus, Linsen, Mil-Dot-Absehen) |
| `src/rail-cannon.js` | Viewmodel und Nachlademechanik der Rail-Cannon |
| `src/explosion.js` | Schockwelle, Trümmer und Feuer am Einschlag |
| `src/supernova.js` | Viewmodel der Supernova (Gyro-Ringe, schwarzer Kern, Aufladeanimation) |
| `src/singularity.js` | Geschoss der Supernova: Flug, Sog, Kollaps, Detonation |
| `src/ragnarok.js` | Viewmodel von RAGNARÖK (Satellitenschüssel, Antenne, Klauen um die rote Linse) |
| `src/orbital.js` | Orbitalschlag: Ziellaser, Uplink, Orbitallanze, Meteoriten, Finale |
| `src/gunship.js` | Gunship-Killstreak: Kreisflug, Wärmebild, drei Bordkanonen |
| `src/camera-rig.js` | Kamera-Kick, Shake, FOV-Punch |
| `src/player.js` | Bewegung: Slide, Dash, Doppelsprung, Slam, Klettern, Wallrun, Kollision, Knockback |
| `src/weapons.js` | Magazin, Feuerrate, Nachladen, Waffenanimation |
| `src/targets.js` | Gegner und Zielscheiben |
| `src/hud.js`, `src/menu.js` | Oberfläche |
| `src/game.js` | Zusammenbau und Spielschleife |

Die Dateien sind bewusst klassische Skripte (Namensraum `FPS`) statt ES-Module, weil Browser Module nicht über `file://` laden.

## Recoil anpassen

In `src/config.js` unter `weapons.*.recoil` (Kamera) und `viewKick` (Waffe in der Hand).

## Testmodus

`index.html?debug` startet ohne Pointer Lock und stellt `FPS.debug` in der Konsole bereit.

## Rail-Cannon

Die dritte Waffe: 2 Schuss, 4,6 s Nachladen (nach dem letzten Schuss automatisch). Jeder Einschlag sprengt und schleudert alles im Umkreis weg, und der Rückstoß wirft dich selbst durch die Luft. Schräg nach unten schießen und dabei springen ergibt den weitesten Flug.

Die Extremwerte stehen in `src/config.js` unter `weapons.rail`: `recoil` (Kamera), `launch` (Selbst-Schleuderung) und `explosion` (Radius, Hitstop, Trümmer, Schleudertempo).

## Movement

KICKBACK ist ein Movement-Shooter. Tempo wird mitgenommen statt abgebremst:

- **Slide (C mit Tempo):** Schub nach vorn, kaum Reibung, lenkbar. **Slide-Jump** (Leertaste im Slide) nimmt das ganze Tempo mit in die Luft.
- **Bunnyhop:** Wer direkt nach der Landung wieder springt (oder die Leertaste hält), verliert kein Tempo.
- **Air-Strafing:** Bei hohem Tempo in der Luft A/D halten und mit der Maus mitdrehen – wie in Quake gewinnt man dabei Tempo.
- **Doppelsprung:** ein zusätzlicher Sprung in der Luft, lenkt in die gedrückte Richtung um. Wird am Boden und an Wänden aufgefrischt.
- **Dash (Q):** harter Schub in Laufrichtung (ohne Eingabe: Blickrichtung), auch in der Luft. Zwei Ladungen, die sich nachladen.
- **Slam (C in der Luft):** senkrecht nach unten, Druckwelle beim Aufprall schleudert Gegner weg. C gehalten = direkt weiter in einen Slide mit Extra-Schub.
- **Klettern:** Mit W in der Luft gegen eine Kante bis ca. 2 m Höhe – man zieht sich automatisch hoch.
- **Ducken (C langsam):** kleiner und langsamer; unter Hindernissen bleibt man geduckt.

Sichtfeld, Speedlines und Tacho reagieren auf das Tempo. Alle Werte stehen in `src/config.js` unter `player.move`.

## Die Map

Die Arena ist 90 × 90 m groß. In der Mitte liegt die Schießbahn mit den Gegnern, außen herum ein Rundkurs (gelbe Pfeile auf dem Boden):

1. **Slide-Tunnel** (Südwesten): Dach auf 1,3 m – nur im Slide oder geduckt passierbar.
2. **Kletterblöcke** (Westen): vier Blöcke, jeder 1,2 m höher, zum Hochspringen und Hochziehen.
3. **Laufsteg** auf 4,8 m mit wachsenden Lücken: 1,5 m, 5 m (Sprung), 8 m (Doppelsprung oder Dash).
4. **Turm und Brücke** (Norden) mit einer 6-m-Lücke, Gegner laufen oben mit.
5. **Treppe** (Stufen 40 cm, man läuft sie ohne Springen hoch) hinunter nach Osten.
6. **Wallrun-Gasse** (Osten): fünf 10 m hohe Wände abwechselnd links und rechts – von Wand zu Wand springen.
7. **Slide-Balken** (Südosten): vier Querbalken auf 1,3 m, darunter durchsliden.

Dazu im Mittelfeld ein **Kamin** aus zwei parallelen Wänden, eine Reihe **Hürden** mit Podest am Ende und fünf **Sprungpads** (leuchtend blau), darunter eines mitten über der Schießbahn für Slams auf die Gegner. Größe und Startpunkt stehen in `src/config.js` unter `arena`, der Parcours in `src/world.js` (`addCourse`).

## Wallrunning

In der Luft an eine Wand (Arenawand, Container, Kisten ab ca. 1,5 m Höhe) heranspringen, **W** halten und ungefähr parallel zur Wand blicken: Man läuft an der Wand entlang, die Kamera kippt, das Sichtfeld weitet sich, eine Leiste zeigt die Restzeit. **Leertaste** springt von der Wand ab, ein Absprung lässt sich mit Schüssen der Rail-Cannon oder Supernova kombinieren. Alle Werte stehen in `src/config.js` unter `player.wallrun`.

## Supernova

Noch massiver als die Rail-Cannon. **Linksklick halten** lädt auf (Ringe drehen hoch, Bild wackelt, Sichtfeld zieht sich zusammen, Sog-Vignette), Loslassen feuert eine fliegende Singularität. Zu kurzes Halten bricht ab, zu langes löst von selbst aus. Beim Einschlag saugt sie 1,7 s lang alles in 48 m Umkreis ein (Ziele kreisen spiralförmig, Trümmer stürzen hinein, der Himmel wird dunkel, auch der Spieler wird gezogen), kollabiert und detoniert als Supernova mit Lichtsäule, drei Druckwellen, Hitstop und Weißblitz über die ganze Arena. Wer nahe dabei steht, wird weggeschleudert. Alle Extremwerte stehen in `src/config.js` unter `weapons.nova`.

## RAGNARÖK

Über der Supernova. **Linksklick halten** richtet die Satelliten aus: Ein roter Ziellaser zeigt auf den Boden, eine Zielmarkierung zieht sich zusammen, ein Piepen wird immer schneller, der Himmel färbt sich rot. Bei voller Ladung steht „ZIEL ERFASST“. Loslassen schießt einen Uplink-Strahl senkrecht in den Himmel und schleudert dich nach hinten. Dann läuft der Weltuntergang in vier Phasen ab:

1. **Orbitallanze:** Eine Lichtsäule schlägt am markierten Punkt ein und brennt gut 4 s lang. Nach einer halben Sekunde folgt sie deinem Fadenkreuz (bis 30 m/s). Alles in ihrer Nähe fliegt weg, sie hinterlässt eine schwarze Brandschneise, und alle 0,4 s explodiert der Boden. Kommst du ihr selbst zu nahe, wirft sie dich weg.
2. **Meteoritenhagel:** 18 glühende Brocken stürzen über die Arena, die Hälfte rund um das Ende der Lanze.
3. **Letzter Schlag:** Ein gleißender Faden, ein schriller Ton und dann die größte Detonation im Spiel: 46 m Radius, drei Druckwellen, Pilzwolke, Weißblitz.
4. **Zeitlupe:** 1,4 s lang läuft die Welt auf 28 % Tempo. Umsehen bleibt normal schnell.

Solange der Schlag läuft, gibt es keinen zweiten. Danach wechselt die Waffe von selbst das Zielmodul. Alle Werte stehen in `src/config.js` unter `weapons.ragnarok`.

## Gunship-Killstreak

Unter dem Punktestand zählt eine Leiste die Abschüsse mit. Nach **10 Abschüssen** steht dort „BEREIT – G DRÜCKEN“. **G** ruft das Gunship: Die Kamera kreist 40 Sekunden lang 80 m hoch über der Arena, das Bild wird zur Wärmebildkamera (Gegner leuchten weiß-heiß, die Welt ist kalt und grau, dazu Bildrauschen, Zeilen und Telemetrie). Die Maus schiebt den Zielpunkt, der trotz Kreisflug auf dem Boden stehen bleibt.

| Taste | Funktion |
|---|---|
| Linksklick | Feuer |
| Rechtsklick (halten) | Zoom |
| 1 / 2 / 3 | 25 mm (Dauerfeuer) / 40 mm / 105 mm (riesige Explosion, lange Ladezeit) |
| F | Weiß-heiß / Schwarz-heiß |
| G | Abbrechen |

Eine Raute markiert den eigenen Spieler. Abschüsse aus dem Gunship zählen nicht für den nächsten Killstreak. Alle Werte stehen in `src/config.js` unter `gunship`.
