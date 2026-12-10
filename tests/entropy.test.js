// Unit tests for the scoring engine. Run with: node --test
// The browser scripts attach themselves to `window`, so we load them into a
// sandbox that provides one.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadEngine() {
    const sandbox = { window: {} };
    const src = fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'entropy.js'), 'utf8');
    vm.runInNewContext(src, sandbox);
    return sandbox.window.EntropyEngine;
}

const engine = loadEngine();

const SAMPLE = {
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0 Safari/537.36',
    language: 'en-US',
    hardwareConcurrency: '8',
    deviceMemory: '8 GB',
    screenResolution: '1440x900x30',
    timezone: 'Europe/London',
    canvasSignature: 'a1b2c3d4e5f60718293a4b5c6d7e8f90',
};

test('hash is deterministic, 32 hex chars, and sensitive to input', () => {
    const a = engine.hashFingerprint('abc');
    assert.match(a, /^[0-9a-f]{32}$/);
    assert.equal(a, engine.hashFingerprint('abc'));
    assert.notEqual(a, engine.hashFingerprint('abd'));
});

test('hidden or blocked attributes contribute zero bits', () => {
    for (const v of ['Unknown', 'restricted', 'unsupported', '', undefined]) {
        assert.equal(engine.estimateEntropy('userAgent', v), 0);
    }
});

test('cited reference values match Eckersley (2010)', () => {
    const specs = engine.COMPONENT_SPECS;
    assert.equal(specs.userAgent.referenceBits, 10.0);
    assert.equal(specs.screenResolution.referenceBits, 4.83);
    assert.equal(specs.timezone.referenceBits, 3.04);
    for (const key of ['userAgent', 'screenResolution', 'timezone']) {
        assert.match(specs[key].source, /Eckersley/);
    }
});

test('score depends on what is exposed, not on string length', () => {
    const shortUa = engine.estimateEntropy('userAgent', 'x');
    const longUa = engine.estimateEntropy('userAgent', SAMPLE.userAgent);
    assert.equal(shortUa, longUa);
});

test('analyzeFingerprint totals components and hides lower the risk', () => {
    const full = engine.analyzeFingerprint(SAMPLE);
    assert.equal(full.components.length, Object.keys(engine.COMPONENT_SPECS).length);
    const sum = full.components.reduce((s, c) => s + c.entropy, 0);
    assert.ok(Math.abs(full.totalEntropy - sum) < 0.01);
    assert.equal(full.anonymityScore, 0);

    const hardened = engine.analyzeFingerprint({ ...SAMPLE, canvasSignature: 'restricted', userAgent: 'Unknown' });
    assert.ok(hardened.totalEntropy < full.totalEntropy);
    assert.ok(hardened.anonymityScore > full.anonymityScore);
    assert.notEqual(hardened.fingerprintHash, full.fingerprintHash);
});

test('risk bands follow total bits', () => {
    const none = engine.analyzeFingerprint({});
    assert.equal(none.totalEntropy, 0);
    assert.equal(none.riskLevel, 'Low');
    assert.equal(engine.analyzeFingerprint(SAMPLE).riskLevel, 'Critical');
});

test('sharedByOneIn is 2^bits, and 1 for hidden attributes', () => {
    const { components } = engine.analyzeFingerprint({ ...SAMPLE, deviceMemory: 'Unknown' });
    const ua = components.find((c) => c.key === 'userAgent');
    assert.equal(ua.sharedByOneIn, 1024);
    assert.equal(components.find((c) => c.key === 'deviceMemory').sharedByOneIn, 1);
});
