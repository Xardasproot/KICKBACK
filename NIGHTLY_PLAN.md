# Nachtschicht – Plan und Fortschritt

Branch: `nightly-overhaul`. `main` bleibt unverändert, bis du ihn übernimmst.
Haken = eingebaut **und** im Browser geprüft.

## 1. Bestandsaufnahme

**Was gut ist**
- Klare Module im `FPS`-Namensraum, alle Zahlen in `config.js`, Kern (Bewegung, Rückstoß, Netz) sauber getrennt.
- Bots laufen als „falsche Mitspieler" über dieselben Pakete wie echte Gäste. Jede neue Funktion fürs Netz lässt sich also allein testen.
- Eingangsprüfung für alles, was aus dem Netz kommt.

**Gefundene Fehler**
- Nach dem Respawn hat man dieselbe (halb leere) Munition wie beim Tod.
- Respawn ist reiner Zufall: man taucht auch direkt neben Gegnern auf.
- Aus der Lobby kommt man nicht in die Einstellungen; „Back" führt dann zur falschen Seite.
- Nur 3 gleichzeitige Explosionen: bei Artillerie verschwindet die älteste mitten im Bild.
- Splitter fallen auf FRONTLINE durch den Boden (sie kennen nur Höhe 0).
- Tasten sind fest verdrahtet (kein Umbelegen), keine Grafik-Einstellungen.

**Engpässe (gemessen: FRONTLINE, 12 Bots, 5,7 ms pro Bild)**
- Jede Figur prüft bei jedem Teilschritt alle 2189 Kollisionsboxen. Für größere Maps braucht es ein Raster.
- Gelände besteht aus Quadern. Für Hügel und Fahrzeuge braucht es ein echtes Höhenfeld.

## 2. Roadmap

### A. Stabilität & Umbau
- [x] Raster für Kollisionsboxen (Spieler, Bots, Ragdolls, Sichtlinien)
- [x] Höhenfeld-Gelände als Baustein der Welt
- [x] Fehler aus der Bestandsaufnahme beheben

### B. Game Feel
- [x] Sprecher („Double Kill"), abschaltbar
- [x] Wenig Leben: Herzschlag, dunkler Rand
- [x] Vorbeizischende Kugeln, Unterdrückung im Realistic-Modus
- [x] Eigenes Kill-Geräusch, Einschläge in der Farbe des Materials, Funken an Metall

### C. Komfort
- [x] Tasten frei belegen
- [x] Grafik: Auflösung, Schatten, FPS-Anzeige
- [x] Minikarte (dreht sich mit, Norden markiert) und große Karte
- [x] Punktetabelle, Killfeed
- [x] Geht der Host, kommen Gäste mit Hinweis ins Startmenü (vorher blieben sie allein im Match hängen)
- [x] Laufbahn: Kills, Siege, Level und Rang bleiben gespeichert
- [x] Test-Menü mit Cheats (nur allein)

### D. FRONTLINE als großes Projekt (Battlefield-Stil, ernst)
- [x] Neue Map (400 × 400 m) mit Hügeln, Dorf, Wald, Gräben, Straßen
- [x] Modus CONQUEST: Flaggen, Tickets, Einstieg an eigenen Flaggen
- [x] Fahrzeuge: Panzer und Jeep mit Bordkanone/MG, auch für Bots
- [x] Raketenwerfer gegen Fahrzeuge, LMG
- [x] Granaten und Rauchgranaten, Bots werfen Handgranaten
- [x] Gegner markieren (Q) für das ganze Team
- [x] Unterstützung statt Killstreaks: Aufklärer, Sperrfeuer, Bombenteppich
- [x] Zerstörbare Hauswände und umfallende Bäume
- [x] Helikopter mit Raketen und Bord-MG, auch von Bots geflogen
- [x] CONQUEST auf FRONTLINE mit fünf eigenen Flaggen
- [x] BREAKTHROUGH gegen Bots ausgemessen: FRONTLINE 3:2 für Rot (5 Matches), IRON VALLEY 3:3 (6 Matches), meist 3 bis 10 Minuten
- [x] Gefallene Kameraden wiederbeleben (F halten), auch durch Bots; Leertaste steigt früher neu ein
- [x] Wetter auf FRONTLINE: Regen, der an Dächern endet, fernes Geschützgrollen
- [x] Modus BREAKTHROUGH: Rot stürmt Abschnitt für Abschnitt, Blau verteidigt

### E. Spaß-Inhalte (nicht in den ernsten Modi)
- [x] CHAOS-Regel: alle 35 Sekunden eine neue Zufallsregel
- [x] Modus INFECTED
- [x] Rocket-Jump mit dem Raketenwerfer, Schleuder-Granaten

### F. Zweiter Durchlauf
- [x] Alle Modi mit Bots auf allen Maps durchspielen
- [x] Host und Gast in zwei Tabs prüfen
- [x] Balance, Leistung, README
- [x] Menüs und Anzeige von 800 × 500 bis 2560 × 1440 geprüft, Lobby zweispaltig

## 3. Bewusst nicht gemacht

- **Killcam / Play of the Game:** müsste alle Bewegungen aufzeichnen und abspielen – ein eigenes Projekt.
- **Kompassleiste oben:** Die Minikarte dreht sich mit und markiert Norden, das reicht.
- **Option „Sichtweite":** Nebel und Sichtweite gehören zur Balance der Map. Auflösung und Schatten bringen mehr Leistung.
- **Panzer auf FRONTLINE:** Die Map besteht aus Gräben, Panzer kämen nicht vom Fleck.
- **Eigener Server:** Das Spiel läuft weiter direkt zwischen den Browsern, der Host rechnet.
