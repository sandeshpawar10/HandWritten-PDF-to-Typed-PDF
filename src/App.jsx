import { Panel, useDesktop } from './components/Panel';
import { resetExports } from './services/export';
import { UploadQueue } from './services/uploadQueue';
import React, { useState, useCallback, useEffect, useLayoutEffect, useMemo, lazy, Suspense } from 'react';
import { useAuthState } from 'react-firebase-hooks/auth';
import {
  Plus, LogOut, Search, Files, Sparkles, User, ArrowRight,
  AlertTriangle, X, Menu, Table2, Zap, Shield,
  LayoutDashboard, HelpCircle
} from 'lucide-react';
import { auth, signInWithGoogle, logOut } from './lib/firebase';
import { subscribeToDocuments, createDocument, subscribeToVersions } from './services/documents';
import { convertWithFallback } from './services/chunkedOcr';
import { FileUpload } from './components/FileUpload';
import { DocumentList } from './components/DocumentList';
import { Editor } from './components/Editor';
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

  // Memoized filtered documents to prevent unnecessary re-renders
  const filteredDocuments = useMemo(() => {
    if (!debouncedSearch) return documents;

    const query = debouncedSearch.toLowerCase();
    return documents.filter(doc => {
      // Always search titles
      if (doc.title.toLowerCase().includes(query)) return true;

      // Only search content for longer queries (expensive operation)
      if (query.length > SEARCH_MIN_LENGTH) {
        return doc.content.toLowerCase().includes(query);
      }

      return false;
    });
  }, [documents, debouncedSearch]);

  if (showOpening) {
    return <TypedDocOpeningAnimation onComplete={() => setShowOpening(false)} />;
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F0E8] relative overflow-hidden select-none">
        <div className="absolute inset-0 bg-gradient-to-br from-[#F5F0E8] to-[#E8DFD0] pointer-events-none" />
        <div className="flex flex-col items-center gap-5 relative z-10 p-6 max-w-sm w-full text-center">
          {/* Workspace logo */}
          <div className="relative flex items-center justify-center mb-1">
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl bg-white/80 backdrop-blur-sm border border-[#E8DFD0] shadow-xl flex items-center justify-center p-2.5 overflow-hidden">
              <img
                src="/brand/logo.jpg"
                alt="TypedDoc Logo"
                className="w-full h-full object-cover rounded-2xl drop-shadow-xs"
              />
            </div>
            <div className="absolute -inset-3 bg-[#C8873B]/15 rounded-3xl blur-xl -z-10 animate-pulse" />
          </div>

          <div className="space-y-1">
            <span className="font-serif font-black text-2xl tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#3D2E1C] via-[#5C3D24] to-[#8B5E3C]">
              TypedDoc
            </span>
            <p className="text-[#8C7B6B] text-xs font-medium tracking-wide">
              Loading workspace...
            </p>
          </div>

          {/* Downside Slider */}
          <div className="w-56 h-1.5 bg-[#E8DFD0] rounded-full overflow-hidden relative shadow-inner mt-2">
            <div className="loading-indicator absolute top-0 bottom-0 rounded-full bg-gradient-to-r from-[#C8873B] via-[#E2A654] to-[#C8873B]"/>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="signin min-h-screen bg-[#F5F0E8] flex flex-col relative overflow-hidden">
        {/* Animated gradient background */}
        <div className="nebula-bg" />

        {/* Floating orbs for depth */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-20 left-10 w-72 h-72 bg-[#8B5E3C]/5 rounded-full blur-3xl"/>
          <div className="absolute bottom-20 right-10 w-96 h-96 bg-[#C4853C]/5 rounded-full blur-3xl"/>
        </div>

        <header className="apple-glass-bar sticky top-0 z-20 px-6 sm:px-8 h-20 sm:h-24 flex items-center justify-between border-b border-[#E8DFD0]/70">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white/85 border border-[#E8DFD0] flex items-center justify-center shadow-md transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:scale-[1.03] overflow-hidden p-1">
              <img src="/brand/logo.jpg" alt="TypedDoc Logo" className="w-full h-full object-cover rounded-xl" />
            </div>
            <span className="font-serif font-black text-2xl type-heading bg-clip-text text-transparent bg-gradient-to-r from-[#3D2E1C] to-[#8B5E3C]">
              TypedDoc
            </span>
          </div>
          <button
            onClick={handleSignIn}
            className="btn-glass px-5 py-2.5 rounded-xl text-sm flex items-center gap-2"
          >
            Sign in <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </header>

        <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 py-10 text-center">
          <div className="max-w-5xl">
            {/* Hero heading with optical display tracking */}
            <h1 className="type-display text-5xl sm:text-6xl md:text-8xl font-serif font-black mb-8 text-[#3D2E1C]">
              Transform Your{' '}
              <span className="relative inline-block">
                <span className="prism-text">Handwritten</span>
                <div className="absolute -inset-2 bg-gradient-to-r from-[#8B5E3C]/20 to-[#C4853C]/20 blur-2xl -z-10 rounded-3xl"/>
              </span>
              <br className="hidden md:block" /> Notes
            </h1>

            {/* Brand Logo Showcase */}
            <div
              className="my-10 max-w-sm sm:max-w-md mx-auto p-4 rounded-3xl bg-[#FFFBF5]/85 backdrop-blur-xl border border-[#E8DFD0] shadow-xl flex flex-col items-center gap-3 select-none transition-[box-shadow,border-color] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover:shadow-2xl hover:border-[#D4C9B8]"
              style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.8), var(--shadow-xl)' }}
            >
              <img
                src="/brand/logo.jpg"
                alt="TypedDoc Transformation Logo"
                className="w-48 h-48 sm:w-60 sm:h-60 object-cover rounded-2xl drop-shadow-md transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover:scale-[1.02] motion-reduce:transition-none"
                width={240}
                height={240}
              />
              <span className="font-serif font-black text-2xl type-heading bg-clip-text text-transparent bg-gradient-to-r from-[#3D2E1C] to-[#8B5E3C]">
                TypedDoc
              </span>
            </div>

            <p className="text-lg sm:text-xl text-[#6B5D4F] max-w-2xl mx-auto mb-12 leading-relaxed font-medium">
              Upload your handwritten PDFs and get beautifully typed documents in seconds with AI-powered OCR.
            </p>

            <button
              onClick={handleSignIn}
              className="btn-primary shimmer px-8 py-4 rounded-2xl text-lg group relative overflow-hidden"
            >
              <span className="relative z-10 flex items-center">
                <User className="w-5 h-5 mr-3" />
                Get Started with Google
                <ArrowRight className="w-5 h-5 ml-3 transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:translate-x-1 motion-reduce:transition-none" />
              </span>
            </button>

            {/* Brand Transformation Showcase */}

            {/* Supported features */}
            <div className="flex flex-wrap items-center justify-center gap-3 mt-16 sm:mt-20">
              {[
                { icon: Sparkles, label: 'Math Equations' },
                { icon: Table2, label: 'Complex Tables' },
                { icon: Zap, label: 'Batch Processing' },
                { icon: Shield, label: 'Cloud Sync' }
              ].map(f => (
                <span
                  key={f.label}
                  className="px-4 py-2.5 rounded-2xl text-[12px] type-label font-bold text-[#8B5E3C] bg-[#FFFBF5]/85 backdrop-blur-md border border-[#E8DFD0]/80 shadow-sm hover:shadow-md hover:border-[#8B5E3C]/30 transition-[box-shadow,border-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] cursor-default flex items-center gap-2"
                >
                  <f.icon className="w-3.5 h-3.5" />
                  {f.label}
                </span>
              ))}
            </div>
          </div>
        </main>

        {displayedAuthError && (
          <div className="fixed bottom-8 left-1/2 -translate-x-1/2 px-6 py-4 rounded-2xl bg-red-50/90 backdrop-blur-sm border border-red-200 text-red-700 text-sm font-medium shadow-lg max-w-md flex items-center gap-3 z-50">
            <AlertTriangle className="w-5 h-5 shrink-0 text-red-600" />
            <span>{displayedAuthError}</span>
          </div>
        )}
      </div>
    );
  }

  // Authenticated Layout
  const navButton = ({ id, icon: Icon, label, badge }) => (
    <button
      onClick={() => { setView(id); if (id === 'list') setSelectedDoc(null); setMobileSidebar(false); }}
      className={cn(
        "w-full flex items-center gap-4 px-4 py-3.5 rounded-2xl text-[14px] font-medium transition-colors group relative overflow-hidden",
        (view === id && selectedDoc === null)
          ? "bg-white text-[#8B5E3C] border border-[#E8DFD0] shadow-sm"
          : "text-[#8C7B6B] hover:text-[#3D2E1C] hover:bg-[#F5F0E8]"
      )}
    >
      {view === id && selectedDoc === null && <div className="absolute left-0 w-1 h-6 bg-[#8B5E3C] rounded-r-full" />}
      <Icon className={cn("w-5 h-5 shrink-0", view === id && selectedDoc === null ? "text-[#8B5E3C]" : "opacity-60")} />
      <span>{label}</span>
      {badge !== null && badge !== undefined && badge !== 0 && (
        <span className="ml-auto text-[11px] font-bold px-2 py-0.5 rounded-lg bg-[#8B5E3C]/10 text-[#8B5E3C]">{badge}</span>
      )}
    </button>
  );

  const sidebarContent = (
    <div className="flex flex-col min-h-full">
      <div className="relative h-20 px-4 flex items-center gap-2">
        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#8B5E3C]/10 to-[#C4853C]/10 border border-[#8B5E3C]/20 flex items-center justify-center shadow-sm hover:shadow-md transition-colors magnetic overflow-hidden p-1">
          <img src="/brand/logo.jpg" alt="TypedDoc Logo" className="w-full h-full object-cover rounded-xl" />
        </div>
        <span className="font-serif font-black text-xl bg-clip-text text-transparent bg-gradient-to-r from-[#3D2E1C] to-[#8B5E3C]">
          TypedDoc
        </span>
        <div className="ml-auto flex items-center gap-1.5">
          <NotificationBell
            userId={user?.uid}
            onSelectDoc={id => {
              const d = documents.find(doc => doc.id === id);
              if (d && !d.deleting) { setMobileSidebar(false); setVersions([]); setSelectedDoc(d); setView('edit'); }
            }}
          />
          <button aria-label="Close navigation" onClick={() => setMobileSidebar(false)} className="p-2 rounded-xl bg-white/80 border border-[#E8DFD0] shadow-sm lg:hidden text-[#3D2E1C] hover:bg-white transition-colors magnetic">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <nav className="flex-1 px-4 space-y-2 mt-4">
        <p className="px-4 text-[11px] font-bold text-[#8C7B6B] tracking-wide mb-4">Menu</p>
        {navButton({ id: 'list', icon: LayoutDashboard, label: 'Documents', badge: documents.length || null })}
        {navButton({ id: 'upload', icon: Plus, label: 'Upload' })}
        <button
          type="button"
          onClick={() => setShowFaq(true)}
          className="w-full flex items-center gap-4 px-4 py-3.5 rounded-2xl text-[14px] font-medium text-[#8C7B6B] hover:text-[#3D2E1C] hover:bg-[#F5F0E8] transition-colors group"
        >
          <HelpCircle className="w-5 h-5 shrink-0 opacity-60 group-hover:opacity-100 text-[#8B5E3C]" />
          <span>Help & FAQ</span>
        </button>
      </nav>

      <div className="p-4 mt-auto">
        <div className="bg-white/80 backdrop-blur-sm border border-[#E8DFD0] shadow-lg rounded-2xl p-4 mb-4 hover:shadow-xl transition-colors">
          <div className="flex items-center gap-3 mb-4">
            <div className="relative group shrink-0">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  className="w-11 h-11 rounded-2xl border-2 border-[#E8DFD0] group-hover:border-[#8B5E3C]/30 transition-colors object-cover"
                  alt={user.displayName || 'User'}
                  onError={(e) => { e.currentTarget.style.display = 'none'; }}
                />
              ) : (
                <div className="w-11 h-11 rounded-2xl border-2 border-[#E8DFD0] bg-[#8B5E3C]/10 flex items-center justify-center font-bold text-sm text-[#8B5E3C]">
                  {user.displayName ? user.displayName.charAt(0).toUpperCase() : <User className="w-5 h-5 text-[#8B5E3C]" />}
                </div>
              )}
              <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-[#8B5E3C]/0 to-[#8B5E3C]/10 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-bold text-[#3D2E1C] truncate">{user.displayName || 'User'}</p>
              <p className="text-[12px] text-[#8C7B6B] truncate">{user.email}</p>
            </div>
          </div>
          <button onClick={handleSignOut} className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-[13px] font-bold text-[#8C7B6B] hover:text-[#3D2E1C] hover:bg-[#F5F0E8]/50 border border-transparent hover:border-[#E8DFD0] transition-colors magnetic" aria-label="Sign out of your account">
            <LogOut className="w-4 h-4" aria-hidden="true" /> Sign out
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="workspace bg-[#F5F0E8] flex relative text-[#3D2E1C] font-sans selection:bg-[#8B5E3C]/20">
      <div className="nebula-bg" />

      {/* Toast notifications */}
      <ToastContainer />

      {/* Issue #30: Offline banner */}
      <OfflineBanner />

      {desktop ? (
        <aside className="app-sidebar" role="navigation" aria-label="Main navigation">
          {sidebarContent}
        </aside>
      ) : (
        <Panel open={mobileSidebar} onClose={() => setMobileSidebar(false)} label="Main navigation" position="left">
          {sidebarContent}
        </Panel>
      )}

      <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative z-10">

          {view === 'edit' && selectedDoc ? (
            <div key="editor" className="h-full">
              <Editor onDirtyChange={setDirtyEditor} key={selectedDoc.id} doc={selectedDoc} onBack={() => setView('list')} versions={versions} />
            </div>
          ) : (
            <div key="main" className="flex-1 overflow-y-auto">
              <div className="max-w-6xl mx-auto py-6 sm:py-10 px-4 sm:px-10">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 sm:mb-12">
                  <div className="flex items-center gap-4">
                    <button aria-label="Open navigation" aria-haspopup="dialog" onClick={() => setMobileSidebar(true)} className="p-3 rounded-2xl bg-white border border-[#E8DFD0] shadow-sm lg:hidden text-[#3D2E1C]">
                      <Menu className="w-5 h-5" />
                    </button>
                    <div>
                      <h2 className="text-3xl font-serif font-black text-[#3D2E1C] type-heading">
                        {view === 'list' ? 'Your Documents' : 'Upload & Convert'}
                      </h2>
                      <p className="text-[13px] text-[#8C7B6B] font-medium mt-1 tabular-nums">
                        {view === 'list' ? (
                          <span className="flex items-center gap-1">
                            <AnimatedCounter value={documents.length} /> documents
                          </span>
                        ) : ''}
                      </p>
                    </div>
                  </div>
                  
                  {view === 'list' && (
                    <div className="relative w-full sm:w-72 lg:w-80 group">
                      <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-[#8C7B6B] group-focus-within:text-[#8B5E3C] transition-colors" />
                      <input type="text" placeholder="Search documents..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                        className="pl-12 pr-6 py-3.5 rounded-2xl bg-white border border-[#E8DFD0] shadow-sm text-[14px] text-[#3D2E1C] placeholder:text-[#8C7B6B] focus:border-[#8B5E3C]/40 focus:ring-0 w-full transition-colors outline-none" />
                    </div>
                  )}
                </div>

                {globalError && (
                  <div className="mb-8 flex items-center gap-4 px-5 py-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-[14px] font-medium shadow-sm">
                    <AlertTriangle className="w-5 h-5 shrink-0" />
                    <span>{globalError}</span>
                    <button onClick={() => setGlobalError(null)} className="ml-auto bg-white border border-red-100 p-1.5 rounded-xl hover:bg-red-50"><X className="w-4 h-4" /></button>
                  </div>
                )}

                  {view === 'list' ? (
                    <div key="list">
                      <DocumentList
                        documents={filteredDocuments}
                        loading={docsLoading}
                        onSelect={doc => { setVersions([]); setSelectedDoc(doc); setView('edit'); }}
                        onUploadClick={() => setView('upload')}
                      />
                    </div>
                  ) : (
                    <div key="upload">
                      <FileUpload
                        onFilesAdded={handleFilesAdded}
                        jobs={jobs}
                        onRemoveJob={removeJob}
                        onRetryJob={retryJob}
                        onPreview={previewJob}
                      />
                      {jobs.some(j => j.status === 'completed') && (
                        <div className="mt-12 flex justify-center">
                          <button onClick={() => setView('list')} className="px-6 py-3 rounded-2xl bg-[#8B5E3C] text-white font-medium hover:bg-[#6B462C] shadow-md transition-colors group inline-flex items-center">
                            <Files className="w-4 h-4 mr-2" /> View Library <ArrowRight className="w-4 h-4 ml-2 transition-transform" />
                          </button>
                        </div>
                      )}
                    </div>
                  )}

              </div>
            </div>
          )}

      </main>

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
