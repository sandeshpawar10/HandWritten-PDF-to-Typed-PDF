import { Panel, useDesktop } from './Panel';
import { SegmentedControl } from './SegmentedControl';
import { auth } from '../lib/firebase';
import { needsBrowserPdf } from '../lib/pdfText';
import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import PropTypes from 'prop-types';
import { Save, ArrowLeft, Loader2, Check, RotateCcw, BarChart3, Eye, Pencil, Download, FileText, FileType, FileDown, X, Columns, Printer, Info } from 'lucide-react';
import { updateDocument, saveVersion } from '../services/documents';
import { exportToDocx, exportServerPdf, exportToTxt, printCurrentView } from '../services/export';
import { MarkdownPreview } from './MarkdownPreview';
import { ConfirmDialog } from './ConfirmDialog';
import { toast } from './Toast';
import { AnimatedCounter, RailTOC, TaskList } from './rare';
import { cn } from '../lib/utils';

export function Editor({ doc, onBack, versions, onDirtyChange }) {
  const [content, setContent] = useState(doc.content);
  const [title, setTitle] = useState(doc.title);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [lastSaved, setLastSaved] = useState(null);
  const [isDirty, setIsDirty] = useState(false);
  const mainRef = useRef(null);
  const [canSplit, setCanSplit] = useState(false);
  useEffect(() => {
    const main = mainRef.current;
    const observer = new ResizeObserver(() => {
      setCanSplit(getComputedStyle(main.querySelector('[data-mode=split]')).display !== 'none');
    });
    observer.observe(main);
    // Safari resizes the visual viewport when the keyboard opens.
    const viewport = window.visualViewport;
    const resize = () => {
      const height = viewport?.scale === 1 ? viewport.height : window.innerHeight;
      main.parentElement.style.maxHeight = height + 'px';
    };
    resize();
    viewport?.addEventListener('resize', resize);
    return () => {
      observer.disconnect();
      viewport?.removeEventListener('resize', resize);
    };
  }, []);
  const desktop = useDesktop();
  useEffect(() => { if (desktop) setShowMobileMenu(false); }, [desktop]);
  const [mode, setMode] = useState('preview');
  const [isExporting, setIsExporting] = useState(null); // tracks which format is exporting
  const [showPrintPreview, setShowPrintPreview] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [showInspector, setShowInspector] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1280px)').matches : true
  );
  const [pdfPageMode, setPdfPageMode] = useState(() => {
    try {
      return localStorage.getItem('typeddoc_pdf_page_mode') || 'clean-reflow';
    } catch {
      return 'clean-reflow';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('typeddoc_pdf_page_mode', pdfPageMode);
    } catch {
      // ignore storage error
    }
  }, [pdfPageMode]);

  // Issue #10: Replace confirm() with proper modal
  const [restoreVersion, setRestoreVersion] = useState(null);
  const [manualTaskOverrides, setManualTaskOverrides] = useState({});

  const verificationTasks = useMemo(() => {
    const rawContent = content || '';
    const hasCustomTitle = Boolean(title && title.trim() && title !== 'Untitled Document');
    const hasHeadings = /^#{1,6}\s+/m.test(rawContent);
    const hasMath = rawContent.includes('$$') || /\\\([^\\]+\\\)/.test(rawContent);
    const hasUnclosedMath = (rawContent.match(/\$\$/g) || []).length % 2 !== 0;
    const mathValid = hasMath ? !hasUnclosedMath : true;
    const hasTables = rawContent.includes('|---') || rawContent.includes('| ---');
    const hasContent = rawContent.trim().length > 10;

    return [
      {
        id: 'title',
        label: 'Document title customized',
        completed: manualTaskOverrides.title !== undefined ? manualTaskOverrides.title : hasCustomTitle,
        detail: hasCustomTitle ? `"${title}"` : 'Set a descriptive title'
      },
      {
        id: 'headings',
        label: 'Section hierarchy & headings',
        completed: manualTaskOverrides.headings !== undefined ? manualTaskOverrides.headings : hasHeadings,
        detail: hasHeadings ? 'Academic headings detected' : 'Use # or ## headings'
      },
      {
        id: 'math',
        label: 'KaTeX math syntax verified',
        completed: manualTaskOverrides.math !== undefined ? manualTaskOverrides.math : mathValid,
        detail: hasUnclosedMath ? 'Unclosed $$ delimiter' : 'Delimiters balanced'
      },
      {
        id: 'tables',
        label: 'Tables & columnar alignment',
        completed: manualTaskOverrides.tables !== undefined ? manualTaskOverrides.tables : true,
        detail: hasTables ? 'Tables formatted' : 'Standard flow'
      },
      {
        id: 'export_ready',
        label: 'Ready for PDF reflow export',
        completed: manualTaskOverrides.export_ready !== undefined ? manualTaskOverrides.export_ready : (hasContent && mathValid),
        detail: hasContent ? 'Layout verified' : 'Requires content'
      }
    ];
  }, [content, title, manualTaskOverrides]);

  const handleToggleTask = (taskId) => {
    setManualTaskOverrides(prev => {
      const current = verificationTasks.find(t => t.id === taskId)?.completed;
      return {
        ...prev,
        [taskId]: !current
      };
    });
  };

  useEffect(() => {
    onDirtyChange?.(isDirty);
    return () => onDirtyChange?.(false);
  }, [isDirty, onDirtyChange]);

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const revision = useRef(0);
  const saveTimeoutRef = useRef(null);
  const latestContentRef = useRef(content);
  const latestTitleRef = useRef(title);
  const isDirtyRef = useRef(isDirty);
  const docRef = useRef(doc);

  useEffect(() => {
    latestContentRef.current = content;
    latestTitleRef.current = title;
    isDirtyRef.current = isDirty;
    docRef.current = doc;
  }, [content, title, isDirty, doc]);

  useEffect(() => {
    return () => {
      // Save on unmount if there are pending changes
      if (saveTimeoutRef.current || isDirtyRef.current) {
        if (saveTimeoutRef.current) {
          clearTimeout(saveTimeoutRef.current);
          saveTimeoutRef.current = null;
        }
        if (isDirtyRef.current && docRef.current?.id && auth.currentUser?.uid === docRef.current.userId) {
          updateDocument(docRef.current.id, {
            content: latestContentRef.current,
            title: latestTitleRef.current,
          }).catch(err => console.error('Unmount save error:', err));
          saveVersion(
            docRef.current.id,
            docRef.current.userId,
            latestContentRef.current,
            'Auto-save on unmount'
          ).catch(err => console.error('Unmount saveVersion error:', err));
        }
      }
    };
  }, []);

  useEffect(() => {
    setContent(doc.content);
    setTitle(doc.title);
    setIsDirty(false);
  }, [doc]);

  // Memoized stats — only recalculates when content changes, not on every render
  const stats = useMemo(() => {
    const safeContent = content || '';
    const trimmed = safeContent.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    return {
      words,
      chars: safeContent.length,
      readTime: Math.max(1, Math.ceil(words / 200)),
      pages: (safeContent.match(/^--- Page \d+ ---$/m) || []).length + 1,
    };
  }, [content]);

  const handleSave = useCallback(async () => {
    if (isSaving) return;

    // Cancel auto-save if manual save is triggered
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
    }

    const savingRevision = revision.current;
    setIsSaving(true);
    setSaveError(null);
    setSaveSuccess(false);

    try {
      await updateDocument(doc.id, { content, title });
      await saveVersion(doc.id, doc.userId, content, 'Manual save');
      setLastSaved(new Date());
      if (revision.current !== savingRevision) return;
      setIsDirty(false);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (error) {
      setSaveError(error?.message || 'Save failed.');
      console.error('Save error:', error);
    } finally {
      setIsSaving(false);
    }
  }, [content, title, doc.id, doc.userId, isSaving]);

  // Keyboard shortcut Ctrl+S / Cmd+S for explicit save
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSave();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleSave]);

  // Auto-save: debounced 5s after last edit (draft only, no Firestore version spam)
  useEffect(() => {
    if (!isDirty || isSaving) return;

    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    const savingRevision = revision.current;
    saveTimeoutRef.current = setTimeout(async () => {
      if (!isSaving && isDirty) {
        setIsSaving(true);
        setSaveError(null);

        try {
          await updateDocument(doc.id, { content, title });
          setLastSaved(new Date());
          if (revision.current === savingRevision) setIsDirty(false);
        } catch (error) {
          setSaveError(error?.message || 'Auto-save failed.');
          console.error('Auto-save error:', error);
        } finally {
          setIsSaving(false);
        }
      }
    }, 5000);

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [content, title, isDirty, isSaving, doc.id]);

  const handleExport = async (format) => {
    if (format === 'pdf' && needsBrowserPdf(title + content)) {
      toast.info('Choose Save as PDF in the print dialog to preserve all characters.');
      format = 'print';
    }
    setIsExporting(format);
    setShowMobileMenu(false);
    try {
      if (format === 'docx') {
        await exportToDocx(title, content);
        toast.success('DOCX document downloaded');
      } else if (format === 'pdf') {
        // Authoritative server-rendered PDF (with automatic resilient fallback)
        const res = await exportServerPdf(title, content, { pageMode: pdfPageMode });
        if (res?.clientFallback) {
          toast.info('Server unavailable; exported via local PDF engine');
        } else {
          toast.success('Server-formatted PDF downloaded');
        }
      } else if (format === 'print') {
        // Explicit browser print action
        setShowPrintPreview(true);
        setMode('preview');
        await new Promise(r => setTimeout(r, 600));
        if (!mounted.current) return;
        await printCurrentView(title, content, { pageMode: pdfPageMode });
      } else {
        await exportToTxt(title, content);
        toast.success('Text document downloaded');
      }
    } catch (exportErr) {
      console.error(`Export ${format} error:`, exportErr);
      toast.error(exportErr?.message || `Failed to export ${format.toUpperCase()}`);
    } finally {
      setTimeout(() => {
        setIsExporting(null);
        if (format === 'print') {
          const cleanupPrint = () => {
            setShowPrintPreview(false);
            window.removeEventListener('afterprint', cleanupPrint);
          };
          window.addEventListener('afterprint', cleanupPrint, { once: true });
          setTimeout(cleanupPrint, 10000);
        } else {
          setShowPrintPreview(false);
        }
      }, 1000);
    }
  };
  const sidebarContent = (
    <div className="space-y-4">
      <div className="rounded-2xl bg-[#F5F5F7]/80 border border-black/[0.05] p-4">
        <h4 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6E6E73] flex items-center gap-1.5 mb-3">
          <Download className="w-3.5 h-3.5 text-[#0071E3]" /> Export
        </h4>
        <div className="space-y-2.5">
          <button
            onClick={() => handleExport('docx')}
            disabled={!!isExporting}
            className={cn(
              "w-full py-2.5 px-3 text-[13px] font-medium rounded-xl bg-white border border-black/[0.08] text-[#1D1D1F] hover:bg-[#FAFAFC] shadow-2xs transition-colors flex items-center justify-center gap-2",
              isExporting && "opacity-60 cursor-wait"
            )}
          >
            {isExporting === 'docx' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileType className="w-4 h-4 text-[#0071E3]" />}
            {isExporting === 'docx' ? 'Generating…' : 'Export DOCX'}
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => handleExport('pdf')}
              disabled={!!isExporting}
              className={cn(
                "bg-white border border-black/[0.08] text-[#1D1D1F] hover:bg-[#FAFAFC] rounded-xl text-[12.5px] font-medium transition-colors flex items-center justify-center py-2 gap-1.5 shadow-2xs",
                isExporting && "opacity-60 cursor-wait"
              )}
              title="Download authentic server-rendered PDF"
            >
              {isExporting === 'pdf' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileDown className="w-3.5 h-3.5 text-[#FF3B30]" />}
              {isExporting === 'pdf' ? '…' : needsBrowserPdf(title + content) ? 'Save PDF' : 'Server PDF'}
            </button>
            <button
              onClick={() => handleExport('txt')}
              disabled={!!isExporting}
              className={cn(
                "bg-white border border-black/[0.08] text-[#1D1D1F] hover:bg-[#FAFAFC] rounded-xl text-[12.5px] font-medium transition-colors flex items-center justify-center py-2 gap-1.5 shadow-2xs",
                isExporting && "opacity-60 cursor-wait"
              )}
            >
              {isExporting === 'txt' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileText className="w-3.5 h-3.5 text-[#6E6E73]" />}
              {isExporting === 'txt' ? '…' : 'TXT'}
            </button>
          </div>

          {/* Explicit Browser Print Action */}
          <button
            onClick={() => handleExport('print')}
            disabled={!!isExporting}
            className={cn(
              "w-full py-2 px-3 rounded-xl border border-black/[0.06] bg-white/70 hover:bg-white text-[#424245] text-[12px] font-medium transition-colors flex items-center justify-center gap-1.5",
              isExporting && "opacity-60 cursor-wait"
            )}
            title="Open browser print dialog for current view"
          >
            {isExporting === 'print' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Printer className="w-3.5 h-3.5 text-[#6E6E73]" />}
            <span>Print View</span>
          </button>

          {/* PDF Page Mode Selector */}
          <div className="pt-2 border-t border-black/[0.06] flex items-center justify-between text-[11px]">
            <span className="text-[#6E6E73] font-medium">PDF Mode</span>
            <SegmentedControl
              size="sm"
              ariaLabel="PDF layout mode"
              value={pdfPageMode}
              onChange={setPdfPageMode}
              options={[
                {
                  value: 'clean-reflow',
                  label: 'Reflow',
                  title: 'Clean Reflow: Academic compact typography with soft page dividers'
                },
                {
                  value: 'faithful',
                  label: '1:1',
                  title: 'Faithful: 1:1 Page budget matching source document'
                }
              ]}
            />
          </div>
        </div>
      </div>

      {/* Rare UI Rail TOC Outline */}
      {content && (
        <div>
          <RailTOC content={content} />
        </div>
      )}

      <div className="rounded-2xl bg-[#F5F5F7]/80 border border-black/[0.05] p-4">
        <h4 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6E6E73] flex items-center gap-1.5 mb-3">
          <BarChart3 className="w-3.5 h-3.5 text-[#0071E3]" /> Document Stats
        </h4>
        <div className="space-y-2.5 text-[13px]">
          <div className="flex justify-between items-center">
            <span className="text-[#6E6E73]">Words</span>
            <AnimatedCounter value={stats.words} className="text-[#1D1D1F]" />
          </div>
          <div className="flex justify-between items-center">
            <span className="text-[#6E6E73]">Chars</span>
            <AnimatedCounter value={stats.chars} className="text-[#1D1D1F]" />
          </div>
          <div className="flex justify-between items-center">
            <span className="text-[#6E6E73]">Read</span>
            <span className="font-semibold text-[#1D1D1F] tabular-nums">{stats.readTime}m</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-[#6E6E73]">Pages</span>
            <AnimatedCounter value={stats.pages} className="text-[#1D1D1F]" />
          </div>
        </div>
      </div>

      {/* Rare UI TaskList - Preflight Verification */}
      <div>
        <TaskList
          tasks={verificationTasks}
          onToggleTask={handleToggleTask}
          title="Preflight Verification"
        />
      </div>

      <div className="rounded-2xl bg-[#F5F5F7]/80 border border-black/[0.05] p-4">
        <h4 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6E6E73] flex items-center gap-1.5 mb-3">
          <RotateCcw className="w-3.5 h-3.5 text-[#0071E3]" /> History
        </h4>
        {versions.length === 0 ? (
          <p className="text-[12px] text-[#86868B]">No snapshots yet.</p>
        ) : (
          <div className="space-y-1.5">
            {versions.slice(0, 5).map(v => (
              <button
                key={v.id}
                onClick={() => setRestoreVersion(v)}
                className="w-full group px-3 py-2 rounded-xl bg-white border border-black/[0.06] hover:border-[#0071E3]/30 transition-colors text-left"
              >
                <p className="text-[12.5px] font-semibold text-[#1D1D1F] truncate group-hover:text-[#0071E3] transition-colors">
                  {v.note || 'Auto Snapshot'}
                </p>
                <p className="text-[11px] text-[#86868B] tabular-nums">
                  {v.createdAt?.toDate?.()?.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}
                </p>
              </button>
            ))}
          </div>
        )}
      </div>

      {saveError && (
        <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
          {saveError}
        </div>
      )}
    </div>
  );
  return (
    <div className="editor flex h-full bg-[#F5F5F7] overflow-hidden relative">
      <div ref={mainRef} className="editor-main flex-1 flex flex-col min-w-0 relative z-10">
        {/* Frosted Apple Toolbar */}
        <header className="h-auto min-h-[54px] py-2.5 px-3 sm:px-5 flex flex-col sm:flex-row items-start sm:items-center justify-between shrink-0 gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0 w-full sm:w-auto">
            <button onClick={onBack} className="lg:hidden shrink-0 p-2 rounded-lg bg-[#F5F5F7] hover:bg-[#E5E5EA] transition-colors flex items-center justify-center text-[#0071E3]" title="Back to notes" aria-label="Back to notes">
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="flex flex-col min-w-0 flex-1">
              <input aria-label="Document title" type="text" value={title} onChange={e => { setTitle(e.target.value); revision.current++; setIsDirty(true); }}
                className="text-[15px] font-semibold text-[#1D1D1F] bg-transparent border-none focus:ring-0 p-0 truncate focus:outline-none tracking-[-0.015em] w-full max-w-[180px] xs:max-w-[240px] sm:max-w-none" placeholder="Untitled Document" />
              <div className="flex items-center gap-2">
                <AnimatedBadge isDirty={isDirty} saveSuccess={saveSuccess} />
                {lastSaved && !isDirty && (
                  <span className="text-[10.5px] text-[#86868B] font-medium truncate tabular-nums">
                    Saved {lastSaved.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                )}
              </div>
            </div>

            {/* Mobile Inspector button */}
            <button
              type="button"
              aria-label="Export and inspector"
              aria-haspopup="dialog"
              onClick={() => setShowMobileMenu(true)}
              className="lg:hidden shrink-0 p-2 rounded-lg bg-[#F5F5F7] hover:bg-[#E5E5EA] transition-colors text-[#1D1D1F] flex items-center justify-center"
            >
              <Info className="w-4 h-4 text-[#0071E3]" />
            </button>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto pb-0.5 sm:pb-0 no-scrollbar">
            {/* Mode Switcher */}
            <SegmentedControl
              size="sm"
              ariaLabel="Editor view mode"
              value={mode}
              onChange={setMode}
              options={[
                { value: 'preview', label: 'Preview', icon: Eye, dataMode: 'preview' },
                { value: 'edit', label: 'Edit', icon: Pencil, dataMode: 'edit', ariaPressed: mode === 'edit' || (mode === 'split' && !canSplit) },
                { value: 'split', label: 'Split', icon: Columns, dataMode: 'split', hiddenClass: 'hidden md:inline-flex' }
              ]}
            />

            <button
              aria-label="Save"
              onClick={handleSave}
              disabled={isSaving || !isDirty}
              className={cn(
                "shrink-0 rounded-full font-medium text-[12.5px] transition-colors flex items-center justify-center py-1.5 px-4 h-[32px]",
                !isDirty
                  ? "opacity-45 cursor-not-allowed bg-[#E5E5EA] text-[#6E6E73]"
                  : "bg-[#0071E3] text-white hover:bg-[#0077ED] shadow-2xs"
              )}
            >
              {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin sm:mr-1.5" /> : saveSuccess ? <Check className="w-3.5 h-3.5 sm:mr-1.5" /> : <Save className="w-3.5 h-3.5 sm:mr-1.5" />}
              <span className="save-label">{isSaving ? 'Saving' : 'Save'}</span>
            </button>

            {/* Desktop Inspector Toggle (i) */}
            <button
              type="button"
              onClick={() => setShowInspector((prev) => !prev)}
              aria-label="Toggle document inspector"
              aria-pressed={showInspector}
              title={showInspector ? 'Hide Inspector' : 'Show Inspector'}
              className={cn(
                "hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-full border transition-colors shrink-0",
                showInspector
                  ? "bg-[#0071E3]/10 border-[#0071E3]/25 text-[#0071E3]"
                  : "bg-white border-black/[0.08] text-[#6E6E73] hover:text-[#1D1D1F] hover:bg-[#F5F5F7]"
              )}
            >
              <Info className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Paper Canvas */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-3 sm:p-6 flex justify-center items-start">
          <div
            className={cn("w-full min-h-full rounded-2xl relative overflow-hidden group bg-white border border-black/[0.06]",
              mode === 'split' ? "max-w-[1400px]" : "max-w-[800px]"
            )}
            style={{ boxShadow: '0 1px 2px rgba(0,0,0,0.04), 0 8px 28px -6px rgba(0,0,0,0.06)' }}>
            
            <div className="document-panes" data-view={mode}>
              <div className="source-pane">
                <textarea aria-label="Markdown source" value={content}
                  onChange={e => { setContent(e.target.value); revision.current++; setIsDirty(true); setSaveSuccess(false); }}
                  className="w-full resize-none border-none text-[#1D1D1F] leading-relaxed text-[16px] sm:text-[15px] bg-transparent font-mono focus:outline-none"
                  placeholder="Type or paste markdown..." spellCheck={false} />
              </div>
              {mode !== 'edit' && (
                <div className="reading-pane">
                  <h1 className="font-display font-bold text-[#1D1D1F] type-heading mb-6 pb-4 border-b border-black/[0.08]">{title}</h1>
                  {content?.trim() ? <MarkdownPreview content={content} /> : <p className="text-[#6E6E73]">Your document will appear here</p>}
                </div>
              )}
            </div>

            {/* Lazy Print-Only Container — only rendered when exporting PDF */}
            {showPrintPreview && (
              <div id="pdf-export-content" className="hidden print:block absolute inset-0 bg-white p-[20mm] z-[-1] pointer-events-none opacity-0 print:opacity-100 print:z-[9999] print:relative print:p-0">
                <div className="mb-12 pb-8 border-b border-[#1D1D1F]">
                  <h1 className="text-4xl font-bold text-[#1D1D1F] leading-tight">{title}</h1>
                </div>
                <MarkdownPreview content={content} />
              </div>
            )}
          </div>
        </div>
      </div>

      {desktop ? (
        showInspector && (
          <aside aria-label="Document inspector" className="editor-options overflow-y-auto shrink-0 p-3.5 bg-white border-l border-black/[0.08]">
            {sidebarContent}
          </aside>
        )
      ) : (
        <Panel position="bottom" label="Document inspector" open={showMobileMenu} onClose={() => setShowMobileMenu(false)}>
          <div className="w-9 h-1 rounded-full bg-black/15 mx-auto mb-3 sm:hidden" aria-hidden="true" />
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-[16px] text-[#1D1D1F]">Document Inspector</h3>
            <button aria-label="Close options" onClick={() => setShowMobileMenu(false)} className="p-1.5 rounded-full hover:bg-[#F5F5F7] text-[#6E6E73]">
              <X className="w-4 h-4" />
            </button>
          </div>
          {sidebarContent}
        </Panel>
      )}

      {/* Issue #10: Replace confirm() with professional modal */}
      <ConfirmDialog
        isOpen={restoreVersion !== null}
        onClose={() => setRestoreVersion(null)}
        onConfirm={() => {
          setContent(restoreVersion.content);
          revision.current++; setIsDirty(true);
          setShowMobileMenu(false);
          setRestoreVersion(null);
        }}
        title="Restore Snapshot?"
        message={`This will replace your current content with "${restoreVersion?.note || 'Auto Snapshot'}". Any unsaved changes will be lost.`}
        confirmText="Restore"
        cancelText="Cancel"
        variant="default"
      />
    </div>
  );
}

function AnimatedBadge({ isDirty, saveSuccess }) {
  if (!isDirty && !saveSuccess) return null;
  return (
    <div
      className={cn("inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10.5px] font-medium",
        isDirty ? "bg-amber-50 text-amber-700 border border-amber-200" : "bg-[#34C759]/10 text-[#248A3D] border border-[#34C759]/25")}>
      <div className={cn("w-1.5 h-1.5 rounded-full", isDirty ? "bg-amber-500 animate-pulse" : "bg-[#34C759]")} />
      {isDirty ? 'Unsaved' : 'Saved'}
    </div>
  );
}

Editor.propTypes = {
  doc: PropTypes.shape({
    id: PropTypes.string,
    userId: PropTypes.string,
    title: PropTypes.string,
    content: PropTypes.string
  }),
  onBack: PropTypes.func,
  versions: PropTypes.array,
  onDirtyChange: PropTypes.func
};

AnimatedBadge.propTypes = {
  isDirty: PropTypes.bool,
  saveSuccess: PropTypes.bool
};
