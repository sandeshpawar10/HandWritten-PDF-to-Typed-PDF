import { useState } from 'react';
import PropTypes from 'prop-types';
import {
  AlertTriangle, CheckCircle2, FileText, FileType, FileCode2, ArrowRight, ChevronRight
} from 'lucide-react';
import { SegmentedControl } from './SegmentedControl';

export function LandingPage({ onSignIn, authError }) {
  const [previewMode, setPreviewMode] = useState('split');

  return (
    <div className="signin min-h-screen bg-white text-[#1D1D1F] flex flex-col relative overflow-x-hidden">
      {/* 48px Global Apple Frosted Nav */}
      <header className="apple-glass-bar sticky top-0 z-30 h-12 px-4 sm:px-8 flex items-center justify-between">
        <div className="max-w-6xl mx-auto w-full flex items-center justify-between">
          <a href="#overview" className="flex items-center gap-2 focus:outline-none">
            <img
              src="/brand/logo.jpg"
              alt="TypedDoc"
              className="w-6 h-6 rounded-md object-cover shadow-2xs"
            />
            <span className="font-semibold text-[15px] tracking-[-0.02em] text-[#1D1D1F]">
              TypedDoc
            </span>
          </a>

          <nav aria-label="Primary sections" className="hidden sm:flex items-center gap-7 text-[12px] font-medium text-[#1D1D1F]/80">
            <a href="#overview" className="hover:text-[#1D1D1F] transition-colors">Overview</a>
            <a href="#capabilities" className="hover:text-[#1D1D1F] transition-colors">Capabilities</a>
            <a href="#export" className="hover:text-[#1D1D1F] transition-colors">Export</a>
          </nav>

          <button
            type="button"
            onClick={onSignIn}
            className="px-3.5 py-1 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-[12px] font-medium transition-colors"
            style={{ minHeight: '30px', minWidth: '64px' }}
          >
            Sign in
          </button>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Stage */}
        <section id="overview" className="pt-14 sm:pt-20 pb-16 sm:pb-24 px-4 sm:px-8 bg-gradient-to-b from-white via-white to-[#F5F5F7]">
          <div className="max-w-5xl mx-auto text-center">
            <p className="text-[11px] sm:text-[12px] font-semibold tracking-[0.08em] uppercase text-[#6E6E73] mb-3">
              TypedDoc Studio
            </p>

            <h1 className="type-display text-4xl sm:text-6xl md:text-[64px] font-bold text-[#1D1D1F] mb-5">
              Notes on paper.
              <br />
              Ready for everything else.
            </h1>

            <p className="text-[17px] sm:text-[20px] text-[#6E6E73] max-w-xl mx-auto mb-8 leading-relaxed font-normal">
              Turn handwritten pages, equations, and tables into clean documents.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-4 mb-12 sm:mb-16">
              <button
                type="button"
                onClick={onSignIn}
                className="btn-primary shimmer px-6 py-3 rounded-full text-[15px] font-medium gap-2"
              >
                <span>Get Started with Google</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="#capabilities"
                className="inline-flex items-center gap-0.5 text-[15px] font-medium text-[#0071E3] hover:underline px-2 py-2"
              >
                <span>See how it works</span>
                <ChevronRight className="w-4 h-4" />
              </a>
            </div>

            {/* Interactive Mac Preview Window */}
            <div
              className="max-w-4xl mx-auto rounded-[24px] bg-white border border-black/[0.08] overflow-hidden text-left"
              style={{ boxShadow: '0 24px 64px -16px rgba(0,0,0,0.12), 0 4px 16px rgba(0,0,0,0.04)' }}
            >
              {/* Window Chrome */}
              <div className="px-3 sm:px-4 py-3 border-b border-black/[0.06] bg-[#FAFAFC] flex items-center justify-center sm:justify-between gap-3">
                <div className="hidden sm:flex items-center gap-1.5 shrink-0" aria-hidden="true">
                  <span className="w-3 h-3 rounded-full bg-[#FF5F57]" />
                  <span className="w-3 h-3 rounded-full bg-[#FEBC2E]" />
                  <span className="w-3 h-3 rounded-full bg-[#28C840]" />
                </div>

                <SegmentedControl
                  size="sm"
                  ariaLabel="Preview comparison mode"
                  value={previewMode}
                  onChange={setPreviewMode}
                  options={[
                    { value: 'split', label: 'Side-by-Side' },
                    { value: 'handwritten', label: 'Handwritten' },
                    { value: 'digital', label: 'Digital' }
                  ]}
                />

                <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-medium text-[#6E6E73]">
                  <img src="/brand/logo.jpg" alt="" className="w-4 h-4 rounded-sm object-cover" />
                  <span>TypedDoc</span>
                </div>
              </div>

              {/* Comparison Stage */}
              <div className="p-4 sm:p-8 bg-[#FAFAFC]">
                <div
                  key={previewMode}
                  className={
                    previewMode === 'split'
                      ? 'landing-fade grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-5 items-center'
                      : 'landing-fade max-w-lg mx-auto'
                  }
                >
                  {/* Handwritten Sheet */}
                  {previewMode !== 'digital' && (
                    <div className="space-y-2.5">
                      <p className="text-[10px] font-semibold tracking-[0.08em] uppercase text-[#6E6E73] text-center">
                        Handwritten
                      </p>
                      <div
                        className="rounded-xl border border-[#E5DEC9] bg-[#FDF9EE] p-5 shadow-sm text-[#2C3E55]"
                        style={{
                          backgroundImage: 'repeating-linear-gradient(transparent, transparent 27px, rgba(139, 157, 195, 0.22) 28px)',
                          fontFamily: 'Georgia, serif'
                        }}
                      >
                        <p className="italic font-semibold text-[16px] text-[#1D3557] border-b border-[#1D3557]/30 pb-1 mb-3">
                          Calculus II: Definite Integrals
                        </p>
                        <p className="italic text-[13px] mb-2">
                          Find the area under the curve f(x) = 3x² + 2x
                        </p>
                        <p className="italic text-[13.5px] mb-3 font-medium">
                          ∫₀² (3x² + 2x) dx = [x³ + x²]₀² = 8 + 4 = 12
                        </p>
                        <div className="inline-block border border-[#2C3E55]/40 rounded-md overflow-hidden text-[12px] bg-white/40">
                          <div className="grid grid-cols-3 divide-x divide-[#2C3E55]/30 border-b border-[#2C3E55]/30 font-semibold px-2 py-1 gap-3 text-center">
                            <span>x</span><span>f(x)</span><span>F(x)</span>
                          </div>
                          <div className="grid grid-cols-3 divide-x divide-[#2C3E55]/20 px-2 py-0.5 gap-3 text-center">
                            <span>0</span><span>0</span><span>0</span>
                          </div>
                          <div className="grid grid-cols-3 divide-x divide-[#2C3E55]/20 px-2 py-0.5 gap-3 text-center">
                            <span>1</span><span>5</span><span>2</span>
                          </div>
                          <div className="grid grid-cols-3 divide-x divide-[#2C3E55]/20 px-2 py-0.5 gap-3 text-center">
                            <span>2</span><span>12</span><span>12</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Transformation Connector */}
                  {previewMode === 'split' && (
                    <div className="flex flex-col items-center justify-center gap-1 py-1">
                      <svg width="44" height="28" viewBox="0 0 44 28" fill="none" aria-hidden="true">
                        <path
                          d="M 4 18 C 12 10, 24 10, 34 14 L 30 8 L 41 16 L 30 23 L 33 17 C 24 14, 14 14, 6 21 Z"
                          fill="#C4853C"
                        />
                      </svg>
                      <span className="text-[10px] font-medium text-[#6E6E73] text-center leading-tight">
                        Converted
                        <br />
                        in seconds
                      </span>
                    </div>
                  )}

                  {/* Digital Typed Sheet */}
                  {previewMode !== 'handwritten' && (
                    <div className="space-y-2.5">
                      <p className="text-[10px] font-semibold tracking-[0.08em] uppercase text-[#6E6E73] text-center">
                        Digital Document
                      </p>
                      <div className="rounded-xl border border-black/[0.08] bg-white p-5 shadow-sm text-[#1D1D1F]">
                        <h3 className="text-[16px] font-bold tracking-[-0.02em] mb-2">
                          Calculus II: Definite Integrals
                        </h3>
                        <p className="text-[13px] text-[#424245] mb-2">
                          Find the area under the curve <span className="font-serif italic">f(x) = 3x² + 2x</span>
                        </p>
                        <div className="my-2.5 py-2 px-3 rounded-lg bg-[#F5F5F7] text-center font-serif text-[13px] sm:text-[14px] overflow-x-auto">
                          ∫₀² (3x² + 2x) dx = [x³ + x²]₀² = 8 + 4 = 12
                        </div>
                        <div className="overflow-x-auto mt-3">
                        <table className="w-full text-[12px] border border-black/[0.08] rounded-lg overflow-hidden">
                          <thead className="bg-[#F5F5F7] text-[#1D1D1F] font-semibold">
                            <tr>
                              <th className="py-1 px-3 text-left border-b border-black/[0.06]">x</th>
                              <th className="py-1 px-3 text-left border-b border-black/[0.06]">f(x)</th>
                              <th className="py-1 px-3 text-left border-b border-black/[0.06]">F(x)</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-black/[0.06] text-[#424245] tabular-nums">
                            <tr><td className="py-1 px-3">0</td><td className="py-1 px-3">0</td><td className="py-1 px-3">0</td></tr>
                            <tr><td className="py-1 px-3">1</td><td className="py-1 px-3">5</td><td className="py-1 px-3">2</td></tr>
                            <tr><td className="py-1 px-3">2</td><td className="py-1 px-3">12</td><td className="py-1 px-3">12</td></tr>
                          </tbody>
                        </table>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Apple Bento Feature Grid */}
        <section id="capabilities" className="py-20 sm:py-28 px-4 sm:px-8 bg-white">
          <div className="max-w-5xl mx-auto">
            <h2 className="type-display text-3xl sm:text-5xl font-bold text-[#1D1D1F] text-center mb-12 sm:mb-16">
              Built for every page you write.
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              {/* Tile 1: Math & Equations */}
              <div className="md:col-span-7 apple-bento-card p-7 sm:p-8 flex flex-col justify-between gap-6">
                <div>
                  <h3 className="type-heading text-xl sm:text-2xl font-bold text-[#1D1D1F] mb-1.5">
                    LaTeX Math &amp; Equations
                  </h3>
                  <p className="text-[14px] text-[#6E6E73]">
                    Handwritten calculus, fractions, and symbols converted cleanly with balanced syntax verification.
                  </p>
                </div>
                <div className="rounded-2xl bg-white border border-black/[0.06] p-6 shadow-xs text-center space-y-3 font-serif text-[#1D1D1F]">
                  <div className="text-lg sm:text-xl">∫₀^∞ e^(−x²) dx = √π / 2</div>
                  <div className="text-base sm:text-lg text-[#424245]">∇ × E = −∂B / ∂t</div>
                </div>
              </div>

              {/* Tile 2: Structured Tables */}
              <div className="md:col-span-5 apple-bento-card p-7 sm:p-8 flex flex-col justify-between gap-6">
                <div>
                  <h3 className="type-heading text-xl sm:text-2xl font-bold text-[#1D1D1F] mb-1.5">
                    Structured Tables
                  </h3>
                  <p className="text-[14px] text-[#6E6E73]">
                    Intelligent multi-column table alignment.
                  </p>
                </div>
                <div className="rounded-2xl bg-white border border-black/[0.06] overflow-x-auto shadow-xs text-[12px]">
                  <table className="w-full text-left">
                    <thead className="bg-[#FAFAFC] text-[#1D1D1F] font-semibold border-b border-black/[0.06]">
                      <tr>
                        <th className="px-3.5 py-2.5">Document</th>
                        <th className="px-3.5 py-2.5">Type</th>
                        <th className="px-3.5 py-2.5 text-right">Match</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.05] text-[#424245] tabular-nums">
                      <tr><td className="px-3.5 py-2 font-medium text-[#1D1D1F]">Lab_04.pdf</td><td className="px-3.5 py-2">Research</td><td className="px-3.5 py-2 text-right">99.8%</td></tr>
                      <tr><td className="px-3.5 py-2 font-medium text-[#1D1D1F]">Notes_03.png</td><td className="px-3.5 py-2">Lecture</td><td className="px-3.5 py-2 text-right">99.4%</td></tr>
                      <tr><td className="px-3.5 py-2 font-medium text-[#1D1D1F]">Quiz_02.pdf</td><td className="px-3.5 py-2">Math</td><td className="px-3.5 py-2 text-right">100%</td></tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Tile 3: Batch OCR Queue */}
              <div className="md:col-span-5 apple-bento-card p-7 sm:p-8 flex flex-col justify-between gap-6">
                <div>
                  <h3 className="type-heading text-xl sm:text-2xl font-bold text-[#1D1D1F] mb-1.5">
                    Batch OCR Queue
                  </h3>
                  <p className="text-[14px] text-[#6E6E73]">
                    Process multi-page PDFs concurrently with live ETA.
                  </p>
                </div>
                <div className="rounded-2xl bg-white border border-black/[0.06] p-5 shadow-xs space-y-3">
                  <div className="h-2 w-full rounded-full bg-[#E5E5EA] overflow-hidden">
                    <div className="h-full w-full rounded-full bg-[#0071E3]" />
                  </div>
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-5 h-5 text-[#34C759] shrink-0" />
                    <div>
                      <p className="text-[13px] font-semibold text-[#1D1D1F] tabular-nums">12 / 12 pages complete</p>
                      <p className="text-[11px] text-[#6E6E73]">Clean Reflow verified</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Tile 4: Print-Grade Export */}
              <div id="export" className="md:col-span-7 apple-bento-card p-7 sm:p-8 flex flex-col justify-between gap-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="type-heading text-xl sm:text-2xl font-bold text-[#1D1D1F] mb-1.5">
                      Print-Grade Export
                    </h3>
                    <p className="text-[14px] text-[#6E6E73]">
                      Server-rendered A4 PDFs (Clean Reflow or 1:1 Faithful), editable Word documents, and Markdown.
                    </p>
                  </div>
                  <img
                    src="/brand/logo.jpg"
                    alt="TypedDoc Mark"
                    className="w-12 h-12 rounded-xl object-cover shadow-xs shrink-0 hidden sm:block"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2 sm:gap-3">
                  {[
                    { icon: FileText, label: 'Server PDF', color: 'text-[#FF3B30]' },
                    { icon: FileType, label: 'DOCX', color: 'text-[#0071E3]' },
                    { icon: FileCode2, label: 'Markdown', color: 'text-[#6E6E73]' }
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-2xl bg-white border border-black/[0.06] p-3 sm:p-4 shadow-xs flex flex-col items-center justify-center gap-1.5 sm:gap-2 text-center"
                    >
                      <item.icon className={`w-6 h-6 ${item.color}`} />
                      <span className="text-[12px] font-semibold text-[#1D1D1F]">{item.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Minimal Apple Footer */}
      <footer className="bg-[#F5F5F7] border-t border-black/[0.06] py-6 px-4 sm:px-8">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-[12px] text-[#6E6E73]">
          <div className="flex items-center gap-2">
            <img src="/brand/logo.jpg" alt="" className="w-4 h-4 rounded-xs object-cover" />
            <span>TypedDoc — Handwritten to Typed Document Studio</span>
          </div>
          <button
            type="button"
            onClick={onSignIn}
            className="text-[#0071E3] hover:underline font-medium"
          >
            Sign in with Google
          </button>
        </div>
      </footer>

      {authError && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 px-4 sm:px-5 py-3.5 rounded-2xl bg-white/95 backdrop-blur-xl border border-red-200 text-red-700 text-sm font-medium shadow-xl w-[calc(100%-2rem)] max-w-md flex items-center gap-3 z-50">
          <AlertTriangle className="w-5 h-5 shrink-0 text-[#FF3B30]" />
          <span>{authError}</span>
        </div>
      )}
    </div>
  );
}

LandingPage.propTypes = {
  onSignIn: PropTypes.func.isRequired,
  authError: PropTypes.string
};
