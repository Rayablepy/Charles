const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("charles", {
  platform: process.platform,
  getHudMode: () => ipcRenderer.invoke("hud:get"),
  setHudMode: (enabled) => ipcRenderer.invoke("hud:set", enabled === true),
});
