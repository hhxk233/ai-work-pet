/* Only her body takes the mouse; clicks beside her go to the window behind. */
const { ipcRenderer } = require('electron');
let over = false, down = false, from = [0, 0], moved = false;
const body = e => { const x = e.clientX / innerWidth - .49, y = e.clientY / innerHeight; return y > .1 && y < .97 && Math.abs(x) < (y < .6 ? .34 : .3); };
addEventListener('mousemove', e => { if (down) return; const on = body(e); if (on !== over) ipcRenderer.send('over', over = on); });
addEventListener('mouseleave', () => { if (over && !down) ipcRenderer.send('over', over = false); });
addEventListener('pointerdown', e => { if (e.button === 0) { down = true; moved = false; from = [e.screenX, e.screenY]; e.target.setPointerCapture?.(e.pointerId); ipcRenderer.send('down'); } }, true);
addEventListener('pointerup', e => { if (down) { down = false; moved = Math.hypot(e.screenX - from[0], e.screenY - from[1]) > 4; ipcRenderer.send('up'); } }, true);
addEventListener('click', e => { if (moved) e.stopImmediatePropagation(); }, true);          // a drag is not a click
addEventListener('contextmenu', e => { e.preventDefault(); ipcRenderer.send('menu'); });
