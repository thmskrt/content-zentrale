# Content-Zentrale

Mac-App für die eigene Content-Produktion: planen, produzieren, Zahlen von YouTube, TikTok und Instagram an einem Ort. Sie ist auch die Central Station: Beim Öffnen erscheint eine Home Page, von der es zu Content, zu den Apps und zu weiteren Programmen geht.

Dieses Repository enthält nur den Code. Einträge, Zahlen und Zugänge bleiben auf dem Mac. Wer das iPhone koppelt, gleicht Einträge und Zahlen verschlüsselt über ein eigenes privates Repository ab. Die Zugänge zu den Plattformen bleiben auch dann auf dem Mac.

- `app/` Oberfläche, `main/` Fenster, Speicher und Verbindungen
- Central Station: `main/station.js` liest und erstellt ihre Ordner, `app/js/station.js` zeigt Home Page und Bereiche. Die Ordner liegen außerhalb dieses Repositorys, normalerweise in `~/Central Station (AOS)/Central Station`
- `update/` die aktuelle Fassung, die sich jede installierte App von selbst holt
- `phone/` was nur das iPhone braucht, `docs/` die fertige iPhone-App für GitHub Pages (wird gebaut, nicht von Hand ändern)
- Neue Fassung: Version in `package.json` erhöhen, `node build/publish.mjs "Was ist neu"`, committen, pushen
- Symbole der Seitenleiste: [Bharat Icons](https://www.flaticon.com/authors/bharat-icons) und [Magnific](https://www.flaticon.com/authors/magnific) von [Flaticon](https://www.flaticon.com)
