// detect.js — is the browser protecting this user, and does the protection leak?
// Idea from FP-Scanner (Vastel et al., USENIX Security 2018): protections that
// alter values can leave inconsistencies that a tracker can spot.

// Four solid 4x4 blocks on whole-pixel coordinates: no anti-aliasing, so every
// pixel value is known in advance. Any difference means the browser changed
// what the page reads back (noise) or refused to give it (blank).
const BLOCKS = [[255, 0, 0], [0, 255, 0], [0, 0, 255], [17, 34, 51]];
const SIZE = 8;

export function paintTestPattern(ctx) {
  BLOCKS.forEach(([r, g, b], i) => {
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect((i % 2) * 4, Math.floor(i / 2) * 4, 4, 4);
  });
}

/** Pure: classify RGBA pixels read back from the test pattern. */
export function classifyPixels(data) {
  let changed = 0;
  let allSame = true;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = (y * SIZE + x) * 4;
      const [r, g, b] = BLOCKS[(y < 4 ? 0 : 2) + (x < 4 ? 0 : 1)];
      if (data[i] !== r || data[i + 1] !== g || data[i + 2] !== b || data[i + 3] !== 255) changed++;
      if (data[i] !== data[0] || data[i + 1] !== data[1] || data[i + 2] !== data[2]) allSame = false;
    }
  }
  if (changed === 0) return 'unmodified';
  return allSame ? 'blank' : 'noised';
}

export function canvasProtection() {
  let ctx;
  try {
    const c = document.createElement('canvas');
    c.width = SIZE; c.height = SIZE;
    ctx = c.getContext('2d');
  } catch {
    return 'unsupported';  // never let one blocked API break the scan
  }
  if (!ctx) return 'unsupported';
  paintTestPattern(ctx);
  try {
    return classifyPixels(ctx.getImageData(0, 0, SIZE, SIZE).data);
  } catch {
    return 'blocked';
  }
}

/** Pure: values that cannot all be true at once. */
export function inconsistencies(s) {
  const found = [];
  const ua = (s.userAgent || '').toLowerCase();
  const platform = (s.platform || '').toLowerCase();
  const uaSaysWindows = ua.includes('windows');
  const uaSaysMac = ua.includes('macintosh');
  if (uaSaysWindows && platform && !platform.startsWith('win')) {
    found.push('Your user agent says Windows, but navigator.platform does not.');
  }
  // iPads can report "MacIntel" with a Mac UA, so only flag clearly different platforms.
  if (uaSaysMac && platform && !platform.startsWith('mac') && !platform.startsWith('ipad')) {
    found.push('Your user agent says macOS, but navigator.platform does not.');
  }
  if (s.uaChPlatform && uaSaysWindows && s.uaChPlatform !== 'Windows') {
    found.push('Your user agent and User-Agent Client Hints disagree about the operating system.');
  }
  return found;
}
