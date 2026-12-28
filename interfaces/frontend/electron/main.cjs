const path = require("node:path");
const { app, BrowserWindow, ipcMain, screen, shell } = require("electron");

const DEV_URL =
  process.env.VITE_DEV_SERVER_URL ??
  process.env.ELECTRON_START_URL ??
  "http://127.0.0.1:5173/";
const PRELOAD_PATH = path.join(__dirname, "preload.cjs");
const ICON_PATH = path.join(__dirname, "..", "assets", "Charles_logo.png");
const RETRY_MS = 1000;
const IS_MAC = process.platform === "darwin";
const IS_WIN = process.platform === "win32";
const IS_LINUX = process.platform === "linux";
const APP_NAME = "Charles";
const APP_ID = "com.charles.app";
const DESKTOP_NAME = "charles.desktop";
const HUD_WIDTH = 600;
const HUD_HEIGHT = 96;
const HUD_MAX_HEIGHT = 360;
const HUD_MARGIN = 24;
const HUD_TOP_RATIO = 0.07;
const HUD_MIN_WIDTH = 360;
const HUD_MIN_HEIGHT = 96;
const NORMAL_MIN_WIDTH = 900;
const NORMAL_MIN_HEIGHT = 600;

let mainWindow = null;
let retryTimer = null;
let hudMode = false;
let windowState = null;
let invisibility = {
  desktop: true,
  collapsed: true,
  taskbar: true,
};

function setDockIcon() {
  if (IS_MAC) app.dock?.setIcon(ICON_PATH);
}

function applyContentProtection() {
  if (!mainWindow || mainWindow.isDestroyed() || !(IS_MAC || IS_WIN)) return;
  mainWindow.setContentProtection(
    hudMode ? invisibility.collapsed : invisibility.desktop,
  );
}

function applyInvisibility() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (IS_MAC) {
    const dock = app.dock;
    if (dock) {
      if (invisibility.taskbar) {
        if (dock.isVisible()) dock.hide();
      } else if (!dock.isVisible()) {
        void dock
          .show()
          .then(() => {
            setDockIcon();
            applyContentProtection();
          })
          .catch(() => {});
      }
    }
  } else if (IS_WIN) {
    mainWindow.setSkipTaskbar(invisibility.taskbar);
  }
  applyContentProtection();
}

function clearRetry() {
  if (retryTimer !== null) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
}

function isLocalUrl(url) {
  return (
    url.startsWith("http://127.0.0.1:") || url.startsWith("http://localhost:")
  );
}

function load() {
  if (!mainWindow) return;
  mainWindow.loadURL(DEV_URL).catch(() => scheduleLoad());
}

function scheduleLoad() {
  if (!mainWindow || retryTimer !== null) return;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    load();
  }, RETRY_MS);
}

function applyHudBounds(bounds) {
  if (!mainWindow || mainWindow.isDestroyed() || !hudMode) return;
  const area = screen.getDisplayMatching(bounds).workArea;
  const width = Math.min(HUD_WIDTH, area.width - HUD_MARGIN * 2);
  const height = Math.min(HUD_HEIGHT, area.height - HUD_MARGIN * 2);
  const top = Math.round(area.height * HUD_TOP_RATIO);
  mainWindow.setBounds({
    x: Math.round(area.x + (area.width - width) / 2),
    y: Math.round(area.y + Math.min(top, area.height - height - HUD_MARGIN)),
    width,
    height,
  });
}

