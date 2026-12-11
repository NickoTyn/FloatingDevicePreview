# Floating Device Preview user and developer guide

Floating Device Preview runs on Windows 10 and 11 (x64). Each phone, tablet, laptop or monitor opens in its own native window. The area outside the frame is transparent, and Chromium renders an interactive web page inside it. You can preview any HTTP or HTTPS server your computer can reach, including servers on your local network.

## Installation and first launch

1. Run `Floating-Device-Preview-Setup-1.1.4-x64.exe` from the [release downloads](https://github.com/NickoTyn/FloatingDevicePreview/releases/tag/v1.1.4). The installer includes Electron and the app resources. It installs for the current Windows user and creates Desktop and Start menu shortcuts.
2. Open **Floating Device Preview** from Start. Enter your project URL, choose a profile, finish and scale, then select **Launch Device**. Choose **Launch Desktop + Mobile** to open both previews together.
3. Start your project server with its usual command. If you opened the preview first, select **Try again** or press **Ctrl+R** once the server is ready.
4. Reopen your terminal so it picks up the updated PATH. If you use the integrated terminal in VS Code, restart VS Code as well.

For portable use, run `Floating-Device-Preview-Portable-1.1.4-x64.exe` in a folder you can write to. The app stores preferences and cookies in `Floating Device Preview Data` beside the executable. Move the folder with the executable to carry your settings with you. Choose the installer if you want shortcuts and a CLI available on your PATH. The Windows executables are unsigned.

## Auto reload

Turn **Auto reload** on or off under **Settings** or in a device's right-click menu. The setting applies to all preview windows, starts enabled and persists between sessions. With Vite, hot module replacement (HMR) can preserve form input and scroll position. When you resume after missing an HMR update, the preview loads the current version.

For static sites, the app checks the document and same-origin resources it has loaded, including CSS, JavaScript, images and Flutter bundles. When it confirms a change, it reloads the page. If you serve a Flutter app from `build/web`, changes appear after the build updates those files. Press **Ctrl+R** to reload manually at any time.

## Safari, Chrome and Full on iPhone

Choose **iPhone browser** in the launcher or right-click the page or frame of an open iPhone. Sessions and saved layouts remember the mode for each window.

- **Safari** uses the Compact layout. The toolbar floats over the page, with content visible between the controls. Each control blurs the content beneath it. Its edges refract the page and the highlight follows your press. As you scroll, the side buttons retract and the address bar changes size and position. Reverse the scroll to reverse the transition. On iPhone 17 in portrait, the page extends 812 CSS pixels below the status bar. Chromium uses that full area for the viewport. `env(safe-area-inset-bottom)` reports the space occupied by the expanded or collapsed toolbar. [Safari Compact layout](https://support.apple.com/en-euro/guide/iphone/ipha9ffea1a3/26/ios/26)
- **Chrome** uses the classic iPhone layout with the address at the top and navigation controls at the bottom.
- **Full** shows the page without browser toolbars.

The toolbars collapse as you scroll down and return as you scroll up. Switching modes resizes the current page and preserves form input and browsing history. Reload to send the selected browser's user agent to the server. All modes use Chromium on Windows. The app supplies the menus, and the Chrome tab controls work with preview windows.

## Android phones

In **Launcher → Device profile**, select **Google Pixel 9** or **Samsung Galaxy S24 Ultra**, then choose **Launch Device**. Repeat to see both phones on the same site. **Launch Desktop + Mobile** uses the selected phone. In an open device, right-click and use the menu header to switch models or **Android browser** to switch browsers.

- **Pixel 9** starts with Chrome and gesture navigation. As you scroll, Chrome extends the page under the gesture indicator. Pages with `viewport-fit=cover` can use that area from the first render. The frame uses Android Studio device artwork. [Chrome edge-to-edge behavior](https://developer.chrome.com/docs/css-ui/edge-to-edge) · [Android Studio Pixel 9 artwork](https://android.googlesource.com/platform/tools/adt/idea/+/ca26f0383e6cca7c3fe55ccbbe5526ba4e24d198/artwork/resources/device-art-resources/pixel_9/)
- **Galaxy S24 Ultra** starts with Samsung Internet, a seven-button bottom toolbar and three-button Android navigation. Right-click and select **Compact navigation bar** to replace the three system buttons with a gesture indicator and give the page more room. The browser menu, tabs, history and bookmarks open inside the phone. The toolbar includes the Browsing Assist icon with Galaxy AI services disabled. The system UI uses One UI Sans or SamsungOne when installed and falls back to Roboto. You can also select Chrome. [Samsung navigation guide](https://www.samsung.com/us/support/answer/ANS10012955/)
- The first time you open a framed Galaxy, the app caches the Titanium Gray front image from Samsung's catalog. If the image is unavailable, the app uses the bundled outline drawn to the same dimensions. [Official Galaxy S24 Ultra Titanium Gray gallery](https://www.samsung.com/sec/smartphones/galaxy-s24-ultra-sm-s928/SM-S928NZTFKOD/)

Select **Full** to hide the browser toolbars. To test the entire logical screen, also turn off **Show device frame**. Page dimensions change with rotation and toolbar position. A physical phone's browser version, display zoom and navigation settings can affect its appearance. [Pixel 9 measurements](https://github.com/easyhooon/windowinsets.info/blob/main/measurements/pixel/pixel-9/testlab-2026-09-28/main-gesture.json) · [Galaxy S24 Ultra measurements](https://github.com/easyhooon/windowinsets.info/blob/main/measurements/galaxy-s/galaxy-s24-ultra/recapture-2026-09-28-rotation/main-gesture.json) · [Samsung Internet user agent](https://developer.samsung.com/browser/user-agent-string-format.html)

## Command line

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

The CLI is a Windows executable. Run it from any directory in PowerShell, Command Prompt or the VS Code terminal. Running `floating-preview` without arguments opens the Control Center. Commands reuse the running app through Electron's single-instance mechanism. Quote URLs that contain query parameters.

## Windows and sessions

Drag the frame or Dynamic Island with the left mouse button to move a device. Right-click or press **Shift+F10** to open its menu. For a frameless viewport, right-click the page or open **⋯** in the device list.

Use the menu header to change the model or URL. Hover over the model, browser or scale to open a submenu alongside the main menu. Near the right edge of a monitor, the submenu opens to the left. Use the arrow keys to navigate, **Enter** to select and **Escape** to go back or close the menu.

The menu also lets you reload, go back or forward, rotate the device, adjust its scale, hide the frame, minimize, duplicate or close the window. Choose **Edit** in the Control Center to change the finish of a running device. A PNG screenshot captures the page in the viewport. If the server is unavailable, the screenshot captures the window's local status view.

Closing or minimizing the Control Center hides it in the system tray. Click the tray icon to reopen it, or select **Quit Floating Device Preview** in the tray menu to exit. The app saves positions in Windows logical coordinates, including negative coordinates on multi-monitor setups. Disconnecting a display moves affected previews back into reach.

Use **Library** to save favorite projects, open multi-window layouts or reuse an address from your history. **Save layout** records active windows, URLs, orientations and positions. Opening a layout adds its windows to your session.

In **Settings**, choose a light, dark or system theme, restore the previous session, or synchronize navigation and vertical scrolling. Navigation sync includes the query string and URL fragment. Scroll sync follows the main document. Both sync options start disabled.

## Keyboard shortcuts

These shortcuts apply when a device window has focus.

| Shortcut | Action |
| --- | --- |
| Ctrl+L | Change the URL |
| Ctrl+R / Ctrl+Shift+R | Reload / hard reload |
| Ctrl+Shift+T | Toggle Always on Top |
| Ctrl+Plus / Ctrl+Minus | Increase or decrease scale by five percentage points |
| Ctrl+0 | Restore automatic display scaling |
| Ctrl+Shift+D | Open or close DevTools for the device page |
| Ctrl+Shift+S | Save a PNG screenshot |

## Device profiles and display scaling

The table gives logical screen sizes. On a framed iPhone in portrait, the status bar and Dynamic Island occupy the first 62 CSS pixels. The page starts below the bar, including pages with a fixed header. The clock uses SF Pro when installed and the bundled Inter font otherwise. On iPhone 17, the screen measures 402 × 874 CSS pixels and the page measures 402 × 812. The status bar hides in landscape. Hiding the frame gives the page the full screen. Mobile pages with a viewport meta tag use the declared logical dimensions. Chromium applies its usual mobile layout rules to pages without one.

With **Automatic display scaling**, the app divides the profile scale by the monitor's Windows scaling factor. Under **Settings → Minimum automatic window height**, set a floor in Windows logical pixels. The default is 640, equivalent to 1,280 physical pixels on a display at 200%. The window keeps the device's aspect ratio and fits within the monitor's work area. Set the minimum to 0 to use DPI scaling alone. Choose a manual scale in the launcher or device menu, or press **Ctrl+0** to restore automatic scaling.

| CLI ID | Profile | Logical screen (CSS px) | Device pixel ratio |
| --- | --- | --- | --- |
| iphone | iPhone 17 | 402 × 874 | 3 |
| iphone-17-pro | iPhone 17 Pro | 402 × 874 | 3 |
| iphone-17-pro-max | iPhone 17 Pro Max | 440 × 956 | 3 |
| iphone-16-pro | iPhone 16 Pro | 402 × 874 | 3 |
| pixel-9 | Google Pixel 9 | 412 × 923 | 2.625 |
| galaxy-s24-ultra | Samsung Galaxy S24 Ultra (FHD+) | 384 × 832 | 2.8125 |
| ipad | iPad Pro 13″ M4 | 1032 × 1376 | 2 |
| macbook-air | MacBook Air 13.6″ M4, native 2× Retina mode | 1280 × 832 | 2 |
| macbook-pro | MacBook Pro 14.2″ M4 | 1512 × 982 | 2 |
| desktop | Full HD monitor | 1920 × 1080 | 1 |
| custom | Configurable, initially 1280 × 800 | 240–3840 on each axis | 1–4 |

Mobile profiles enable touch emulation. On iPhone, Safari mode sends a Safari user agent for iOS 26. Chrome and Full send a Chrome user agent for iOS. Laptop profiles identify as Chrome on macOS, while desktop and custom profiles identify as Chrome on Windows. The rendering engine for all previews is Chromium on Windows. Use a physical iPhone to check WebKit behavior, the iOS keyboard and Apple hardware. On macOS, logical resolution also depends on display scaling.

The iPhone status bar and top inset follow the published screen measurements. [iPhone 17 screen sizes](https://useyourloaf.com/blog/iphone-17-screen-sizes/)

See the manufacturers' specifications and the viewport table for the profile dimensions. [iPhone 17](https://support.apple.com/en-us/125089) · [iPhone viewports](https://yesviz.com/iphones.php) · [iPad Pro M4](https://support.apple.com/en-ie/119891) · [MacBook Air M4](https://support.apple.com/en-nz/122209) · [MacBook Pro M4](https://support.apple.com/en-nz/121552)

## Development and testing

From the repository root on Windows x64, with Node.js 24 and npm installed, run the following commands.

```powershell
npm ci
npm run prepare:windows
npm test
npm start
```

The demo server runs separately. Start it with `npm run demo` in one terminal. In another, run `floating-preview http://127.0.0.1:4173 --both`. The demo displays the viewport dimensions, device pixel ratio and active breakpoint. It includes a form, a cookie and navigation. To check HMR, type a note and change the accent color in `demo/theme.js` while Vite is running. The color updates over WebSocket and the typed note stays in the page.

| Command | What it checks |
| --- | --- |
| `npm run test:android` | Simultaneous phone previews, the Android identity reported to the page, browser bars, rotation and saved profiles |
| `npm run test:browsers` | Navigation, scrolling, orientation and page state when switching browser modes |
| `npm run test:windows` | Native windows, mouse input, dragging, forms, HMR, synchronization, viewports, DevTools and sessions against a temporary Vite server. On a multi-monitor setup it also checks moving a window to the second screen. |
| `npm run test:phone` | The initial phone window against two controlled backgrounds. Screenshots go in `test-output/`. |

Graphical tests require an unlocked Windows desktop. Run `npm run package` to build the installer and portable executable in `release/`. The first build needs access to npm and the Electron and NSIS packages. The CLI uses the .NET Framework C# compiler included with Windows. End users can run either edition without installing Node.js or npm.

## Architecture and storage

- `src/device.ts` and `ui/frame.*` create transparent, frameless `BrowserWindow` instances. Each page has its own `WebContentsView` with native rounded clipping. Dynamic Island has a separate local surface.
- `src/rendering.ts` applies device metrics and touch emulation through the DevTools Protocol. `src/profiles.ts` defines device geometry, profiles and validation.
- `src/main.ts`, `src/ipc.ts`, `src/menu.ts`, `src/tray.ts`, `src/settings.ts` and `src/screenshot.ts` manage windows, local commands, sessions, the system tray and screenshot export.
- `src/bridge.ts` serves the app's local interfaces. External pages run in a sandboxed renderer with context isolation, Node.js disabled and no app bridge exposed to the page. The isolated scroll preload sends only validated progress values. Top-level navigation accepts HTTP and HTTPS.
- Chromium handles TLS certificates, sandboxing, origins, HMR, WebSocket and cookies. Devices share a persistent partition for sign-in. Links requesting a new window open a separate device. Pop-up sign-ins that depend on `window.opener`, sensitive permissions and external downloads have limitations.
- The installed app stores preferences, history and layouts in `%APPDATA%\Floating Device Preview\studio.json`. Cookies and site data live in the Chromium partition under the same directory. To uninstall, use **Windows Settings → Apps**. The uninstaller removes the CLI entry from the user's PATH.
