# SCHOOL_REPORT – REALISTIC als Kriegssimulation

Branch: `realistic-milsim-overhaul`. `main` und damit die Online-Version sind unverändert.
Plan mit allen Häkchen: [REALISTIC_PLAN.md](REALISTIC_PLAN.md).

## 1. Zuerst ausprobieren

1. **SOLO VS BOTS → REALISTIC: FIRING RANGE.** Alle Waffen in Ruhe testen, mit den Pfeiltasten wechseln. Jeder Treffer wird angesagt.
2. **REALISTIC auf DEAD CITY oder FRONTLINE.** Der ernste Modus.
3. **REALISTIC: MAYHEM auf LAST EXPRESS.** Das Chaos: alle Waffen frei, auf zwei fahrenden Zügen.

Wichtig: In der Simulation lädt nichts von selbst nach. **R** drücken, sonst klickt es nur.

## 2. Modi

| Modus | Worum es geht | Mit Freunden |
|---|---|---|
| REALISTIC | Rot gegen Blau bis 20 Kills, volle Simulation | ja |
| REALISTIC: MAYHEM | Alle Waffen frei, dazu Spaßwaffen, alle 30 Sekunden ein Kriegsereignis | ja |
| REALISTIC: ARMS RACE | Jeder gegen jeden: jeder Kill gibt die nächste von 13 Waffen, ein Messerkill wirft das Opfer eine Stufe zurück | ja |
| REALISTIC: ONE LIFE | Runden ohne Wiedereinstieg, vier Siege nötig | ja |
| REALISTIC: SABOTAGE | Ladung legen oder entschärfen, Seitenwechsel jede Runde | ja |
| REALISTIC: CONVOY | Lastwagen über die Map bringen oder aufhalten | ja |
| REALISTIC: LAST STAND | Stellung gegen acht Wellen halten | nur gegen Bots |
| REALISTIC: NIGHT OF THE DEAD | Zehn Wellen Untote bei Nacht | nur gegen Bots |
| REALISTIC: FIRING RANGE | Schießplatz bis 300 m mit Wänden zum Durchschießen | nur allein |

**Kriegsereignisse in MAYHEM (27):** Sperrfeuer, Kuhregen, Atomalarm, Flut in den Gräben, Hühnerinvasion, Jetpacks, Waffenroulette, Explosivkugeln, Tanzpause, Mondschwerkraft, jede Leiche explodiert, Riesen, Spielzeugsoldaten, Kaffee, Kills heilen, Gummigeschosse, große Köpfe, Geisterzug, Kuh-Tornado, UFO, Glatteis, Platztausch, Erdbeben, Glasknochen, Fallschirmabsprung, Magnet, Wodka.
Wer in MAYHEM still hockt, sieht für alle anderen wie eine Kiste aus.

## 3. Waffen

Schaden gilt für einen Brusttreffer ohne Platte aus kurzer Entfernung. „Nachladen“ = mit Restpatronen / ganz leer.

**Hauptwaffen**

