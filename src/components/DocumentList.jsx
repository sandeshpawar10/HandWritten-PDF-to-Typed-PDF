import { useState } from 'react';
import PropTypes from 'prop-types';
import { FileText, FileImage, Table2, Plus } from 'lucide-react';
import { deleteDocument } from '../services/documents';
import { toast } from './Toast';
import { DeleteButton } from './rare';
import { addNotification } from '../lib/notifications';
import { TypedDocMark } from './brand/TypedDocMark';
import { SegmentedControl } from './SegmentedControl';
import { cn } from '../lib/utils';

export function DocumentList({
  documents,
  selectedId,
  onSelect,
  onDeleted,
  loading = false,
  onUploadClick
}) {
  const [sortBy, setSortBy] = useState('date');

  const handleDelete = async (id, title) => {
    try {
      await deleteDocument(id);
      onDeleted?.(id);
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
      <div className="p-3 space-y-2">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="p-3 rounded-xl bg-[#F5F5F7]/70 animate-pulse space-y-2">
            <div className="h-4 bg-black/[0.07] rounded w-3/4" />
            <div className="h-3 bg-black/[0.05] rounded w-full" />
            <div className="h-2.5 bg-black/[0.04] rounded w-1/2" />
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
      <div className="flex flex-col items-center justify-center py-20 px-6 text-center">
        <div className="w-16 h-16 rounded-2xl bg-[#F5F5F7] border border-black/[0.06] flex items-center justify-center mb-4 shadow-2xs">
          <TypedDocMark size={36} />
        </div>
        <h3 className="text-[16px] font-semibold text-[#1D1D1F] tracking-[-0.015em] mb-1.5">
          No documents yet
        </h3>
        <p className="text-[12.5px] text-[#6E6E73] max-w-[220px] leading-relaxed mb-5">
          Upload handwritten notes to convert them into clean digital documents.
        </p>
        {onUploadClick && (
          <button
            type="button"
            onClick={onUploadClick}
            className="btn-primary px-4 py-2 rounded-full text-[13px] font-medium inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Upload Notes
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      {/* Compact Apple Sort Segmented Control */}
      <div className="px-3 py-2 border-b border-black/[0.05] flex items-center justify-between gap-2 bg-white/80">
        <span className="text-[11px] font-medium text-[#6E6E73] tabular-nums">
          {sorted.length} {sorted.length === 1 ? 'note' : 'notes'}
        </span>
        <SegmentedControl
          size="sm"
          ariaLabel="Sort documents by"
          value={sortBy}
          onChange={setSortBy}
          options={[
            { value: 'date', label: 'Date' },
            { value: 'name', label: 'Name' },
            { value: 'words', label: 'Words' }
          ]}
        />
      </div>

      {/* Apple Notes Compact List Rows */}
      <div className="p-2 space-y-1">
        {sorted.map(doc => {
          const isSelected = doc.id === selectedId;
          const ext = doc.originalFileName?.split('.').pop()?.toLowerCase() || 'doc';
          const isImage = ['png', 'jpg', 'jpeg', 'webp'].includes(ext);
          const TypeIcon = isImage ? FileImage : FileText;
          const content = doc.content || '';
          const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;
          const date = doc.updatedAt?.toDate?.();
          const hasTable = content.includes('|---') || content.includes('| ---');
          const snippet = content.slice(0, 100).replace(/[#*_|`>-]/g, '').trim();

          return (
            <div
              key={doc.id}
              onClick={() => { if (!doc.deleting) onSelect(doc); }}
              className={cn(
                'group relative rounded-xl px-3 py-2.5 cursor-pointer border transition-[background-color,border-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]',
                isSelected
                  ? 'bg-[#0071E3]/[0.09] border-[#0071E3]/20'
                  : 'bg-transparent border-transparent hover:bg-[#F5F5F7]'
              )}
            >
              <div className="flex items-start justify-between gap-2 mb-0.5">
                <h4 className={cn(
                  'text-[13.5px] font-semibold tracking-[-0.01em] truncate flex-1',
                  isSelected ? 'text-[#0071E3]' : 'text-[#1D1D1F]'
                )}>
                  <button type="button" disabled={doc.deleting} className="text-left w-full truncate">
                    {doc.title || 'Untitled Document'}
                  </button>
                </h4>

                <div
                  onClick={(e) => { e.stopPropagation(); }}
                  onPointerDown={(e) => { e.stopPropagation(); }}
                  className={cn(
                    'relative z-20 shrink-0 transition-opacity duration-150',
                    isSelected ? 'opacity-100' : 'opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100'
                  )}
                >
                  <DeleteButton
                    onConfirm={() => handleDelete(doc.id, doc.title)}
                    aria-label={`Delete ${doc.title || 'document'}`}
                  />
                </div>
              </div>

              {doc.deleting ? (
                <p className="text-[11.5px] text-[#FF3B30] font-medium">Deletion pending…</p>
              ) : (
                <p className="text-[12px] text-[#6E6E73] truncate leading-snug mb-1.5">
                  {snippet || 'Empty document'}
                </p>
              )}

              <div className="flex items-center justify-between text-[11px] text-[#86868B] tabular-nums">
                <div className="flex items-center gap-1.5">
                  <TypeIcon className="w-3 h-3 shrink-0" />
                  <span>{date ? date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'Recent'}</span>
                  {hasTable && <Table2 className="w-3 h-3 text-[#0071E3]" title="Contains tables" />}
                </div>
                <span className="font-medium">{wordCount.toLocaleString()} words</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

DocumentList.propTypes = {
  documents: PropTypes.array.isRequired,
  selectedId: PropTypes.string,
  onSelect: PropTypes.func.isRequired,
  onDeleted: PropTypes.func,
  loading: PropTypes.bool,
  onUploadClick: PropTypes.func
};