function setHudMode(enabled) {
  if (!mainWindow || mainWindow.isDestroyed()) return hudMode;
  if (enabled === hudMode) return hudMode;

  if (enabled) {
    const bounds = mainWindow.getNormalBounds();
    const wasFullScreen = mainWindow.isFullScreen();
    const wasMaximized = mainWindow.isMaximized();
    windowState = { bounds, wasFullScreen, wasMaximized };
    hudMode = true;

    if (wasFullScreen) mainWindow.setFullScreen(false);
    if (wasMaximized) mainWindow.unmaximize();

    mainWindow.setMinimumSize(HUD_MIN_WIDTH, HUD_MIN_HEIGHT);
    mainWindow.setResizable(false);
    mainWindow.setHasShadow(false);
    mainWindow.setAlwaysOnTop(true, "floating");
    if (IS_MAC) {
      mainWindow.setVibrancy("under-window");
      mainWindow.setWindowButtonVisibility(false);
      mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    }
    if (wasFullScreen) {
      mainWindow.once("leave-full-screen", () => applyHudBounds(bounds));
    } else {
      applyHudBounds(bounds);
    }
  } else {
    hudMode = false;
    mainWindow.setHasShadow(true);
    mainWindow.setAlwaysOnTop(false);
    if (IS_MAC) {
      mainWindow.setVibrancy(null);
      mainWindow.setWindowButtonVisibility(true);
      mainWindow.setVisibleOnAllWorkspaces(false);
    }
    mainWindow.setMinimumSize(NORMAL_MIN_WIDTH, NORMAL_MIN_HEIGHT);
    mainWindow.setResizable(true);
    const state = windowState;
    windowState = null;
    if (state) {
      mainWindow.setBounds(state.bounds);
      if (state.wasMaximized) mainWindow.maximize();
      if (state.wasFullScreen) mainWindow.setFullScreen(true);
    }
  }

  applyContentProtection();
  return hudMode;
}

ipcMain.handle("hud:get", () => hudMode);
ipcMain.handle("hud:set", (_event, enabled) => setHudMode(enabled === true));
ipcMain.handle("hud:height", (_event, height) => {
  if (!mainWindow || mainWindow.isDestroyed() || !hudMode) return false;
  if (typeof height !== "number" || !Number.isFinite(height)) return false;
  const bounds = mainWindow.getBounds();
  const area = screen.getDisplayMatching(bounds).workArea;
  const available = area.y + area.height - HUD_MARGIN - bounds.y;
  const nextHeight = Math.max(
    HUD_MIN_HEIGHT,
    Math.min(Math.ceil(height), HUD_MAX_HEIGHT, available),
  );
  if (nextHeight !== bounds.height) {
    mainWindow.setBounds({ ...bounds, height: nextHeight });
  }
  return true;
});
ipcMain.handle("invisibility:set", (_event, settings) => {
  if (!settings || typeof settings !== "object") return false;
  if (
    typeof settings.desktop !== "boolean" ||
    typeof settings.collapsed !== "boolean" ||
    typeof settings.taskbar !== "boolean"
  ) {
    return false;
  }
  invisibility = {
    desktop: settings.desktop,
    collapsed: settings.collapsed,
    taskbar: settings.taskbar,
  };
  applyInvisibility();
  return true;
});

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: NORMAL_MIN_WIDTH,
    minHeight: NORMAL_MIN_HEIGHT,
    title: APP_NAME,
    icon: ICON_PATH,
    show: false,
    ...(IS_MAC
      ? {
          transparent: true,
          backgroundColor: "#00000000",
          titleBarStyle: "hiddenInset",
          trafficLightPosition: { x: 16, y: 16 },
          visualEffectState: "active",
        }
      : { backgroundColor: "#0b0b0f" }),
    webPreferences: {
      preload: PRELOAD_PATH,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  applyInvisibility();
  mainWindow.once("ready-to-show", () => mainWindow?.show());
  mainWindow.on("closed", () => {
    clearRetry();
    mainWindow = null;
    hudMode = false;
    windowState = null;
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isLocalUrl(url)) return { action: "allow" };
    void shell.openExternal(url);
    return { action: "deny" };
  });

  mainWindow.webContents.on(
    "did-fail-load",
    (_event, errorCode, _description, validatedUrl, isMainFrame) => {
      if (!isMainFrame || errorCode === -3) return;
      if (validatedUrl.startsWith(DEV_URL)) scheduleLoad();
    },
  );

  load();
}

app.setName(APP_NAME);
if (IS_WIN) app.setAppUserModelId(APP_ID);
if (IS_LINUX) app.setDesktopName(DESKTOP_NAME);

app.whenReady().then(() => {
  setDockIcon();
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  app.quit();
});
