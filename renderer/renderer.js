(() => {
  const body = document.body;
  const reader = document.getElementById('reader');
  const content = document.getElementById('content');
  const btnToggleBar = document.getElementById('btnToggleBar');
  const btnImport = document.getElementById('btnImport');
  const fileInput = document.getElementById('fileInput');
  const fontFamily = document.getElementById('fontFamily');
  const fontSize = document.getElementById('fontSize');
  const lineHeight = document.getElementById('lineHeight');
  const fontColor = document.getElementById('fontColor');
  const fontAlpha = document.getElementById('fontAlpha');
  const bgColor = document.getElementById('bgColor');
  const bgAlpha = document.getElementById('bgAlpha');
  const alwaysOnTop = document.getElementById('alwaysOnTop');
  // 阅读窗口不再包含工具栏控件，仅保留阅读逻辑
  const hoverDelay = { value: 60 };

  let hoverTimer = null;

  // 取消鼠标移入移出显隐，默认可见
  const setVisible = (v) => {
    body.classList.toggle('visible', v);
    body.classList.toggle('hidden', !v);
  };
  setVisible(true);
  // 隐藏/展示阅读区（纯按键方式）
  function hideReader() {
    reader.classList.add('is-hiding');
    setTimeout(() => {
      reader.style.display = 'none';
      try { localStorage.setItem('readitools:readerHidden', '1'); } catch {}
    }, 180);
  }
  function showReader() {
    reader.style.display = '';
    reader.classList.remove('is-hiding');
    try { localStorage.setItem('readitools:readerHidden', '0'); } catch {}
  }

  // 启动恢复隐藏状态
  try {
    const hidden = localStorage.getItem('readitools:readerHidden') === '1';
    if (hidden) {
      reader.style.display = 'none';
    } else {
      reader.style.display = '';
    }
  } catch {}

  // 收起/展开工具栏 + 持久化 + 初始恢复
  let isPageLoaded = false;
  let toolbarToggleTimeout;
  let lastToolbarState = null;
  
  function setToolbarCollapsed(collapsed) {
    // 防止频繁切换
    if (lastToolbarState === collapsed) return;
    lastToolbarState = collapsed;
    
    clearTimeout(toolbarToggleTimeout);
    toolbarToggleTimeout = setTimeout(() => {
      body.classList.toggle('toolbar-collapsed', collapsed);
      if (btnToggleBar) btnToggleBar.textContent = collapsed ? '展开' : '收起';
      try { localStorage.setItem('readitools:barCollapsed', collapsed ? '1' : '0'); } catch {}
    }, 50); // 50ms防抖
  }
  function restoreToolbarCollapsed() {
    let c = false;
    try { c = localStorage.getItem('readitools:barCollapsed') === '1'; } catch {}
    setToolbarCollapsed(c);
    // 标记页面已加载完成，增加延迟时间
    setTimeout(() => {
      isPageLoaded = true;
    }, 1000); // 增加到1秒，确保所有初始化完成
  }
  // 延迟初始化，确保DOM完全加载
  setTimeout(() => {
    restoreToolbarCollapsed();
  }, 100);
  
  if (btnToggleBar) {
    btnToggleBar.addEventListener('click', () => {
      const collapsed = body.classList.contains('toolbar-collapsed');
      setToolbarCollapsed(!collapsed);
    });
  }

  // 外观应用（本地控件）
  function applyAppearanceFromPayload(p) {
    const ffMap = {
      system: 'system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, Noto Sans, "Microsoft Yahei", "PingFang SC", "Hiragino Sans GB", "WenQuanYi Micro Hei", sans-serif',
      sans: 'Helvetica, Arial, Noto Sans, "Microsoft Yahei", "PingFang SC", "Hiragino Sans GB", "WenQuanYi Micro Hei", sans-serif',
      serif: 'Georgia, "Times New Roman", Times, "Source Han Serif SC", "Noto Serif CJK SC", "Songti SC", serif',
      mono: 'SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
      pingfang: '"PingFang SC", "Hiragino Sans GB", "Microsoft Yahei", Helvetica, Arial, sans-serif',
      sourcehanserif: '"Source Han Serif SC", "Noto Serif CJK SC", "Songti SC", serif',
      yahei: '"Microsoft Yahei", "Segoe UI", Helvetica, Arial, sans-serif'
    };
    const ff = ffMap[p.ffKey || 'system'] || ffMap.system;
    const fs = Math.min(48, Math.max(12, Number(p.fs) || 18));
    const lh = Math.min(2.4, Math.max(1.2, Number(p.lh) || 1.8));
    const fc = p.fc || '#222222';
    const fa = Math.min(1, Math.max(0, Number(p.fa) || 0.95));
    const bc = p.bc || '#f2f3f5';
    const ba = Math.min(1, Math.max(0, Number(p.ba) || 0));
    content.style.fontFamily = ff;
    content.style.fontSize = fs + 'px';
    content.style.lineHeight = String(lh);
    content.style.color = hexToRgba(fc, fa);
    // 如果背景透明度为0，则背景透明
    if (ba === 0) {
      reader.style.background = 'transparent';
    } else {
      reader.style.background = hexToRgba(bc, ba);
    }
  }

  function applyAppearanceFromControls() {
    const payload = {
      ffKey: fontFamily?.value || 'system',
      fs: Number(fontSize?.value) || 18,
      lh: Number(lineHeight?.value) || 1.8,
      fc: fontColor?.value || '#222222',
      fa: Number(fontAlpha?.value) || 0.95,
      bc: bgColor?.value || '#f2f3f5',
      ba: Number(bgAlpha?.value) || 0
    };
    applyAppearanceFromPayload(payload);
    try { localStorage.setItem('readitools:prefs', JSON.stringify(payload)); } catch {}
  }

  function hexToRgba(hex, a) {
    const v = hex.replace('#','');
    const bigint = parseInt(v.length === 3 ? v.split('').map(c=>c+c).join('') : v, 16);
    const r = (bigint >> 16) & 255;
    const g = (bigint >> 8) & 255;
    const b = bigint & 255;
    return `rgba(${r}, ${g}, ${b}, ${a})`;
  }

  // 监听本地控件
  [fontFamily, fontSize, lineHeight, fontColor, fontAlpha, bgColor, bgAlpha].forEach(el => {
    if (!el) return;
    el.addEventListener('input', applyAppearanceFromControls);
    el.addEventListener('change', applyAppearanceFromControls);
  });

  // 恢复外观设置
  try {
    const raw = localStorage.getItem('readitools:prefs');
    if (raw) {
      const p = JSON.parse(raw);
      if (p.ffKey && fontFamily) fontFamily.value = p.ffKey;
      if (p.fs && fontSize) fontSize.value = p.fs;
      if (p.lh && lineHeight) lineHeight.value = p.lh;
      if (p.fc && fontColor) fontColor.value = p.fc;
      if (p.fa != null && fontAlpha) fontAlpha.value = p.fa;
      if (p.bc && bgColor) bgColor.value = p.bc;
      if (p.ba != null && bgAlpha) bgAlpha.value = p.ba;
      applyAppearanceFromPayload(p);
    } else {
      applyAppearanceFromControls();
    }
  } catch {
    applyAppearanceFromControls();
  }

  // 导入 TXT
  if (btnImport && fileInput) {
    btnImport.addEventListener('click', () => fileInput.click());
      fileInput.addEventListener('change', async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const text = await file.text();
        const normalized = text.replace(/\r\n/g, '\n');
        content.textContent = normalized;

        // 保存文件内容到本地存储
        try {
          localStorage.setItem('readitools:fileContent', normalized);
          localStorage.setItem('readitools:fileName', file.name);
        } catch {}

        // 导入TXT时不自动收起工具栏，让用户可以继续调整设置

        // 尝试恢复上次阅读位置
        try {
          const savedScrollTop = localStorage.getItem('readitools:scrollTop');
          if (savedScrollTop) {
            reader.scrollTop = Number(savedScrollTop);
          } else {
            reader.scrollTo({ top: 0 });
          }
        } catch {
          reader.scrollTo({ top: 0 });
        }
      });
  }

  // 启动时自动加载上次的文件内容
  let isRestoringScroll = false; // 标记是否正在恢复滚动位置
  try {
    const savedContent = localStorage.getItem('readitools:fileContent');
    const savedFileName = localStorage.getItem('readitools:fileName');
    if (savedContent) {
      content.textContent = savedContent;
      // 恢复阅读位置
      const savedScrollTop = localStorage.getItem('readitools:scrollTop');
      if (savedScrollTop) {
        isRestoringScroll = true;
        setTimeout(() => {
          reader.scrollTop = Number(savedScrollTop);
          // 恢复完成后，延迟标记为完成
          setTimeout(() => {
            isRestoringScroll = false;
          }, 1000); // 增加到1秒，确保恢复完成
        }, 200); // 增加延迟时间，确保内容已渲染
      }
    }
  } catch {}

  // 监听滚动，保存阅读进度，滚动时自动收起工具栏
  if (reader) {
    let scrollTimeout;
    let isUserScrolling = false; // 标记是否为用户主动滚动
    
    reader.addEventListener('scroll', () => {
      // 只有在不是恢复滚动位置时才保存状态
      if (!isRestoringScroll) {
        try {
          localStorage.setItem('readitools:scrollTop', String(reader.scrollTop));
        } catch {}
      }
      
      // 只有用户主动滚动且页面已加载完成且不是恢复滚动时才自动收起工具栏
      if (isUserScrolling && isPageLoaded && !isRestoringScroll) {
        clearTimeout(scrollTimeout);
        scrollTimeout = setTimeout(() => {
          setToolbarCollapsed(true);
        }, 1000); // 1秒后自动收起
      }
    });
    
    // 监听用户滚动行为
    reader.addEventListener('wheel', () => {
      isUserScrolling = true;
      // 重置标记，避免字体变化等被动滚动被误判
      setTimeout(() => {
        isUserScrolling = false;
      }, 100);
    });
    
    reader.addEventListener('touchstart', () => {
      isUserScrolling = true;
      setTimeout(() => {
        isUserScrolling = false;
      }, 100);
    });
  }

  // 置顶
  if (alwaysOnTop) {
    try {
      const aot = localStorage.getItem('readitools:aot') === '1';
      alwaysOnTop.checked = aot;
      window.readitools?.setAlwaysOnTop?.(aot);
    } catch {}
    alwaysOnTop.addEventListener('change', async (e) => {
      const enabled = !!e.target.checked;
      await window.readitools?.setAlwaysOnTop?.(enabled);
      try { localStorage.setItem('readitools:aot', enabled ? '1' : '0'); } catch {}
    });
  }

  // 单窗口下不再依赖跨窗口设置

  // 键盘滚动与快捷键
  document.addEventListener('keydown', (e) => {
    const step = 48;
    if (e.key === 'PageDown' || e.key === ' ') {
      reader.scrollBy({ top: reader.clientHeight - step, behavior: 'smooth' });
      e.preventDefault();
      // 翻页时自动收起工具栏（只有在页面加载完成后）
      if (isPageLoaded) setToolbarCollapsed(true);
    } else if (e.key === 'PageUp' || (e.shiftKey && e.key === ' ')) {
      reader.scrollBy({ top: - (reader.clientHeight - step), behavior: 'smooth' });
      e.preventDefault();
      // 翻页时自动收起工具栏（只有在页面加载完成后）
      if (isPageLoaded) setToolbarCollapsed(true);
    } else if (e.key === 'ArrowDown') {
      // 下键：向下滚动
      reader.scrollBy({ top: 20, behavior: 'smooth' });
      e.preventDefault();
      // 滚动时自动收起工具栏（只有在页面加载完成后）
      if (isPageLoaded) setToolbarCollapsed(true);
    } else if (e.key === 'ArrowUp') {
      // 上键：向上滚动
      reader.scrollBy({ top: -20, behavior: 'smooth' });
      e.preventDefault();
      // 滚动时自动收起工具栏（只有在页面加载完成后）
      if (isPageLoaded) setToolbarCollapsed(true);
    } else if (e.key === 'Escape') {
      hideReader();
    } else if (e.key === 'Enter' || e.key === 'f' || e.key === 'F') {
      // Enter 或 F 键：显示阅读区
      showReader();
      e.preventDefault();
    } else if (e.key === 'Alt') {
      // 进入拖拽模式
      document.body.classList.add('drag-mode');
    }
  });

  document.addEventListener('keyup', (e) => {
    if (e.key === 'Alt') {
      // 退出拖拽模式
      document.body.classList.remove('drag-mode');
    }
  });
})();


