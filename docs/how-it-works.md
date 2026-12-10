# How browser fingerprinting works

## The idea

Every time you open a web page, your browser tells it a lot about itself so the page can display properly: which browser and operating system you use, your screen size, your time zone, your languages, your graphics card, and more. None of these details identifies you on its own. Together, they often do.

That combination is a **fingerprint**. Unlike a cookie, nothing is stored on your device, so there is nothing to clear. Panopticlick found 83.6% of 470,161 browsers had a unique fingerprint (Eckersley, 2010), and a 2023 study of 8,400 US adults found 60.2% unique (Berke et al., 2025). Since February 2025 Google has allowed fingerprinting in its ad products, a change the UK's ICO called irresponsible.

## What this page reads

- **Browser and operating system**, from the user agent. Chrome now reports a frozen version and OS on desktop, so the user agent says less than it used to.
- **Screen size**: the size of your *display*, not your window. Maximising or resizing the window does not change it.
- **Time zone**: read from your operating system's clock, so a VPN does not hide it.
- **Languages, CPU threads, memory, touch points and colour depth.**
- **GPU name**, through WebGL: the most identifying single signal in Berke et al. (6.833 bits on average).
- **Canvas**: the page draws text, an emoji and shapes on a hidden canvas. Different GPUs, drivers and fonts produce slightly different pixels, and a one-pixel difference changes the hash. Canvas fingerprinting was found on 1.6% of the top million sites (Englehardt & Narayanan, 2016).
- **Audio**: a tone rendered offline; tiny floating-point differences in the audio stack change the result.
- **Fonts**, usable screen area, pixel ratio and light/dark mode.

## Measuring "how identifying": surprisal

If a fraction *p* of browsers share your value, that value carries **−log₂(p) bits** of identifying information.

**Worked example.** StatCounter's desktop table (Nov 2026) says 32.21% of desktop browsers have a `1920x1080` screen.

- −log₂(0.3221) = **1.63 bits**
- 1 / 0.3221 ≈ 3.1, so **about 1 in 3** desktop browsers share it.

Each extra bit halves the crowd you hide in. 10 bits leaves about 1 in 1,000; about 33 bits singles out one person among everyone alive (EFF, 2010). This page caps its estimates at log₂(6 billion) ≈ 32.5 bits, roughly the number of internet users.

How many bits a signal is worth depends on *your* value: Chrome is used by about 65% of desktop browsers (0.6 bits), while a browser used by 1% is worth over 6 bits. That is why the page looks your value up instead of giving every signal a fixed score. Where no per-value data exists, it shows the signal's *average* from the Berke et al. study and labels it as such.

## Why the result is a range

- **Low end:** your single rarest measured detail. Your full combination is at least that rare, because adding details can only shrink the crowd.
- **High end:** every detail added together, as if they were unrelated. They are not: a Mac usually has a Mac screen, and language, pixel ratio and screen size cluster together (Bacis et al., 2024). So the high end overstates how unique you are.

The truth is usually somewhere in between. Pinning it down needs a very large dataset: Mozilla's study of about 25 million Firefox users found uniqueness estimates need millions of users to settle (Ritter et al., 2026). Self-selected samples also overstate it. On a general news site only 33.6% of 2,067,942 fingerprints were unique, against 80%+ on earlier opt-in sites visited by tech-minded people (Gómez-Boix et al., 2018). That applies to this page's opt-in comparison too.

## Do fingerprints change?

Yes, as browsers update and settings change, every few hours to days. Trackers link them anyway: FP-STALKER linked fingerprints for 54.48 days on average, and 26% of browsers for over 100 days (Vastel et al., 2018).

## How browsers protect you

There are three approaches:

- **Blocking.** Refuse to reveal a value. Tor Browser returns a white image for canvas until you allow it for a site. Blocking removes the signal, but the refusal itself can stand out, unless many people share the same setup.
- **Uniformity.** Make everyone report the same values, so everyone is in one big crowd. It only works if users don't change those settings, because each change splits the crowd.
- **Randomisation.** Add small changes so the value differs between sites or sessions and can't be used to link visits. Brave "farbles" canvas, WebGL, audio and more, per site and per session. Firefox randomises canvas in Private Browsing and with Strict tracking protection, and Safari 26 enables Advanced Fingerprinting Protection for all browsing. In Mozilla's study, Firefox's protections cut uniqueness from 75.7% to about 46%.

This page tests canvas protection by drawing four solid blocks whose pixel values are known exactly and reading them back: unchanged means not protected, slightly changed means randomised, a uniform or refused read means blocked.

## The FP-Scanner lesson

Tools that fake values (for example, an extension that pretends you use Windows) often change one place but not another: the user agent says Windows, but `navigator.platform` still says Mac. FP-Scanner showed these mismatches are detectable and can even reveal the original values (Vastel et al., 2018). A badly faked fingerprint can make you *easier* to recognise. That is why the page checks for them and warns you.

## Why cookies and private windows don't help

Clearing cookies or opening a private window leaves your screen, GPU, fonts, time zone and most other signals unchanged, so your fingerprint usually stays the same. Try it: copy your fingerprint ID, open the page in a private window and compare. A VPN hides your IP address, but not your time zone, screen or GPU.

## Known limitations

- StatCounter lists only the top 6 values per table, so many real values are scored as lower bounds.
- Desktop browser shares are from Sep 2026; the other tables are from Nov 2026.
- Typical values come from a US-only sample (8,400 adults, 2023) and describe the signal, not the user.
- The range's high end assumes independence, so it overstates uniqueness.
- An opt-in dataset is self-selected (privacy-curious visitors), and uniqueness estimates need very large samples to stabilise.
- Font probing reports look-alike substitutes on Linux.
- The canvas check uses a simple pattern; a browser could leave simple drawings untouched while altering complex ones. In automated tests, Playwright's Firefox build returned the test pattern unchanged but encoded the full canvas drawing differently in each browsing session, so the page says "Not protected" while the canvas hash still changes between sessions.
- Keyed hashes in the comparison database are pseudonymous, not anonymous.
