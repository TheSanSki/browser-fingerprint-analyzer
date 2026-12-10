# How Browser Fingerprinting Works

Browser fingerprinting identifies a browser by the combination of settings, hardware and software it exposes to every web page. Unlike cookies, nothing is stored on your device, so clearing cookies or opening a private window does not reset it.

---

## What gets measured

### Hardware and environment
- **User agent**: browser, version and operating system.
- **Languages**: your preferred languages, in order.
- **CPU threads** (`hardwareConcurrency`): how many threads your processor can run at once.
- **Device memory**: approximate RAM. Only Chromium browsers report it, rounded to a few buckets and capped at 8 GB.
- **Screen size and colour depth**: the size of your *display*, not your window. Resizing or maximising the window does not change `screen.width` or `screen.height`.
- **Time zone**: read from your operating system's clock, so a VPN does not hide it.
- **GPU name**: exposed through WebGL. In Berke et al. (2025) it was the single most identifying signal.

### Canvas
1. The page draws text, emoji and shapes on a hidden `<canvas>`.
2. Different GPUs, drivers, fonts and anti-aliasing produce slightly different pixels.
3. The page reads the pixels back and hashes them. A one-pixel difference gives a completely different hash.

Audio processing and installed fonts can be measured in similar ways.

## Entropy: how identifying is a value?

In information theory a value shared by a fraction *p* of people carries **−log₂(p) bits** of information.

- 1 bit halves the crowd you hide in.
- A value 1 in 4 people share is worth 2 bits; 1 in 1,024 is worth 10 bits.
- About 32.5 bits is enough to single out one person among 6 billion internet users.

How many bits a signal is worth depends on *your* value. Chrome on a desktop is shared by about 65% of desktop browsers (0.6 bits); a rare browser can be worth 6 bits or more. That is why this tool looks your value up in real usage data instead of assigning each signal a fixed score.

Adding the bits of several signals assumes they are unrelated. They are not: a Mac usually has a Mac screen and a Mac GPU. So a simple sum overstates uniqueness, and this tool shows a range instead of one number.

---

## How browsers protect you

There are two strategies, and they behave differently:

- **Add noise.** The browser slightly alters what a page reads back, so the value changes per site or per session. Brave does this by default for canvas, WebGL and audio. Firefox does it in Private Browsing and with Strict tracking protection, and Safari 26 applies Advanced Fingerprinting Protection to all browsing.
- **Block.** Tor Browser returns a blank canvas image until you allow canvas for that site. Blocking removes the signal, but since few browsers do it, the refusal itself can make you stand out, unless (as with Tor) many users share exactly the same setup.

## What you can do

1. **Use a browser with built-in protection** (Brave, Safari 26, Firefox with Strict mode). Switching browser is the most effective single change.
2. **Avoid extensions that fake values** such as the user agent. They often change one place but not another, and those contradictions can be detected and make you easier to single out.
3. **Know what a VPN covers.** It hides your IP address, but not your time zone, screen, GPU or fonts.
