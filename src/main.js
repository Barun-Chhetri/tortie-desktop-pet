const { app, BrowserWindow, Tray, Menu, screen, ipcMain, powerMonitor, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');

const CANVAS_W = 258;
const CANVAS_H = 150;
const BASELINE_Y = 142; // Paws sit at y=142 inside the 150px canvas
const BUBBLE_HEADROOM = 104; // Space above cat for hearts, Zzz's, and speech bubbles
const DEFAULT_SCALE = 0.56;

const SIZES = [
  { label: 'Small', value: 0.42 },
  { label: 'Medium', value: 0.56 },
  { label: 'Large', value: 0.72 },
];

let win = null;
let tray = null;
let petState = { status: 'Sitting pretty', energy: 80, paused: false, scale: DEFAULT_SCALE };
let settings = { scale: DEFAULT_SCALE };
let wasAway = false;
let lastGreetMs = 0;

function settingsPath() {
  return path.join(app.getPath('userData'), 'settings.json');
}

function loadSettings() {
  try {
    const raw = fs.readFileSync(settingsPath(), 'utf8');
    const parsed = JSON.parse(raw);
    if (typeof parsed.scale === 'number' && parsed.scale >= 0.25 && parsed.scale <= 1.2) {
      settings.scale = parsed.scale;
    }
  } catch (_) {
    // First run: keep defaults
  }
}

function saveSettings() {
  try {
    fs.mkdirSync(path.dirname(settingsPath()), { recursive: true });
    fs.writeFileSync(settingsPath(), JSON.stringify(settings, null, 2), 'utf8');
  } catch (_) {
    // Ignore write errors on locked folders
  }
}

function getOverlayLevel() {
  // On macOS, 'status' (25) floats right above the Dock (20) without covering popups/Spotlight.
  // On Windows, 'screen-saver' keeps the pet cleanly above the Taskbar and maximized windows.
  return process.platform === 'darwin' ? 'status' : 'screen-saver';
}

function getWorkAreaBounds() {
  const display = screen.getPrimaryDisplay();
  const wa = display.workArea; // Already DIP logical coords & excludes Taskbar / macOS Dock!
  const spriteH = Math.round(CANVAS_H * settings.scale);
  const winH = spriteH + BUBBLE_HEADROOM;
  // Sink transparent bottom margin (150 - 142 = 8px) so paws touch the very top edge of the Taskbar/Dock
  const bottomPad = Math.round((CANVAS_H - BASELINE_Y) * settings.scale);
  const winY = Math.round(wa.y + wa.height - winH + bottomPad);
  return {
    x: Math.round(wa.x),
    y: winY,
    width: Math.round(wa.width),
    height: Math.round(winH),
    scaleFactor: display.scaleFactor || 1,
    spriteScale: settings.scale,
    canvasW: CANVAS_W,
    canvasH: CANVAS_H,
    baselineY: BASELINE_Y,
    bottomPad,
    platform: process.platform,
  };
}

function repositionWindow() {
  if (!win || win.isDestroyed()) return;
  const b = getWorkAreaBounds();
  win.setBounds({ x: b.x, y: b.y, width: b.width, height: b.height }, false);
  // Keep right above the Taskbar / Dock
  win.setAlwaysOnTop(true, getOverlayLevel());
  if (process.platform === 'darwin') {
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  }
  win.webContents.send('display-metrics', b);
}

function sendCommand(cmd, payload) {
  if (!win || win.isDestroyed()) return;
  win.webContents.send('pet-command', { cmd, payload });
}

function createWindow() {
  const b = getWorkAreaBounds();

  win = new BrowserWindow({
    x: b.x,
    y: b.y,
    width: b.width,
    height: b.height,
    transparent: true,
    frame: false,
    hasShadow: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    closable: true,
    skipTaskbar: true,
    focusable: false,
    fullscreenable: false,
    alwaysOnTop: true,
    show: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });

  // Start click-through so transparent areas never block desktop, Dock, or Taskbar clicks
  win.setIgnoreMouseEvents(true, { forward: true });
  win.setAlwaysOnTop(true, getOverlayLevel());
  if (process.platform === 'darwin') {
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  }

  win.loadFile(path.join(__dirname, 'index.html'));

  win.once('ready-to-show', () => {
    repositionWindow();
    win.showInactive();
  });

  win.on('closed', () => {
    win = null;
  });
}

function buildTrayMenu() {
  const openAtLogin = (() => {
    try {
      return app.getLoginItemSettings().openAtLogin;
    } catch (_) {
      return false;
    }
  })();

  return Menu.buildFromTemplate([
    {
      label: `Tortie: ${petState.status}  ·  energy ${petState.energy}%`,
      enabled: false,
    },
    { type: 'separator' },
    { label: 'Say Hi 👋', click: () => sendCommand('greet', 'Hi!') },
    { label: 'Walk', click: () => sendCommand('walk') },
    { label: 'Zoomies!', click: () => sendCommand('run') },
    { label: 'Sit', click: () => sendCommand('sit') },
    { label: 'Groom', click: () => sendCommand('groom') },
    { label: 'Big Stretch', click: () => sendCommand('stretch') },
    { label: 'Nap Time', click: () => sendCommand('nap') },
    { label: 'Wake Up', click: () => sendCommand('wake') },
    { type: 'separator' },
    {
      label: 'Size',
      submenu: SIZES.map((s) => ({
        label: s.label,
        type: 'radio',
        checked: Math.abs(settings.scale - s.value) < 0.01,
        click: () => {
          settings.scale = s.value;
          petState.scale = s.value;
          saveSettings();
          repositionWindow();
          sendCommand('set-scale', s.value);
          refreshTrayMenu();
        },
      })),
    },
    {
      label: petState.paused ? 'Resume Tortie' : 'Pause Tortie',
      click: () => {
        petState.paused = !petState.paused;
        sendCommand('set-paused', petState.paused);
        if (win && !win.isDestroyed() && petState.paused) {
          win.setIgnoreMouseEvents(true, { forward: true });
        }
        refreshTrayMenu();
      },
    },
    {
      label: 'Open at Login',
      type: 'checkbox',
      checked: openAtLogin,
      click: (item) => {
        try {
          app.setLoginItemSettings({ openAtLogin: item.checked });
        } catch (_) {
          // Ignore on unsupported environments
        }
      },
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => app.quit(),
    },
  ]);
}

function refreshTrayMenu() {
  if (!tray) return;
  tray.setContextMenu(buildTrayMenu());
}

function createTray() {
  const iconFile = path.join(__dirname, '..', 'assets', 'tray.png');
  let icon = nativeImage.createFromPath(iconFile);
  if (icon.isEmpty()) {
    icon = nativeImage.createEmpty();
  } else {
    const traySize = process.platform === 'darwin' ? 20 : 16;
    icon = icon.resize({ width: traySize, height: traySize });
  }
  tray = new Tray(icon);
  tray.setToolTip('Tortie Desktop Pet');
  refreshTrayMenu();
  tray.on('double-click', () => sendCommand('greet', 'Hi!'));
}

function triggerWelcomeBack() {
  const now = Date.now();
  if (now - lastGreetMs < 60_000) return;
  lastGreetMs = now;
  wasAway = false;
  repositionWindow();
  setTimeout(() => sendCommand('greet', 'Hi!'), 1200);
}

// IPC handlers
ipcMain.on('set-ignore-mouse', (_event, ignore) => {
  if (!win || win.isDestroyed()) return;
  win.setIgnoreMouseEvents(Boolean(ignore), { forward: true });
});

ipcMain.on('pet-status', (_event, next) => {
  if (!next || typeof next !== 'object') return;
  petState.status = String(next.status || petState.status);
  petState.energy = Math.max(0, Math.min(100, Math.round(Number(next.energy ?? petState.energy))));
  if (typeof next.paused === 'boolean') petState.paused = next.paused;
  refreshTrayMenu();
});

ipcMain.handle('get-initial-config', () => getWorkAreaBounds());

// Prevent duplicate instances
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win && !win.isDestroyed()) {
      repositionWindow();
      sendCommand('greet', 'Hi!');
    }
  });

  app.whenReady().then(() => {
    if (process.platform === 'darwin' && app.dock) {
      app.dock.hide();
    }
    loadSettings();
    petState.scale = settings.scale;

    createWindow();
    createTray();

    // Keep pinned cleanly above Dock/Taskbar when monitors/DPI/Dock change
    screen.on('display-metrics-changed', repositionWindow);
    screen.on('display-added', repositionWindow);
    screen.on('display-removed', repositionWindow);

    // Periodic gentle re-check for Dock/Taskbar auto-hide, DPI changes, and user returning from idle
    setInterval(() => {
      if (win && !win.isDestroyed()) {
        const b = getWorkAreaBounds();
        const cur = win.getBounds();
        if (cur.x !== b.x || cur.y !== b.y || cur.width !== b.width || cur.height !== b.height) {
          repositionWindow();
        }
        win.setAlwaysOnTop(true, getOverlayLevel());
      }
      try {
        const idle = powerMonitor.getSystemIdleTime();
        if (idle > 300) wasAway = true;
        else if (wasAway && idle < 3) triggerWelcomeBack();
      } catch (_) {
        // Ignore if unavailable
      }
    }, 2000);

    powerMonitor.on('unlock-screen', triggerWelcomeBack);
    powerMonitor.on('resume', triggerWelcomeBack);
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
