# Shelf

<div align="center">
<pre>
             +
  ▟▙      ▟▙           ┌──────┐
  ██      ██           │ )  * │
 ▄██████████▄          │      │  ┌────────┐
 █  ●    ●  █          │  /\  │  │   o    │
 █    ◡◡    █          │ /  \/│  │ ~~~~~~ │  ┌────┐
 █  ░    ░  █          │/    \│  │~~~~~~~~│  │ ** │
 ▀██████████▀          └──────┘  └────────┘  └────┘
═══════════════════════════════════════════════════
    ╲╱                                     ╲╱
</pre>
</div>

<p align="center">
  <b>A cozy darkroom for culling camera raws.</b><br/>
  <sub>One key per photo · Sorted into real folders · Handed off to Lightroom</sub>
</p>

<p align="center">
  <a href="https://github.com/servicedaemon/photography-shElf/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/servicedaemon/photography-shElf?style=flat-square&color=e0a82e&label=release"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-e0a82e?style=flat-square"></a>
</p>

<p align="center">
  <b><a href="https://github.com/servicedaemon/photography-shElf/releases/latest">Download Shelf</a></b> for Apple Silicon Macs (macOS 13+), Windows and Linux<br/>
  <sub>It isn't signed yet, so the first launch needs <a href="#installation">one extra approval</a>.</sub>
</p>

After a shoot you have hundreds of raw files and want maybe twenty of them. Lightroom wants everything imported into its catalog, with previews built, before you can make the first decision, and then your decisions live inside that catalog. Shelf opens the card straight away and lets you go through it with one key per photo: keep, favorite, reject. When you sort, it moves the files into plain folders on disk (`KEEPS`, `FAVORITES`, `REJECTS`, `UNSORTED`), so the cull is something you can see in Finder or Explorer and still make sense of in five years without Shelf. Pick your best from the keeps, convert them to DNG if your editor needs it, and open them in Lightroom with one click.

<p align="center">
  <img src="docs/images/screenshots/welcome.png" alt="Shelf welcome screen: the painted elf waving with a lantern, the cull, picks and final steps, and a list of recent shoots" width="760"/>
</p>

<p align="center">
  <img src="docs/images/screenshots/cull-grid.jpg" alt="A card mid-cull: gallery photos marked KEEP, FAVORITE and REJECT, with a collapsed three-frame burst" width="380"/>
  <img src="docs/images/screenshots/lightbox.jpg" alt="Full-screen preview of a chair under falling fibre-optic light, marked FAVORITE, with a filmstrip below" width="380"/>
</p>

<p align="center">
  <img src="docs/images/screenshots/favorites.jpg" alt="A sorted shoot's Favorites folder, with chips for Unsorted, Keeps, Favorites and Rejects and the Edit Favorites in Lightroom button" width="760"/>
</p>

## Features

