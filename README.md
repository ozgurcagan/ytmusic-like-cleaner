# YouTube Music Like Cleaner

A userscript that cleans up your **YouTube Music liked songs**. You pick what to look for (writing systems such as Cyrillic,
Arabic, Han or Hangul, keywords, or artist names), it scrolls through your whole Likes list by itself, shows you every match,
and removes the likes you no longer want, with a confirmation or fully automatically if you turn that on.

> 🇹🇷 Türkçe açıklama aşağıda.

## Why
The recommendation algorithm sometimes fills your Likes with songs in languages or genres you never listen to.
Removing hundreds of them by hand takes hours. This script does it in minutes, and nothing is selected by default: you decide.

## Features
- **Full-list scan.** Scrolls to the end of your Likes on its own, with a live counter (scanned / matched / removed).
- **Flexible matching.** By Unicode script, by keyword, and optionally by artist name.
- **"Never touch" list.** Songs whose title or artist contains these words are never removed.
- **Three ways to run**
  - **Preview**: marks matches, changes nothing.
  - **Remove matches**: scans, asks once, then removes.
  - **Auto mode** (opt-in, with a one-time warning): removes each match as it scans.
- **Safety.** Stop button and <kbd>Esc</kbd> stop at any time, a per-run limit, slow/normal speed, and it only ever presses the *like* button (never *dislike*).
- **Export.** Copy the list or download a CSV, so you can re-like anything later.
- **Private.** Settings stay in your browser (localStorage). Nothing is sent anywhere.
- English and Turkish UI, collapsible panel.

## Install
1. Install a userscript manager: [Tampermonkey](https://www.tampermonkey.net/) or [Violentmonkey](https://violentmonkey.github.io/).
2. Open **[ytmusic-like-cleaner.user.js](https://github.com/ozgurcagan/ytmusic-like-cleaner/raw/main/ytmusic-like-cleaner.user.js)** and click **Install**. Updates arrive automatically.
3. Go to music.youtube.com and press **Open liked songs** in the panel (top right).

## Use
1. Tick the scripts and/or type keywords. Add anything you want to keep to **Never touch**.
2. Press **Preview** and check the highlighted songs.
3. Press **Remove matches**, or enable **Auto mode** and press **Start auto**.
4. Press **Download CSV** if you want a record.

Removing a like does not delete the song; it only takes it out of your Likes.

## How it works
The script reads the song rows that YouTube Music already shows on the Likes page, matches titles (and artists, if enabled)
with Unicode script regular expressions and your keywords, and clicks the like toggle of matching rows with a delay between
clicks. It uses no API keys, no network requests and no extra permissions (`@grant none`).

## Tests
```bash
npm install
npm test
```
The test loads the script into a simulated Likes page (jsdom) and checks preview, confirm/decline, auto mode on/off,
the removal limit, <kbd>Esc</kbd> stop, and that the dislike button is never pressed.

## Limitations
- YouTube Music changes its page structure from time to time. If the script stops finding songs, please open an issue.
- Not affiliated with YouTube or Google. Use at your own risk.

## Contributing
Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License
[MIT](LICENSE)

---

## Türkçe
YouTube Music'teki **beğenilen şarkılar** listeni temizleyen bir kullanıcı betiği. Neyi arayacağını sen seçersin (Kiril, Arap,
Han, Korece gibi yazı sistemleri, kelimeler ya da sanatçı adları). Betik listeyi sonuna kadar kendisi kaydırır, eşleşenleri
gösterir ve beğeniyi onayınla ya da istersen otomatik modda kaldırır.

- **Kurulum:** Tampermonkey ya da Violentmonkey kur, yukarıdaki bağlantıdan betiği aç ve **Yükle**'ye bas.
- **Kullanım:** Önce **Önizle**, sonra **Eşleşenleri kaldır** ya da ayarlardan **Otomatik mod**'u açıp **Otomatik başlat**.
- **Güvenlik:** Durdur ve Esc her an durdurur; "en fazla" sınırı; "asla dokunma" listesi; yalnız beğen düğmesine basar.
- Beğeniyi kaldırmak şarkıyı silmez. CSV ile listeyi saklayıp sonra geri beğenebilirsin.
