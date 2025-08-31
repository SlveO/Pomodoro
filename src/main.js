// main.js
const { app, BrowserWindow, ipcMain, Tray, Menu } = require('electron');
const path = require('path');
const { noAsar } = require('process');

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js');
}

app.commandLine.appendSwitch('disable-renderer-backgrounding');

const isDev = process.env.NODE_ENV !== 'production';
let win;

let tray = null;

app.whenReady().then(() => {
  // 创建图标
  tray = new Tray(path.join(__dirname,'/assets/tomato.png'))

  const contextMenu = Menu.buildFromTemplate([
    {
      label: "退出",
      click: () => {
        app.quit();
      }
    }
  ]);
  tray.setContextMenu(contextMenu);
  tray.setToolTip('系统托盘示例')
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin'){
    app.quit();
  }
});

function createWindow() {
  win = new BrowserWindow({
    width: 980,
    height: 640,
    minWidth: 520,
    minHeight: 360,
    frame: false,                 // 无边框
    resizable: true,
    fullscreenable: true,
    titleBarStyle: 'hidden',      // mac 优化
    backgroundColor: '#101418',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    },
    show: false
  });

  win.loadFile(path.join(__dirname, 'index.html'));
  if (isDev) win.webContents.openDevTools({ mode: 'detach' });
  win.once('ready-to-show', () => win.show());

  // 窗口状态变化 -> 通知渲染层
  // win.on('maximize', () => win.webContents.send('win:state', 'max'));
  // win.on('unmaximize', () => win.webContents.send('win:state', 'normal'));
  win.on('enter-full-screen', () => win.webContents.send('win:state', 'fullscreen'));
  win.on('leave-full-screen', () => win.webContents.send('win:state', 'normal'));

  win.on('maximize', () => {
    win.webContents.send('win:maximized');
  });
  win.on('unmaximize', () => {
    win.webContents.send('win:unmaximized');
  });
}

// IPC：窗口控制
ipcMain.handle('win:minimize', () => win?.minimize());
ipcMain.handle('win:toggle-max', () => {
  if (!win) return;
  if (win.isMaximized()) win.unmaximize();
  else win.maximize();
});
ipcMain.handle('win:toggle-full', () => {
  if (!win) return;
  win.setFullScreen(!win.isFullScreen());
});
ipcMain.handle('win:close', () => win?.close());
ipcMain.handle('win:isMax', () => win?.isMaximized());

app.whenReady().then(createWindow);
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });

/**
 *  弹窗消息提醒
 */
ipcMain.handle('notify', async (event, message) => {
  // 1) 生成内联 HTML（包含与 style.css 同款的 .notify 风格）
  const html = `
<!doctype html>
<html>
<head>
<meta charset="utf-8"/>
<meta http-equiv="Content-Security-Policy" content="default-src 'self' 'unsafe-inline' data:;">
<style>
  :root{
    --bg:#07101a;
    --muted:#9fb0c9;
    --text:#e9f1ff;
    --accent1:#6d5dfc;
    --accent2:#00d4ff;
  }
  html,body{margin:0;height:100%;background:transparent}
  .notify {
    position: fixed;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    padding: 20px 30px;
    background: linear-gradient(135deg, var(--accent1), var(--accent2));
    color: #fff;
    font-size: 22px;
    font-weight: bold;
    border-radius: 12px;
    opacity: 1; /* 直接显示 */
    pointer-events: auto;
    z-index: 9999;
    box-shadow: 0 12px 32px rgba(0,0,0,0.35);
    user-select: none;
    white-space: nowrap;
  }
</style>
</head>
<body>
  <div class="notify">${message}</div>
  <script>
    // 2.5 秒后自动关闭
    setTimeout(() => window.close(), 2500);
  </script>
</body>
</html>`;

  // 2) 创建窗口
  const win = new BrowserWindow({
    width: 360,
    height: 180,
    frame: false,
    transparent: true,
    resizable: false,
    movable: true,
    alwaysOnTop: true,
    focusable: false,     // 不抢焦点
    hasShadow: false,
    skipTaskbar: true,
    show: false,          // 先不显示，等 ready-to-show
    webPreferences: {
      backgroundThrottling: false
    }
  });

  // 3) 让它在所有工作区/全屏之上都可见（更保险）
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

  // 4) 居中到屏幕（或你也可以改成右下角）
  win.center();

  // 5) 加载 data:URL（务必编码，避免乱码）
  const url = 'data:text/html;charset=utf-8,' + encodeURIComponent(html);
  await win.loadURL(url);

  // 6) 显示但不抢焦点（即使主窗口最小化也会弹出）
  win.once('ready-to-show', () => {
    // showInactive 在部分平台会更友好
    if (win.showInactive) win.showInactive();
    else win.show();
  });

  // 7) 兜底自动关闭（避免异常泄漏）
  setTimeout(() => {
    if (!win.isDestroyed()) win.close();
  }, 4000);
});


