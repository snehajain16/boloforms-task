import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut, Maximize2, FileCheck, Menu, Loader2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DraggableField } from '@/components/DraggableField';
import { PDFField, FieldType, DocumentState } from '@/types/editor';
import { coordinateConverter } from '@/lib/coordinates';
import 'react-pdf/dist/esm/Page/AnnotationLayer.css';

// Configure PDF.js worker
pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

interface PDFViewerProps {
  pdfUrl: string;
  documentState: DocumentState;
  onDocumentLoad: (totalPages: number) => void;
  onFieldsUpdate: (fields: PDFField[]) => void;
  onPageChange: (page: number) => void;
  onZoomChange: (zoom: number) => void;
  draggingFieldType: FieldType | null;
  selectedFieldId: string | null;
  onFieldSelect: (id: string | null) => void;
  onOpenSignature: (fieldId: string) => void;
  onSign: () => void;
  isSigning?: boolean;
  isMobile?: boolean;
  onToggleSidebar?: () => void;
}

const DEFAULT_WIDTH = 612;

export const PDFViewer: React.FC<PDFViewerProps> = ({
  pdfUrl,
  documentState,
  onDocumentLoad,
  onFieldsUpdate,
  onPageChange,
  onZoomChange,
  draggingFieldType,
  selectedFieldId,
  onFieldSelect,
  onOpenSignature,
  onSign,
  isSigning = false,
  isMobile = false,
  onToggleSidebar,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const [pageSize, setPageSize] = useState({ width: 0, height: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [isDragOver, setIsDragOver] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const { currentPage, totalPages, zoom, fields } = documentState;

  const [containerWidth, setContainerWidth] = useState(DEFAULT_WIDTH);

  useEffect(() => {
    const updateContainerWidth = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const availableWidth = rect.width - (isMobile ? 32 : 80);
        setContainerWidth(Math.min(availableWidth, 800));
      }
    };

    updateContainerWidth();
    window.addEventListener('resize', updateContainerWidth);
    return () => window.removeEventListener('resize', updateContainerWidth);
  }, [isMobile]);

  const scaledWidth = containerWidth * zoom;

  const handleDocumentLoadSuccess = ({ numPages }: { numPages: number }) => {
    onDocumentLoad(numPages);
    setIsLoading(false);
    setLoadError(null);
  };

  const handleDocumentLoadError = (error: Error) => {
    console.error('PDF load error:', error);
    setLoadError('Failed to load PDF. Try uploading a different file.');
    setIsLoading(false);
  };

  const handlePageLoadSuccess = ({ width, height }: { width: number; height: number }) => {
    setPageSize({ width, height });
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);

    if (!draggingFieldType || !pageRef.current) return;

    const pageRect = pageRef.current.getBoundingClientRect();
    const dropX = e.clientX - pageRect.left;
    const dropY = e.clientY - pageRect.top;

    const normalized = coordinateConverter.cssToNormalized(
      dropX,
      dropY,
      pageRect.width,
      pageRect.height
    );

    const defaultSizes: Record<FieldType, { width: number; height: number }> = {
      signature: { width: 0.25, height: 0.08 },
      text: { width: 0.3, height: 0.05 },
      date: { width: 0.2, height: 0.04 },
      checkbox: { width: 0.12, height: 0.04 },
      image: { width: 0.2, height: 0.15 },
    };

    const size = defaultSizes[draggingFieldType];

    const adjustedX = Math.max(0, Math.min(normalized.x - size.width / 2, 1 - size.width));
    const adjustedY = Math.max(0, Math.min(normalized.y - size.height / 2, 1 - size.height));

    const newField: PDFField = {
      id: `field-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      type: draggingFieldType,
      normalizedX: adjustedX,
      normalizedY: adjustedY,
      normalizedWidth: size.width,
      normalizedHeight: size.height,
      pageNumber: currentPage,
      required: draggingFieldType === 'signature',
    };

    onFieldsUpdate([...fields, newField]);
    onFieldSelect(newField.id);
  }, [draggingFieldType, currentPage, fields, onFieldsUpdate, onFieldSelect]);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (draggingFieldType) {
      setIsDragOver(true);
    }
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleFieldUpdate = (id: string, updates: Partial<PDFField>) => {
    const updatedFields = fields.map(f => 
      f.id === id ? { ...f, ...updates } : f
    );
    onFieldsUpdate(updatedFields);
  };

  const handleFieldDelete = (id: string) => {
    onFieldsUpdate(fields.filter(f => f.id !== id));
    if (selectedFieldId === id) {
      onFieldSelect(null);
    }
  };

  const handleContainerClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget || e.target === pageRef.current) {
      onFieldSelect(null);
    }
  };

  const currentPageFields = fields.filter(f => f.pageNumber === currentPage);

  return (
    <div className="flex-1 flex flex-col bg-muted/30 overflow-hidden">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-2 md:px-4 py-2 md:py-3 bg-card border-b border-border gap-2">
        {/* Mobile menu toggle */}
        {isMobile && onToggleSidebar && (
          <Button 
            variant="outline" 
            size="icon-sm"
            onClick={onToggleSidebar}
          >
            <Menu className="w-4 h-4" />
          </Button>
        )}

        {/* Page navigation */}
        <div className="flex items-center gap-1 md:gap-2">
          <Button 
            variant="outline" 
            size="icon-sm"
            onClick={() => onPageChange(Math.max(1, currentPage - 1))}
            disabled={currentPage <= 1}
          >
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <span className="text-xs md:text-sm font-medium text-foreground min-w-[60px] md:min-w-[80px] text-center">
            {currentPage} / {totalPages}
          </span>
          <Button 
            variant="outline" 
            size="icon-sm"
            onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
            disabled={currentPage >= totalPages}
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>

        {/* Zoom controls */}
        <div className="flex items-center gap-1 md:gap-2">
          <Button 
            variant="outline" 
            size="icon-sm"
            onClick={() => onZoomChange(Math.max(0.5, zoom - 0.1))}
            disabled={zoom <= 0.5}
          >
            <ZoomOut className="w-4 h-4" />
          </Button>
          <span className="text-xs md:text-sm font-medium text-foreground min-w-[40px] text-center hidden sm:block">
            {Math.round(zoom * 100)}%
          </span>
          <Button 
            variant="outline" 
            size="icon-sm"
            onClick={() => onZoomChange(Math.min(2, zoom + 0.1))}
            disabled={zoom >= 2}
          >
            <ZoomIn className="w-4 h-4" />
          </Button>
          <Button 
            variant="outline" 
            size="icon-sm"
            onClick={() => onZoomChange(1)}
            className="hidden sm:flex"
          >
            <Maximize2 className="w-4 h-4" />
          </Button>
        </div>

        {/* Sign button */}
        <Button variant="accent" onClick={onSign} size={isMobile ? "sm" : "default"} disabled={isSigning}>
          {isSigning ? <Loader2 className="w-4 h-4 md:mr-2 animate-spin" /> : <FileCheck className="w-4 h-4 md:mr-2" />}
          <span className="hidden md:inline">{isSigning ? 'Signing...' : 'Sign Document'}</span>
        </Button>
      </div>

      {/* PDF Container */}
      <div 
        ref={containerRef}
        className="flex-1 overflow-auto p-4 md:p-8 flex justify-center scrollbar-thin"
        onClick={handleContainerClick}
      >
        <div
          ref={pageRef}
          className={`relative bg-card shadow-xl rounded-lg overflow-hidden transition-all duration-200 ${isDragOver ? 'ring-4 ring-accent ring-offset-4' : ''}`}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          style={{ width: scaledWidth }}
        >
          {isLoading && !loadError && (
            <div className="absolute inset-0 flex items-center justify-center bg-background min-h-[400px]">
              <div className="flex flex-col items-center gap-3">
                <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin" />
                <span className="text-sm text-muted-foreground">Loading PDF...</span>
              </div>
            </div>
          )}

          {loadError && (
            <div className="absolute inset-0 flex items-center justify-center bg-background min-h-[400px]">
              <div className="flex flex-col items-center gap-3 text-center p-4">
                <div className="w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center">
                  <X className="w-6 h-6 text-destructive" />
                </div>
                <span className="text-sm text-muted-foreground">{loadError}</span>
              </div>
            </div>
          )}

          <Document
            file={pdfUrl}
            onLoadSuccess={handleDocumentLoadSuccess}
            onLoadError={handleDocumentLoadError}
            loading={null}
          >
            <Page
              pageNumber={currentPage}
              width={scaledWidth}
              onLoadSuccess={handlePageLoadSuccess}
              renderTextLayer={false}
              renderAnnotationLayer={false}
            />
          </Document>

          {/* Drop Zone Overlay */}
          <AnimatePresence>
            {isDragOver && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-accent/10 border-2 border-dashed border-accent flex items-center justify-center"
              >
                <span className="text-accent font-medium text-lg">Drop field here</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Fields Overlay */}
          {!isLoading && pageSize.width > 0 && (
            <div className="absolute inset-0" style={{ pointerEvents: 'none' }}>
              <div style={{ pointerEvents: 'auto' }}>
                {currentPageFields.map(field => (
                  <DraggableField
                    key={field.id}
                    field={field}
                    containerWidth={scaledWidth}
                    containerHeight={(scaledWidth / pageSize.width) * pageSize.height}
                    isSelected={selectedFieldId === field.id}
                    onSelect={onFieldSelect}
                    onUpdate={handleFieldUpdate}
                    onDelete={handleFieldDelete}
                    onOpenSignature={onOpenSignature}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
