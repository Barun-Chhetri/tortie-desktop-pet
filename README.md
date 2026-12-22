# Tortie Desktop Pet 🐾

A cute tortoiseshell cat who hangs out right above your Windows Taskbar on your Lenovo laptop!

She walks, zooms, sits, blinks, bleps, grooms her paw, stretches, loafs, curls up to nap (with floating *zZz*'s), purrs when you hover over her, and waves hello when you come back to your laptop.

---

## How to Download & Open (Windows 10 / 11)

No installing required — it's a single portable app!

### Step 1: Download the app
Click the direct download link your friend sent you (it ends in `TortieDesktopPet.exe`), and wait for it to finish downloading to your **Downloads** folder.

### Step 2: Open it
Double-click **`TortieDesktopPet.exe`**.

### Step 3: Bypass the Windows SmartScreen Warning (First Time Only)
Because this is a tiny homemade pet app without a paid Microsoft developer certificate, Windows may show a blue popup that says **"Windows protected your PC"**. That is completely normal for personal indie apps!

To open it safely:
1. Click **`More info`** (small underlined text under the message).
2. Click the **`Run anyway`** button that appears at the bottom right.

That's it! Tortie will drop right onto the top of your Taskbar and wave hello!

> **Tip:** Want to keep her easily accessible? Move `TortieDesktopPet.exe` out of Downloads onto your Desktop or Documents folder.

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

### Build Windows portable `.exe`
```bash
npm run build:win
```
Output: `dist/TortieDesktopPet.exe`

### Automated GitHub Releases
Pushing a version tag (like `v1.0.0`) automatically builds `TortieDesktopPet.exe` on `windows-latest` via [`.github/workflows/release-windows.yml`](.github/workflows/release-windows.yml) and publishes it to a GitHub Release.
You can also trigger a manual build anytime from the **Actions** tab → **Release Windows Desktop Pet** → **Run workflow**.

### SVG Artwork
All 16 lightweight vector cat frames live in [`assets/frames/`](assets/frames/) on a `258×150` canvas with baseline `y=142`, matching the pose structure of [`petdesktop`](https://github.com/Barun-Chhetri/petdesktop):
- `idle`, `blink`, `happy`, `blep`, `sit`, `wave`
- `walk_1`, `walk_2`, `walk_3`, `run_1`, `run_2`
- `groom`, `stretch`, `liedown`, `sleep`, `sleep_inhale`
