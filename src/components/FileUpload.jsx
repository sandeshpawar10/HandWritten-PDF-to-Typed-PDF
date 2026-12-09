import { exportServerPdf } from '../services/export';
import { memo, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { Eye, FileImage, FileText, Loader2, X, Download, AlertCircle, CheckCircle2, Clock, RotateCw, Sparkles } from 'lucide-react';
import { cn } from '../lib/utils';
import { toast } from './Toast';
import { ChunkedProgressBar } from './ChunkedProgressBar';
import { downloadBase64File } from '../services/chunkedOcr';
import { InlineAIStatus, DeleteButton } from './rare';

// File size limits - prevent backend OOM
const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25MB
const MAX_FILE_SIZE_MB = 25;

function getFileIcon(fileName) {
  const ext = fileName.split('.').pop()?.toLowerCase();
  if (ext === 'pdf') return FileText;
  return FileImage;
}

export function FileUpload({ onFilesAdded, jobs, onRemoveJob, onRetryJob, onPreview }) {
  const onDrop = useCallback((acceptedFiles, rejectedFiles) => {
    // Filter out files that are too large
    const validFiles = [];
    const errors = [];

    for (const file of acceptedFiles) {
      if (file.size > MAX_FILE_SIZE) {
        errors.push({
          file: file.name,
          error: `File too large (${(file.size / 1024 / 1024).toFixed(1)} MB). Maximum is ${MAX_FILE_SIZE_MB} MB.`
        });
      } else {
        validFiles.push(file);
      }
    }

    if (rejectedFiles.some(item => item.errors.some(e => e.code === 'too-many-files'))) {
      toast.error('Select up to 10 files at a time.');
    }
    for (const { file, errors: reasons } of rejectedFiles) {
      for (const reason of reasons) {
        if (reason.code === 'too-many-files') continue;
        errors.push({ file: file.name, error: reason.code === 'file-too-large'
          ? 'Maximum file size is 25 MiB.' : reason.message });
      }
    }

    // Show errors to user
    if (errors.length > 0) {
      errors.forEach(e => {
        toast.error(`${e.file}: ${e.error}`, { duration: 7000 });
      });
    }

    // Process valid files
    if (validFiles.length > 0) {
      onFilesAdded(validFiles);
    }
  }, [onFilesAdded]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf'],
      'image/png': ['.png'],
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/webp': ['.webp']
    },
    multiple: true,
    maxSize: MAX_FILE_SIZE, // 25 MiB limit
    maxFiles: 10 // Prevent uploading too many files at once
  });

  const completed = jobs.filter(j => j.status === 'completed').length;
  const processing = jobs.filter(j => j.status === 'converting' || j.status === 'pending' || j.status === 'saving').length;
  const total = jobs.length;

  return (
    <div className="space-y-10">
      {/* Drop zone */}
      <div
      >
        <div {...getRootProps({ role: 'button', 'aria-label': 'Choose PDFs or images' })} className={cn(
          "relative rounded-[24px] border border-dashed p-8 sm:p-14 md:p-20 text-center cursor-pointer overflow-hidden group",
          isDragActive
            ? "border-[#0071E3] bg-[#0071E3]/[0.05] shadow-lg"
            : "border-black/[0.16] bg-white hover:border-[#0071E3]/60 hover:bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03),0_8px_24px_-6px_rgba(0,0,0,0.05)]",
          "transition-[border-color,background-color,box-shadow] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]"
        )}>
          <input {...getInputProps()} />

          <div className="relative z-10 flex flex-col items-center">
            {/* Interactive Transformation Visual */}
            <div className="flex items-center justify-center gap-3 mb-5 sm:mb-8 select-none">
              {/* Handwritten note preview */}
              <div
                className={cn(
                  "w-12 h-16 sm:w-14 sm:h-18 rounded-lg bg-[#F5F5F7] border border-black/[0.08] shadow-sm p-2 flex flex-col justify-between transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
                  isDragActive ? "-translate-x-2 -rotate-6 scale-105" : "-rotate-2"
                )}
              >
                <div className="space-y-1 mt-0.5">
                  <div className="h-1 w-full bg-[#1D1D1F]/55 rounded-full" />
                  <div className="h-1 w-4/5 bg-[#1D1D1F]/40 rounded-full" />
                  <div className="h-1 w-2/3 bg-[#1D1D1F]/30 rounded-full" />
                </div>
                <div className="text-[7px] font-mono text-[#86868B] uppercase">Note</div>
              </div>

              {/* Transformation arrow with amber glow */}
              <div
                className={cn(
                  "relative flex items-center justify-center text-[#D9822B] transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
                  isDragActive && "scale-110 -translate-y-0.5"
                )}
              >
                <svg width="32" height="24" viewBox="0 0 32 24" fill="none" className="overflow-visible">
                  <path
                    d="M 4 18 C 6 10, 16 8, 26 10 L 22 6 L 30 11 L 22 16 L 24 12 C 16 11, 8 13, 6 20 Z"
                    fill={isDragActive ? "#E6932E" : "#D9822B"}
                    className={isDragActive ? "drop-shadow-[0_2px_8px_rgba(230,147,46,0.5)]" : ""}
                  />
                </svg>
              </div>

              {/* Brand typed document preview */}
              <div
                className={cn(
                  "w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden border border-black/[0.08] flex items-center justify-center relative shadow-sm transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
                  isDragActive && "translate-x-2 rotate-2 scale-105"
                )}
              >
                <img
                  src="/brand/logo.jpg"
                  alt="TypedDoc Logo"
                  className="w-full h-full object-cover rounded-xl"
                />
              </div>
            </div>

            <h3 className="text-xl sm:text-2xl font-sans font-semibold text-[#1D1D1F] type-heading mb-2">
              {isDragActive ? "Release to transform" : "Drop your handwritten notes"}
            </h3>
            <p className="text-xs sm:text-sm text-[#6E6E73] max-w-sm font-normal leading-relaxed">
              Supports PDF and image files (up to 10 files, {MAX_FILE_SIZE_MB} MiB each)
            </p>

            <div className="flex gap-2 mt-6 sm:mt-8">
              {[
                { label: 'PDF', icon: FileText },
                { label: 'IMG', icon: FileImage }
              ].map(f => (
                <span
                  key={f.label}
                  className="px-3.5 py-1.5 rounded-full text-[11px] font-semibold text-[#6E6E73] border border-black/[0.08] bg-[#F5F5F7] flex items-center gap-1.5"
                >
                  <f.icon className="w-3.5 h-3.5 text-[#0071E3]" />
                  {f.label}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Conversion Feed */}
      {total > 0 && (
        <div className="space-y-5">
          <div className="flex items-center justify-between flex-wrap gap-2 px-1">
            <h4 className="text-sm font-semibold text-[#1D1D1F] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#0071E3]" />
              Conversion Progress
            </h4>
            <div className="flex gap-2 sm:gap-3">
              {processing > 0 && (
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0071E3]/10 border border-[#0071E3]/20">
                  <div className="w-2 h-2 rounded-full bg-[#0071E3]"/>
                  <span className="text-[11px] sm:text-xs font-semibold text-[#0071E3] tabular-nums">{processing} active</span>
                </div>
              )}
              <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-black/[0.08]">
                <span className="text-[11px] sm:text-xs font-semibold text-[#6E6E73] tabular-nums">
                  {completed}/{total} completed
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-3">

            {jobs.map(job => (
              <UploadRow key={job.id} {...job} onFilesAdded={onFilesAdded}
                onPreview={onPreview} onRemoveJob={onRemoveJob} onRetryJob={onRetryJob} />
            ))}

          </div>
        </div>
      )}
    </div>
  );
}

const statusConfig = {
  saving:     { label: "Saving",     icon: Loader2,      color: "text-[#0071E3]" },
  pending:    { label: 'Queued',     icon: Clock,        color: 'text-[#6E6E73]',  bg: 'bg-[#F5F5F7] border-black/[0.06]' },
  converting: { label: 'Processing', icon: Loader2,      color: 'text-[#0071E3]',  bg: 'bg-[#0071E3]/10 border-[#0071E3]/20' },
  completed:  { label: 'Done',       icon: CheckCircle2, color: 'text-[#34C759]',  bg: 'bg-[#34C759]/10 border-[#34C759]/20' },
  failed:     { label: 'Error',      icon: AlertCircle,  color: 'text-[#FF3B30]',  bg: 'bg-[#FF3B30]/10 border-[#FF3B30]/20' },
};

// The queue publishes snapshots. Passing the individual fields lets React
// skip unchanged files when the active file reports page progress.
const UploadRow = memo(function UploadRow({ onFilesAdded, onPreview, onRemoveJob, onRetryJob, ...job }) {
  const processingProgress = job.progress;
  const cfg = statusConfig[job.status];
  const TypeIcon = getFileIcon(job.file.name);
  return (
    <div
      className="upload-job glass-card p-4 sm:p-5 flex flex-col gap-3 group transition-shadow"
    >
      {/* Top Tier: File Info on Left, Status Badge & Actions on Right */}
      <div className="upload-row flex items-center justify-between gap-3 w-full">
        {/* Left: Icon + File Name & Metadata */}
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div
            className={cn(
              "w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0 border transition-colors",
              cfg.bg,
              job.status === 'converting' && "animate-pulse"
            )}
          >
            <TypeIcon className={cn("w-5 h-5", cfg.color)} />
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-xs sm:text-sm font-semibold text-[#1D1D1F] filename" title={job.file.name}>
              {job.file.name}
            </p>
            <span className="text-[11px] font-medium text-[#86868B] flex items-center gap-1.5 mt-0.5 tabular-nums">
              <span className="w-1.5 h-1.5 rounded-full bg-[#86868B]/60" />
              {(job.file.size / 1024 / 1024).toFixed(2)} MB
            </span>
          </div>
        </div>

        {/* Right: Status Badge & Action Buttons */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Status Badge using Rare UI Inline AI Status */}
          {job.status === 'saving' || job.status === 'converting' ? (
            <span role="status" className="text-xs sm:text-sm font-semibold text-[#0071E3]">{cfg.label}…</span>
          ) : (
            <InlineAIStatus state={job.status === 'pending' ? 'queued' : job.status} />
          )}
          {job.content && (
            <button
              type="button"
              aria-label={`Preview ${job.file.name}`}
              onClick={() => onPreview(job)}
              className="min-w-[36px] min-h-[36px] p-2 rounded-xl bg-white border border-black/[0.08] text-[#6E6E73] hover:text-[#0071E3] hover:bg-[#0071E3]/8 transition-colors flex items-center justify-center"
            >
              <Eye className="w-4 h-4" />
            </button>
          )}

          {/* Download button for completed */}
          {job.status === 'completed' && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (!job.formattedPdf) {
                  exportServerPdf(job.file.name, job.content).catch(error => toast.error(error.message));
                  return;
                }
                downloadBase64File(
                  job.formattedPdf,
                  `${job.file.name.replace(/\.[^/.]+$/, '')}_formatted.pdf`,
                  'application/pdf'
                );
              }}
              title={job.formattedPdf ? "Download server-formatted PDF" : "Save as PDF"}
              aria-label="Download formatted PDF"
              className={cn(
                "min-w-[36px] min-h-[36px] p-2 rounded-xl bg-white border border-black/[0.08] transition-colors flex items-center justify-center",
                "hover:bg-[#0071E3]/8 hover:text-[#0071E3] text-[#6E6E73]"
              )}
            >
              <Download className="w-4 h-4" />
            </button>
          )}

          {/* Retry button for failed */}
          {job.status === 'failed' && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (onRetryJob) {
                  onRetryJob(job.id);
                } else {
                  onRemoveJob(job.id);
                  onFilesAdded([job.file]);
                }
              }}
              title="Retry conversion"
              aria-label="Retry conversion"
              className="min-w-[36px] min-h-[36px] p-2 rounded-xl bg-white border border-[#0071E3]/30 hover:bg-[#0071E3]/10 hover:border-[#0071E3] text-[#0071E3] flex items-center justify-center transition-colors"
            >
              <RotateCw className="w-4 h-4" />
            </button>
          )}

          {/* Remove / Cancel button using Rare UI DeleteButton for completed/failed */}
          {job.status === 'saving' ? null : job.status === 'converting' ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRemoveJob(job.id);
              }}
              title="Cancel conversion"
              aria-label="Cancel conversion"
              className="min-w-[36px] min-h-[36px] p-2 rounded-xl text-[#6E6E73] hover:text-[#FF3B30] hover:bg-red-50 border border-transparent hover:border-red-200 flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <DeleteButton
              onConfirm={() => onRemoveJob(job.id)}
              aria-label={`Remove ${job.file.name}`}
            />
          )}
        </div>
      </div>

      {/* Bottom Tier: Full-Width (100%) Progress Bar & Details */}
      {job.status === 'converting' && (
        <div className="w-full pt-1">
          {processingProgress ? (
            <ChunkedProgressBar progress={processingProgress} />
          ) : (
            <ChunkedProgressBar
              progress={{
                percent: 15,
                current: 0,
                total: 1,
                stage: 'reading',
                message: job.progressMessage || 'Preparing document for OCR...'
              }}
            />
          )}
        </div>
      )}

      {job.status === 'saving' && <p className="text-xs text-[#6E6E73]">Waiting for storage confirmation. Keep this tab open.</p>}
      {job.status === 'failed' && job.error && (
        <div className="w-full pt-1">
          <div className="flex items-start gap-2 px-3 py-2 rounded-xl bg-red-50 border border-red-100 text-[11px] text-[#FF3B30] font-medium leading-relaxed break-words">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#FF3B30]" />
            <span>{job.error}</span>
          </div>
        </div>
      )}

      {job.status === 'completed' && job.totalPages && (
        <div className="w-full pt-0.5 flex items-center justify-between text-[11px] text-[#5B8C5A] font-semibold">
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" />
            {job.totalPages} {job.totalPages === 1 ? 'page' : 'pages'} formatted successfully
          </span>
        </div>
      )}
    </div>
  );
});
