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
- [ ] Raster für Kollisionsboxen (Spieler, Bots, Ragdolls, Sichtlinien)
- [ ] Höhenfeld-Gelände als Baustein der Welt
- [ ] Fehler aus der Bestandsaufnahme beheben

### B. Game Feel
- [ ] Sprecher („Double Kill"), abschaltbar
- [ ] Wenig Leben: Herzschlag, dunkler Rand
- [ ] Vorbeizischende Kugeln, Unterdrückung im Realistic-Modus
- [ ] Eigenes Kill-Geräusch, bessere Einschläge auf Erde/Holz/Metall

### C. Komfort
- [ ] Tasten frei belegen
- [ ] Grafik: Auflösung, Schatten, Sichtweite, FPS-Anzeige
- [ ] Minikarte und Kompass
- [ ] Punktetabelle, Killfeed
- [ ] Test-Menü mit Cheats (nur allein)

### D. FRONTLINE als großes Projekt (Battlefield-Stil, ernst)
- [ ] Neue Map (400 × 400 m) mit Hügeln, Dorf, Wald, Gräben, Straßen
- [ ] Modus CONQUEST: Flaggen, Tickets, Einstieg an eigenen Flaggen
- [ ] Fahrzeuge: Panzer und Jeep mit Bordkanone/MG, auch für Bots
- [ ] Raketenwerfer gegen Fahrzeuge, LMG
- [ ] Granaten und Rauchgranaten
- [ ] Gegner markieren (Q) für das ganze Team
- [ ] Unterstützung statt Killstreaks: Aufklärer, Sperrfeuer, Bombenteppich
- [ ] Zerstörbare Hauswände und umfallende Bäume

### E. Spaß-Inhalte (nicht in den ernsten Modi)
- [ ] CHAOS-Regel: alle 40 Sekunden eine neue Zufallsregel
- [ ] Modus INFECTED
- [ ] Rocket-Jump mit dem Raketenwerfer, Schleuder-Granaten

### F. Zweiter Durchlauf
- [ ] Alle Modi mit Bots auf allen Maps durchspielen
- [ ] Host und Gast in zwei Tabs prüfen
- [ ] Balance, Leistung, README

## 3. Bewusst nicht gemacht