| Waffe | Kaliber | Schaden | Durchschlag | Feuermodus | Schuss/min | m/s | Magazin / Anzahl | Nachladen s | kg | Besonderheit |
|---|---|---|---|---|---|---|---|---|---|---|
| M4A1 | 5.56 × 45 | 58 | 38 | Dauerfeuer, Einzel | 800 | 905 | 30 / 7 | 2,2 / 3 | 3,4 | Allrounder, flache Flugbahn, leicht zu führen |
| AKM | 7.62 × 39 | 72 | 45 | Dauerfeuer, Einzel | 600 | 715 | 30 / 6 | 2,6 / 3,6 | 3,9 | geht durch Ziegel, zieht nach oben rechts |
| FAMAS G2 | 5.56 × 45 | 58 | 39 | Feuerstoß, Dauerfeuer, Einzel | 1000 | 925 | 25 / 7 | 2,8 / 3,7 | 3,8 | schnelle Dreierstöße |
| SCAR-H | 7.62 × 51 | 88 | 56 | Dauerfeuer, Einzel | 571 | 800 | 20 / 6 | 2,6 / 3,5 | 4,6 | zwei Treffer reichen, auch durch die Platte |
| MP5A3 | 9 × 19 | 38 | 11 | Dauerfeuer, Feuerstoß, Einzel | 800 | 400 | 30 / 7 | 2 / 2,9 | 3 | zahm und schnell, Platten halten sie auf |
| P90 | 5.7 × 28 | 35 | 24 | Dauerfeuer, Einzel | 896 | 715 | 50 / 5 | 2,7 / 3,3 | 2,8 | 50 Schuss, Rotpunkt, kaum Rückstoß |
| AS VAL | 9 × 39 SUBSONIC | 66 | 42 | Dauerfeuer, Einzel | 896 | 295 | 20 / 6 | 2,2 / 3 | 2,5 | leise, durchschlägt Platten, fällt ab 100 m stark |
| MK14 EBR | 7.62 × 51 | 92 | 58 | Einzel | 400 | 850 | 20 / 6 | 2,8 / 3,7 | 5,1 | Zielfernrohr 4 ×, schnelle Folgeschüsse |
| SVD DRAGUNOV | 7.62 × 54 R | 106 | 60 | Einzel | 250 | 830 | 10 / 7 | 2,6 / 3,4 | 4,4 | härter als die MK14, nur zehn Schuss |
| AWM | .338 LAPUA | 165 | 96 | Repetierer | 38 | 900 | 5 / 5 | 3,2 / 4,1 | 6,9 | durch Platte und die meisten Wände, braucht eine Auflage |
| BARRETT M107 | .50 BMG | 260 | 150 | Einzel | 97 | 853 | 10 / 3 | 4,2 / 5,2 | 12,9 | durch Wände und Lastwagen, sehr schwer |
| M249 | 5.56 × 45 | 58 | 38 | Dauerfeuer | 750 | 900 | 100 / 3 | 6 / 6,8 | 7,9 | im Liegen mit Zweibein stark, im Stehen kaum zu halten |
| PKM | 7.62 × 54 R | 88 | 56 | Dauerfeuer | 667 | 825 | 100 / 3 | 5,8 / 6,6 | 9,2 | ruhiger als das MG 42, geht durch Wände |
| M590 | 12 GA 00 BUCK | 27 × 9 | 7 | Pumpe | 75 | 400 | 8 / 24 | 0,62 / 0,62 | 3,3 | lädt einzeln nach, jederzeit unterbrechbar |
| AA-12 | 12 GA 00 BUCK | 24 × 8 | 7 | Dauerfeuer, Einzel | 300 | 400 | 20 / 3 | 4,2 / 5 | 6,8 | räumt Zimmer, lädt sehr langsam |
| CROSSBOW | BROADHEAD BOLT | 150 | 54 | Einzel | – | 112 | 1 / 14 | 3,1 / 3,1 | 3,4 | lautlos, ab 40 m weit darüber zielen |
| M1 GARAND | .30-06 | 104 | 56 | Einzel | 316 | 853 | 8 / 9 | 2,4 / 1,9 | 4,3 | Ladestreifen springt mit lautem „Ping“ heraus |
| KAR98K | 7.92 × 57 | 128 | 62 | Repetierer | 52 | 760 | 5 / 9 | 2,5 / 2,9 | 3,9 | Kimme und Korn, ein Brusttreffer tötet |
| STG 44 | 7.92 × 33 | 62 | 33 | Dauerfeuer, Einzel | 522 | 685 | 30 / 6 | 2,6 / 3,4 | 5,1 | schwer und gut zu halten |
| MP 40 | 9 × 19 PARA | 41 | 11 | Dauerfeuer | 522 | 380 | 32 / 6 | 2,2 / 3 | 4 | langsam und sehr ruhig |
| M1 THOMPSON | .45 ACP | 53 | 12 | Dauerfeuer, Einzel | 698 | 285 | 30 / 6 | 2,3 / 3,1 | 4,8 | stark im Nahkampf, ab 80 m schwach |
| PPSH-41 | 7.62 × 25 | 38 | 17 | Dauerfeuer, Einzel | 968 | 488 | 71 / 4 | 3,6 / 4,3 | 5,3 | Trommel mit 71 Schuss, langes Nachladen |
| M1918 BAR | .30-06 | 96 | 56 | Dauerfeuer, Einzel | 500 | 860 | 20 / 7 | 2,8 / 3,6 | 8,8 | zwei Treffer, kräftiger Rückstoß |
| MG 42 | 7.92 × 57 | 82 | 54 | Dauerfeuer | 1200 | 755 | 75 / 4 | 5 / 5,8 | 11,6 | Gurt nach vier Sekunden leer, nie im Stehen |
| M79 | 40 × 46 MM | 95 | – | Einzel | – | 76 | 1 / 11 | 2,6 / 2,6 | 2,9 | Granate im hohen Bogen in Gräben |
| AT4 | 84 MM HEAT | 120 | – | Einzel | – | 58 | 1 / 3 | 5 / 5 | 6,7 | gegen Bunker und Gruppen, Rauch verrät dich |

**Zweitwaffen**

