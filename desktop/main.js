/* One pet in a transparent, always-on-top window. It shows ../web/stage.html through a private protocol
 * (textures do not load from file://). Drag her to move, click her to make her jump, right-click for the menu. */
const { app, BrowserWindow, Menu, ipcMain, net, powerMonitor, protocol, screen } = require('electron');
const fs = require('fs'), path = require('path'), { pathToFileURL } = require('url');
const WEB = path.join(__dirname, '..', 'web');
const PETS = ['deepseek', 'gpt', 'claude', 'gemini'], SIZES = [240, 330, 460, 640];
// Menu texts. The language follows the system (anything that is not Chinese or Japanese gets English) until one is picked in the menu.
const TEXT = {
  zh: { name: '中文', act: '动作', swap: '换桌宠', size: '大小', boot: '开机启动', quit: '退出', auto: '跟随系统', sizes: ['小', '中', '大', '特大'],
    pets: { deepseek: 'DeepSeek 大肥鱼', gpt: 'GPT 白龙娘', claude: 'Claude 花花娘', gemini: 'Gemini 猫娘' },
    acts: { rice: '吃白米饭', cookie: '吃小饼干', milk: '喝牛奶', tea: '喝茶', mug: '喝一口', phone: '看盘', laptop: '笔记本', typing: '敲键盘', screen: '看屏幕', notes: '记笔记', book: '看书', fix: '修小机器',
      think: '想一想', wave: '挥手', stretch: '伸懒腰', yawn: '打哈欠', whale: '小鲸鱼', pillow: '白龙抱枕', shy: '害羞', cheeks: '捧脸', peace: '比耶', heart: '比心', pout: '吃醋', smug: '偷偷得意', sigh: '修不完',
      paws: '猫猫拳', twinkle: '捧星星', star: '扑星星', pat: '吃饱了', salute: '敬礼', rest: '休息', nap: '晚安', sleep: '晚安', dizzy: '晕了', happy: '开心', jump: '跳' } },
  ja: { name: '日本語', act: 'アクション', swap: 'キャラを替える', size: 'サイズ', boot: 'PC起動時に自動で開く', quit: '終了', auto: 'システムに合わせる', sizes: ['小', '中', '大', '特大'],
    pets: { deepseek: 'DeepSeek（クジラ）', gpt: 'GPT（白竜）', claude: 'Claude（お花）', gemini: 'Gemini（猫耳）' },
    acts: { rice: 'ごはんを食べる', cookie: 'クッキーを食べる', milk: 'ミルクを飲む', tea: 'お茶を飲む', mug: 'ひと口飲む', phone: '株価チェック', laptop: 'ノートPC', typing: 'タイピング', screen: '画面を見る', notes: 'メモをとる', book: '本を読む', fix: '機械いじり',
      think: '考えごと', wave: '手をふる', stretch: 'のびをする', yawn: 'あくび', whale: 'ちびクジラ', pillow: '白竜の抱き枕', shy: '照れる', cheeks: 'ほっぺに手', peace: 'ピース', heart: 'ハート', pout: 'やきもち', smug: 'こっそりドヤ顔', sigh: 'ため息',
      paws: '猫パンチ', twinkle: '星を持つ', star: '星をつかまえる', pat: 'おなかいっぱい', salute: '敬礼', rest: 'ひと休み', nap: 'おやすみ', sleep: 'おやすみ', dizzy: '目がまわる', happy: 'ごきげん', jump: 'ジャンプ' } },
  en: { name: 'English', act: 'Actions', swap: 'Change pet', size: 'Size', boot: 'Start with the computer', quit: 'Quit', auto: 'Same as the system', sizes: ['Small', 'Medium', 'Large', 'Extra large'],
    pets: { deepseek: 'DeepSeek the whale', gpt: 'GPT the white dragon', claude: 'Claude the flower girl', gemini: 'Gemini the cat' },
    acts: { rice: 'Eat rice', cookie: 'Eat a cookie', milk: 'Drink milk', tea: 'Drink tea', mug: 'Take a sip', phone: 'Check the market', laptop: 'Laptop', typing: 'Type', screen: 'Watch the screen', notes: 'Take notes', book: 'Read a book', fix: 'Fix a gadget',
      think: 'Think', wave: 'Wave', stretch: 'Stretch', yawn: 'Yawn', whale: 'Little whale', pillow: 'Dragon pillow', shy: 'Shy', cheeks: 'Hold her cheeks', peace: 'Peace sign', heart: 'Heart', pout: 'Pout', smug: 'Quietly smug', sigh: 'Sigh',
      paws: 'Cat punch', twinkle: 'Hold a star', star: 'Catch a star', pat: 'Full', salute: 'Salute', rest: 'Rest', nap: 'Good night', sleep: 'Good night', dizzy: 'Dizzy', happy: 'Happy', jump: 'Jump' } }
};
const system = () => app.getPreferredSystemLanguages?.()[0] || app.getLocale();
const words = () => TEXT[set.lang] || TEXT[(/^(zh|ja)/i.exec(system()) || ['en'])[0].toLowerCase()];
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
  const acts = await win.webContents.executeJavaScript('aiPet.acts'), t = words();
  const resize = h => { const b = win.getBounds(); set.x = Math.round(b.x + (b.width - width(h)) / 2); set.y = b.y + b.height - h; set.h = h; save(); place(); };
  const speak = k => { if (k) set.lang = k; else delete set.lang; save(); };
  Menu.buildFromTemplate([
    { label: t.act, submenu: acts.map(a => ({ label: t.acts[a] || a, click: () => run(`aiPet.play(${JSON.stringify(a)})`) })) },
    { label: t.swap, submenu: PETS.map(k => ({ label: t.pets[k], type: 'radio', checked: k === set.pet, click: () => { set.pet = k; save(); run(`aiPet.switchTo('${k}')`); } })) },
    { label: t.size, submenu: SIZES.map((h, i) => ({ label: t.sizes[i], type: 'radio', checked: h === set.h, click: () => resize(h) })) },
    { label: '语言 / 言語 / Language', submenu: [['', t.auto], ...Object.keys(TEXT).map(k => [k, TEXT[k].name])].map(([k, n]) => ({ label: n, type: 'radio', checked: k === (TEXT[set.lang] ? set.lang : ''), click: () => speak(k) })) },
    { label: t.boot, type: 'checkbox', checked: app.getLoginItemSettings().openAtLogin, visible: process.platform !== 'linux', click: i => app.setLoginItemSettings({ openAtLogin: i.checked, args: [app.getAppPath()] }) },
    { type: 'separator' }, { label: t.quit, click: () => app.quit() }
  ]).popup({ window: win });
}
app.whenReady().then(() => {
  try { Object.assign(set, JSON.parse(fs.readFileSync(file(), 'utf8'))); } catch { /* first start */ }
  if (!PETS.includes(set.pet)) set.pet = 'deepseek';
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
