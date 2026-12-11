# Floating Device Preview

Aplicație desktop pentru Windows 10/11 x64. Fiecare telefon, tabletă, laptop sau monitor are propria fereastră nativă, cu o carcasă transparentă în exterior și conținut web interactiv randat de Chromium. Poți folosi aplicația cu orice server HTTP sau HTTPS, inclusiv din rețeaua locală.

## Instalare și prima lansare

1. Rulează `release/Floating-Device-Preview-Setup-1.1.3-x64.exe`. Instalarea este per utilizator și adaugă scurtături pe Desktop și în Start Menu. Instalatorul conține Electron și resursele aplicației.
2. Deschide **Floating Device Preview** din Start. Introdu adresa proiectului, alege un profil, finisajul și scala, apoi apasă **Launch Device**. **Launch Desktop + Mobile** deschide două ferestre.
3. Pornește serverul proiectului prin comanda lui obișnuită. Poți porni dispozitivul și înaintea serverului. După pornirea serverului, folosește **Try again** sau Ctrl+R.
4. Redeschide terminalul după instalare. Pentru terminalul integrat, repornește și VS Code pentru a moșteni PATH-ul actualizat.

Pentru lansare fără instalare, rulează `release/Floating-Device-Preview-Portable-1.1.3-x64.exe`. Varianta portable păstrează preferințele și cookie-urile în folderul `Floating Device Preview Data` de lângă executabil. Alege un director cu drept de scriere. Poți muta acest folder împreună cu executabilul. Înregistrarea permanentă a CLI-ului și scurtăturile fac parte din installer. Executabilele distribuite local sunt nesemnate digital.

## Actualizare automată

În **Settings → Auto reload** sau prin click dreapta pe dispozitiv poți activa sau opri actualizarea pentru toate ferestrele. Opțiunea este activă la prima lansare și se salvează la închidere. Pe un server Vite, modificările ajung prin HMR și pot păstra formularul și poziția în pagină. Când reiei după o actualizare HMR omisă, previzualizarea încarcă versiunea curentă.

Pentru pagini și aplicații servite static, aplicația verifică documentul și resursele încărcate de la aceeași origine, inclusiv CSS, JavaScript, imagini și bundle-uri Flutter. La o modificare confirmată, pagina se reîncarcă automat. Pentru un proiect Flutter servit din `build/web`, modificarea apare după ce compilarea a actualizat fișierele servite. Ctrl+R funcționează și când actualizarea automată este oprită.

## Safari, Chrome și Full pe iPhone

