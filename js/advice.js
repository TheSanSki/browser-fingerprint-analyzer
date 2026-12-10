// advice.js — plain-language next steps, based on what the scan actually measured.
// Every claim here is backed by a source listed in docs/how-it-works.md.

/** Pure: returns [{ title, text }] for the given scan results. */
export function advice({ browser, canvas, issues }) {
  const tips = [];

  if (canvas === 'unmodified') {
    tips.push({ title: 'Sites can read your exact canvas drawing',
      text: 'Your browser returned the canvas pixels unchanged, so this signal is stable across sites. '
        + 'Brave alters canvas output by default, and Firefox does so in Private Browsing and with Strict tracking protection.' });
  } else if (canvas === 'noised') {
    tips.push({ title: 'Your browser disguises its canvas drawing',
      text: 'The pixels came back slightly changed, so the canvas signal differs between sites or sessions. '
        + 'That makes it much less useful for tracking you.' });
  } else if (canvas === 'blank' || canvas === 'blocked') {
    tips.push({ title: 'Your browser refuses canvas reads',
      text: 'This blocks the signal (Tor Browser does this until you allow it). Few browsers behave this way, '
        + 'so the refusal itself can make you stand out unless many people share your setup.' });
  }

  const byBrowser = {
    Firefox: ['Turn on Strict tracking protection',
      'In Settings, Privacy & Security, choose Strict. Firefox then applies its fingerprinting protections in normal windows too, '
      + 'not only in Private Browsing.'],
    Safari: ['Check Advanced Fingerprinting Protection',
      'Safari 26 applies it to all browsing by default. On older versions it covers Private Browsing only; '
      + 'look under Settings, Advanced.'],
    Brave: ['Keep Shields on',
      'Brave randomises canvas, WebGL and audio output per site and per session. Turning Shields off for a site removes that protection there.'],
  };
  const tip = byBrowser[browser];
  if (tip) tips.push({ title: tip[0], text: tip[1] });
  else tips.push({ title: 'Your browser has fewer fingerprinting defences built in',
    text: 'Brave and Safari 26 alter fingerprinting signals by default, and Firefox does in Private Browsing and Strict mode. '
      + 'Switching browser is the most effective single change.' });

  if (issues.length) {
    tips.push({ title: 'Something is changing what your browser reports',
      text: 'Usually an extension that fakes values. Mismatches like these can be detected, and can make you easier, '
        + 'not harder, to single out.' });
  }

  tips.push({ title: 'Cookies and private windows do not reset this',
    text: 'Clearing cookies or opening a private window leaves most of these signals unchanged. A VPN hides your IP address, '
      + 'but not your time zone, screen or GPU.' });

  return tips;
}
