const { app, BrowserWindow, Menu, globalShortcut, nativeTheme, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow; // 单窗口：包含阅读与工具栏

// 窗口状态文件路径
const windowStateFile = path.join(__dirname, 'window-state.json');

// 读取窗口状态
function loadWindowState() {
  try {
    if (fs.existsSync(windowStateFile)) {
      const data = fs.readFileSync(windowStateFile, 'utf8');
      return JSON.parse(data);
    }
  } catch (error) {
    console.log('无法读取窗口状态:', error.message);
  }
  return null;
}

// 保存窗口状态
let isWindowReady = false;
let isDragging = false; // 全局拖拽状态
let saveCount = 0;
function saveWindowState() {
  if (!mainWindow || !isWindowReady || isDragging) return; // 拖拽时不保存
  
  try {
    const bounds = mainWindow.getBounds();
    const state = {
      x: bounds.x,
      y: bounds.y,
      width: bounds.width,
      height: bounds.height,
      opacity: mainWindow.getOpacity(),
      alwaysOnTop: mainWindow.isAlwaysOnTop()
    };
    fs.writeFileSync(windowStateFile, JSON.stringify(state, null, 2));
    saveCount++;
    console.log(`窗口状态已保存 (第${saveCount}次)`);
  } catch (error) {
    console.log('无法保存窗口状态:', error.message);
  }
}

function createWindow() {
  // 读取上次的窗口状态
  const savedState = loadWindowState();
  
  const windowOptions = {
    width: savedState?.width || 800,
    height: savedState?.height || 300,
    transparent: true,
    frame: false,
    resizable: true,
    hasShadow: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false
    }
  };

  // 只有在有有效位置时才设置x、y坐标
  if (savedState?.x !== undefined && savedState?.y !== undefined) {
    windowOptions.x = savedState.x;
    windowOptions.y = savedState.y;
  }

  mainWindow = new BrowserWindow(windowOptions);

  mainWindow.loadFile('renderer/index.html');
  
  // 等待窗口完全加载后再允许保存状态
  mainWindow.webContents.once('did-finish-load', () => {
    isWindowReady = true;
    console.log('窗口加载完成，状态保存已启用');
  });
  
  // 监听页面重载事件，帮助诊断热更新问题
  mainWindow.webContents.on('did-finish-load', () => {
    console.log('页面重新加载完成');
  });
  
  mainWindow.webContents.on('before-input-event', (event, input) => {
    // 监听F5或Ctrl+R等重载快捷键
    if ((input.key === 'F5') || (input.control && input.key === 'r')) {
      console.log('检测到重载快捷键:', input.key);
    }
  });
  
  // 调试：启动即打开 DevTools（分离窗口）
  mainWindow.webContents.openDevTools({ mode: 'detach' });

  // 恢复上次的透明度和置顶状态
  const initialOpacity = savedState?.opacity || 0.15;
  mainWindow.setOpacity(initialOpacity);
  
  if (savedState?.alwaysOnTop) {
    mainWindow.setAlwaysOnTop(true, 'screen-saver');
  }

  // 优化焦点透明度变化，避免频繁切换
  let focusTimeout;
  mainWindow.on('focus', () => {
    clearTimeout(focusTimeout);
    mainWindow.setOpacity(1);
  });
  
  mainWindow.on('blur', () => {
    clearTimeout(focusTimeout);
    focusTimeout = setTimeout(() => {
      mainWindow.setOpacity(0.15);
    }, 100); // 延迟100ms，避免快速切换焦点时的抖动
  });

  // 去掉默认菜单
  Menu.setApplicationMenu(null);

  // 快捷键：Ctrl+Shift+X 切换显示/半透明
  globalShortcut.register('Control+Shift+X', () => {
    const current = mainWindow.getOpacity();
    mainWindow.setOpacity(current < 0.6 ? 1 : 0.2);
    // 延迟保存透明度状态，避免频繁保存和拖拽时保存
    setTimeout(saveWindowState, 200);
  });

  // 监听窗口状态变化，使用防抖保存
  let saveTimeout;
  let dragEndTimeout;
  
  const debouncedSave = () => {
    clearTimeout(saveTimeout);
    saveTimeout = setTimeout(saveWindowState, 1000); // 1秒防抖，避免频繁保存
  };
  
  // 拖拽状态监听 - 使用更智能的检测
  let lastMoveTime = 0;
  mainWindow.on('move', () => {
    const now = Date.now();
    const timeDiff = now - lastMoveTime;
    lastMoveTime = now;
    
    // 如果移动间隔很短（<100ms），认为是拖拽中
    if (timeDiff < 100) {
      if (!isDragging) {
        isDragging = true;
        // 拖拽开始时清除之前的保存定时器
        clearTimeout(saveTimeout);
      }
    }
    
    // 重置拖拽结束定时器
    clearTimeout(dragEndTimeout);
    dragEndTimeout = setTimeout(() => {
      isDragging = false;
      // 拖拽结束后保存状态
      saveWindowState();
    }, 1000); // 拖拽停止1秒后保存，给更多缓冲时间
  });
  
  mainWindow.on('resize', debouncedSave);
  mainWindow.on('close', saveWindowState); // 关闭时立即保存

  // 单窗口模式：不再创建工具栏子窗口
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit();
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

// 置顶控制
ipcMain.handle('set-always-on-top', (evt, enable) => {
  if (!mainWindow) return false;
  mainWindow.setAlwaysOnTop(!!enable, 'screen-saver');
  // 延迟保存状态，避免频繁保存和拖拽时保存
  setTimeout(saveWindowState, 200);
  return mainWindow.isAlwaysOnTop();
});
// 单窗口：不再需要设置转发

