# Tortie Desktop Pet 🐾

A cute tortoiseshell cat who hangs out right above your **Windows Taskbar** or **macOS Dock**!

She walks, zooms, sits, blinks, bleps, grooms her paw, stretches, loafs, curls up to nap (with floating *zZz*'s), purrs when you hover over her, and waves hello when you come back to your laptop.

---

## Download & Open on Windows (10 / 11)

No installing required — it's a single portable app!

1. Download **`TortieDesktopPet.exe`** from the [Latest Release](https://github.com/Barun-Chhetri/tortie-desktop-pet/releases/latest/download/TortieDesktopPet.exe).
2. Double-click **`TortieDesktopPet.exe`**.
3. **First time only (Windows SmartScreen):** Because this is a homemade app without a paid Microsoft developer certificate, Windows may show **"Windows protected your PC"**. Click **`More info`** → **`Run anyway`**.

> **Tip:** Move `TortieDesktopPet.exe` out of Downloads onto your Desktop or Documents folder so it's easy to find later.

---

## Download & Open on macOS (Monterey 12+)

Pinned to Electron `43.x` so it runs cleanly on **macOS Monterey 12.7.6+** (including Early 2015 Intel MacBook Pros) as well as Apple Silicon Macs.

1. Download the right `.dmg`:
   - **Intel Mac (`x64`):** [`TortieDesktopPet-mac-x64.dmg`](https://github.com/Barun-Chhetri/tortie-desktop-pet/releases/latest/download/TortieDesktopPet-mac-x64.dmg)
   - **Apple Silicon Mac (`arm64` / M1–M4):** [`TortieDesktopPet-mac-arm64.dmg`](https://github.com/Barun-Chhetri/tortie-desktop-pet/releases/latest/download/TortieDesktopPet-mac-arm64.dmg)
2. Open the `.dmg` and drag **Tortie Desktop Pet** into **Applications**.
3. **First time only (macOS Gatekeeper):** Because the app is unsigned, right-click **Tortie Desktop Pet** in Applications → **Open** → click **Open** in the popup. (Or allow it under **System Preferences → Security & Privacy → General → Open Anyway**.)

---

## What She Can Do

- **Hover** your mouse over her to pet her — she'll close her eyes, purr, and float little pink hearts `♥`.
- **Click** her to make her meow (`Meow!`, `Mew!`, `Mrrp?`).
- **Double-click** her for sudden **zoomies**!
- **Click and drag** her left or right along your Taskbar to move her wherever you want.
- **Wiggle your mouse** near the Taskbar and she might chase after it!
- **Click her tiny cat icon** in the bottom-right **system tray** (near the clock — click the little `^` arrow if you don't see it) to:
  - Make her **Say Hi**, **Walk**, **Zoomies!**, **Sit**, **Groom**, **Big Stretch**, **Nap Time**, or **Wake Up**
  - Change her **Size** (`Small`, `Medium`, `Large`)
  - Turn on **Open at Login** so she greets you automatically whenever you turn on your laptop
  - **Pause** or **Quit** her anytime

---

## Troubleshooting

- **She disappeared behind something or didn't show up?** Check the little `^` arrow near the Windows clock in the bottom-right corner and look for the cat icon.
- **Laptop restarted or plugged into a second monitor?** She automatically adjusts to Windows display scaling (100% / 125% / 150% / 200% on Lenovo screens) and stays anchored right above your Taskbar.
- **Windows Defender asks again after moving the file?** Just click `More info` → `Run anyway` once more.

---

## For Developers

### Local check / run
```bash
npm install
npm run check
npm start
```

### Build Windows portable `.exe` or macOS `.dmg`
```bash
npm run build:win     # dist/TortieDesktopPet.exe
npm run build:mac     # dist/TortieDesktopPet-mac-x64.dmg & arm64.dmg
```

### Automated GitHub Releases
Pushing a version tag (like `v1.0.1`) automatically builds Windows (`windows-latest`) and macOS (`macos-latest`) installers via [`.github/workflows/release.yml`](.github/workflows/release.yml) and publishes all three assets to a single GitHub Release.
You can also trigger a manual build anytime from the **Actions** tab → **Release Desktop Pet (Windows & macOS)** → **Run workflow**.

### Sprite Artwork
All 16 painterly pixel-art RGBA PNG frames live in [`assets/frames/`](assets/frames/) on a `258×150` canvas with baseline `y=142`, matching the art style, proportions, and pose structure of [`petdesktop`](https://github.com/Barun-Chhetri/petdesktop):
- `idle`, `blink`, `happy`, `blep`, `sit`, `wave`
- `walk_1`, `walk_2`, `walk_3`, `run_1`, `run_2`
- `groom`, `stretch`, `liedown`, `sleep`, `sleep_inhale`
