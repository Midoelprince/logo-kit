<div align="center">

<img src="docs/img/hero.png" alt="Logo Kit: one logo in, 92 lockups out. A sample logo named Marsa in ten arrangements and color versions" width="880">

<h1>Logo Kit</h1>

<p><strong>An Adobe Illustrator extension that turns one finished logo into a full logo package.</strong><br>
Arabic and English logos, works offline, no account</p>

<p>
  <a href="https://github.com/Midoelprince/logo-kit/releases/latest"><img src="https://img.shields.io/github/v/release/Midoelprince/logo-kit?label=release&style=flat-square&color=1f3f3a" alt="Latest release"></a>
  <img src="https://img.shields.io/badge/Illustrator-2021%20or%20later-1f3f3a?style=flat-square" alt="Illustrator 2021 or later">
  <img src="https://img.shields.io/badge/Windows-tested-1f3f3a?style=flat-square" alt="Tested on Windows">
  <img src="https://img.shields.io/badge/macOS-not%20tested%20yet-888?style=flat-square" alt="Not tested on macOS yet">
</p>

<h3>
  <a href="https://github.com/Midoelprince/logo-kit/releases/latest">Download</a>
  <span> · </span>
  <a href="#install">Install</a>
  <span> · </span>
  <a href="#how-to-use">How to use</a>
  <span> · </span>
  <a href="README.ar.md">العربية</a>
</h3>

</div>

<br>

Select your logo and press **Auto-fill**. Logo Kit finds the icon, the Arabic name, the Latin name and the taglines, then draws everything else in new Illustrator documents. Your original file is not changed.

<p align="center">
  <img src="docs/img/panel-en.png" alt="The Logo Kit panel: the Lockups, Grid and Colors tabs" width="880">
</p>

## What it makes

| Tab | Result |
| --- | --- |
| **Lockups** | Up to 92 artboards: vertical, horizontal, wide, name only and icon only, each in four colorings. You set the spacing and leave out what you do not need. |
| **Grid** | A construction grid with lines, circles and angles measured from your own paths. |
| **Pages** | Up to 15 brand guide pages: clear space, smallest size, logo on colors, misuse and more. |
| **Colors** | New palettes from your logo colors, or 100 ready palettes for 20 fields, with 10 color pages. |
| **Tuning** | Three cleaner versions of the icon (square grid, golden ratio, optical), each beside the original. |

Export saves every lockup as **SVG, PDF and PNG** in named folders. Pages can be in Arabic, English or both.

### Construction grid

<img src="docs/img/grid.png" alt="Construction pages for the icon and the Arabic name, with measured circles, lines and angles" width="880">

### Brand guide pages

<img src="docs/img/pages.png" alt="Nine brand guide pages for the sample logo" width="880">

### Color pages

<img src="docs/img/colors.png" alt="Six color pages: palette, primary colors, tints, gradients, harmony and logo on brand colors" width="880">

## Install

You need Illustrator 25.0 (2021) or later.

**Windows**

1. Download the ZIP from the [latest release](https://github.com/Midoelprince/logo-kit/releases/latest) and extract it.
2. Close Illustrator.
3. Run `install-windows.bat`.
4. Open Illustrator, then **Window → Extensions → Logo Kit**.

**macOS** (not tested yet; [reports are welcome](https://github.com/Midoelprince/logo-kit/issues))

1. Download and extract the ZIP, then close Illustrator.
2. In Terminal, type `bash ` with a space after it, drag `install-mac.command` into the window, and press Return.
3. Open Illustrator, then **Window → Extensions → Logo Kit**.

> [!IMPORTANT]
> Logo Kit is not signed. The installer turns on Adobe's `PlayerDebugMode` setting for your user account, which lets Adobe apps load any unsigned extension. Install only extensions you trust.

To update, run the new installer over the old version.

<details>
<summary><b>Uninstall</b></summary>
<br>

Close Illustrator and delete this folder:

- Windows: `%APPDATA%\Adobe\CEP\extensions\com.shamil.logokit`
- macOS: `~/Library/Application Support/Adobe/CEP/extensions/com.shamil.logokit`

If you use no other unsigned extensions, also remove `PlayerDebugMode`. On Windows it is under `HKEY_CURRENT_USER\Software\Adobe\CSXS.10` to `CSXS.13`. On macOS, run `defaults delete com.adobe.CSXS.10 PlayerDebugMode`, and the same for 11, 12 and 13.

</details>

## How to use

1. Open your logo in Illustrator and select all of it.
2. Press **Auto-fill**, then check the parts on the sheet. If one is wrong, select it in your file and press its correct place.
3. Open a tab and leave out anything you do not need.
4. Press the pink button to draw. In **Lockups**, press **Export files** to save SVG, PDF and PNG.

## Good to know

- CMYK values come from a direct formula, not an ICC profile. Check them with your printer before a print job.
- A logo with very deep nesting (about 60 groups inside each other) can be more than Illustrator itself can draw. Ungroup it first.
- The panel makes no network requests.

## Development

There is no build step: `plugin/` is the extension. `plugin/panel` is the interface and the layout code, and `plugin/host/host.jsx` is the part that runs inside Illustrator.

```sh
node test/run.js
```

The panel test needs [Playwright](https://playwright.dev) and a folder for its screenshots:

```sh
node test/panel.js path/to/folder
```

Both use a small stand-in for Illustrator, so you can run them without it.

## Credits and rights

Copyright © 2027 Midoelprince. All rights reserved.

The panel uses [Readex Pro](https://github.com/ThomasJockin/readexpro), under the [SIL Open Font License](plugin/panel/fonts/OFL.txt). Marsa is an invented sample logo.

Logo Kit is an independent project. Adobe and Illustrator are trademarks of Adobe, which does not sponsor or endorse it.
