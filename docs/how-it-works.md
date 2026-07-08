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
In information theory, **entropy** (measured in bits) represents the amount of surprise or uncertainty:
- **0 Bits**: The feature is identical for everyone (e.g. they use the same browser version).
- **N Bits**: The browser value identifies you among a group of $2^N$ users.
- For example, if a Canvas signature has $12.0$ bits of entropy, it means only 1 in $2^{12}$ ($4,096$) users will share that exact signature.
- Combined, these bits of entropy form a highly unique fingerprint. When the total entropy exceeds ~33 bits, a browser fingerprint is likely unique across the entire global internet population.

---

## Mitigations & Protection

To minimize tracking vulnerability, you can implement the following protections:
1. **Standardized Viewports**: Avoid running your browser maximized or resizing windows to uncommon dimensions.
2. **Privacy Browsers**: Use browsers like Brave, Librewolf, or Tor, which dynamically inject subtle random noise into Canvas rendering to alter the signature on every visit.
3. **Spoofing Tools**: Use extensions to normalize user agents or timezone configurations to match the most common values.
