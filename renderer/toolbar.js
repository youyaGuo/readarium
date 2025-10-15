(() => {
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

  // 导入转发：读取文本后直接发送到阅读窗
  btnImport.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const text = await file.text();
    const normalized = text.replace(/\r\n/g, '\n');
    window.readitools.sendSettings({ type: 'load-text', text: normalized });
  });

  function emitAppearance() {
    const payload = {
      type: 'appearance',
      ffKey: fontFamily.value,
      fs: Number(fontSize.value),
      lh: Number(lineHeight.value),
      fc: fontColor.value,
      fa: Number(fontAlpha.value),
      bc: bgColor.value,
      ba: Number(bgAlpha.value)
    };
    window.readitools.sendSettings(payload);
    try { localStorage.setItem('readitools:prefs', JSON.stringify(payload)); } catch {}
  }

  [fontFamily, fontSize, lineHeight, fontColor, fontAlpha, bgColor, bgAlpha].forEach(el => {
    el.addEventListener('input', emitAppearance);
    el.addEventListener('change', emitAppearance);
  });

  // 恢复上次设置
  try {
    const raw = localStorage.getItem('readitools:prefs');
    if (raw) {
      const p = JSON.parse(raw);
      if (p.ffKey) fontFamily.value = p.ffKey;
      if (p.fs) fontSize.value = p.fs;
      if (p.lh) lineHeight.value = p.lh;
      if (p.fc) fontColor.value = p.fc;
      if (p.fa != null) fontAlpha.value = p.fa;
      if (p.bc) bgColor.value = p.bc;
      if (p.ba != null) bgAlpha.value = p.ba;
    }
  } catch {}
  emitAppearance();

  // 置顶
  try {
    const aot = localStorage.getItem('readitools:aot') === '1';
    if (alwaysOnTop) alwaysOnTop.checked = aot;
    window.readitools.setAlwaysOnTop(aot);
  } catch {}
  if (alwaysOnTop) {
    alwaysOnTop.addEventListener('change', async (e) => {
      const enabled = !!e.target.checked;
      await window.readitools.setAlwaysOnTop(enabled);
      try { localStorage.setItem('readitools:aot', enabled ? '1' : '0'); } catch {}
    });
  }
})();


