const { contextBridge, ipcRenderer } = require('electron');

// 预留：后期如需与主进程交互（设置持久化等），在此暴露安全API
contextBridge.exposeInMainWorld('readitools', {
  version: '0.1.0',
  setAlwaysOnTop: async (enable) => ipcRenderer.invoke('set-always-on-top', enable),
  // 单窗口下不再需要设置转发
});

