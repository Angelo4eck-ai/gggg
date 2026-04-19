const { app, BrowserWindow, Menu, shell, dialog } = require('electron');
const path = require('path');
const fs   = require('fs');
const crypto = require('crypto');

const isPackaged = app.isPackaged;

const userDataDir = app.getPath('userData');
const dataDir   = path.join(userDataDir, 'data');
const uploadDir = path.join(userDataDir, 'uploads');
for (const d of [dataDir, uploadDir]) {
  if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
}

const secretPath = path.join(userDataDir, 'jwt.secret');
if (!fs.existsSync(secretPath)) {
  fs.writeFileSync(secretPath, crypto.randomBytes(48).toString('hex'), { mode: 0o600 });
}
const jwtSecret = fs.readFileSync(secretPath, 'utf8').trim();

process.env.DATA_DIR   = dataDir;
process.env.UPLOAD_DIR = uploadDir;
process.env.JWT_SECRET = jwtSecret;
process.env.PORT       = process.env.PORT || '0';
process.env.CORS_ORIGIN = '*';

if (isPackaged) {
  const res = process.resourcesPath;
  process.env.CLIENT_DIR = path.join(res, 'client-dist');
  const packagedServer   = path.join(res, 'server-src', 'index.js');
  process.env._SERVER_ENTRY = packagedServer;
} else {
  process.env.CLIENT_DIR   = path.resolve(__dirname, '..', 'client', 'dist');
  process.env._SERVER_ENTRY = path.resolve(__dirname, '..', 'server', 'src', 'index.js');
}

let serverInfo = null;
async function startServer() {
  const entry = process.env._SERVER_ENTRY;
  if (!fs.existsSync(entry)) {
    dialog.showErrorBox('Ошибка запуска',
      'Не найден серверный модуль:\n' + entry +
      '\n\nУбедитесь, что собран клиент (client/dist) и server/src доступен.');
    app.quit();
    return;
  }
  const mod = require(entry);
  if (typeof mod.start !== 'function') {
    dialog.showErrorBox('Ошибка запуска', 'server/src/index.js не экспортирует start()');
    app.quit();
    return;
  }
  serverInfo = await mod.start(parseInt(process.env.PORT || '0', 10), '0.0.0.0');
  return serverInfo;
}

let mainWindow = null;
function createWindow(url) {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 360,
    minHeight: 500,
    backgroundColor: '#0b1220',
    autoHideMenuBar: true,
    icon: path.join(__dirname, 'assets', 'icon.png'),
    title: 'Family Messenger',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.loadURL(url);

  mainWindow.webContents.setWindowOpenHandler(({ url: target }) => {
    shell.openExternal(target);
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => { mainWindow = null; });
}

function buildMenu() {
  const template = [
    {
      label: 'Файл',
      submenu: [
        {
          label: 'Показать адрес для телефона…',
          click: () => {
            if (!serverInfo) return;
            const addrs = getLocalIPs().map(ip => `http://${ip}:${serverInfo.port}`);
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'Подключение с телефона',
              message: 'Откройте этот адрес в браузере на телефоне (в одной Wi-Fi-сети):',
              detail: addrs.length ? addrs.join('\n') : 'Сетевые адреса не найдены.',
            });
          },
        },
        { type: 'separator' },
        { role: 'quit', label: 'Выйти' },
      ],
    },
    {
      label: 'Правка',
      submenu: [
        { role: 'undo', label: 'Отменить' },
        { role: 'redo', label: 'Повторить' },
        { type: 'separator' },
        { role: 'cut',  label: 'Вырезать' },
        { role: 'copy', label: 'Копировать' },
        { role: 'paste', label: 'Вставить' },
        { role: 'selectAll', label: 'Выделить всё' },
      ],
    },
    {
      label: 'Вид',
      submenu: [
        { role: 'reload', label: 'Перезагрузить' },
        { role: 'togglefullscreen', label: 'Полноэкранный режим' },
        { role: 'zoomIn',  label: 'Крупнее' },
        { role: 'zoomOut', label: 'Мельче' },
        { role: 'resetZoom', label: 'Обычный размер' },
        { type: 'separator' },
        { role: 'toggleDevTools', label: 'Инструменты разработчика' },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function getLocalIPs() {
  const os = require('os');
  const nets = os.networkInterfaces();
  const out = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) out.push(net.address);
    }
  }
  return out;
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0 && serverInfo) {
    createWindow(`http://127.0.0.1:${serverInfo.port}`);
  }
});

app.whenReady().then(async () => {
  try {
    await startServer();
    buildMenu();
    createWindow(`http://127.0.0.1:${serverInfo.port}`);
  } catch (e) {
    dialog.showErrorBox('Ошибка запуска', String(e?.stack || e));
    app.quit();
  }
});
