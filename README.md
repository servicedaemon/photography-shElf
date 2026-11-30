# Shelf 🪞

<p align="center">
  <img src="docs/images/icon.png" alt="Shelf icon: a pixel elf peeking over a darkroom camera with an amber lens" width="160"/>
</p>

<p align="center">
  <b>A cozy photo darkroom for culling camera raws.</b><br/>
  <sub>One key per photo · Sorted into real folders · Handed off to Lightroom</sub>
</p>

<p align="center">
  <a href="https://github.com/servicedaemon/photography-shElf/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/servicedaemon/photography-shElf?style=flat-square&color=e0a82e&label=release"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-e0a82e?style=flat-square"></a>
  <img alt="Platform" src="https://img.shields.io/badge/platform-macOS%20%C2%B7%20Windows%20%C2%B7%20Linux-a8bccc?style=flat-square">
</p>

<p align="center">
  <img src="docs/images/screenshots/welcome.png" alt="Shelf welcome screen with the pixel elf mascot and a list of recent shoots" width="760"/>
</p>

<p align="center">
  <img src="docs/images/screenshots/cull-grid.png"    alt="Grid of photos being culled, each card marked KEEP / REJECT / FAVORITE" width="380"/>
  <img src="docs/images/screenshots/lightbox.png"     alt="Full-screen lightbox preview with a filmstrip of adjacent photos"        width="380"/>
</p>

<p align="center">
  <img src="docs/images/screenshots/shoot-picker.png" alt="Shoot picker modal showing shoots with keep/favorite/reject counts"      width="380"/>
  <img src="docs/images/screenshots/favorites.png"    alt="Favorites folder with Convert to DNG and Edit in Lightroom buttons"     width="380"/>
</p>

<div align="center">
<pre>
 ▟▙      ▟▙
 ██      ██
▄██████████▄
█  ●    ●  █
█    ◡◡    █
█  ░    ░  █
▀██████████▀
</pre>
<sub><i>the elf, in monospace</i></sub>
</div>

---

## What Shelf is

Shelf is a small desktop app for the part of every shoot that comes before editing: culling.

Plug in a card and start culling; there's no catalog to import into first. Press one key per photo (keep, favorite, reject) and it moves on to the next. Sort, and the photos land in real folders on disk: `KEEPS`, `FAVORITES`, `REJECTS`, `UNSORTED`. Pick your best from the keeps, convert them to DNG if your editor needs it, and open them in Lightroom with one click.

There is no database. Every step is a folder move you can see in Finder or Explorer, so the shoot still makes sense years later without Shelf installed.

Shelf doesn't develop raws. Lightroom, Capture One or darktable does that. Shelf is where 400 shots become 40, and 40 become 8.

It started as one photographer's tool and is shared in case it fits how you work too.

---

## Features