În Launcher alege **iPhone browser** sau folosește click dreapta pe pagină sau pe rama unui iPhone deja deschis. În **Safari**, bara Compact plutește peste pagină. Conținutul se vede printre controale, iar fiecare capsulă estompează zona aflată sub ea. La derulare, butoanele laterale se retrag, iar adresa își schimbă treptat dimensiunea și poziția. Tranziția urmărește gestul și poate fi inversată înainte de final. Marginile capsulelor refractă pagina în timp real, iar reflexia luminii urmărește apăsarea. Pe iPhone 17 în portret, pagina se desenează pe 812 px sub bara de stare. `env(safe-area-inset-bottom)` indică spațiul ocupat de bara extinsă sau restrânsă. Chromium calculează înălțimea viewport-ului pe întreaga suprafață desenată în acest mod. [Configurația Compact din Safari](https://support.apple.com/en-euro/guide/iphone/ipha9ffea1a3/26/ios/26). **Chrome** reproduce configurația clasică pentru iPhone, cu adresa sus și butoanele de navigare jos. **Full** păstrează previzualizarea inițială. Sesiunile și layouturile păstrează alegerea fiecărei ferestre.

Barele se restrâng la derulare în jos și reapar la derulare în sus. Schimbarea modului redimensionează pagina curentă și păstrează formularul și istoricul. Reîncărcarea trimite serverului identitatea noului browser. Previzualizările folosesc motorul Chromium din aplicația Windows. Meniurile sunt cele ale aplicației, iar butoanele pentru taburi din Chrome lucrează cu ferestrele de previzualizare.

## Telefoane Android

În **Launcher → Device profile**, alege **Google Pixel 9** sau **Samsung Galaxy S24 Ultra** și apasă **Launch Device**. Repetă pentru a ține ambele ferestre deschise pe același site. **Launch Desktop + Mobile** folosește telefonul selectat. Din meniul deschis cu click dreapta poți schimba modelul în antet sau browserul din **Android browser**.

Pixel 9 pornește cu Chrome și navigare prin gesturi. Galaxy S24 Ultra pornește cu Samsung Internet, cu bara de acțiuni jos și navigarea de sistem cu trei butoane. Pe Galaxy, **click dreapta → Compact navigation bar** înlocuiește cele trei butoane de sistem cu indicatorul de gesturi și eliberează spațiu pentru pagină. Poți selecta și Chrome. Modul **Full** ascunde barele browserului. Pentru a testa întregul ecran logic, alege **Full** și dezactivează **Show device frame**.

Rama pentru Pixel 9 folosește grafica de dispozitiv din Android Studio. La prima deschidere a unui Galaxy cu ramă, aplicația preia fotografia frontală Titanium Gray din catalogul Samsung și o păstrează în cache-ul local. Dacă fotografia este indisponibilă, aplicația folosește conturul inclus, desenat după aceleași dimensiuni. [Profilul Pixel 9 din Android Studio](https://android.googlesource.com/platform/tools/adt/idea/+/ca26f0383e6cca7c3fe55ccbbe5526ba4e24d198/artwork/resources/device-art-resources/pixel_9/) · [Galeria oficială Galaxy S24 Ultra Titanium Gray](https://www.samsung.com/sec/smartphones/galaxy-s24-ultra-sm-s928/SM-S928NZTFKOD/)

Pe Pixel, Chrome extinde pagina sub indicatorul de gesturi la derulare. Paginile cu `viewport-fit=cover` pot folosi zona respectivă de la încărcare. Pe Galaxy, Samsung Internet afișează bara cu șapte comenzi. Meniul, filele, istoricul și marcajele se deschid în interiorul telefonului. Pictograma Browsing Assist apare în bara Samsung, iar serviciile Galaxy AI sunt dezactivate. Pentru textul de sistem Galaxy, aplicația folosește One UI Sans sau SamsungOne dacă sunt instalate și Roboto în celelalte cazuri. [Chrome pe Android](https://developer.chrome.com/docs/css-ui/edge-to-edge) · [Ghidul barei de navigare Samsung](https://www.samsung.com/us/support/answer/ANS10012955/)

Aceste profiluri reproduc configurații de afișare specifice. Dimensiunea paginii se modifică la rotire și la restrângerea barelor. Versiunea browserului, zoomul de sistem și preferințele de navigare pot schimba aspectul pe un telefon fizic. Motorul de randare al previzualizării este Chromium din Electron. [Măsurători Pixel 9](https://github.com/easyhooon/windowinsets.info/blob/main/measurements/pixel/pixel-9/testlab-2026-09-28/main-gesture.json) · [Măsurători Galaxy S24 Ultra](https://github.com/easyhooon/windowinsets.info/blob/main/measurements/galaxy-s/galaxy-s24-ultra/recapture-2026-09-28-rotation/main-gesture.json) · [Identificarea Samsung Internet](https://developer.samsung.com/browser/user-agent-string-format.html)

## CLI

```powershell
floating-preview http://localhost:4200
floating-preview http://localhost:3000 --device iphone
floating-preview http://localhost:3000 --device pixel-9
floating-preview http://localhost:3000 --device galaxy-s24-ultra
floating-preview http://localhost:5173 --device desktop
floating-preview http://localhost:4200 --both
floating-preview "http://192.168.1.20:8080/search?a=1&b=2" --device ipad
floating-preview --help
```

CLI-ul este un executabil Windows și funcționează din orice folder, în PowerShell, CMD sau terminalul VS Code. Fără argumente, deschide Control Center. Comenzile folosesc instanța existentă prin mecanismul Electron single-instance. Adresele cu parametri se scriu între ghilimele.

## Ferestre și sesiuni

Trage cu butonul stâng de carcasă sau de Dynamic Island. Click dreapta sau Shift+F10 deschide meniul dispozitivului. În antet poți schimba modelul și adresa. Când treci cu mouse-ul peste model, browser sau scală, opțiunile se deschid lângă meniul principal. La marginea din dreapta a monitorului, submeniul se deschide spre stânga. Săgețile navighează comenzile, Enter aplică selecția și Escape revine sau închide meniul. Pentru un viewport fără ramă, folosește click dreapta pe pagină sau meniul **⋯** din lista dispozitivelor. Din meniu poți schimba URL-ul, reîncărca, naviga înapoi și înainte, roti, modifica profilul și scala, ascunde carcasa, duplica sau închide fereastra. **Edit** din Control Center modifică inclusiv finisajul unui dispozitiv activ. Captura PNG a unui site live conține pagina din viewport. Când serverul este indisponibil, captura include starea locală a ferestrei.

Închiderea sau minimizarea Control Center îl ascunde în System Tray. Click pe icon îl redeschide. Pentru ieșirea din aplicație alege **Quit Floating Device Preview** din meniul iconului. Pozițiile se salvează în coordonate logice Windows, inclusiv pe monitoare cu coordonate negative. La deconectarea unui monitor, dispozitivele sunt readuse într-o zonă accesibilă.

În **Library**, salvează proiecte favorite, deschide configurații cu mai multe ferestre sau refolosește un URL din istoric. **Save layout** capturează ferestrele active, adresele, orientările și pozițiile. Deschiderea unui layout adaugă ferestrele lui la sesiune. **Settings** permite Light/Dark/System, restaurarea sesiunii, sincronizarea navigării și a progresului vertical al documentului. Navigarea sincronizată transmite și query string-ul și fragmentul. Scroll-ul sincronizat urmărește documentul principal. Cele două sincronizări sunt dezactivate inițial.

## Comenzi rapide

Scurtăturile funcționează când fereastra dispozitivului are focus.

| Comandă | Acțiune |
| --- | --- |
| Ctrl+L | Schimbă adresa |
| Ctrl+R / Ctrl+Shift+R | Reload / Hard Reload |
| Ctrl+Shift+T | Always on Top |
| Ctrl+Plus / Ctrl+Minus | Mărește / micșorează scala cu 5 puncte procentuale |
| Ctrl+0 | Revino la scala inițială a profilului |
| Ctrl+Shift+D | Deschide / închide DevTools pentru pagina dispozitivului |
| Ctrl+Shift+S | Salvează captura PNG |

## Profiluri

Tabelul indică dimensiunea logică a ecranului. Pe un iPhone cu ramă, în portret, primii 62 px sunt rezervați pentru bara de stare și Dynamic Island. Pagina începe sub bară chiar și cu un antet fix. Ceasul folosește SF Pro dacă este instalat local sau Inter inclus în aplicație. Pe iPhone 17, pagina are 402 × 812 px, iar ecranul are 402 × 874 px. În landscape, bara superioară se ascunde. Ascunderea ramei oferă un viewport pe tot ecranul. Paginile mobile cu meta viewport folosesc dimensiunea logică declarată. Pentru paginile fără meta viewport se aplică regulile Chromium de layout mobil. Cu **Automatic display scaling**, aplicația împarte scala profilului la factorul de scalare Windows al monitorului. În **Settings → Minimum automatic window height** poți alege înălțimea minimă a ferestrei în pixeli logici Windows. Valoarea inițială este 640, echivalentul a 1.280 de pixeli fizici pe un monitor la 200%. Aplicația păstrează proporțiile dispozitivului și limitează dimensiunea la zona de lucru a monitorului. Valoarea 0 dezactivează pragul. Poți alege manual scala din Launcher sau din meniul dispozitivului. **Ctrl+0** reactivează scalarea automată.

| CLI ID | Profil | Ecran logic (px CSS) | DPR |
| --- | --- | --- | --- |
| iphone | iPhone 17 | 402 × 874 | 3 |
| iphone-17-pro | iPhone 17 Pro | 402 × 874 | 3 |
| iphone-17-pro-max | iPhone 17 Pro Max | 440 × 956 | 3 |
| iphone-16-pro | iPhone 16 Pro | 402 × 874 | 3 |
| pixel-9 | Google Pixel 9 | 412 × 923 | 2,625 |
| galaxy-s24-ultra | Samsung Galaxy S24 Ultra (FHD+) | 384 × 832 | 2,8125 |
| ipad | iPad Pro 13″ M4 | 1032 × 1376 | 2 |
| macbook-air | MacBook Air 13,6″ M4, mod Retina 2× nativ | 1280 × 832 | 2 |
| macbook-pro | MacBook Pro 14,2″ M4 | 1512 × 982 | 2 |
| desktop | Monitor Full HD | 1920 × 1080 | 1 |
| custom | Configurabil (inițial 1280 × 800) | 240–3840 pe fiecare axă | 1–4 |

Profilurile mobile activează touch emulation. Pe iPhone, modul Safari folosește un user agent Safari pentru iOS 26, iar Chrome și Full folosesc un user agent Chrome pentru iOS. Profilurile laptop folosesc Chrome pentru macOS, iar monitorul și viewport-ul personalizat Chrome pentru Windows. Motorul real este Chromium pe Windows. Interfața Safari este simulată. Diferențele de WebKit, tastatura iOS și hardware-ul Apple se pot verifica pe un iPhone. Pe macOS, rezoluția logică reală depinde și de Display Scaling.

Măsurătorile barei și ale zonei superioare provin din [iPhone 17 Screen Sizes](https://useyourloaf.com/blog/iphone-17-screen-sizes/).

Referințe pentru profiluri: [iPhone 17 · Apple](https://support.apple.com/en-us/125089), [tabelul de viewport-uri iPhone](https://yesviz.com/iphones.php), [iPad Pro M4 · Apple](https://support.apple.com/en-ie/119891), [MacBook Air M4 · Apple](https://support.apple.com/en-nz/122209), [MacBook Pro M4 · Apple](https://support.apple.com/en-nz/121552).

## Dezvoltare și verificare

Din directorul acestui proiect independent, pe Windows x64, cu Node.js 24 și npm:

```powershell
npm ci
npm run prepare:windows
npm test
npm start
```

Serverul de test funcționează separat de aplicație. Într-un terminal rulează `npm run demo`. În alt terminal rulează `floating-preview http://127.0.0.1:4173 --both`. Pagina afișează dimensiunile, DPR și breakpoint-ul și include un formular, cookie și navigare. Pentru verificarea HMR, scrie o notă și schimbă culoarea din `demo/theme.js` în timp ce serverul Vite rulează. Culoarea se actualizează prin WebSocket și textul tastat rămâne în pagină.

`npm run test:android` verifică lansarea simultană a telefoanelor, identitatea Android a paginii, barele browserului, rotația și salvarea profilurilor. `npm run test:browsers` verifică navigarea, derularea, orientarea și starea paginii la schimbarea modului. `npm run test:windows` pornește un server Vite temporar și verifică ferestrele, inputul prin mouse, mutarea, formularul, HMR, sincronizarea, viewport-urile, DevTools și sesiunile. Pe un sistem cu mai multe monitoare testează și mutarea pe al doilea ecran. `npm run test:phone` verifică prima fereastră deasupra a două fundaluri controlate și scrie capturile în `test-output/`. Testele grafice au nevoie de un desktop Windows deblocat. `npm run package` produce installerul și versiunea portable în `release/`. Prima compilare necesită acces la npm și la pachetele Electron / NSIS. Compilarea CLI folosește compilatorul C# din .NET Framework inclus în Windows. După instalare, Node și npm nu sunt necesare pentru utilizare.

## Arhitectură și stocare

- `src/device.ts` și `ui/frame.*` creează câte un BrowserWindow frameless transparent. Fiecare pagină folosește propriul WebContentsView, cu rază de decupare nativă. Dynamic Island este o suprafață locală separată.
- `src/rendering.ts` aplică metrici și touch folosind protocolul DevTools. `src/profiles.ts` definește geometriile, profilurile și validarea.
- `src/main.ts`, `src/ipc.ts`, `src/menu.ts`, `src/tray.ts`, `src/settings.ts` și `src/screenshot.ts` gestionează ferestrele, comenzile locale, sesiunile, tray-ul și exportul.
- `src/bridge.ts` deservește exclusiv interfețele locale. Pentru site-urile externe, rendererul rulează sandboxed cu context isolation, fără Node și fără bridge în pagina web. Preload-ul izolat pentru scroll transmite doar valori de progres validate. Schemele de navigare principală acceptate sunt HTTP și HTTPS.
- Chromium gestionează certificatele TLS, sandbox-ul, originile, HMR, WebSocket și cookie-urile. Toate dispozitivele folosesc aceeași partiție persistentă pentru autentificare. Linkurile care cer o fereastră nouă deschid un dispozitiv separat. Autentificările cu pop-up care depind de window.opener, permisiunile sensibile și descărcările externe au limitări.
- Preferințele, istoricul și layout-urile se află în `%APPDATA%\Floating Device Preview\studio.json`; cookie-urile și datele de site se află în partiția Chromium de sub același director. Dezinstalarea se face din Windows Settings → Apps și elimină intrarea CLI din PATH-ul utilizatorului.
