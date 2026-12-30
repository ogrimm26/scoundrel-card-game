// The game's version, as the menu and the opening screen show it. It is written in one place, package.json, and vite.config.js puts it in
// here with every build. Under node, and wherever else nothing was built, it is "dev".
/* global __APP_VERSION__ */
export const VERSION = typeof __APP_VERSION__ === "string" ? __APP_VERSION__ : "dev";
