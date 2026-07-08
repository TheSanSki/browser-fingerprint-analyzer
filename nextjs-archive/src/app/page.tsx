"use client";

import React, { useState, useEffect } from 'react';
import { scanBrowser } from '../lib/core/scanner';
import { analyzeFingerprint } from '../lib/core/entropy';
import { AnalysisResult, FingerprintComponent } from '../types';

export default function Home() {
  const [isScanning, setIsScanning] = useState(true);
  const [scanStep, setScanStep] = useState(0);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [filter, setFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all');

  const scanSteps = [
    { label: 'Hardware', desc: 'Querying cores, RAM, and CPU flags...' },
    { label: 'Graphics', desc: 'Generating canvas cryptographics signature...' },
    { label: 'Environment', desc: 'Fetching screen parameters & depth...' },
    { label: 'Regional', desc: 'Detecting local timezone and languages...' },
    { label: 'Security', desc: 'Evaluating final entropy and uniqueness...' }
  ];

  const runAnalysis = () => {
    setIsScanning(true);
    setScanStep(0);
    setResult(null);

    // Simulate scanning stages for interactive feedback
    let currentStep = 0;
    const interval = setInterval(() => {
      currentStep++;
      if (currentStep < scanSteps.length) {
        setScanStep(currentStep);
      } else {
        clearInterval(interval);
        // Perform local analysis
        const rawData = scanBrowser();
        const analysis = analyzeFingerprint(rawData);
        setResult(analysis);
        setIsScanning(false);
      }
    }, 500);
  };

  useEffect(() => {
    runAnalysis();
  }, []);

  const handleCopyHash = () => {
    if (!result) return;
    navigator.clipboard.writeText(result.fingerprintHash);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleExportJSON = () => {
    if (!result) return;
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(result, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `fingerprint_analysis_${result.fingerprintHash.slice(0, 8)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handleSaveAsImage = () => {
    if (!result) return;
    // Generate a sleek canvas-based PNG certificate representing the browser identity card
    const canvas = document.createElement('canvas');
    canvas.width = 600;
    canvas.height = 360;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Dark-theme background gradient
    const gradient = ctx.createLinearGradient(0, 0, 600, 360);
    gradient.addColorStop(0, '#0f172a'); // slate-900
    gradient.addColorStop(1, '#020617'); // slate-950
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 600, 360);

    // Border glowing line
    ctx.strokeStyle = 'rgba(99, 102, 241, 0.4)'; // indigo-500
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, 580, 340);

    // Title
    ctx.fillStyle = '#818cf8'; // indigo-400
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('⬡ FINGERPRINTLAB IDENTITY CERTIFICATE', 40, 50);

    // Subtitle
    ctx.fillStyle = '#94a3b8'; // slate-400
    ctx.font = '12px monospace';
    ctx.fillText('CONFIDENTIAL BROWSER PRIVACY METRICS (LOCAL-ONLY SCAN)', 40, 75);

    // Horizontal Rule
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(40, 95);
    ctx.lineTo(560, 95);
    ctx.stroke();

    // Fingerprint Hash Section
    ctx.fillStyle = '#f8fafc'; // slate-50
    ctx.font = '14px monospace';
    ctx.fillText('UNIQUE PROFILE HASH:', 40, 130);
    ctx.fillStyle = '#38bdf8'; // sky-400
    ctx.font = 'bold 16px monospace';
    ctx.fillText(result.fingerprintHash, 40, 155);

    // Grid layout for Metrics
    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px sans-serif';
    ctx.fillText('TOTAL ENTROPY', 40, 200);
    ctx.fillText('ANONYMITY INDEX', 220, 200);
    ctx.fillText('TRACKING RISK', 400, 200);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(`${result.totalEntropy} bits`, 40, 235);
    ctx.fillText(`${result.anonymityScore}%`, 220, 235);

    // Risk badge color
    const riskColors: Record<AnalysisResult['riskLevel'], string> = {
      Low: '#10b981',      // emerald-500
      Medium: '#f59e0b',   // amber-500
      High: '#f97316',     // orange-500
      Critical: '#ef4444', // red-500
    };
    ctx.fillStyle = riskColors[result.riskLevel];
    ctx.fillText(result.riskLevel, 400, 235);

    // Details/Footer
    ctx.fillStyle = '#64748b'; // slate-500
    ctx.font = '10px monospace';
    ctx.fillText(`Generated on: ${new Date().toLocaleDateString()} | Local Platform Scan`, 40, 290);
    ctx.fillText('Verification powered by FingerprintLab Local Scanner Engine.', 40, 310);

    // Save/Download link
    const dataURL = canvas.toDataURL('image/png');
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataURL);
    downloadAnchor.setAttribute("download", `fingerprint_certificate_${result.fingerprintHash.slice(0, 8)}.png`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const filteredComponents = result
    ? result.components.filter((c) => {
        if (filter === 'all') return true;
        if (filter === 'high') return c.entropy >= 6.0;
        if (filter === 'medium') return c.entropy >= 3.0 && c.entropy < 6.0;
        if (filter === 'low') return c.entropy < 3.0;
        return true;
      })
    : [];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-indigo-500 selection:text-white antialiased">
      {/* Header */}
      <header className="border-b border-slate-900 bg-slate-950/80 backdrop-blur-md sticky top-0 z-50 transition-colors">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="text-indigo-400 font-bold text-2xl font-sans tracking-wider">⬡</span>
            <span className="font-semibold text-lg tracking-wide bg-gradient-to-r from-white via-slate-200 to-indigo-400 bg-clip-text text-transparent">
              FingerprintLab
            </span>
          </div>
          <nav className="flex items-center gap-6 text-sm font-medium text-slate-400">
            <a href="#results" className="hover:text-white transition-colors">Dashboard</a>
            <a href="#breakdown" className="hover:text-white transition-colors">Signals</a>
            <a
              href="https://github.com/yourusername/browser-fingerprint-analyzer"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-1.5 rounded-full border border-slate-800 bg-slate-900/50 hover:bg-slate-900 hover:border-slate-700 text-slate-300 transition-all text-xs"
            >
              GitHub
            </a>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-8 flex flex-col justify-center">
        {isScanning ? (
          /* SCANNING SCREEN */
          <div className="flex-1 flex flex-col items-center justify-center py-20">
            <div className="relative flex items-center justify-center w-36 h-36">
              {/* Spinning outer border */}
              <div className="absolute inset-0 rounded-full border-4 border-slate-900 border-t-indigo-500 animate-spin"></div>
              {/* Pulsing inner dot */}
              <div className="w-20 h-20 rounded-full bg-indigo-500/10 flex items-center justify-center animate-pulse">
                <span className="text-3xl text-indigo-400">⬡</span>
              </div>
            </div>
            
            <h2 className="mt-8 text-2xl font-bold font-sans text-white tracking-tight">
              Interrogating System...
            </h2>
            <p className="mt-2 text-slate-400 text-sm max-w-xs text-center">
              Analyzing core environment structures and browser probes.
            </p>

            {/* Stepper indicators */}
            <div className="mt-10 flex flex-wrap justify-center gap-6 max-w-lg">
              {scanSteps.map((step, idx) => {
                const isActive = scanStep === idx;
                const isCompleted = scanStep > idx;
                return (
                  <div key={idx} className="flex flex-col items-center min-w-[70px]">
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold transition-all duration-300 ${
                        isActive
                          ? 'bg-indigo-500 text-white ring-4 ring-indigo-500/20'
                          : isCompleted
                          ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                          : 'bg-slate-900 text-slate-600 border border-slate-800'
                      }`}
                    >
                      {isCompleted ? '✓' : idx + 1}
                    </div>
                    <span
                      className={`mt-2 text-xs font-semibold tracking-wide ${
                        isActive ? 'text-indigo-400' : 'text-slate-500'
                      }`}
                    >
                      {step.label}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="mt-8 h-4 text-xs font-mono text-indigo-400/80 animate-pulse text-center">
              {scanSteps[scanStep]?.desc}
            </div>
          </div>
        ) : (
          /* ANALYSIS RESULTS */
          result && (
            <div id="results" className="space-y-8 animate-fadeIn">
              {/* Hero Header */}
              <div className="space-y-2">
                <p className="text-indigo-400 font-semibold tracking-wider text-xs uppercase">
                  Privacy Analysis Completed
                </p>
                <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight leading-none">
                  How Unique is Your Browser?
                </h1>
                <p className="text-slate-400 text-sm sm:text-base max-w-2xl">
                  Without cookies or local storage, websites can calculate a signature. The details below summarize how uniquely identifiable your setup is.
                </p>
              </div>

              {/* Top Summary Card Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Metric 1: Entropy */}
                <div className="bg-slate-900/50 border border-slate-900 rounded-2xl p-6 flex flex-col justify-between">
                  <div>
                    <span className="text-slate-500 text-xs font-bold uppercase tracking-wider">
                      Accumulated Entropy
                    </span>
                    <h3 className="mt-2 text-4xl font-extrabold text-white">
                      {result.totalEntropy} <span className="text-lg font-normal text-slate-500">bits</span>
                    </h3>
                  </div>
                  <p className="mt-4 text-xs text-slate-400 leading-relaxed">
                    A higher score means more identifying characteristics. Real-world target models average ~33.0 bits.
                  </p>
                </div>

                {/* Metric 2: Anonymity Score */}
                <div className="bg-slate-900/50 border border-slate-900 rounded-2xl p-6 flex flex-col justify-between">
                  <div>
                    <span className="text-slate-500 text-xs font-bold uppercase tracking-wider">
                      Anonymity Index
                    </span>
                    <div className="mt-2 flex items-baseline gap-2">
                      <h3 className="text-4xl font-extrabold text-white">
                        {result.anonymityScore}%
                      </h3>
                      <span className="text-xs font-semibold text-indigo-400">Uniqueness</span>
                    </div>
                  </div>
                  {/* Visual gauge bar */}
                  <div className="mt-4 w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                    <div
                      className="bg-indigo-500 h-1.5 rounded-full transition-all duration-500"
                      style={{ width: `${result.anonymityScore}%` }}
                    ></div>
                  </div>
                  <p className="mt-3 text-xs text-slate-400 leading-relaxed">
                    Percentage of standard internet users whose fingerprint configuration differs from yours.
                  </p>
                </div>

                {/* Metric 3: Tracking Risk Level */}
                <div className="bg-slate-900/50 border border-slate-900 rounded-2xl p-6 flex flex-col justify-between">
                  <div>
                    <span className="text-slate-500 text-xs font-bold uppercase tracking-wider">
                      Tracking Susceptibility
                    </span>
                    <div className="mt-3">
                      <span
                        className={`px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-widest ${
                          result.riskLevel === 'Critical'
                            ? 'bg-red-500/10 text-red-400 border border-red-500/20'
                            : result.riskLevel === 'High'
                            ? 'bg-orange-500/10 text-orange-400 border border-orange-500/20'
                            : result.riskLevel === 'Medium'
                            ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                            : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        }`}
                      >
                        {result.riskLevel} Risk
                      </span>
                    </div>
                  </div>
                  <p className="mt-4 text-xs text-slate-400 leading-relaxed">
                    Risk metrics reflect how vulnerable your browser is to cross-site state-less tracking mechanisms.
                  </p>
                </div>
              </div>

              {/* Identity Token Box */}
              <div className="bg-slate-900/30 border border-slate-900/80 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <span className="text-[10px] font-mono tracking-widest text-slate-500 uppercase">
                    Your Browser Identity Token (128-bit)
                  </span>
                  <div className="flex items-center gap-3">
                    <code className="text-sm sm:text-base font-mono font-bold text-sky-400 break-all">
                      {result.fingerprintHash}
                    </code>
                  </div>
                </div>
                <button
                  onClick={handleCopyHash}
                  className="shrink-0 self-start sm:self-center px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 active:scale-95 text-slate-300 hover:text-white transition-all flex items-center gap-2"
                >
                  {copied ? '✓ Copied' : (
                    <>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                      </svg>
                      Copy Hash
                    </>
                  )}
                </button>
              </div>

              {/* Signals breakdown / Detail Table */}
              <div id="breakdown" className="bg-slate-900/40 border border-slate-900 rounded-2xl overflow-hidden">
                {/* Table controls */}
                <div className="px-6 py-5 border-b border-slate-900/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <h3 className="font-bold text-lg text-white">Collected Signals</h3>
                  
                  {/* Category filters */}
                  <div className="flex flex-wrap gap-1.5">
                    {(['all', 'high', 'medium', 'low'] as const).map((lvl) => (
                      <button
                        key={lvl}
                        onClick={() => setFilter(lvl)}
                        className={`px-3 py-1 rounded-full text-xs font-semibold capitalize transition-all ${
                          filter === lvl
                            ? 'bg-indigo-500 text-white shadow-md'
                            : 'bg-slate-900 text-slate-400 border border-slate-800 hover:border-slate-700 hover:text-slate-200'
                        }`}
                      >
                        {lvl === 'all' ? 'All Probes' : `${lvl} Entropy`}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Table elements */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm border-collapse">
                    <thead>
                      <tr className="bg-slate-950/45 text-slate-400 text-xs font-bold border-b border-slate-900">
                        <th className="py-4 px-6">Signal Component</th>
                        <th className="py-4 px-6">Raw Scan Value</th>
                        <th className="py-4 px-6 min-w-[120px]">Entropy Value</th>
                        <th className="py-4 px-6">Recommended Mitigation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-900">
                      {filteredComponents.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="py-8 text-center text-slate-500 font-mono text-xs">
                            No signal probes matching filter level
                          </td>
                        </tr>
                      ) : (
                        filteredComponents.map((comp) => {
                          // Determine entropy bar color
                          const isHigh = comp.entropy >= 6.0;
                          const isMedium = comp.entropy >= 3.0 && comp.entropy < 6.0;
                          const barColor = isHigh 
                            ? 'bg-red-500' 
                            : isMedium 
                            ? 'bg-amber-500' 
                            : 'bg-emerald-500';

                          return (
                            <tr key={comp.key} className="hover:bg-slate-900/10 transition-colors">
                              <td className="py-4 px-6 font-semibold text-slate-200 align-top">
                                {comp.label}
                              </td>
                              <td className="py-4 px-6 font-mono text-xs text-sky-400/90 align-top max-w-xs break-all">
                                {comp.value}
                              </td>
                              <td className="py-4 px-6 align-top">
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-white font-mono text-xs">
                                    {comp.entropy} <span className="text-[10px] text-slate-500 font-normal">bits</span>
                                  </span>
                                </div>
                                {/* Mini strength bar */}
                                <div className="mt-1.5 w-24 bg-slate-800 rounded-full h-1 overflow-hidden">
                                  <div
                                    className={`${barColor} h-1 rounded-full`}
                                    style={{ width: `${(comp.entropy / 12) * 100}%` }}
                                  ></div>
                                </div>
                                <span className="mt-1 block text-[10px] text-slate-500">
                                  Freq: {comp.globalFrequency}%
                                </span>
                              </td>
                              <td className="py-4 px-6 text-xs text-slate-400 leading-relaxed align-top max-w-xs">
                                {comp.mitigation}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Action Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-900">
                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={handleExportJSON}
                    className="px-4 py-2.5 text-xs font-bold rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 active:scale-95 text-slate-200 hover:text-white transition-all flex items-center gap-2"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                      <polyline points="7 10 12 15 17 10"></polyline>
                      <line x1="12" y1="15" x2="12" y2="3"></line>
                    </svg>
                    Export JSON
                  </button>
                  <button
                    onClick={handleSaveAsImage}
                    className="px-4 py-2.5 text-xs font-bold rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 active:scale-95 text-slate-200 hover:text-white transition-all flex items-center gap-2"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <rect x="3" y="3" width="18" height="18" rx="2"></rect>
                      <circle cx="8.5" cy="8.5" r="1.5"></circle>
                      <polyline points="21 15 16 10 5 21"></polyline>
                    </svg>
                    Save Identity Card (PNG)
                  </button>
                </div>

                <button
                  onClick={runAnalysis}
                  className="px-5 py-2.5 text-xs font-bold rounded-xl bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white transition-all flex items-center gap-2 shadow-lg shadow-indigo-500/20"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <polyline points="23 4 23 10 17 10"></polyline>
                    <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>
                  </svg>
                  Re-Analyze System
                </button>
              </div>
            </div>
          )
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-900 bg-slate-950 py-6 mt-16 text-xs text-slate-500 transition-colors">
        <div className="max-w-6xl mx-auto px-4 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-center md:text-left leading-relaxed">
            Local browser-fingerprinting scan. All calculations occur strictly client-side. Zero telemetry is broadcast or stored.
          </p>
          <a
            href="https://github.com/yourusername/browser-fingerprint-analyzer"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-slate-300 transition-colors"
          >
            Open Source
          </a>
        </div>
      </footer>
    </div>
  );
}
