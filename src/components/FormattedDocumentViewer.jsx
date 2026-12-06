import { Panel } from './Panel';
import { SegmentedControl } from './SegmentedControl';
import { exportServerPdf } from '../services/export';
import { memo, useState, useMemo, useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import { FileText, Download, X, BookOpen } from 'lucide-react';
import { downloadBase64File } from '../services/formattedOcr';
import { MarkdownPreview } from './MarkdownPreview';
import { toast } from './Toast';
import { RailTOC } from './rare';

/**
 * FormattedDocumentViewer Component
 * Displays formatted PDF with download options for PDF and DOCX.
 * Includes interactive reading view tab fallback with RailTOC outline so preview is never blank.
 */
export function FormattedDocumentViewer({ formattedPdf, formattedDocx, content = '', filename = 'document.pdf', onClose }) {
  const [activeTab, setActiveTab] = useState(formattedPdf ? 'pdf' : 'markdown');
  const markdownScrollRef = useRef(null);

  const handleDownloadPdf = () => {
    if (!formattedPdf) {
      exportServerPdf(filename, content).catch(error => toast.error(error.message));
      return;
    }
    const safeName = filename ? filename.replace(/\.[^/.]+$/, '') + '_formatted.pdf' : 'document_formatted.pdf';
    downloadBase64File(formattedPdf, safeName, 'application/pdf');
    toast.success('Downloading formatted PDF...');
  };

  const handleDownloadDocx = () => {
    if (!formattedDocx) {
      toast.error('DOCX is not available for this document.');
      return;
    }
    const safeName = filename ? filename.replace(/\.[^/.]+$/, '') + '_formatted.docx' : 'document_formatted.docx';
    downloadBase64File(formattedDocx, safeName, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    toast.success('Downloading formatted DOCX...');
  };

  // Convert base64 to blob URL for preview
  const pdfUrl = useMemo(() => {
    if (!formattedPdf) return null;
    try {
      const byteCharacters = atob(formattedPdf);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      const blob = new Blob([byteArray], { type: 'application/pdf' });
      return URL.createObjectURL(blob);
    } catch (error) {
      console.error('Failed to create PDF URL:', error);
      return null;
    }
  }, [formattedPdf]);

  useEffect(() => {
    return () => {
      if (pdfUrl) {
        URL.revokeObjectURL(pdfUrl);
      }
    };
  }, [pdfUrl]);

  return (
    <Panel open label="Formatted Document" position="viewer" onClose={onClose}>
      <div className="viewer-body flex flex-col">
        {/* Header */}
        <div className="apple-glass-bar flex items-center viewer-actions justify-between p-3 sm:p-4 border-b border-[#E8DFD0] gap-2 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#FFF8EE] border border-[#E8DFD0] flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5 text-[#8B5E3C]" />
            </div>
            <div className="min-w-0">
              <h3 id="modal-doc-title" className="text-sm sm:text-base font-bold text-[#3D2E1C] type-heading truncate">
                Formatted Document
              </h3>
              <p className="filename text-xs text-[#6B5D4F]">
                {filename || 'document.pdf'}
              </p>
            </div>
          </div>

          {/* Tab Selector */}
          <SegmentedControl
            size="sm"
            ariaLabel="Document view tab"
            value={activeTab}
            onChange={setActiveTab}
            options={[
              {
                value: 'pdf',
                icon: FileText,
                label: (
                  <>
                    PDF<span className="hidden sm:inline"> View</span>
                  </>
                )
              },
              {
                value: 'markdown',
                icon: BookOpen,
                label: (
                  <>
                    Reading<span className="hidden sm:inline"> View</span>
                  </>
                )
              }
            ]}
          />

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Download Buttons */}
            <button
              onClick={handleDownloadPdf}
              disabled={!formattedPdf && !content}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors shadow-xs ${
                formattedPdf || content
                  ? 'bg-[#8B5E3C] text-white hover:bg-[#70482D]'
                  : 'bg-[#E8DFD0] text-[#8C7B6B] cursor-not-allowed'
              }`}
              title={formattedPdf ? 'Download Formatted PDF' : 'Save as PDF'}
            >
              <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span className="hidden sm:inline">Download PDF</span>
              <span className="sm:hidden">PDF</span>
            </button>

            <button
              onClick={handleDownloadDocx}
              disabled={!formattedDocx}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors shadow-xs ${
                formattedDocx
                  ? 'bg-[#5B8C5A] text-white hover:bg-[#497348]'
                  : 'bg-[#E8DFD0] text-[#8C7B6B] cursor-not-allowed'
              }`}
              title={formattedDocx ? 'Download Formatted Word Document' : 'DOCX not generated'}
            >
              <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span className="hidden sm:inline">Download DOCX</span>
              <span className="sm:hidden">DOCX</span>
            </button>

            <button
              onClick={onClose}
              className="p-2 text-[#8C7B6B] hover:text-[#3D2E1C] hover:bg-[#F5F0E8] rounded-xl transition-colors outline-none"
              aria-label="Close dialog"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Viewer */}
        <div className="flex-1 overflow-hidden bg-[#F5F0E8]/60 relative">
          {activeTab === 'pdf' && (
            pdfUrl ? (
              <iframe
                src={pdfUrl}
                className="w-full h-full border-0"
                title="Formatted Document Preview"
              />
            ) : (
              <div className="flex items-center justify-center h-full p-6">
                <div className="text-center max-w-sm">
                  <FileText className="w-12 h-12 text-[#8B5E3C] mx-auto mb-3" />
                  <h4 className="font-bold text-[#3D2E1C] text-base">Interactive Reading View Ready</h4>
                  <p className="text-xs text-[#6B5D4F] mt-1 mb-4">
                    PDF embedding is unavailable in this browser view. Switch to Reading View to preview or download the file above.
                  </p>
                  <button
                    onClick={() => setActiveTab('markdown')}
                    className="px-4 py-2 bg-[#8B5E3C] text-white text-xs font-semibold rounded-xl hover:bg-[#70482D] transition-colors"
                  >
                    Open Reading View
                  </button>
                </div>
              </div>
            )
          )}

          {activeTab === 'markdown' && (
            <div ref={markdownScrollRef} className="w-full h-full overflow-y-auto p-4 sm:p-8 bg-[#FFFBF5]">
              <div className="max-w-5xl mx-auto flex gap-8 items-start">
                <div className="flex-1 min-w-0 max-w-3xl bg-white p-6 sm:p-10 rounded-2xl border border-[#E8DFD0] shadow-sm">
                  {content ? (
                    <MarkdownPreview content={content} />
                  ) : (
                    <p className="text-sm text-[#8C7B6B] italic">No document text available.</p>
                  )}
                </div>

                {content && (
                  <div className="hidden lg:block w-64 shrink-0 sticky top-0">
                    <RailTOC content={content} containerRef={markdownScrollRef} />
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

      </div>
    </Panel>
  );
}

FormattedDocumentViewer.propTypes = {
  formattedPdf: PropTypes.string,
  formattedDocx: PropTypes.string,
  content: PropTypes.string,
  filename: PropTypes.string,
  onClose: PropTypes.func
};

export default memo(FormattedDocumentViewer);

