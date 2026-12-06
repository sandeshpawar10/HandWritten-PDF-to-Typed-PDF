import { useState } from 'react';
import { FileText, FileImage, ChevronRight, Table2, Plus } from 'lucide-react';
import { deleteDocument } from '../services/documents';
import { toast } from './Toast';
import { DeleteButton } from './rare';
import { addNotification } from '../lib/notifications';
import { TypedDocMark } from './brand/TypedDocMark';
import { SegmentedControl } from './SegmentedControl';

export function DocumentList({ documents, onSelect, loading = false, onUploadClick }) {
  const [sortBy, setSortBy] = useState('date');

  const handleDelete = async (id, title) => {
    try {
      await deleteDocument(id);
      addNotification({
        title: 'Document deleted',
        message: `"${title || 'Untitled Document'}" was removed.`,
        type: 'info'
      });
      toast.success('Document deleted');
    } catch (err) {
      console.error('Delete document error:', err);
      toast.error('Failed to delete document');
      throw err;
    }
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {[1, 2, 3].map((n) => (
          <div key={n} className="glass-card p-6 animate-pulse">
            <div className="flex items-start justify-between mb-6">
              <div className="w-14 h-14 rounded-2xl bg-[#E8DFD0]/60" />
            </div>
            <div className="h-6 bg-[#E8DFD0]/60 rounded-lg w-3/4 mb-3" />
            <div className="space-y-2 mb-6">
              <div className="h-3.5 bg-[#E8DFD0]/40 rounded w-full" />
              <div className="h-3.5 bg-[#E8DFD0]/40 rounded w-4/5" />
            </div>
            <div className="pt-4 border-t border-[#E8DFD0]/50 flex items-center justify-between">
              <div className="h-4 bg-[#E8DFD0]/40 rounded w-1/3" />
              <div className="h-4 bg-[#E8DFD0]/40 rounded w-1/4" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  const sorted = [...documents].sort((a, b) => {
    switch (sortBy) {
      case 'name':
        return (a.title || '').localeCompare(b.title || '');
      case 'words': {
        const wA = (a.content || '').trim() ? (a.content || '').trim().split(/\s+/).length : 0;
        const wB = (b.content || '').trim() ? (b.content || '').trim().split(/\s+/).length : 0;
        return wB - wA;
      }
      case 'date':
        return (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0);
      default:
        return 0;
    }
  });

  if (documents.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-28 text-center">
        <div className="relative w-20 h-20 rounded-[22px] bg-[#FFFDF9] border border-[#3D2E1C]/8 flex items-center justify-center mb-6 shadow-md">
          <TypedDocMark size={40} glow />
        </div>
        <h3 className="text-xl font-sans font-bold text-[#3D2E1C] type-heading mb-2">No documents yet</h3>
        <p className="text-[13.5px] text-[#6B5D4F] max-w-xs font-normal leading-relaxed mb-6">
          Upload your handwritten notes to transform them into crisp, formatted documents.
        </p>
        {onUploadClick && (
          <button
            onClick={onUploadClick}
            className="btn-primary px-5 py-2.5 rounded-full text-[13.5px] font-semibold inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Upload Your First Document
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Sort controls */}
      <div className="flex items-center gap-3 flex-wrap justify-between">
        <span className="text-[11px] font-semibold text-[#8C7B6B] uppercase type-label">All Notes</span>
        <div className="flex items-center gap-2.5">
          <span className="text-[11px] font-medium text-[#8C7B6B]">Sort</span>
          <SegmentedControl
            size="sm"
            ariaLabel="Sort documents by"
            value={sortBy}
            onChange={setSortBy}
            className="bg-[#EFE7DA]/75 border-[#3D2E1C]/8 shadow-none"
            options={[
              { value: 'date', label: 'Date' },
              { value: 'name', label: 'Name' },
              { value: 'words', label: 'Words' }
            ]}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {sorted.map(doc => {
          const ext = doc.originalFileName?.split('.').pop()?.toLowerCase() || 'doc';
          const isImage = ['png', 'jpg', 'jpeg', 'webp'].includes(ext);
          const TypeIcon = isImage ? FileImage : FileText;
          const content = doc.content || '';
          const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;
          const date = doc.updatedAt?.toDate?.();
          const hasTable = content.includes('|---') || content.includes('| ---');

          return (
            <div
              key={doc.id}
              onClick={() => { if (!doc.deleting) onSelect(doc); }}
              className="glass-card cursor-pointer p-5 group relative"
            >
              <div className="relative z-10">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-[#F5F0E8] border border-[#3D2E1C]/8 flex items-center justify-center group-hover:bg-[#EFE6D8] transition-colors duration-150">
                      <TypeIcon className="w-4.5 h-4.5 text-[#8B5E3C]" />
                    </div>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold text-[#8B5E3C] bg-[#8B5E3C]/[0.08] uppercase tracking-wider">{ext}</span>
                  </div>
                  <div
                    onClick={(e) => { e.stopPropagation(); }}
                    onPointerDown={(e) => { e.stopPropagation(); }}
                    className="relative z-30"
                  >
                    <DeleteButton
                      onConfirm={() => handleDelete(doc.id, doc.title)}
                      aria-label={`Delete ${doc.title || 'document'}`}
                      className="opacity-100"
                    />
                  </div>
                </div>

                <h4 className="font-sans font-bold text-[16.5px] text-[#3D2E1C] type-heading mb-2 pr-2 group-hover:text-[#8B5E3C] transition-colors duration-150">
                  <button type="button" disabled={doc.deleting} className="text-left w-full filename">
                    {doc.title || 'Untitled Document'}
                  </button>
                  {doc.deleting && <span className="block text-xs font-medium text-[#8C7B6B] mt-1">Deletion pending…</span>}
                </h4>

                <p className="text-[13px] text-[#6B5D4F] line-clamp-2 leading-relaxed mb-5 font-normal">
                  {(doc.content || '').slice(0, 120).replace(/[#*_|`>-]/g, '')}...
                </p>

                <div className="flex items-center justify-between pt-3.5 border-t border-[#3D2E1C]/8 tabular-nums">
                  <div className="flex items-center gap-2">
                    <span className="text-[11.5px] font-medium text-[#8C7B6B]">
                      {wordCount.toLocaleString()} words
                    </span>
                    {hasTable && (
                      <span className="inline-flex items-center text-[#C4853C]" title="Contains tables">
                        <Table2 className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-[#8C7B6B]">
                    {date && date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                    <ChevronRight className="w-3.5 h-3.5 text-[#8B5E3C] transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:translate-x-0.5 motion-reduce:transition-none" />
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
