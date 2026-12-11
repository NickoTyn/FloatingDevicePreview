# Floating Device Preview

Deschide același site pe desktop și pe telefon, în ferestre independente pe Windows. Ține telefonul lângă editor și urmărește cum se schimbă pagina când salvezi codul.

**[Descarcă instalatorul Windows](https://github.com/NickoTyn/FloatingDevicePreview/releases/download/v1.1.3/Floating-Device-Preview-Setup-1.1.3-x64.exe)** · [Descarcă ediția portable](https://github.com/NickoTyn/FloatingDevicePreview/releases/download/v1.1.3/Floating-Device-Preview-Portable-1.1.3-x64.exe) · [Note de versiune](https://github.com/NickoTyn/FloatingDevicePreview/releases/tag/v1.1.3)

Windows 10 și 11 · x64 · Versiunea 1.1.3

![Pagina demonstrativă Field Notes într-o fereastră desktop și pe Galaxy S24 Ultra. Pe desktop formularul și paleta sunt alăturate, iar pe telefon sunt așezate pe o singură coloană.](docs/screenshots/desktop-mobile.png)

## Prima previzualizare

1. Deschide **Setup** pentru instalare sau rulează direct **Portable**. Ediția portable păstrează preferințele lângă executabil.
2. Pornește serverul proiectului și introdu adresa lui în **Project URL**, de exemplu `http://localhost:3000`.
3. Alege telefonul și apasă **Launch Desktop + Mobile** pentru a compara cele două ferestre. Pentru un singur dispozitiv, alege **Launch Device**.

<details>
<summary>Vezi fereastra Launcher</summary>

![Launcher cu adresa proiectului, profilul iPhone 17 și butoanele de lansare](docs/screenshots/launcher.png)

</details>

## Același site pe trei telefoane

| iPhone 17 · Full | Pixel 9 · Chrome | Galaxy S24 Ultra · Samsung Internet |
| :---: | :---: | :---: |
| <img src="docs/screenshots/iphone-17.png" width="205" alt="Pagina demo pe iPhone 17, cu Dynamic Island și modul Full"> | <img src="docs/screenshots/pixel-9.png" width="205" alt="Pagina demo pe Pixel 9, cu bara de adrese Chrome sus"> | <img src="docs/screenshots/galaxy-s24-ultra.png" width="205" alt="Pagina demo pe Galaxy S24 Ultra, cu bara Samsung Internet deasupra liniei de gesturi"> |

Pe iPhone poți alege Safari, Chrome sau Full. Pe Galaxy, **click dreapta → Compact navigation bar** schimbă cele trei butoane Android într-o linie de gesturi. Paginile sunt randate în Chromium pe Windows, inclusiv în previzualizarea interfeței Safari.

## În timpul lucrului

- **Auto reload** actualizează previzualizarea la salvare. Pe proiectele cu Vite, modificările compatibile cu HMR păstrează starea paginii.
- **Click dreapta** pe dispozitiv pentru rotire, scalare, minimizare, captură PNG sau DevTools.
- **Save layout** păstrează o combinație de ferestre pentru următoarea sesiune.

După instalare, poți lansa o pereche desktop–telefon și din terminal:

```powershell
floating-preview http://localhost:3000 --both
```

[Ghid complet de utilizare și dezvoltare](docs/ghid.md) · [Toate versiunile](https://github.com/NickoTyn/FloatingDevicePreview/releases)
