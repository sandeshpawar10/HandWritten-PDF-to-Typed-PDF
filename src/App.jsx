import { Panel, useDesktop } from './components/Panel';
import { resetExports } from './services/export';
import { UploadQueue } from './services/uploadQueue';
import React, { useState, useCallback, useEffect, useLayoutEffect, useMemo, lazy, Suspense } from 'react';
import { useAuthState } from 'react-firebase-hooks/auth';
import {
  Plus, LogOut, Search, Files, User,
  AlertTriangle, X, Menu, Table2,
  FolderOpen, HelpCircle, FileText
} from 'lucide-react';
import { auth, signInWithGoogle, logOut } from './lib/firebase';
import { subscribeToDocuments, createDocument, subscribeToVersions } from './services/documents';
import { convertWithFallback } from './services/chunkedOcr';
import { FileUpload } from './components/FileUpload';
import { DocumentList } from './components/DocumentList';
import { Editor } from './components/Editor';
import { LandingPage } from './components/LandingPage';
import { OfflineBanner } from './components/OfflineBanner';
import { ToastContainer, toast } from './components/Toast';
import { NotificationBell, FAQDrawer, AnimatedCounter } from './components/rare';
import { addNotification, setNotificationUserId } from './lib/notifications';

// Lazy-load FormattedDocumentViewer to keep initial bundle size lean
const FormattedDocumentViewer = lazy(() => import('./components/FormattedDocumentViewer'));

import { cn } from './lib/utils';
import { TypedDocOpeningAnimation, OPENING_SEEN_KEY } from './components/brand/TypedDocOpeningAnimation';

// Issue #18: Extract magic numbers to named constants
const SEARCH_DEBOUNCE_MS = 300;
const SEARCH_MIN_LENGTH = 3; // Minimum search query length for content search

export default function App() {
  useLayoutEffect(() => {
    const keyboard = () => { document.documentElement.dataset.input = 'keyboard'; };
    const pointer = () => { document.documentElement.dataset.input = 'pointer'; };
    document.addEventListener('keydown', keyboard, true);
    document.addEventListener('pointerdown', pointer, true);
    return () => {
      document.removeEventListener('keydown', keyboard, true);
      document.removeEventListener('pointerdown', pointer, true);
    };
  }, []);
  const [user, loading, authErrorFromHook] = useAuthState(auth);
  return <Workspace key={user ? 'user:' + user.uid : 'signed-out'} user={user} loading={loading} authErrorFromHook={authErrorFromHook} />;
}