- **One key per decision.** `K` keep, `F` favorite, `X` reject, `U` unmark. Each one moves to the next photo, so a pass through a card is all keyboard.
- **Opens the card directly.** Scan for Camera finds the card, or drop any folder on the window. No import step.
- **Sort to Folders.** Your marks become real folders under your library root (`~/Pictures/Shelf/` unless you choose another with **File → Set Library Root…**). Unmarked photos go to `UNSORTED`, never into the trash. XMP sidecars (Adobe `DSC_1.xmp` and darktable `DSC_1.NEF.xmp`) move with their photos.
- **Bursts stay manageable.** Photos taken within 5 seconds of each other collapse into a stack. On a collapsed stack, `K`, `F`, `X` and `U` mark the whole burst with one key; `S` opens it up when you want to choose a frame.
- **Folder chips.** A row of chips shows the shoot's Unsorted, Keeps, Favorites, Rejects and Edited folders with counts. Click to switch; drag photos onto a chip to move them, XMP sidecars included.
- **Drag to reorder.** The order is saved per folder. Files are never renamed, so Lightroom and sidecars stay matched.
- **Undo.** `⌘Z` undoes marks and drag moves, putting files back where they were.
- **DNG conversion.** [dnglab](https://github.com/dnglab/dnglab) turns CR3, NEF, ARW, ORF, RW2, PEF and other raws into lossless DNG. With Adobe DNG Converter installed, Shelf uses it for the files dnglab can't read, such as Nikon High Efficiency NEFs.
- **Edit in Lightroom.** Opens your Favorites in Lightroom on macOS. On Windows and Linux it opens the folder for you to drag into your editor.
- **Move to Shoot.** Send a selection to another shoot. It lands in that shoot's `UNSORTED`.
- **Empty Rejects.** Moves rejected photos to the system Trash, where you can still get them back.
- **EXIF sidebar and tags.** Camera, lens and exposure for the current photo, plus keyword tags written to the file.
- **Rotation** with `⌥←` and `⌥→`, written to the file's orientation tag without re-encoding.
- **The elf.** The pixel elf in the corner sparkles on favorites and blinks after rejects. Her painted self greets you, keeps you company while things load, and cheers when a sort is done.

## Installation

Download from **[the latest release](https://github.com/servicedaemon/photography-shElf/releases/latest)**.

| Platform                         | File                        | Notes             |
| -------------------------------- | --------------------------- | ----------------- |
| **macOS 13+ on Apple Silicon**   | `Shelf-<version>-arm64.dmg` | M1 and later      |
| **Windows 10 and 11**            | `Shelf-Setup-<version>.exe` | x64 installer     |
| **Linux, any distro (AppImage)** | `Shelf-<version>.AppImage`  | No install needed |
| **Debian and Ubuntu**            | `shelf_<version>_amd64.deb` | `sudo dpkg -i`    |

Each release also has a `SHA256SUMS.txt`. To check a download, put it in the same folder and run `shasum -a 256 -c SHA256SUMS.txt` (macOS and Linux), or compare against `Get-FileHash <file>` in PowerShell.

### macOS

Shelf isn't signed with an Apple Developer ID yet, so macOS stops it the first time. You approve it once and after that it opens normally.

1. Open the DMG and drag **Shelf** into **Applications**.
2. Double-click Shelf. macOS says it can't check the app for malicious software. Click **Done**.
3. Open **System Settings → Privacy & Security**, scroll to the message about Shelf, and click **Open Anyway**. Confirm with your password or Touch ID.
   On macOS 13 and 14 you can instead Control-click Shelf in Applications and choose **Open**.
4. Optional, for DNG conversion: `brew install dnglab` with [Homebrew](https://brew.sh).

### Windows

1. Download `Shelf-Setup-<version>.exe` and run it.
2. If SmartScreen says **"Windows protected your PC,"** click **More info**, then **Run anyway**. The installer isn't code-signed yet, so this can happen again with each new version.
3. Optional, for DNG conversion: `choco install dnglab` with [Chocolatey](https://chocolatey.org), or download it from [dnglab releases](https://github.com/dnglab/dnglab/releases) and put it on your PATH.

### Linux

```bash
chmod +x Shelf-<version>.AppImage
./Shelf-<version>.AppImage
```

or

```bash
sudo dpkg -i shelf_<version>_amd64.deb
```

then launch Shelf from your applications menu or run `photography-shelf`. For DNG conversion, install dnglab from [its releases](https://github.com/dnglab/dnglab/releases) or with `cargo install dnglab`. Scan for Camera looks in `/media/<you>`, `/run/media/<you>` and `/mnt`; for a card mounted anywhere else, drop its folder onto the window.

## FAQ

**Does Shelf change my photos?**
It moves them between folders, and writes keyword tags and rotation into their metadata when you ask. It never re-encodes or edits pixels. DNG conversion makes new files and then asks what to do with the originals: **Keep Originals** moves them into an `originals` folder beside the DNGs, and **Remove After Converting** deletes them permanently. If you're not sure, keep them.

**Which cameras and formats work?**
CR3, CR2, ARW, NEF, RAF, ORF, RW2, PEF, DNG, JPEG and TIFF. HEIC and PNG aren't supported. Shelf shows the preview embedded in each raw, so it doesn't need to understand your camera's raw format to cull it. DNG conversion depends on dnglab (or Adobe DNG Converter) supporting the camera.

**Where are my marks kept before I sort?**
In a small file per folder under `~/.shelf/states/` (`%APPDATA%\shelf\states\` on Windows). Nothing is written next to your photos until you sort or move them.

**Does Shelf upload anything?**
No. It runs a small server on your own computer that only your own machine can reach, and it makes no network requests unless you click a link. Its fonts are bundled with the app, so it works the same offline.

**Why does my Mac or PC warn me when I open it?**
The builds aren't signed by Apple or Microsoft yet. Signing is planned; until then the steps above get you past the warning once per install.

**Lightroom says "this folder doesn't contain any editable media."**
Your Lightroom doesn't know your camera's raw format yet, which is common with bodies released in the last year. Use **Convert to DNG** first; Lightroom always opens DNG.

**Convert to DNG says "These NEFs can't become DNGs yet."**
Newer Nikons (Z5 II, Z6 III, Z8, Z9 and others) can save **High Efficiency** NEFs, which no open-source decoder reads yet. Lightroom (Camera Raw 17.3 or later) opens them directly, so you can skip converting. Or install Adobe's free converter and Shelf will use it on its own: `brew install --cask adobe-dng-converter`. Setting the camera to **Lossless compressed** gives files every converter can read.

**On Windows, thumbnails stay grey.**
Windows Defender sometimes blocks the metadata tool Shelf unpacks into your temp folder. In **Windows Security → Virus & threat protection → Manage settings → Exclusions**, add `%TEMP%\exiftool-vendored*`, then restart Shelf.

**The window opened off-screen after I unplugged a display.**
Shelf moves its window back onto a connected screen on the next launch. If it doesn't, quit Shelf and delete `config.json` from `~/.shelf/` (`%APPDATA%\shelf\` on Windows).

**Can I use it with Capture One or darktable?**
Yes. The folders are ordinary folders, so point any editor at `FAVORITES`. Only the one-click handoff is Lightroom-specific, and only on macOS.

**Is there an Intel Mac version?**
Not as a download yet. It should [build from source](#build-from-source) on an Intel Mac, though nobody has tried it yet; tell us if you do.

**Is it free?**
Yes, under the MIT license. Bug reports and pull requests are welcome.

## Keyboard shortcuts

Press `?` in the app for the full list.

| Key                              | Action                                    |
| -------------------------------- | ----------------------------------------- |
| `K` `F` `X` `U`                  | Keep, favorite, reject, unmark, then next |
| Click / Double-click / `⌘`+Click | Toggle keep / favorite / reject           |
| Shift+Click                      | Select a range to mark or move together   |
| `⌘Z`                             | Undo                                      |
| `Space`                          | Full-screen preview                       |
| `⌥`+Click                        | Peek while held                           |
| `S` / `Shift+S`                  | Open or close one / all stacks            |
| `Shift+K/F/X/U`                  | Mark a whole stack                        |
| `P`                              | Make the focused frame the stack's cover  |
| `G` / `Shift+G`                  | Next / previous stack                     |
| `⌥←` `⌥→`                        | Rotate                                    |
| `I`                              | EXIF sidebar                              |
| `Esc`                            | Close, or clear the selection             |

## Build from source

You need [Node.js](https://nodejs.org) 22 or newer (the release builds use 24).

```bash
git clone https://github.com/servicedaemon/photography-shElf.git
cd photography-shElf
npm install
npm run electron:dev     # run with hot reload
npm run electron:build   # build an installer for this machine into dist-electron/
```

`node --test server/test/*.test.js` runs the server tests and `npm run lint` checks ESLint and Prettier. Under the hood: Vite and plain JavaScript modules for the interface, an Express server for files and metadata (`sharp`, `exiftool-vendored`), and Electron 45 around both. Releases are described in [docs/RELEASING.md](docs/RELEASING.md).

## Contributing

Issues and pull requests are welcome. Especially useful: bug reports with your OS, camera model and Shelf version; raw formats that don't load; slowness on shoots of 2,000 photos and up; and interface polish.

## License and credits

[MIT](LICENSE). Use it however you like; keep the notice.

- Design, icon, workflow and the elf: [Ava Bellpepper](https://github.com/servicedaemon)
- Engineering collaboration: Claude (Anthropic)
- DNG conversion: [dnglab](https://github.com/dnglab/dnglab)
- Raw metadata: [ExifTool](https://exiftool.org) by Phil Harvey
- Fonts: [Archivo Narrow](https://fonts.google.com/specimen/Archivo+Narrow) by Omnibus-Type, [JetBrains Mono](https://www.jetbrains.com/lp/mono/) by JetBrains, both under the SIL Open Font License and bundled through [Fontsource](https://fontsource.org)

🍒 Made with cozy vibes.