| Waffe | Kaliber | Schaden | Durchschlag | Feuermodus | Schuss/min | m/s | Magazin / Anzahl | Nachladen s | kg | Besonderheit |
|---|---|---|---|---|---|---|---|---|---|---|
| M17 | 9 × 19 | 36 | 10 | Einzel | 462 | 375 | 17 / 4 | 1,5 / 2,1 | 0,9 | schnell gezogen |
| .44 MAGNUM | .44 MAG | 60 | 17 | Einzel | 188 | 440 | 6 / 4 | 2,7 / 2,7 | 1,4 | sehr genau, geht durch Helme |
| DESERT EAGLE | .50 AE | 66 | 20 | Einzel | 250 | 460 | 7 / 3 | 1,9 / 2,6 | 2 | knackt Helme, keine Platten |
| GLOCK 18 | 9 × 19 | 34 | 9 | Dauerfeuer, Einzel | 1200 | 360 | 33 / 3 | 1,7 / 2,3 | 0,9 | nur auf Armlänge |
| P08 LUGER | 9 × 19 PARA | 40 | 10 | Einzel | 429 | 350 | 8 / 5 | 1,6 / 2,2 | 0,9 | sehr genau |
| SAWED-OFF | 12 GA 00 BUCK | 25 × 9 | 6 | Einzel | 333 | 380 | 2 / 9 | 2,6 / 2,6 | 2 | zwei Läufe, nur aus nächster Nähe |

**Nur in MAYHEM:** SUPER SHOTGUN, RAIL-CANNON, SUPERNOVA, RAGNARÖK, M134 MINIGUN, M2 FLAMETHROWER, CUTLERY CANNON (Besteck), TESLA COIL, CRYO GUN (friert ein), WAR VACUUM (saugt Gegner an), BOVINE BALLISTICS (Kühe), NEW YEAR'S EVE (Feuerwerk), STRIKE! (Bowlingkugel, rollt durch Gräben), HORNET'S NEST (Hornissen suchen Gegner selbst), LEAF BLOWER 9000, EGGSTERMINATOR (Hühner), M32 MGL, DAVY CROCKETT (kleine Atombombe).
Messer: 70 Schaden, von hinten sofort tödlich, aus dem Sprint mit Gewehr ein Bajonettstoß.

## 4. Mechaniken

**Schießen**
- Kugeln fliegen wirklich, werden langsamer und fallen. Holz, Putz, Ziegel, Sandsäcke und Blech lassen sich je nach Waffe durchschießen.
- Jede Waffe hat ein festes Rückstoßmuster. Ducken, Liegen, Auflegen und Zweibein machen sie ruhiger.
- Beim Zielen schwankt die Waffe, je nach Haltung, Gewicht, Ausdauer und Armwunde. **Umschalt** hält die Luft an.
- Magazine werden einzeln gezählt. **R lang halten** prüft das Magazin, **B** wechselt den Feuermodus.
- Bei Dauerfeuer wird der Lauf heiß und kann klemmen. **R** behebt es.

**Körper**
- Kopf, Brust, Bauch, Arme und Beine zählen einzeln. Helm und Platte halten etwas ab und verschleißen.
- Wunden bluten. **H halten** verbindet; das bricht ein laufendes Nachladen ab. Beinwunde: kein Rennen. Armwunde: unruhiges Zielen.
- Ausdauer für Rennen, Springen und Klettern. **Z** hinlegen, **Q/E** lehnen.
- Beschuss engt die Sicht ein und lässt die Hände zittern. Explosionen machen kurz taub.
- Nach dem Tod: Schütze, Körperstelle, Kaliber und Entfernung.

**Gefecht**
- Kein Fadenkreuz, keine Trefferbestätigung, kein Munitionszähler. Dafür Kompass und Körperzustand.
- Geräusche kommen aus ihrer Richtung, der Knall später als die Kugel. Schritte klingen je nach Untergrund anders.
- Sechs Rollen (Rifleman, Medic, Engineer, Scout, Gunner, Officer), Truppbefehle, Claymore und Kamikazedrohne.
- Geheimkoffer und Nachschub am Fallschirm. Regeln **Night battle** und **Thick fog**.
- Bots entdecken langsam, suchen Deckung, halten nieder, umgehen, verbinden sich und ziehen sich zurück.
- Treibstofffässer explodieren in Ketten. Krähen fliegen bei Lärm auf und verraten Stellungen.

## 5. Neue Maps (nur für die Simulation)

