/**
 * ====================================================================
 * AYOUB VIDEO EDITOR & CMS - UNIFIED API CONFIGURATION
 * Official Production Backend on Render: https://portfolio-89re.onrender.com
 * ====================================================================
 */
(function() {
  const PRODUCTION_BACKEND_URL = 'https://portfolio-89re.onrender.com';

  // Immediately purge any stale dead server URLs (like portfolio-p2ko, portfolio-u093, portfolio-5yoq)
  try {
    const current = localStorage.getItem('ayoub_backend_url');
    if (current && (current.includes('portfolio-p2ko') || current.includes('portfolio-u093') || current.includes('portfolio-5yoq') || current === '')) {
      localStorage.removeItem('ayoub_backend_url');
    }
  } catch (e) {}

  function resolveBackendUrl() {
    // 1. When served over HTTP/HTTPS on a real server (localhost, 127.0.0.1, Render, VPS):
    // Always route /api/* to the exact same origin serving the page, unless on pure static GitHub Pages.
    if (typeof window !== 'undefined' && window.location && window.location.protocol && window.location.protocol.startsWith('http')) {
      const host = window.location.hostname || '';
      if (host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]') {
        try {
          const saved = localStorage.getItem('ayoub_backend_url') || '';
          if (saved && !saved.includes('localhost') && !saved.includes('127.0.0.1')) {
            localStorage.removeItem('ayoub_backend_url');
          }
        } catch (e) {}
        return '';
      }
      if (host.endsWith('github.io')) {
        return PRODUCTION_BACKEND_URL;
      }
      return '';
    }

    // 2. If explicitly set for file:/// preview
    try {
      const custom = localStorage.getItem('ayoub_backend_url');
      if (custom && custom.trim() && !custom.includes('portfolio-p2ko')) {
        return custom.trim().replace(/\/+$/, '');
      }
    } catch (e) {}

    // 3. Fallback for file:/// protocol or offline preview
    return PRODUCTION_BACKEND_URL;
  }

  // Expose globally
  window.AYOUB_BACKEND_URL = resolveBackendUrl();
  window.getBackendUrl = resolveBackendUrl;

  window.getApiUrl = function(path) {
    if (!path) return resolveBackendUrl();
    if (path.startsWith('http://') || path.startsWith('https://')) return path;
    const base = resolveBackendUrl();
    const cleanPath = path.startsWith('/') ? path : '/' + path;
    return base ? (base + cleanPath) : cleanPath;
  };

  window.resolveAssetUrl = function(url) {
    if (!url) return '';
    const str = String(url).trim();
    if (!str || str.startsWith('http://') || str.startsWith('https://') || str.startsWith('data:') || str.startsWith('blob:')) {
      return str;
    }
    // Always try the local/relative path first so local disk & repo assets load directly without remote 404s
    return str;
  };

  window.handleImgFallback = function(imgEl, rawUrl, placeholder) {
    if (!imgEl) return;
    const step = imgEl.dataset.fallbackStep || '0';
    const clean = String(rawUrl || '').trim().replace(/^\/+/, '');
    if (step === '0' && clean && !clean.startsWith('http') && !clean.startsWith('data:')) {
      const backend = resolveBackendUrl();
      if (backend) {
        imgEl.dataset.fallbackStep = '1';
        imgEl.src = backend.replace(/\/+$/, '') + '/' + clean;
        return;
      }
    }
    imgEl.onerror = null;
    if (placeholder) imgEl.src = placeholder;
  };

  // Global fetch proxy: automatically route all /api/* requests
  if (typeof window !== 'undefined' && window.fetch) {
    const originalFetch = window.fetch;
    window.fetch = function(resource, init) {
      if (typeof resource === 'string' && resource.startsWith('/api/')) {
        const backend = resolveBackendUrl();
        if (backend) {
          resource = backend + resource;
        }
      }
      return originalFetch.call(this, resource, init);
    };
  }
})();
