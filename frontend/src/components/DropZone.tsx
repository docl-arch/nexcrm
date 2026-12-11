import React, { useState, useRef, DragEvent, ChangeEvent } from 'react';
import { Upload, FileText, X, Loader2 } from 'lucide-react';

export interface DropZoneProps {
  onFilesSelected: (files: File[]) => void;
  accept?: string;
  multiple?: boolean;
  disabled?: boolean;
  isUploading?: boolean;
  uploadingText?: string;
  label?: React.ReactNode;
  hint?: string;
  variant?: 'area' | 'compact' | 'button';
  selectedFiles?: File[] | File | null;
  onClearSelected?: () => void;
  className?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
  icon?: React.ReactNode;
}

export const DropZone: React.FC<DropZoneProps> = ({
  onFilesSelected,
  accept,
  multiple = false,
  disabled = false,
  isUploading = false,
  uploadingText = 'Lade hoch...',
  label,
  hint,
  variant = 'area',
  selectedFiles,
  onClearSelected,
  className = '',
  style = {},
  children,
  icon
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragCounter = useRef(0);

  const handleDragEnter = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (disabled || isUploading) return;
    dragCounter.current += 1;
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      setIsDragging(true);
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (disabled || isUploading) return;
    e.dataTransfer.dropEffect = 'copy';
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current -= 1;
    if (dragCounter.current <= 0) {
      setIsDragging(false);
      dragCounter.current = 0;
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    dragCounter.current = 0;

    if (disabled || isUploading) return;

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const filesArray = Array.from(e.dataTransfer.files);
      if (!multiple && filesArray.length > 1) {
        onFilesSelected([filesArray[0]]);
      } else {
        onFilesSelected(filesArray);
      }
      e.dataTransfer.clearData();
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const filesArray = Array.from(e.target.files);
      onFilesSelected(filesArray);
    }
    // Reset input so the same file can be selected again if needed
    e.target.value = '';
  };

  const handleClick = (e: React.MouseEvent) => {
    if (disabled || isUploading) return;
    fileInputRef.current?.click();
  };

  // Format file size nicely
  const formatSize = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const filesList: File[] = selectedFiles
    ? Array.isArray(selectedFiles)
      ? selectedFiles
      : [selectedFiles]
    : [];

  // Variant: Button / Action target
  if (variant === 'button') {
    return (
      <div
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={handleClick}
        style={{
          display: 'inline-block',
          position: 'relative',
          cursor: disabled || isUploading ? 'not-allowed' : 'pointer',
          borderRadius: '8px',
          transition: 'all 0.2s ease',
          outline: isDragging ? '2px dashed var(--accent-primary, #00b8ec)' : 'none',
          outlineOffset: '2px',
          boxShadow: isDragging ? '0 0 12px rgba(0, 184, 236, 0.4)' : 'none',
          ...style
        }}
        className={className}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={disabled || isUploading}
          onChange={handleInputChange}
          style={{ display: 'none' }}
        />
        {children || (
          <button
            type="button"
            className="btn btn-secondary"
            disabled={disabled || isUploading}
            style={{
              padding: '6px 12px',
              fontSize: '12px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              pointerEvents: 'none',
              backgroundColor: isDragging ? 'rgba(0, 184, 236, 0.15)' : undefined,
              borderColor: isDragging ? 'var(--accent-primary, #00b8ec)' : undefined
            }}
          >
            {isUploading ? <Loader2 size={14} className="animate-spin" /> : icon || <Upload size={14} />}
            {isUploading ? uploadingText : label || 'Upload'}
          </button>
        )}
      </div>
    );
  }

  // Variant: Compact (tight layouts, form grids)
  if (variant === 'compact') {
    return (
      <div
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={handleClick}
        style={{
          border: isDragging
            ? '2px dashed var(--accent-primary, #00b8ec)'
            : '1.5px dashed var(--border-color, rgba(255, 255, 255, 0.15))',
          backgroundColor: isDragging
            ? 'rgba(0, 184, 236, 0.12)'
            : 'rgba(255, 255, 255, 0.03)',
          borderRadius: '8px',
          padding: '8px 12px',
          cursor: disabled || isUploading ? 'not-allowed' : 'pointer',
          transition: 'all 0.2s ease',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          position: 'relative',
          minHeight: '38px',
          boxShadow: isDragging ? '0 0 10px rgba(0, 184, 236, 0.25)' : 'none',
          ...style
        }}
        className={className}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={disabled || isUploading}
          onChange={handleInputChange}
          style={{ display: 'none' }}
        />

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden', flex: 1 }}>
          {isUploading ? (
            <Loader2 size={16} className="animate-spin" style={{ color: 'var(--accent-primary, #00b8ec)', flexShrink: 0 }} />
          ) : (
            icon || <Upload size={16} style={{ color: isDragging ? 'var(--accent-primary, #00b8ec)' : 'var(--text-secondary, #94a3b8)', flexShrink: 0 }} />
          )}

          <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '12px' }}>
            {isUploading ? (
              <span style={{ color: 'var(--accent-primary, #00b8ec)', fontWeight: 500 }}>{uploadingText}</span>
            ) : filesList.length > 0 ? (
              <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>
                {filesList.map(f => f.name).join(', ')}
              </span>
            ) : (
              <span style={{ color: isDragging ? 'var(--accent-primary, #00b8ec)' : 'var(--text-secondary, #94a3b8)' }}>
                {isDragging ? 'Hier loslassen...' : label || 'Datei hier ablegen oder klicken'}
              </span>
            )}
          </div>
        </div>

        {filesList.length > 0 && onClearSelected && !isUploading && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClearSelected();
            }}
            title="Auswahl aufheben"
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              padding: '2px 4px',
              borderRadius: '4px',
              display: 'flex',
              alignItems: 'center'
            }}
          >
            <X size={14} />
          </button>
        )}
      </div>
    );
  }

  // Variant: Area (Default full drop box)
  return (
    <div
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={handleClick}
      style={{
        border: isDragging
          ? '2px dashed var(--accent-primary, #00b8ec)'
          : '2px dashed var(--border-color, rgba(255, 255, 255, 0.15))',
        backgroundColor: isDragging
          ? 'rgba(0, 184, 236, 0.12)'
          : 'rgba(15, 23, 42, 0.25)',
        borderRadius: '12px',
        padding: '20px 16px',
        textAlign: 'center',
        cursor: disabled || isUploading ? 'not-allowed' : 'pointer',
        transition: 'all 0.2s ease',
        position: 'relative',
        boxShadow: isDragging ? '0 0 16px rgba(0, 184, 236, 0.3)' : 'none',
        transform: isDragging ? 'scale(1.01)' : 'scale(1)',
        ...style
      }}
      className={className}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={disabled || isUploading}
        onChange={handleInputChange}
        style={{ display: 'none' }}
      />

      {isUploading ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
          <Loader2 size={28} className="animate-spin" style={{ color: 'var(--accent-primary, #00b8ec)' }} />
          <p style={{ fontSize: '13px', color: 'var(--accent-primary, #00b8ec)', fontWeight: 500, margin: 0 }}>
            {uploadingText}
          </p>
        </div>
      ) : filesList.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
          <FileText size={28} style={{ color: 'var(--accent-primary, #00b8ec)' }} />
          <div>
            {filesList.map((f, i) => (
              <div key={i} style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                {f.name} <span style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: 'normal' }}>({formatSize(f.size)})</span>
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
            <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Klicken oder weitere Dateien hierher ziehen</span>
            {onClearSelected && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onClearSelected();
                }}
                style={{
                  background: 'rgba(239, 68, 68, 0.1)',
                  border: '1px solid rgba(239, 68, 68, 0.2)',
                  color: 'var(--danger, #ef4444)',
                  cursor: 'pointer',
                  borderRadius: '4px',
                  padding: '2px 8px',
                  fontSize: '11px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
              >
                <X size={12} /> Entfernen
              </button>
            )}
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
          {icon || <Upload size={28} style={{ color: isDragging ? 'var(--accent-primary, #00b8ec)' : 'var(--text-secondary, #94a3b8)', marginBottom: '2px' }} />}
          <p style={{ fontSize: '13px', fontWeight: 500, color: isDragging ? 'var(--accent-primary, #00b8ec)' : 'var(--text-primary)', margin: 0 }}>
            {isDragging ? 'Dateien hier loslassen...' : label || 'Dateien hierher ziehen oder klicken'}
          </p>
          {hint && (
            <p style={{ fontSize: '11px', color: 'var(--text-secondary)', margin: 0 }}>
              {hint}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
