# Floating Device Preview

Open the same site in separate desktop and phone windows on Windows. Keep a floating phone beside your editor to see how the page changes when you save.

**[Download the Windows installer](https://github.com/NickoTyn/FloatingDevicePreview/releases/download/v1.1.4/Floating-Device-Preview-Setup-1.1.4-x64.exe)** · [Download the portable app](https://github.com/NickoTyn/FloatingDevicePreview/releases/download/v1.1.4/Floating-Device-Preview-Portable-1.1.4-x64.exe) · [Release notes](https://github.com/NickoTyn/FloatingDevicePreview/releases/tag/v1.1.4)

Windows 10 and 11 · x64 · Version 1.1.4

![Visual Studio Code shows the restaurant grid CSS beside a Pixel 9 displaying the same restaurants in a single column.](docs/screenshots/developer-discovery.png)

## Open your first preview

1. Run the installer, or open the portable app directly. The portable app stores your preferences beside its executable.
2. Start your project's development server and enter its address in **Project URL**, for example `http://localhost:3000`.
3. Choose a phone and select **Launch Desktop + Mobile** to compare the two windows. For a single preview, select **Launch Device**.

<details>
<summary>Show the launcher</summary>

![The launcher with the project URL, iPhone 17 profile and buttons for opening one or both previews.](docs/screenshots/launcher.png)

</details>

## The same site on three phones

![The Miez food delivery demo shows nearby restaurants in three columns on desktop and a single column on a Galaxy S24 Ultra.](docs/screenshots/desktop-mobile.png)

| iPhone 17 · Full | Pixel 9 · Chrome | Galaxy S24 Ultra · Samsung Internet |
| :---: | :---: | :---: |
| <img src="docs/screenshots/iphone-17.png" width="205" alt="Casa Basilico on iPhone 17 with menu items, prices and one item in the cart."> | <img src="docs/screenshots/pixel-9.png" width="205" alt="Nearby restaurants in the Miez demo on a Pixel 9 running Chrome."> | <img src="docs/screenshots/galaxy-s24-ultra.png" width="205" alt="Miez on a Galaxy S24 Ultra with the Samsung Internet toolbar above the gesture bar."> |

On iPhone, choose **Safari**, **Chrome** or **Full**. On Galaxy, right-click the phone and select **Compact navigation bar** to switch from the three Android buttons to the gesture bar. All previews use Chromium on Windows, including the Safari preview.

## Develop with the phone beside your editor

The iPhone below shows the Casa Basilico menu populated by `restaurants.js`. You can compare the dish names, prices and delivery time with the source data in your editor.

![Menu items and prices in restaurants.js beside the matching Casa Basilico menu on an iPhone 17.](docs/screenshots/developer-menu.png)

- **Auto reload** updates your preview when you save. On Vite projects, changes that support hot module replacement can preserve page state.
- **Right-click** a device to rotate, resize or minimize it, save a PNG screenshot, or open DevTools.
- **Save layout** saves the current arrangement of windows for your next session.

After installation, you can also open a desktop and phone preview from the terminal.

```powershell
floating-preview http://localhost:3000 --both
```

[User and developer guide](docs/guide.md) · [All releases](https://github.com/NickoTyn/FloatingDevicePreview/releases)
