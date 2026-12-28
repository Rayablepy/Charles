#!/usr/bin/env node
const { execFileSync, spawn } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const APP_ID = "com.charles.app";
const APP_NAME = "Charles";
const electronPath = require("electron");
const electronArgs = process.argv.slice(2);
if (electronArgs.length === 0) electronArgs.push(".");

function setPlistValue(plist, key, value) {
  execFileSync("plutil", ["-replace", key, "-string", value, plist], {
    stdio: "ignore",
  });
}

function macElectronPath() {
  const sourceApp = path.resolve(electronPath, "..", "..", "..");
  const sourcePlist = path.join(sourceApp, "Contents", "Info.plist");
  const cacheRoot = path.join(os.homedir(), "Library", "Caches", APP_NAME);
  const targetApp = path.join(cacheRoot, `${APP_NAME}.app`);
  const marker = path.join(cacheRoot, "electron-source.txt");
  const electronPackage = JSON.parse(
    fs.readFileSync(path.resolve(sourceApp, "..", "..", "package.json"), "utf8"),
  );
  const sourceKey = `${sourceApp}\n${electronPackage.version}\n${fs.statSync(sourcePlist).mtimeMs}`;
  let currentMarker = "";
  try {
    currentMarker = fs.readFileSync(marker, "utf8");
  } catch {}

  if (
    currentMarker !== sourceKey ||
    !fs.existsSync(path.join(targetApp, "Contents", "MacOS", "Electron"))
  ) {
    fs.rmSync(targetApp, { recursive: true, force: true });
    fs.mkdirSync(cacheRoot, { recursive: true });
    try {
      execFileSync("cp", ["-Rc", sourceApp, targetApp], { stdio: "ignore" });
    } catch {
      fs.cpSync(sourceApp, targetApp, { recursive: true });
    }
    const targetPlist = path.join(targetApp, "Contents", "Info.plist");
    setPlistValue(targetPlist, "CFBundleName", APP_NAME);
    setPlistValue(targetPlist, "CFBundleDisplayName", APP_NAME);
    setPlistValue(targetPlist, "CFBundleIdentifier", APP_ID);
    fs.writeFileSync(marker, sourceKey);
  }

  return path.join(targetApp, "Contents", "MacOS", "Electron");
}

const executable =
  process.platform === "darwin" ? macElectronPath() : electronPath;
const child = spawn(executable, electronArgs, { stdio: "inherit" });

for (const signal of ["SIGINT", "SIGTERM", "SIGUSR2"]) {
  process.on(signal, () => child.kill(signal));
}

child.on("close", (code) => process.exit(code ?? 1));
