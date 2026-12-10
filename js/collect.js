// collect.js — reads the signals that real fingerprinting scripts use.
// Every collector is wrapped so that one blocked API never breaks the scan.
import { hashStr } from './hash.js';

const safe = (fn, fallback = null) => { try { return fn(); } catch { return fallback; } };

/**
 * Pure: turn a user-agent string into browser family, major version and OS,
 * using the same labels as the StatCounter tables in data/priors.json.
 * Order matters: Edge and Opera also contain "Chrome", and Chrome contains "Safari".
 */
export function parseUA(ua = '', maxTouchPoints = 0) {
  const has = s => ua.includes(s);
  // iPads ask for desktop sites with a Mac user agent, but they have a touch screen.
  const iPadAsMac = has('Macintosh') && maxTouchPoints > 1;

  let os = 'Unknown';
  if (has('iPhone') || has('iPad') || has('iPod') || iPadAsMac) os = 'iOS';
  else if (has('Android')) os = 'Android';
  else if (has('CrOS')) os = 'Chrome OS';
  else if (has('Windows')) os = 'Windows';
  else if (has('Macintosh') || has('Mac OS X')) os = 'macOS';
  else if (has('Linux')) os = 'Linux';

  const rules = [
    ['Edge', /Edg(?:e|A|iOS)?\/(\d+)/],
    ['Opera', /(?:OPR|OPT)\/(\d+)/],
    ['Samsung Internet', /SamsungBrowser\/(\d+)/],
    ['UC Browser', /UCBrowser\/(\d+)/],
    ['Firefox', /(?:Firefox|FxiOS)\/(\d+)/],
    ['Chrome', /(?:Chrome|CriOS)\/(\d+)/],
    ['Safari', /Version\/(\d+)[\d.]* (?:Mobile\/\S+ )?Safari/],
  ];
  let family = 'Other', version = null;
  for (const [name, re] of rules) {
    const match = ua.match(re);
    if (match) { family = name; version = match[1]; break; }
  }
  return { family, version, os, mobile: os === 'iOS' || os === 'Android' };
}

/** Pure: StatCounter lists phone screens in portrait, so normalise phones to portrait. */
export function normaliseScreen(width, height, mobile) {
  if (!width || !height) return null;
  return mobile ? `${Math.min(width, height)}x${Math.max(width, height)}` : `${width}x${height}`;
}

// The original canvas probe: text, emoji and a translucent shape. Small
// rendering differences between GPUs, drivers and fonts change the hash.
function canvasHash() {
  const c = document.createElement('canvas');
  c.width = 220; c.height = 50;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 220, 50);
  ctx.fillStyle = 'rgba(99,102,241,0.5)';
  ctx.beginPath(); ctx.arc(30, 25, 20, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.font = '12px "Courier New", monospace';
  ctx.fillText('FingerprintLab ⭡ 128', 60, 20);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 10px sans-serif';
  ctx.fillText('canvas probe 🔬', 60, 38);
  return hashStr(c.toDataURL());
}

function webgl() {
  const gl = document.createElement('canvas').getContext('webgl');
  if (!gl) return { vendor: null, renderer: null };
  // The unmasked GPU name was the most identifying single signal in Berke et al. (PoPETs 2025).
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return {
    vendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
    renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
  };
}

// Render a fixed tone through a compressor offline and sum the samples.
// Differences in audio stacks change the sum. First measured in the wild by
// Englehardt & Narayanan (CCS 2016).
async function audio() {
  const Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!Ctx) return null;
  const ctx = new Ctx(1, 5000, 44100);
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.value = 10000;
  const comp = ctx.createDynamicsCompressor();
  osc.connect(comp); comp.connect(ctx.destination);
  osc.start(0);
  const data = (await ctx.startRendering()).getChannelData(0);
  let sum = 0;
  for (let i = 4500; i < 5000; i++) sum += Math.abs(data[i]);
  return sum.toFixed(6);
}

// A font is "present" if naming it changes the width of a test string compared
// with the generic fallback. On Linux, look-alike substitutes also count, so
// this measures the fonts your system resolves, which is still identifying.
const FONT_PROBES = ['Arial', 'Calibri', 'Cambria', 'Helvetica Neue', 'Menlo', 'Segoe UI',
  'Ubuntu', 'Noto Sans', 'Roboto', 'Courier New', 'Georgia', 'Comic Sans MS', 'Nirmala UI', 'Lato'];
function fonts() {
  const ctx = document.createElement('canvas').getContext('2d');
  const text = 'mmmmmmmmlli10OO';
  const width = f => { ctx.font = `72px ${f}`; return ctx.measureText(text).width; };
  const bases = ['monospace', 'serif', 'sans-serif'].map(b => [b, width(b)]);
  return FONT_PROBES.filter(font => bases.some(([b, w]) => width(`"${font}", ${b}`) !== w));
}

const mq = q => safe(() => matchMedia(q).matches, null);

// Brave uses Chrome's user agent; it identifies itself only through this API.
async function isBrave() {
  try { return Boolean(navigator.brave && await navigator.brave.isBrave()); } catch { return false; }
}

export async function collectSignals() {
  const nav = navigator;
  const touch = nav.maxTouchPoints ?? 0;
  const ua = parseUA(nav.userAgent, touch);
  if (ua.family === 'Chrome' && await isBrave()) ua.family = 'Brave';

  const uaCh = nav.userAgentData?.getHighEntropyValues
    ? await nav.userAgentData.getHighEntropyValues(['platform', 'platformVersion']).catch(() => null)
    : null;
  const gl = safe(webgl, { vendor: null, renderer: null });

  return {
    // Scored against population tables
    browser: ua.family,
    browserVersion: ua.version,
    // An unrecognised OS is missing data, not a rare OS, so don't score it.
    os: ua.os === 'Unknown' ? null : ua.os,
    device: ua.mobile ? 'mobile' : 'desktop',
    screen: normaliseScreen(screen.width, screen.height, ua.mobile),
    // Scored with published average entropy
    webglRenderer: gl.renderer,
    hardwareConcurrency: nav.hardwareConcurrency ? String(nav.hardwareConcurrency) : null,
    timezone: safe(() => Intl.DateTimeFormat().resolvedOptions().timeZone),
    languages: (nav.languages && nav.languages.length ? nav.languages : [nav.language]).join(', '),
    deviceMemory: nav.deviceMemory ? `${nav.deviceMemory} GB` : null,   // Chromium only
    maxTouchPoints: String(touch),
    colorDepth: screen.colorDepth ? `${screen.colorDepth}-bit` : null,
    // Collected, not yet scored (needs comparison data)
    canvasHash: safe(canvasHash),
    audio: await audio().catch(() => null),
    fonts: safe(fonts, []).join(', ') || null,
    webglVendor: gl.vendor,
    availScreen: `${screen.availWidth}x${screen.availHeight}`,
    pixelRatio: String(window.devicePixelRatio),
    colorScheme: mq('(prefers-color-scheme: dark)') ? 'dark' : 'light',
    // Used by the consistency checks
    userAgent: nav.userAgent,
    platform: nav.platform || null,
    uaChPlatform: uaCh?.platform ?? null,
  };
}
