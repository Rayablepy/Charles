const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("charles", {
  platform: process.platform,
  getHudMode: () => ipcRenderer.invoke("hud:get"),
  setHudMode: (enabled) => ipcRenderer.invoke("hud:set", enabled === true),
  setHudHeight: (height) => ipcRenderer.invoke("hud:height", height),
  setInvisibility: (settings) =>
    ipcRenderer.invoke("invisibility:set", settings),
});