- **One key per decision.** `K` keep, `F` favorite, `X` reject, `U` unmark. Each one moves to the next photo.
- **Range selection.** Shift-click to select a run of photos, then mark them all at once or move them to another shoot.
- **Sort to Folders.** Creates a folder for the shoot under your library root with `UNSORTED`, `KEEPS`, `FAVORITES` and `REJECTS` inside. Set the root once with **File → Set Library Root…** (it starts as `~/Pictures/Shelf/`). Inside an existing shoot, Sort files the leftovers into that shoot's folders instead of making a new one.
- **Shoot folder chips.** A row of chips shows the shoot's folders (Unsorted, Keeps, Favorites, Rejects, Edited) with counts. Click one to open it.
- **Drag and drop.** Drag photos to reorder the grid (saved per folder; files are never renamed), or drop them on a folder chip to move them on disk with their XMP sidecars. `⌘Z` undoes it.
- **Stacks.** Photos taken within 5 seconds of each other group into a stack, collapsed by default. `Shift+K/F/X/U` marks a whole burst with one key.
- **Move to Shoot.** Send a selection to another shoot, new or existing. It arrives in that shoot's `UNSORTED`.
- **Empty Rejects.** Moves rejected photos to the system Trash, where you can still get them back.
- **DNG conversion.** Uses [dnglab](https://github.com/dnglab/dnglab) to turn CR3, NEF, ARW and other raws into lossless DNG. If Adobe DNG Converter is installed, Shelf uses it for files dnglab can't read, such as Nikon High Efficiency NEFs.
- **Edit in Lightroom.** Opens your Favorites folder in Lightroom on macOS. On Windows and Linux it opens the folder in your file manager so you can drag the photos into your editor.
- **EXIF sidebar and tags.** Camera, lens and exposure for the current photo, plus keyword tags written to the file.
- **Rotation.** `⌥←` and `⌥→` rotate through the EXIF orientation, without re-encoding.
- **Drop a folder to open it.** Drag a folder from Finder or Explorer onto the window. Recent shoots wait on the welcome screen.
- **The elf.** The pixel elf in the corner sparkles on favorites and blinks after rejects. Her painted self greets you, keeps you company while things load, and cheers when a sort is done. 🌟

---

## Download

Get the files from **[the latest release](https://github.com/servicedaemon/photography-shElf/releases/latest)**.

| Platform                         | File                        | Notes             |
| -------------------------------- | --------------------------- | ----------------- |
| **macOS 13+ on Apple Silicon**   | `Shelf-<version>-arm64.dmg` | M1 and later      |
| **Windows 10 and 11**            | `Shelf-Setup-<version>.exe` | x64 installer     |
| **Linux, any distro (AppImage)** | `Shelf-<version>.AppImage`  | No install needed |
| **Debian and Ubuntu**            | `shelf_<version>_amd64.deb` | `sudo dpkg -i`    |

Each release also has a `SHA256SUMS.txt`. To check a download, put it in the same folder and run `shasum -a 256 -c SHA256SUMS.txt` (macOS and Linux) or compare against `Get-FileHash <file>` in PowerShell.

Intel Macs aren't built yet. You can [build from source](#build-from-source) on one in the meantime.

### Installing on macOS

Shelf isn't signed with an Apple Developer ID yet, so macOS stops it the first time you open it. You approve it once and after that it opens normally.

1. Open the DMG and drag **Shelf** into **Applications**.
2. Double-click Shelf. macOS says it can't check the app for malicious software. Click **Done**.
3. Open **System Settings → Privacy & Security**, scroll down to the message about Shelf, and click **Open Anyway**. Confirm with your password or Touch ID.
   On macOS 13 and 14 you can instead Control-click Shelf in Applications and choose **Open**.
4. For DNG conversion, install dnglab with [Homebrew](https://brew.sh): `brew install dnglab`. You can skip this; the Convert to DNG button explains what to install when you click it.

<details>
<summary><b>If macOS says "Shelf is damaged and can't be opened"</b></summary>

This comes from the download quarantine flag, not from anything wrong with the app. Open Terminal and run:

```bash
xattr -cr /Applications/Shelf.app
```

Then open Shelf again.

</details>

### Installing on Windows

1. Download `Shelf-Setup-<version>.exe` and run it.
2. Windows SmartScreen may say **"Windows protected your PC."** Click **More info**, then **Run anyway**. The installer isn't code-signed yet, and SmartScreen asks again for each new version.
3. For DNG conversion, install dnglab with [Chocolatey](https://chocolatey.org) (`choco install dnglab`) or download it from [dnglab releases](https://github.com/dnglab/dnglab/releases) and put it on your PATH.

On Windows, **Edit in Lightroom** opens the Favorites folder in File Explorer. Drag the photos into Lightroom from there, or use Lightroom's **File → Add Photos**. Settings live in `%APPDATA%\shelf\`.

### Installing on Linux

**AppImage:**

```bash
chmod +x Shelf-<version>.AppImage
./Shelf-<version>.AppImage
```

- A FUSE error means the AppImage runtime is missing: `sudo apt install libfuse2t64` on Ubuntu 24.04 and later, `libfuse2` on older releases.
- A sandbox error on Ubuntu 24.04 and later comes from its AppArmor rules for unprivileged namespaces. Run with `--no-sandbox`, or install the `.deb` instead.

**Debian and Ubuntu:**

```bash
sudo dpkg -i shelf_<version>_amd64.deb
```

Then launch Shelf from your applications menu, or run `photography-shelf`.

For DNG conversion, install dnglab from [dnglab releases](https://github.com/dnglab/dnglab/releases) or with `cargo install dnglab`. The folder picker needs `zenity`, which most GNOME desktops already have. **Edit in Lightroom** opens the Favorites folder in your file manager, so you can drag the photos into darktable, RawTherapee or another editor. Settings live in `~/.shelf/`.

---

## Keyboard shortcuts

Press `?` in the app for the full list.

### Marking

| Key          | Action              |
| ------------ | ------------------- |
| `K`          | Keep, then next     |
| `F`          | Favorite, then next |
| `X`          | Reject, then next   |
| `U`          | Unmark, then next   |
| Click        | Toggle keep         |
| Double-click | Toggle favorite     |
| `⌘`+Click    | Toggle reject       |
| Shift+Click  | Select a range      |
| `⌘Z`         | Undo                |

### Stacks

| Key             | Action                              |
| --------------- | ----------------------------------- |
| `S` / `Shift+S` | Expand or collapse one / all stacks |
| `P`             | Make the focused frame the cover    |
| `G` / `Shift+G` | Next / previous stack               |
| `Shift+K/F/X/U` | Mark the whole stack                |

### Viewing

| Key       | Action                         |
| --------- | ------------------------------ |
| `← ↑ → ↓` | Move                           |
| `Space`   | Full-screen preview            |
| `⌥`+Click | Peek while held                |
| `⌥←` `⌥→` | Rotate                         |
| `I`       | EXIF sidebar                   |
| `Esc`     | Close overlay, clear selection |

---

## A shoot, start to finish

1. **Plug in the card** and click **Scan Card**, or drop the card's folder on the window.
2. **Cull.** Go through with `K`, `F` and `X`.
3. **Sort to Folders.** Name the shoot once. Your marks become `KEEPS`, `FAVORITES` and `REJECTS`, and anything unmarked goes to `UNSORTED`.
4. **Pick.** Open `KEEPS` from the card that appears after sorting, press `F` on the best ones, and sort again to move them into `FAVORITES`.
5. **Convert to DNG** if your editor can't read your camera's raws yet.
6. **Edit Favorites in Lightroom.**

A 400-photo shoot takes about 15 minutes at a comfortable pace.

---

## Build from source

You need [Node.js](https://nodejs.org) 22 or newer. dnglab is optional (see above).

```bash
git clone https://github.com/servicedaemon/photography-shElf.git
cd photography-shElf
npm install

# Run in development, with hot reload
npm run electron:dev

# Build an installer for this machine (DMG, NSIS or AppImage)
npm run electron:build
```

Installers land in `dist-electron/`. The first build downloads Electron (about 100 MB).

`npm test` runs the Playwright end-to-end tests and `node --test server/test/*.test.js` runs the server tests. `npm run lint` checks ESLint and Prettier.

---

## Design

The look is a darkroom crossed with a pixel workshop: deep black with an amber safelight accent, Archivo Narrow for display type and JetBrains Mono for everything else, hairline borders, tabular numbers, and the elf (blue face, gold ears) reacting to what you do.

Your filesystem is the database. A photographer opening the folder tree in five years can follow what happened without Shelf.

## Tech stack

- **Frontend:** Vite 6 and vanilla JavaScript modules, no framework
- **Backend:** Express 5, run as a child process of the app
- **Desktop shell:** Electron 45, packaged with electron-builder
- **Images:** `sharp` for thumbnails, `exiftool-vendored` for metadata, the `dnglab` CLI for DNG
- **Tests:** Playwright end to end, `node:test` for the server

---

## Troubleshooting

### Convert to DNG says dnglab is missing

Install it with `brew install dnglab` (macOS), `choco install dnglab` (Windows) or from [dnglab releases](https://github.com/dnglab/dnglab/releases). On macOS Shelf looks in `/opt/homebrew/bin` and `/usr/local/bin`.

### "These NEFs can't become DNGs yet" (Nikon High Efficiency NEFs)

Newer Nikons (Z5 II, Z6 III, Z8, Z9 and others) can save **High Efficiency** or **High Efficiency\*** NEFs. No open-source tool can decode that format yet, dnglab included. You have two options:

- Skip converting. Lightroom (Camera Raw 17.3 and later, Lightroom 8.3 and later) opens these NEFs directly.
- Install Adobe's free converter and Shelf will use it automatically:

```bash
brew install --cask adobe-dng-converter
```

For future shoots, setting the camera to **Lossless compressed** NEF gives files every converter can read.

### Lightroom says "this folder doesn't contain any editable media"

Your Lightroom version doesn't know your camera's raw format yet. This is common with bodies released in the last year. Use **Convert to DNG** first; Lightroom always opens DNG.

### (Windows) Thumbnails never load

`exiftool-vendored` unpacks a bundled executable into your temp folder the first time it runs, and Windows Defender sometimes blocks that. If photos stay as grey placeholders:

1. Open **Windows Security → Virus & threat protection → Manage settings → Exclusions**.
2. Add an exclusion for `%TEMP%\exiftool-vendored*`, or for the folder Defender quarantined.
3. Restart Shelf.

### The window opens off-screen after a display change

Shelf checks saved window positions against your current displays and moves the window onto your main screen. If it still opens somewhere you can't see, quit Shelf and delete `config.json` from the settings folder listed for your platform above.

---

## Contributing

Issues and pull requests are welcome. Especially useful:

- Bug reports with your OS, camera model and Shelf version
- Raw formats or cameras that don't load
- Slowness on large shoots (2,000 photos and up)
- UI polish

---

## License

[MIT](LICENSE). Use it however you like; keep the notice.

## Credits

- Design, icon, workflow and the elf: [Ava Bellpepper](https://github.com/servicedaemon)
- Engineering collaboration: Claude (Anthropic)
- DNG conversion: [dnglab](https://github.com/dnglab/dnglab)
- Raw metadata: [ExifTool](https://exiftool.org) by Phil Harvey
- Fonts: [Archivo Narrow](https://fonts.google.com/specimen/Archivo+Narrow) by Omnibus-Type, [JetBrains Mono](https://www.jetbrains.com/lp/mono/) by JetBrains

🍒 Made with cozy vibes.
