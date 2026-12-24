// The window that holds the studio, as near to the Claude app on a Mac as can be had without one: see mac.cjs
const { app, BrowserWindow, Menu, session, powerMonitor } = require('electron'), o = JSON.parse(process.env.MAC_WINDOW);
app.commandLine.appendSwitch('force-device-scale-factor', String(o.scale)); if (o.voice) for (const s of ['use-fake-device-for-media-stream', 'use-fake-ui-for-media-stream']) app.commandLine.appendSwitch(s); app.userAgentFallback = o.agent;
// what the platform's desktop.d.ts says about the window of an installed page: microphone yes, wake lock and reading the clipboard no; nothing is said about MIDI, so it is refused as in claude.ai
const MAY = new Set(['media', 'clipboard-sanitized-write', 'fullscreen', 'persistent-storage']);
app.whenReady().then(async () => {
  const s = session.fromPartition('persist:studio'); global.asked = []; s.setPermissionRequestHandler((_, what, answer) => { asked.push(what); answer(MAY.has(what)); }); s.setPermissionCheckHandler((_, what) => MAY.has(what));
  const w = global.win = new BrowserWindow({ width: o.width, height: o.height, useContentSize: true, show: true, webPreferences: { session: s, sandbox: true, contextIsolation: true, nodeIntegration: false, ...(o.strict ? { autoplayPolicy: 'document-user-activation-required' } : {}) } }); Menu.setApplicationMenu(null); global.powerMonitor = powerMonitor; await w.loadURL('about:blank');
}); app.on('window-all-closed', () => {});
