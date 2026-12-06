(function(root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.GoFigureShare = api;
})(typeof window === 'undefined' ? globalThis : window, function(root) {
  async function shareText({text, status, field, label = 'Score'}) {
    const update = message => { if (status && status.isConnected !== false) status.textContent = message; };
    let copyPromise;
    try { copyPromise = root.navigator.clipboard.writeText(text); }
    catch { copyPromise = Promise.reject(); }
    let nativeOpened = false, copied = false;
    try {
      // Keep the complete message in text: separate URL/title fields cause
      // some native messaging targets to receive only the website preview.
      const data = {text};
      if (typeof root.navigator.share === 'function' && (!root.navigator.canShare || root.navigator.canShare(data))) {
        nativeOpened = true;
        Promise.resolve(root.navigator.share(data)).catch(error => {
          if (error?.name !== 'AbortError' && copied) update(`${label} copied. You can share it from your clipboard.`);
        });
      }
    } catch {}
    try {
      await copyPromise;
      copied = true;
      update(`${label} copied.`);
    } catch {
      if (field && field.isConnected !== false) {
        field.hidden = false;
        field.value = text;
        field.select();
      }
      update(nativeOpened ? `${label} ready to share.` : `${label} ready to copy.`);
    }
  }
  return {shareText};
});
