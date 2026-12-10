const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { app, BrowserWindow, shell } = require("electron");

const appUrl = pathToFileURL(path.resolve(__dirname, "../www/index.html")).href;

function openExternal(url) {
  try {
    if (new URL(url).protocol === "https:") {
      void shell.openExternal(url).catch((error) => {
        console.error("Could not open external link:", error);
      });
    }
  } catch (error) {
    console.error("Could not open external link:", error);
  }
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1280,
    height: 900,
    minWidth: 760,
    minHeight: 640,
    backgroundColor: "#101b25",
    show: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });

  window.once("ready-to-show", () => window.show());
  window.webContents.setWindowOpenHandler(({ url }) => {
    openExternal(url);
    return { action: "deny" };
  });
  window.webContents.on("will-navigate", (event, url) => {
    if (url !== appUrl && !url.startsWith(`${appUrl}#`)) {
      event.preventDefault();
      openExternal(url);
    }
  });

  void window.loadFile(path.resolve(__dirname, "../www/index.html"));
}

app.whenReady().then(() => {
  app.setAppUserModelId("com.m7jtv.radioconditions");
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
