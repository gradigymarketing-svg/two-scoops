import cfg from '../firebase-config.js';

export async function loadBackend() {
  const forceDemo = new URLSearchParams(location.search).has('demo');
  const configured = cfg && cfg.apiKey && !String(cfg.apiKey).startsWith('YOUR_');
  const mod = configured && !forceDemo
    ? await import('./firebase-adapter.js')
    : await import('./demo-adapter.js');
  const b = mod.default;
  await b.init(cfg);
  return b;
}
