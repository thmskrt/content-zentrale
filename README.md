# Content-Zentrale

Mac-App für die eigene Content-Produktion: planen, produzieren, Zahlen von YouTube, TikTok und Instagram an einem Ort. Sie ist auch die Central Station: Beim Öffnen erscheint eine Home Page, von der es zu Content, zu den Apps und zu weiteren Programmen geht.

Dieses Repository enthält nur den Code. Einträge, Zahlen und Zugänge bleiben auf dem Mac. Wer das iPhone koppelt, gleicht Einträge und Zahlen verschlüsselt über ein eigenes privates Repository ab. Die Zugänge zu den Plattformen bleiben auch dann auf dem Mac.

- `app/` Oberfläche, `main/` Fenster, Speicher und Verbindungen
- Beim ersten Besuch erklärt ein kurzer Rundgang die drei Geräte direkt auf der Werkbank. Mit Esc oder „Überspringen“ beenden und unten links über „Rundgang“ erneut starten. Jedes Gerät lässt sich dabei schon benutzen.
- In einem neuen Programm steht links die Auftragsliste und rechts der ausgewählte Auftrag. Auch jede App hat eigene Aufträge. „Neuer Auftrag“ speichert lokal im jeweiligen Ordner `orders/` und sendet nichts. Bei der Rückkehr ins Fenster liest die Station den aktuellen Stand.
- Auf der Werkbank öffnet das Filmgerät Content an der letzten Stelle. Der Prüfstand führt zu Apps und die Taste „+ NEU“ öffnet „Neues Programm“. Mit Esc lässt sich die Kamerafahrt abbrechen. Bei reduzierter Bewegung öffnen die Bereiche sofort. Die Geräusche lassen sich an der Werkbank abschalten. „Alle Bereiche“ zeigt auch selbst angelegte Programme, offene Aufträge und das zuletzt geöffnete Video. Die Wahl zwischen Kacheln und Liste wird lokal gespeichert. ⌘K öffnet die Content-Suche.
- `main/station.js` liest und erstellt die Ordner, `app/js/station.js` und `app/css/station.css` zeigen Startseite und Bereiche. Die interaktive Werkbank in `app/js/draw/station-bench.js` und `app/img/station.webp` gehört zur Mac-App. Die Ordner der Arbeitsbereiche liegen außerhalb dieses Repositorys, normalerweise in `~/Central Station (AOS)/Central Station`.
- `update/` die aktuelle Fassung, die sich jede installierte App von selbst holt
- `phone/` was nur das iPhone braucht, `docs/` die fertige iPhone-App für GitHub Pages (wird gebaut, nicht von Hand ändern)
- Neue Fassung: Version in `package.json` erhöhen, `node build/publish.mjs "Was ist neu"`, committen, pushen
- Symbole der Seitenleiste: [Bharat Icons](https://www.flaticon.com/authors/bharat-icons) und [Magnific](https://www.flaticon.com/authors/magnific) von [Flaticon](https://www.flaticon.com)
