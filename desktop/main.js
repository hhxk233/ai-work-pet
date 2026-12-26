/* One pet in a transparent, always-on-top window. It shows ../web/stage.html through a private protocol
 * (textures do not load from file://). Drag her to move, click her to make her jump, right-click for the menu. */
const { app, BrowserWindow, Menu, ipcMain, net, powerMonitor, protocol, screen } = require('electron');
const fs = require('fs'), path = require('path'), { pathToFileURL } = require('url');
const WEB = path.join(__dirname, '..', 'web');
const PETS = { deepseek: 'DeepSeek 大肥鱼', gpt: 'GPT 白龙娘', claude: 'Claude 花花娘', gemini: 'Gemini 猫娘' };
const LABEL = { rice: '吃白米饭', cookie: '吃小饼干', milk: '喝牛奶', tea: '喝茶', mug: '喝一口', phone: '看盘', laptop: '笔记本', typing: '敲键盘', screen: '看屏幕', notes: '记笔记', book: '看书', fix: '修小机器',
  think: '想一想', wave: '挥手', stretch: '伸懒腰', yawn: '打哈欠', whale: '小鲸鱼', pillow: '白龙抱枕', shy: '害羞', cheeks: '捧脸', peace: '比耶', heart: '比心', pout: '吃醋', smug: '偷偷得意', sigh: '修不完',
  paws: '猫猫拳', twinkle: '捧星星', star: '扑星星', pat: '吃饱了', salute: '敬礼', rest: '休息', nap: '晚安', sleep: '晚安', dizzy: '晕了', happy: '开心', jump: '跳' };
const SIZES = { 小: 240, 中: 330, 大: 460, 特大: 640 };
protocol.registerSchemesAsPrivileged([{ scheme: 'pet', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
if (!app.requestSingleInstanceLock()) app.exit();
// never leave the user with a dialog that cannot be closed: write the error down and stop
process.on('uncaughtException', e => { console.error(e); app.exit(1); });

let win, set = { pet: 'deepseek', h: 330 }, drag = null, last = '';
const file = () => path.join(app.getPath('userData'), 'pet.json');
const save = () => { try { fs.writeFileSync(file(), JSON.stringify(set)); } catch (e) { console.error('settings not saved:', e.message); } };
const alive = () => win && !win.isDestroyed();
const run = code => alive() && win.webContents.executeJavaScript(code).catch(e => console.error(e.message));
const width = h => Math.round(h * 900 / 990);

function place() {
  const w = width(set.h), a = screen.getPrimaryDisplay().workArea;
  let x = set.x ?? a.x + a.width - w - 24, y = set.y ?? a.y + a.height - set.h;
  const d = screen.getDisplayMatching({ x, y, width: w, height: set.h }).workArea;          // a monitor may have been unplugged
  x = Math.min(Math.max(x, d.x - w / 2), d.x + d.width - w / 2); y = Math.min(Math.max(y, d.y - set.h / 2), d.y + d.height - set.h / 2);
  win.setBounds({ x: Math.round(x), y: Math.round(y), width: w, height: set.h });
}
async function menu() {
  const acts = await win.webContents.executeJavaScript('aiPet.acts');
  Menu.buildFromTemplate([
    { label: '动作', submenu: acts.map(a => ({ label: LABEL[a] || a, click: () => run(`aiPet.play(${JSON.stringify(a)})`) })) },
    { label: '换桌宠', submenu: Object.keys(PETS).map(k => ({ label: PETS[k], type: 'radio', checked: k === set.pet, click: () => { set.pet = k; save(); run(`aiPet.switchTo('${k}')`); } })) },
    { label: '大小', submenu: Object.keys(SIZES).map(n => ({ label: n, type: 'radio', checked: SIZES[n] === set.h, click: () => { const b = win.getBounds(); set.x = Math.round(b.x + (b.width - width(SIZES[n])) / 2); set.y = b.y + b.height - SIZES[n]; set.h = SIZES[n]; save(); place(); } })) },
    { label: '开机启动', type: 'checkbox', checked: app.getLoginItemSettings().openAtLogin, visible: process.platform !== 'linux', click: i => app.setLoginItemSettings({ openAtLogin: i.checked, args: [app.getAppPath()] }) },
    { type: 'separator' }, { label: '退出', click: () => app.quit() }
  ]).popup({ window: win });
}
app.whenReady().then(() => {
  try { Object.assign(set, JSON.parse(fs.readFileSync(file(), 'utf8'))); } catch { /* first start */ }
  if (!PETS[set.pet]) set.pet = 'deepseek';
  protocol.handle('pet', req => {
    const p = path.normalize(path.join(WEB, decodeURIComponent(new URL(req.url).pathname)));
    return p.startsWith(WEB + path.sep) ? net.fetch(pathToFileURL(p).toString()) : new Response('', { status: 404 });
  });
  win = new BrowserWindow({ width: 300, height: 330, show: false, transparent: true, frame: false, resizable: false, hasShadow: false, skipTaskbar: true, alwaysOnTop: true, fullscreenable: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), backgroundThrottling: true } });
  win.setAlwaysOnTop(true, 'floating'); win.setIgnoreMouseEvents(true, { forward: true }); place();
  win.loadURL('pet://web/stage.html?follow=0&pet=' + set.pet); win.once('ready-to-show', () => win.showInactive());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  ipcMain.on('over', (_, on) => win.setIgnoreMouseEvents(!on, { forward: true }));
  ipcMain.on('down', () => { const c = screen.getCursorScreenPoint(), b = win.getBounds(); drag = { dx: c.x - b.x, dy: c.y - b.y }; });
  ipcMain.on('up', () => { if (!drag) return; drag = null; const b = win.getBounds(); set.x = b.x; set.y = b.y; save(); });
  ipcMain.on('menu', () => menu().catch(e => console.error(e.message)));
  const timers = [setInterval(() => { if (drag && alive()) { const c = screen.getCursorScreenPoint(); win.setBounds({ x: c.x - drag.dx, y: c.y - drag.dy, width: width(set.h), height: set.h }); } }, 16), setInterval(() => {                                                     // her eyes follow the mouse anywhere on the screen
    if (!alive()) return;
    const c = screen.getCursorScreenPoint(), b = win.getBounds(), k = v => Math.max(-1, Math.min(1, v)).toFixed(2);
    const s = `${k((c.x - b.x - b.width * .48) / (b.width * 1.4))},${k((c.y - b.y - b.height * .46) / (b.height * 1.2))}`;
    if (s !== last) { last = s; run(`window.aiPet && aiPet.look(${s})`); }
  }, 50)];
  const stop = () => timers.forEach(clearInterval);                        // the timers outlive the window otherwise
  app.on('before-quit', stop); win.on('closed', stop);
  powerMonitor.on('lock-screen', () => alive() && win.hide()); powerMonitor.on('unlock-screen', () => alive() && win.showInactive());
});
app.on('window-all-closed', () => app.quit());
