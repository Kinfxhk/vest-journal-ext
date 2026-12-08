// Legacy-platform notice for https://trade.vestmarkets.com/*
// The old trading terminal (trade.vestmarkets.com) is deprecated on 2026-12-11 and
// fully migrated to Vest 2.0 (next.vestmarkets.com) by 2026-12-14. The journal UI
// only reads the Vest 2.0 data model, so on the legacy host we show a short,
// dismissible pointer instead of mounting an empty dashboard.
// 100% read-only: no network calls, one outbound link, one storage flag.

(() => {
  const STORAGE_KEY = 'vjp.legacyNoticeDismissed';
  const VEST2_URL = 'https://next.vestmarkets.com/';
  const ROOT_ID = 'vjp-legacy-notice';

  const copy = {
    'zh-HK': {
      title: 'Vest Journal Pro 只支援 Vest 2.0',
      body: '舊平台將於 2026-12-11 停用，交易紀錄請到 next.vestmarkets.com 查看。',
      action: '開啟 Vest 2.0',
      close: '關閉提示',
    },
    en: {
      title: 'Vest Journal Pro supports Vest 2.0 only',
      body: 'The legacy platform is deprecated on 2026-12-11. Open next.vestmarkets.com for your journal.',
      action: 'Open Vest 2.0',
      close: 'Dismiss',
    },
  };

  const lang = (navigator.language || 'en').toLowerCase().startsWith('zh') ? 'zh-HK' : 'en';
  const t = copy[lang];

  function readDismissed() {
    return new Promise((resolve) => {
      try {
        chrome.storage.local.get(STORAGE_KEY, (data) => resolve(Boolean(data?.[STORAGE_KEY])));
      } catch {
        resolve(false);
      }
    });
  }

  function persistDismissed() {
    try {
      chrome.storage.local.set({ [STORAGE_KEY]: true });
    } catch {
      /* storage unavailable: the notice simply reappears next load */
    }
  }

  function build() {
    const root = document.createElement('div');
    root.id = ROOT_ID;
    root.setAttribute('data-vjp-ui', '1');
    root.style.cssText = [
      'position:fixed',
      'left:16px',
      'bottom:16px',
      'z-index:2147483000',
      'max-width:340px',
      'padding:12px 14px',
      'border-radius:12px',
      'background:rgba(11,14,20,.96)',
      'border:1px solid rgba(56,189,248,.35)',
      'box-shadow:0 10px 30px rgba(0,0,0,.45)',
      'color:#e2e8f0',
      'font:12.5px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Noto Sans HK",sans-serif',
      'backdrop-filter:blur(8px)',
    ].join(';');

    const title = document.createElement('div');
    title.textContent = t.title;
    title.style.cssText = 'font-weight:700;font-size:12.5px;color:#e0f2fe;margin-bottom:4px;padding-right:16px';

    const body = document.createElement('div');
    body.textContent = t.body;
    body.style.cssText = 'color:#8b9bb4;font-size:11.5px;margin-bottom:10px';

    const action = document.createElement('a');
    action.href = VEST2_URL;
    action.textContent = t.action;
    action.style.cssText = [
      'display:inline-block',
      'padding:6px 10px',
      'border-radius:6px',
      'background:#162231',
      'border:1px solid #2b4560',
      'color:#e0f2fe',
      'font-weight:600',
      'font-size:11.5px',
      'text-decoration:none',
    ].join(';');

    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = '×';
    close.setAttribute('aria-label', t.close);
    close.style.cssText = [
      'position:absolute',
      'top:6px',
      'right:8px',
      'width:20px',
      'height:20px',
      'border:0',
      'background:transparent',
      'color:#64748b',
      'font-size:15px',
      'line-height:1',
      'cursor:pointer',
    ].join(';');
    close.addEventListener('click', () => {
      persistDismissed();
      root.remove();
    });

    root.append(title, body, action, close);
    return root;
  }

  (async () => {
    if (await readDismissed()) return;
    const mount = () => {
      if (document.getElementById(ROOT_ID)) return;
      if (!document.body) return false;
      document.body.appendChild(build());
      return true;
    };
    if (mount()) return;
    const mo = new MutationObserver(() => {
      if (mount()) mo.disconnect();
    });
    mo.observe(document.documentElement, { childList: true, subtree: true });
  })();
})();