function Workspace({ user, loading, authErrorFromHook }) {
  const [showOpening, setShowOpening] = useState(() => {
    try {
      return !sessionStorage.getItem(OPENING_SEEN_KEY);
    } catch {
      return false;
    }
  });
  const [documents, setDocuments] = useState([]);
  const [docsLoading, setDocsLoading] = useState(true);
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [versions, setVersions] = useState([]);
  const [dirtyEditor, setDirtyEditor] = useState(false);
  const [jobs, setJobs] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [view, setView] = useState('list');
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'tables'
  const [globalError, setGlobalError] = useState(null);
  const desktop = useDesktop();
  const [mobileSidebar, setMobileSidebar] = useState(false);
  const [authError, setAuthError] = useState(null);
  const [formattedDocument, setFormattedDocument] = useState(null);
  const closePreview = useCallback(() => setFormattedDocument(null), []);
  const [showFaq, setShowFaq] = useState(false);

  useEffect(() => { if (desktop) setMobileSidebar(false); }, [desktop]);

  const displayedAuthError = authError || authErrorFromHook?.message;

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const code = err?.code || '';
      if (code === 'auth/unauthorized-domain') {
        setAuthError(`Domain not authorized. Please add ${window.location.hostname} to Firebase console.`);
      } else if (code === 'auth/popup-closed-by-user') {
        // ignore
      } else {
        setAuthError(err?.message || 'Sign-in failed.');
      }
    }
  };

  useLayoutEffect(() => { setNotificationUserId(user?.uid || null); }, [user]);

  useEffect(() => {
    if (user) {
      setDocsLoading(true);
      const unsubscribe = subscribeToDocuments(
        user.uid,
        (docs) => {
          setDocuments(docs);
          setDocsLoading(false);
        },
        (err) => {
          console.error('Failed to load documents:', err);
          setDocsLoading(false);
        }
      );
      return unsubscribe;
    } else {
      setDocuments([]);
      setDocsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (selectedDoc && user) {
      const unsubscribe = subscribeToVersions(selectedDoc.id, user.uid, setVersions);
      return unsubscribe;
    }
  }, [selectedDoc, user]);

  const uid = user?.uid;
  const queue = useMemo(() => new UploadQueue((file, progress, signal) => {
    if (auth.currentUser?.uid !== uid) throw new Error('Account changed.');
    return convertWithFallback(file, progress, signal);
  }, job => {
    if (auth.currentUser?.uid !== uid) throw new Error('Account changed.');
    const title = job.file.name.replace(/\.[^/.]+$/, '');
    return createDocument(uid, title, job.content, job.file.name, job.id);
  }, setJobs, job => {
    if (auth.currentUser?.uid !== uid) return;
    addNotification({
      title: job.error ? 'Processing failed' : 'Document saved',
      message: job.error ? job.file.name + ' — ' + job.error : job.file.name,
      type: job.error ? 'error' : 'success',
      docId: job.id
    });
  }), [uid]);

  useLayoutEffect(() => () => {
    queue.dispose();
    resetExports();
    toast.clear();
  }, [queue]);

  const unsaved = dirtyEditor || jobs.some(job =>
    job.status !== 'completed' && (job.status !== 'failed' || job.content)
  );
  useEffect(() => {
    if (!unsaved) return;
    const warn = event => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsaved]);

  const handleSignOut = () => {
    if (unsaved && !window.confirm('Unsaved edits or unfinished uploads may be lost. Sign out anyway?')) return;
    logOut().catch(error => toast.error(error.message));
  };

  const handleFilesAdded = useCallback(files => {
    setGlobalError(null);
    setView('upload');
    setMobileSidebar(false);
    queue.add(files);
  }, [queue]);
  const removeJob = useCallback(id => queue.remove(id), [queue]);
  const retryJob = useCallback(id => queue.retry(id), [queue]);
  const previewJob = useCallback(job => setFormattedDocument({
    pdf: job.formattedPdf, docx: job.formattedDocx,
    filename: job.file.name, content: job.content
  }), []);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const tableDocCount = useMemo(
    () => documents.filter(doc => /\|[-:| ]+\|/m.test(doc.content || '')).length,
    [documents]
  );

  // Memoized filtered documents to prevent unnecessary re-renders
  const filteredDocuments = useMemo(() => {
    const base = filterMode === 'tables'
      ? documents.filter(doc => /\|[-:| ]+\|/m.test(doc.content || ''))
      : documents;

    if (!debouncedSearch) return base;

    const query = debouncedSearch.toLowerCase();
    return base.filter(doc => {
      // Always search titles
      if ((doc.title || '').toLowerCase().includes(query)) return true;

      // Only search content for longer queries (expensive operation)
      if (query.length > SEARCH_MIN_LENGTH) {
        return (doc.content || '').toLowerCase().includes(query);
      }

      return false;
    });
  }, [documents, filterMode, debouncedSearch]);

  if (showOpening) {
    return <TypedDocOpeningAnimation onComplete={() => setShowOpening(false)} />;
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F5F7] relative overflow-hidden select-none">
        <div className="absolute inset-0 bg-gradient-to-b from-white to-[#F5F5F7] pointer-events-none" />
        <div className="flex flex-col items-center gap-5 relative z-10 p-6 max-w-sm w-full text-center">
          {/* Workspace logo */}
          <div className="relative flex items-center justify-center mb-1">
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-[26px] bg-white border border-black/[0.08] shadow-lg flex items-center justify-center p-2 overflow-hidden">
              <img
                src="/brand/logo.jpg"
                alt="TypedDoc Logo"
                className="w-full h-full object-cover rounded-[18px]"
              />
            </div>
          </div>

          <div className="space-y-1">
            <span className="font-sans font-semibold text-2xl tracking-[-0.025em] text-[#1D1D1F]">
              TypedDoc
            </span>
            <p className="text-[#6E6E73] text-xs font-medium tracking-wide">
              Loading workspace…
            </p>
          </div>

          {/* Downside Slider */}
          <div className="w-52 h-1 bg-black/[0.08] rounded-full overflow-hidden relative mt-2">
            <div className="loading-indicator absolute top-0 bottom-0 rounded-full bg-[#0071E3]"/>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LandingPage onSignIn={handleSignIn} authError={displayedAuthError} />;
  }

  // Authenticated 3-Pane Master-Detail Layout (Option A: Pure Apple System Light)
  const navButton = ({ active, onClick, icon: Icon, label, badge }) => (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-[13.5px] font-medium transition-[background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group",
        active
          ? "bg-black/[0.06] text-[#1D1D1F] font-semibold"
          : "text-[#424245] hover:text-[#1D1D1F] hover:bg-black/[0.04]"
      )}
    >
      <Icon className={cn("w-4 h-4 shrink-0 transition-colors", active ? "text-[#0071E3]" : "text-[#6E6E73] group-hover:text-[#1D1D1F]")} />
      <span className="tracking-[-0.01em] truncate">{label}</span>
      {badge !== null && badge !== undefined && badge !== 0 && (
        <span className="ml-auto text-[11px] font-semibold tabular-nums px-1.5 py-0.5 rounded-full bg-black/[0.06] text-[#6E6E73]">{badge}</span>
      )}
    </button>
  );

  const sidebarContent = (
    <div className="flex flex-col min-h-full">
      <div className="relative h-14 px-4 flex items-center gap-2.5 border-b border-black/[0.06]">
        <div className="w-7 h-7 rounded-[9px] bg-white border border-black/[0.08] flex items-center justify-center shadow-2xs overflow-hidden p-0.5">
          <img src="/brand/logo.jpg" alt="TypedDoc Logo" className="w-full h-full object-cover rounded-[6px]" />
        </div>
        <span className="font-sans font-semibold text-[16px] tracking-[-0.02em] text-[#1D1D1F]">
          TypedDoc
        </span>
        <div className="ml-auto flex items-center gap-1">
          <NotificationBell
            userId={user?.uid}
            onSelectDoc={id => {
              const d = documents.find(doc => doc.id === id);
              if (d && !d.deleting) { setMobileSidebar(false); setVersions([]); setSelectedDoc(d); setView('edit'); }
            }}
          />
          <button aria-label="Close navigation" onClick={() => setMobileSidebar(false)} className="p-1.5 rounded-lg bg-white border border-black/[0.08] shadow-2xs lg:hidden text-[#1D1D1F] hover:bg-[#F5F5F7] transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <nav className="flex-1 px-2.5 space-y-0.5 mt-4">
        <p className="px-3 text-[11px] font-semibold text-[#86868B] uppercase tracking-wider mb-1.5">Library</p>
        {navButton({
          active: view !== 'upload' && filterMode === 'all',
          onClick: () => {
            setFilterMode('all');
            if (desktop) {
              setView(selectedDoc ? 'edit' : 'list');
            } else {
              setView('list');
              setSelectedDoc(null);
            }
            setMobileSidebar(false);
          },
          icon: FolderOpen,
          label: 'All Documents',
          badge: documents.length || null,
        })}
        {navButton({
          active: view !== 'upload' && filterMode === 'tables',
          onClick: () => {
            setFilterMode('tables');
            if (desktop) {
              setView(selectedDoc ? 'edit' : 'list');
            } else {
              setView('list');
              setSelectedDoc(null);
            }
            setMobileSidebar(false);
          },
          icon: Table2,
          label: 'With Tables',
          badge: tableDocCount || null,
        })}
        {navButton({
          active: view === 'upload',
          onClick: () => { setView('upload'); setMobileSidebar(false); },
          icon: Plus,
          label: 'Upload Notes',
        })}
        <button
          type="button"
          onClick={() => { setShowFaq(true); setMobileSidebar(false); }}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-[13.5px] font-medium text-[#424245] hover:text-[#1D1D1F] hover:bg-black/[0.04] transition-colors group"
        >
          <HelpCircle className="w-4 h-4 shrink-0 text-[#6E6E73] group-hover:text-[#0071E3]" />
          <span className="tracking-[-0.01em]">Help & FAQ</span>
        </button>
      </nav>

      <div className="p-2.5 mt-auto">
        <div className="bg-white/80 backdrop-blur-md border border-black/[0.08] shadow-2xs rounded-2xl p-3">
          <div className="flex items-center gap-2.5 mb-2.5">
            <div className="relative group shrink-0">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  className="w-8 h-8 rounded-full border border-black/[0.08] object-cover"
                  alt={user.displayName || 'User'}
                  onError={(e) => { e.currentTarget.style.display = 'none'; }}
                />
              ) : (
                <div className="w-8 h-8 rounded-full border border-black/[0.08] bg-[#0071E3]/10 flex items-center justify-center font-semibold text-xs text-[#0071E3]">
                  {user.displayName ? user.displayName.charAt(0).toUpperCase() : <User className="w-4 h-4 text-[#0071E3]" />}
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold text-[#1D1D1F] truncate tracking-[-0.01em]">{user.displayName || 'User'}</p>
              <p className="text-[11px] text-[#6E6E73] truncate">{user.email}</p>
            </div>
          </div>
          <button onClick={handleSignOut} className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-[9px] text-[12px] font-medium text-[#424245] hover:text-[#1D1D1F] hover:bg-black/[0.05] transition-colors" aria-label="Sign out of your account">
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" /> Sign out
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="workspace w-full overflow-x-hidden bg-white flex relative text-[#1D1D1F] font-sans selection:bg-[#0071E3]/15">
      {/* Toast notifications */}
      <ToastContainer />

      {/* Issue #30: Offline banner */}
      <OfflineBanner />

      {/* Pane 1: Translucent Source Sidebar */}
      {desktop ? (
        <aside className="app-sidebar" role="navigation" aria-label="Main navigation">
          {sidebarContent}
        </aside>
      ) : (
        <Panel open={mobileSidebar} onClose={() => setMobileSidebar(false)} label="Main navigation" position="left">
          {sidebarContent}
        </Panel>
      )}

      <div className="flex-1 flex min-w-0 overflow-hidden relative z-10">
        {/* Pane 2: Master Document List (persistent on lg+, root route on mobile) */}
        <section
          aria-label="Document list"
          className={cn(
            "master-list-pane shrink-0 flex-col bg-white overflow-hidden",
            desktop ? "flex" : (view === 'list' ? "flex" : "hidden")
          )}
        >
          <header className="apple-glass-bar sticky top-0 z-20 h-14 px-3.5 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <button
                aria-label="Open navigation"
                aria-haspopup="dialog"
                onClick={() => setMobileSidebar(true)}
                className="p-2 rounded-lg bg-[#F5F5F7] hover:bg-black/[0.06] lg:hidden text-[#1D1D1F] transition-colors"
              >
                <Menu className="w-4 h-4" />
              </button>
              <h2 className="text-[16px] font-sans font-semibold text-[#1D1D1F] tracking-[-0.015em] truncate">
                {filterMode === 'tables' ? 'With Tables' : 'Documents'}
              </h2>
              <span className="text-[11.5px] text-[#86868B] font-medium tabular-nums shrink-0">
                <AnimatedCounter value={filteredDocuments.length} />
              </span>
            </div>

            <button
              type="button"
              onClick={() => setView('upload')}
              aria-label="Upload handwritten notes"
              className="w-8 h-8 rounded-full bg-[#0071E3] text-white hover:bg-[#0077ED] inline-flex items-center justify-center shadow-2xs transition-colors shrink-0"
            >
              <Plus className="w-4 h-4" />
            </button>
          </header>

          <div className="px-3 py-2.5 border-b border-black/[0.06] shrink-0">
            <div className="relative group">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#86868B] group-focus-within:text-[#0071E3] transition-colors" />
              <input
                type="search"
                enterKeyHint="search"
                placeholder="Search notes"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="pl-9 pr-3 py-2 rounded-[10px] bg-[#F5F5F7] focus:bg-white border border-transparent focus:border-[#0071E3]/40 text-[16px] sm:text-[13px] text-[#1D1D1F] placeholder:text-[#86868B] focus:ring-0 w-full transition-[background-color,border-color] duration-150 outline-none"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain p-2.5">
            {globalError && (
              <div className="mb-3 flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[12px] font-medium">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span className="flex-1">{globalError}</span>
                <button onClick={() => setGlobalError(null)} className="bg-white border border-red-100 p-1 rounded-lg hover:bg-red-50"><X className="w-3.5 h-3.5" /></button>
              </div>
            )}

            <DocumentList
              documents={filteredDocuments}
              selectedId={selectedDoc?.id}
              loading={docsLoading}
              onSelect={doc => { setVersions([]); setSelectedDoc(doc); setView('edit'); }}
              onDeleted={id => { if (selectedDoc?.id === id) { setSelectedDoc(null); setView('list'); } }}
              onUploadClick={() => setView('upload')}
            />
          </div>
        </section>

        {/* Pane 3: Detail Canvas (Editor, Upload Queue, or Desktop Prompt) */}
        <main
          className={cn(
            "flex-1 flex-col min-w-0 bg-[#F5F5F7] overflow-hidden",
            desktop ? "flex" : (view === 'list' ? "hidden" : "flex")
          )}
        >
          {view === 'upload' ? (
            <div key="upload" className="mobile-detail-enter flex-1 flex flex-col min-w-0 overflow-hidden">
              <header className="apple-glass-bar sticky top-0 z-20 h-14 px-4 sm:px-6 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setView('list')}
                    className="lg:hidden px-2.5 py-1.5 rounded-lg bg-[#F5F5F7] hover:bg-black/[0.06] text-[13px] font-medium text-[#0071E3] transition-colors"
                  >
                    ‹ Docs
                  </button>
                  <h2 className="text-[16px] font-sans font-semibold text-[#1D1D1F] tracking-[-0.015em]">
                    Upload & Convert
                  </h2>
                </div>
                {jobs.some(j => j.status === 'completed') && (
                  <button
                    type="button"
                    onClick={() => setView(selectedDoc ? 'edit' : 'list')}
                    className="px-3.5 py-1.5 rounded-full bg-[#0071E3] text-white text-[12.5px] font-medium hover:bg-[#0077ED] transition-colors inline-flex items-center gap-1.5"
                  >
                    <Files className="w-3.5 h-3.5" /> Done
                  </button>
                )}
              </header>

              <div className="flex-1 overflow-y-auto overscroll-contain px-4 sm:px-8 py-6 sm:py-8">
                <div className="max-w-4xl mx-auto">
                  {globalError && (
                    <div className="mb-6 flex items-center gap-3 px-4 py-3 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-[13.5px] font-medium shadow-2xs">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>{globalError}</span>
                      <button onClick={() => setGlobalError(null)} className="ml-auto bg-white border border-red-100 p-1 rounded-lg hover:bg-red-50"><X className="w-3.5 h-3.5" /></button>
                    </div>
                  )}

                  <FileUpload
                    onFilesAdded={handleFilesAdded}
                    jobs={jobs}
                    onRemoveJob={removeJob}
                    onRetryJob={retryJob}
                    onPreview={previewJob}
                  />
                </div>
              </div>
            </div>
          ) : selectedDoc ? (
            <div key={selectedDoc.id} className="mobile-detail-enter flex-1 flex flex-col min-w-0 h-full overflow-hidden">
              <Editor
                onDirtyChange={setDirtyEditor}
                key={selectedDoc.id}
                doc={selectedDoc}
                onBack={() => { setView('list'); if (!desktop) setSelectedDoc(null); }}
                versions={versions}
              />
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center p-8 text-center">
              <div className="max-w-sm">
                <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-white border border-black/[0.08] shadow-xs flex items-center justify-center">
                  <FileText className="w-6 h-6 text-[#0071E3]" />
                </div>
                <h3 className="text-[19px] font-semibold tracking-[-0.02em] text-[#1D1D1F] mb-1.5">
                  Select a document
                </h3>
                <p className="text-[14px] text-[#6E6E73] leading-relaxed mb-6">
                  Choose a note from the list on the left or upload handwritten pages to create a new formatted document.
                </p>
                <button
                  type="button"
                  onClick={() => setView('upload')}
                  className="btn-primary px-5 py-2.5 rounded-full text-[13.5px] font-medium inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  Upload Handwritten Notes
                </button>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Formatted Document Viewer Modal */}
      {formattedDocument && (
        <Suspense fallback={null}>
          <FormattedDocumentViewer
            formattedPdf={formattedDocument.pdf}
            formattedDocx={formattedDocument.docx}
            content={formattedDocument.content}
            filename={formattedDocument.filename}
            onClose={closePreview}
          />
        </Suspense>
      )}

      {/* Rare UI FAQ & Help Drawer */}
      <FAQDrawer
        isOpen={showFaq}
        onClose={() => setShowFaq(false)}
      />
    </div>
  );
}
