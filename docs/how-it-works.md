# How Browser Fingerprinting Works

Browser fingerprinting is a powerful method of tracking web browsers by gathering information about their configuration, hardware, and environment. Unlike tracking cookies or local storage, fingerprinting does not store data on the client device. Instead, it measures traits that are naturally exposed by the browser when loading a page.

---

## Core Tracking Probes

### 1. Hardware & Environment Indicators
Modern browser sandboxes expose system parameters to optimize layout, rendering performance, and local localization:
- **User Agent**: Discloses the browser vendor, engine version, and operating system.
- **Languages**: The preferred system locale which identifies national origin and linguistic groups.
- **Hardware Concurrency**: The number of logical CPU cores available to execute threads, revealing system hardware capabilities.
- **Device Memory**: The approximate RAM size in gigabytes (clamped by browsers to prevent high precision).
- **Screen Resolution & Depth**: Pixel dimensions of the active screen along with color depth capabilities.

### 2. Canvas Graphic Signature
Canvas fingerprinting is one of the most accurate and widely used device signatures:
1. **Rendering**: The browser draws a hidden `<canvas>` containing specific Unicode fonts, text characters, emojis, and geometric shapes with transparency and alpha channels.
2. **Anti-Aliasing Variation**: Different operating systems, graphics processors, and system fonts use distinct subpixel rendering and anti-aliasing algorithms.
3. **Extraction**: The resulting drawing is converted to a base64 Data URL or hashed directly. Even a one-pixel difference results in a completely different hash signature.

### 3. Entropy & Uniqueness
In information theory, **entropy** (measured in bits) is the amount of uncertainty a value removes:
- **0 bits**: everyone has the same value, so it tells a tracker nothing.
- **N bits**: a typical value is shared by about 1 in $2^N$ browsers.
- About **33 bits** is enough to single out one person on Earth, since $2^{33} \approx 8.6$ billion.

#### How this tool scores you
Measuring how rare *your* exact value is requires a large database of other browsers' fingerprints, which a privacy-respecting, client-only tool doesn't have. So each attribute is scored with a **reference value**: the average entropy of that attribute measured across a real population of browsers.

| Attribute | Bits | Source |
|---|---|---|
| User agent | 10.0 | Eckersley 2010 |
| Screen resolution & colour depth | 4.83 | Eckersley 2010 |
| Timezone | 3.04 | Eckersley 2010 |
| Canvas rendering | 8.0 | Author's estimate |
| Language | 3.5 | Author's estimate |
| CPU cores | 2.5 | Author's estimate |
| Device memory | 2.0 | Author's estimate |

Eckersley 2010 = P. Eckersley, "How Unique Is Your Web Browser?", *Privacy Enhancing Technologies Symposium*, 2010, Table 2 (470,161 browsers). That study found at least 18.1 bits of entropy in the full fingerprint and that 83.6% of browsers in the sample had a unique one.

**Limitations, stated plainly:**
- Values marked "estimate" are not from a published measurement and are shown with a † in the UI. Replacing them with figures from a larger study (for example AmIUnique, Laperdrix et al., IEEE S&P 2016) is the main open improvement.
- The total is a **sum**, which assumes attributes are independent. They aren't (screen size correlates with OS, which is in the user agent), so the total is an upper bound.
- The score is the same for two browsers that expose the same attributes. What changes your score is hiding or blocking attributes, which is exactly what the mitigations do.

---

## Mitigations & Protection

To minimize tracking vulnerability, you can implement the following protections:
1. **Standardized Viewports**: Avoid running your browser maximized or resizing windows to uncommon dimensions.
2. **Privacy Browsers**: Use browsers like Brave, Librewolf, or Tor, which dynamically inject subtle random noise into Canvas rendering to alter the signature on every visit.
3. **Spoofing Tools**: Use extensions to normalize user agents or timezone configurations to match the most common values.