| Map | Besonderheit |
|---|---|
| DEAD CITY | Häuserkampf |
| BLACK BEACH | Landung gegen Bunker und Gräben |
| WHITEOUT | Schnee bei Nacht, Leuchtraketen, Nachtsicht |
| GREEN HELL | Dschungel, Büsche nehmen auch Bots die Sicht |
| BLACK GOLD | Bohrinsel im Sturm, wer über Bord geht, ist weg |
| LAST STOP | U-Bahn-Station mit Zügen zum Durchlaufen |
| LAST EXPRESS | Zwei fahrende Panzerzüge. Bei der Hupe ducken, wenn du auf einem Dach bist |
| IRON KEEP | Belagerte Burg, 160 × 160 m: Tore, Breschen, Wehrgang, Holzbrücken zum Dach des Bergfrieds |
| FIRING RANGE | Schießplatz |

FRONTLINE und IRON VALLEY haben in der Simulation mehr Kulisse; in den anderen Modi sehen sie aus wie vorher.

## 6. Dateien und Trennung von den anderen Modi

- **Neue Dateien:** `ballistics.js`, `body.js`, `bot-tactics.js`, `castle.js`, `convoy.js`, `crows.js`, `equipment.js`, `express.js`, `fire.js`, `hazards.js`, `jungle.js`, `laststand.js`, `mayhem.js`, `metro.js`, `milsim-armory.js`, `milsim-arsenal.js`, `milsim-config.js`, `milsim-east.js`, `milsim-guns.js`, `milsim-ww2.js`, `missions.js`, `night.js`, `onelife.js`, `range.js`, `rig.js`, `sabotage.js`, `senses.js`, `soldier.js`, `squad.js`, `undead.js`, `warkit.js`, `warmap-details.js`, `warmaps.js`.
- **Geänderte Dateien:** `README.md`, `index.html`, `artillery.js`, `attachments.js`, `audio.js`, `bots.js`, `camera-rig.js`, `explosion.js`, `figure.js`, `gadgets.js`, `game.js`, `maps.js`, `match.js`, `medic.js`, `menu.js`, `nav.js`, `net.js`, `party.js`, `player.js`, `projectiles.js`, `selftest.js`, `tacmap.js`, `tactics.js`, `valley.js`, `vehicles.js`, `weapons.js`, `weather.js`, `world.js`, `styles.css`.
- **Trennung:** Alles hängt am Merkmal `sim` des Modus (`match.sim`, `FPS.sim`). Grundwerte in `config.js` werden nicht überschrieben, `FPS.gun(id)` liefert nur in der Simulation die neuen Werte.
- **Geprüft:** Alle acht anderen Modi und sechs alten Maps mit der Online-Version verglichen: Texte, Bewegung, Waffenwerte, Kollisionen und Schützenplätze sind gleich, auch nachdem vorher die Simulation lief. Alle acht Modi liefen danach mit Bots ohne Fehler.
- **Nicht unverändert:** Menü, Hilfsfunktionen und Ton teilen sich Dateien mit den anderen Modi. Dort greift neuer Code nur bei aktivem `sim`.

## 7. Worauf du achten solltest

**Nicht geprüft**
- Von Hand gespielt habe ich nichts. Spielgefühl, Lautstärke und Schwierigkeit der Bots musst du beurteilen.
- Mehr als zwei echte Spieler und Spielen übers Internet. Geprüft sind zwei Tabs auf diesem PC, aber nicht alles: IRON KEEP, die Bowlingkugel und die drei neuesten Kriegsereignisse liefen nur mit Bots.

**Bekannte Grenzen**
- Alle Mitspieler müssen die Seite neu laden, alte und neue Version passen nicht zusammen.
- Im CONVOY streift der Lastwagen auf BLACK GOLD an vielen Stellen Wände.
- Auf LAST EXPRESS gibt es CONVOY, SABOTAGE, LAST STAND und NIGHT OF THE DEAD nicht, dafür ist kein Platz.

**Stellschrauben** in [src/milsim-config.js](src/milsim-config.js):

| Was | Wo | Jetzt |
|---|---|---|
| Tempo gehen / rennen | `move.speed`, `move.move.sprint` | 3,1 / 5,4 m/s |
| Wartezeit nach dem Tod | `deathTime` | 14 s |
| Schwanken beim Zielen | `sway.base` | 0,0026 |
| Rückstoß | `recoil`, je Waffe `GUNS.<id>.recoil` | |
| Tunnelblick bei Beschuss | `suppression.gain` | 0,2 |
| Blutung | `bleed.rate` | 0,02 |
| Klemmen bei heißem Lauf | `barrel.chance` | 0,045 |
| Zeit für den Konvoi | `convoy.time` | 180 s |

Stärke der Bots: oben in [src/bots.js](src/bots.js) und [src/bot-tactics.js](src/bot-tactics.js).
