export interface RawFingerprintData {
  userAgent: string;
  language: string;
  hardwareConcurrency: string;
  deviceMemory: string;
  screenResolution: string;
  timezone: string;
  canvasSignature: string;
}

export function getCanvasSignature(): string {
  if (typeof window === 'undefined') return '';
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 240;
    canvas.height = 60;
    const ctx = canvas.getContext('2d');
    if (!ctx) return 'unsupported';

    // Draw solid color background
    ctx.fillStyle = '#0f172a'; // slate-900 background
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw some complex geometric shapes with transparency
    ctx.fillStyle = 'rgba(99, 102, 241, 0.4)'; // Indigo-500
    ctx.beginPath();
    ctx.arc(40, 30, 25, 0, Math.PI * 2, true);
    ctx.fill();

    ctx.fillStyle = 'rgba(236, 72, 153, 0.3)'; // Pink-500
    ctx.beginPath();
    ctx.arc(60, 30, 20, 0, Math.PI * 2, true);
    ctx.fill();

    ctx.strokeStyle = 'rgba(16, 185, 129, 0.8)'; // Emerald-500
    ctx.lineWidth = 2;
    ctx.strokeRect(100, 10, 120, 40);

    // Draw text with shadow, custom fonts, emojis
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#f8fafc'; // slate-50
    ctx.font = '14px "Courier New", Courier, monospace';
    ctx.fillText('FP_PROBE: ⬡ 128', 110, 28);

    ctx.fillStyle = '#38bdf8'; // sky-400
    ctx.font = 'bold 12px "Inter", sans-serif';
    ctx.fillText('FingerprintLab 🔬', 110, 44);

    // Render tiny lines for anti-aliasing uniqueness
    ctx.strokeStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(10, 50);
    ctx.lineTo(230, 10);
    ctx.stroke();

    return canvas.toDataURL();
  } catch (error) {
    return 'restricted';
  }
}

export function scanBrowser(): RawFingerprintData {
  if (typeof window === 'undefined') {
    return {
      userAgent: 'Server-side rendering',
      language: 'Unknown',
      hardwareConcurrency: 'Unknown',
      deviceMemory: 'Unknown',
      screenResolution: 'Unknown',
      timezone: 'Unknown',
      canvasSignature: '',
    };
  }

  const nav = navigator as any;

  // Safe Environment Retrieval
  const userAgent = nav.userAgent || 'Unknown';
  const language = nav.language || nav.userLanguage || 'Unknown';
  const hardwareConcurrency = nav.hardwareConcurrency ? String(nav.hardwareConcurrency) : 'Unknown';
  const deviceMemory = nav.deviceMemory ? `${nav.deviceMemory} GB` : 'Unknown';
  
  const screenResolution = window.screen 
    ? `${window.screen.width}x${window.screen.height}x${window.screen.colorDepth}` 
    : 'Unknown';

  let timezone = 'Unknown';
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch (e) {
    // Ignore error
  }

  const canvasSignature = getCanvasSignature();

  return {
    userAgent,
    language,
    hardwareConcurrency,
    deviceMemory,
    screenResolution,
    timezone,
    canvasSignature,
  };
}
