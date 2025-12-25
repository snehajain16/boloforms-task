import React, { useState, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FileText, Shield, Hash, CheckCircle, Upload, X, Loader2 } from 'lucide-react';
import { PDFViewer } from '@/components/PDFViewer';
import { FieldToolbar } from '@/components/FieldToolbar';
import { FieldProperties } from '@/components/FieldProperties';
import { SignatureModal } from '@/components/SignatureModal';
import { DocumentState, FieldType, PDFField, SignatureData } from '@/types/editor';
import { normalizedToPDFPoints, A4_WIDTH_POINTS, A4_HEIGHT_POINTS } from '@/lib/coordinates';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { useIsMobile } from '@/hooks/use-mobile';
import { supabase } from '@/integrations/supabase/client';

const SAMPLE_PDF_URL = '/sample.pdf';

const initialDocumentState: DocumentState = {
  id: 'doc-1',
  name: 'Sample Document',
  fields: [],
  currentPage: 1,
  totalPages: 1,
  zoom: 1,
};

export const SignatureEditor: React.FC = () => {
  const [documentState, setDocumentState] = useState<DocumentState>(initialDocumentState);
  const [draggingFieldType, setDraggingFieldType] = useState<FieldType | null>(null);
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null);
  const [isSignatureModalOpen, setIsSignatureModalOpen] = useState(false);
  const [pendingSignatureFieldId, setPendingSignatureFieldId] = useState<string | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string>(SAMPLE_PDF_URL);
  const [pdfBase64, setPdfBase64] = useState<string>('');
  const [showSidebar, setShowSidebar] = useState(false);
  const [showProperties, setShowProperties] = useState(false);
  const [isSigning, setIsSigning] = useState(false);
  const { toast } = useToast();
  const isMobile = useIsMobile();

  const selectedField = documentState.fields.find(f => f.id === selectedFieldId) || null;

  // Auto-show properties on field selection
  useEffect(() => {
    if (selectedFieldId && isMobile) {
      setShowProperties(true);
    }
  }, [selectedFieldId, isMobile]);

  // Load sample PDF as base64 on mount
  useEffect(() => {
    const loadSamplePdf = async () => {
      try {
        const response = await fetch(SAMPLE_PDF_URL);
        const blob = await response.blob();
        const reader = new FileReader();
        reader.onload = () => {
          setPdfBase64(reader.result as string);
        };
        reader.readAsDataURL(blob);
      } catch (error) {
        console.error('Failed to load sample PDF:', error);
      }
    };
    loadSamplePdf();
  }, []);

  const handleDocumentLoad = useCallback((totalPages: number) => {
    setDocumentState(prev => ({ ...prev, totalPages }));
  }, []);

  const handleFieldsUpdate = useCallback((fields: PDFField[]) => {
    setDocumentState(prev => ({ ...prev, fields }));
  }, []);

  const handlePageChange = useCallback((page: number) => {
    setDocumentState(prev => ({ ...prev, currentPage: page }));
    setSelectedFieldId(null);
  }, []);

  const handleZoomChange = useCallback((zoom: number) => {
    setDocumentState(prev => ({ ...prev, zoom }));
  }, []);

  const handleFieldUpdate = useCallback((id: string, updates: Partial<PDFField>) => {
    setDocumentState(prev => ({
      ...prev,
      fields: prev.fields.map(f => f.id === id ? { ...f, ...updates } : f),
    }));
  }, []);

  const handleFieldDelete = useCallback((id: string) => {
    setDocumentState(prev => ({
      ...prev,
      fields: prev.fields.filter(f => f.id !== id),
    }));
    if (selectedFieldId === id) {
      setSelectedFieldId(null);
    }
  }, [selectedFieldId]);

  const handleOpenSignature = useCallback((fieldId: string) => {
    setPendingSignatureFieldId(fieldId);
    setIsSignatureModalOpen(true);
  }, []);

  const handleSignatureSave = useCallback((signature: SignatureData) => {
    if (pendingSignatureFieldId) {
      handleFieldUpdate(pendingSignatureFieldId, { value: signature.dataUrl });
      toast({
        title: "Signature Applied",
        description: "Your signature has been added to the field.",
      });
    }
    setPendingSignatureFieldId(null);
  }, [pendingSignatureFieldId, handleFieldUpdate, toast]);

  const handleFileUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.type === 'application/pdf') {
      const url = URL.createObjectURL(file);
      setPdfUrl(url);
      
      // Also read as base64 for backend
      const reader = new FileReader();
      reader.onload = () => {
        setPdfBase64(reader.result as string);
      };
      reader.readAsDataURL(file);
      
      setDocumentState(prev => ({
        ...prev,
        name: file.name,
        fields: [],
        currentPage: 1,
      }));
      toast({
        title: "PDF Loaded",
        description: `${file.name} has been loaded successfully.`,
      });
    }
  }, [toast]);

  const handleSign = useCallback(async () => {
    const signatureFields = documentState.fields.filter(f => f.type === 'signature' && f.required);
    const unsignedFields = signatureFields.filter(f => !f.value);

    if (unsignedFields.length > 0) {
      toast({
        title: "Missing Signatures",
        description: `Please complete ${unsignedFields.length} required signature field(s).`,
        variant: "destructive",
      });
      return;
    }

    if (!pdfBase64) {
      toast({
        title: "PDF Not Ready",
        description: "Please wait for the PDF to load.",
        variant: "destructive",
      });
      return;
    }

    setIsSigning(true);

    try {
      // Prepare field data for backend
      const fieldsPayload = documentState.fields.map(field => ({
        type: field.type,
        pageNumber: field.pageNumber,
        x: field.normalizedX,
        y: field.normalizedY,
        width: field.normalizedWidth,
        height: field.normalizedHeight,
        value: field.value,
      }));

      console.log('📄 Sending to backend:', {
        documentId: documentState.id,
        fieldsCount: fieldsPayload.length,
      });

      // Call the edge function
      const { data, error } = await supabase.functions.invoke('sign-pdf', {
        body: {
          documentId: documentState.id,
          pdfBase64: pdfBase64,
          fields: fieldsPayload,
        },
      });

      if (error) {
        throw error;
      }

      console.log('✅ Backend response:', data);

      // Open the signed PDF in a new tab
      if (data.signedPdfBase64) {
        const link = document.createElement('a');
        link.href = data.signedPdfBase64;
        link.download = `signed_${documentState.name}`;
        link.click();
      }

      toast({
        title: "Document Signed Successfully!",
        description: `SHA-256 Hashes recorded. Original: ${data.hashes?.original?.slice(0, 16)}... | Signed: ${data.hashes?.signed?.slice(0, 16)}...`,
      });

    } catch (error) {
      console.error('Signing error:', error);
      toast({
        title: "Signing Failed",
        description: error instanceof Error ? error.message : "An error occurred while signing the document.",
        variant: "destructive",
      });
    } finally {
      setIsSigning(false);
    }
  }, [documentState, pdfBase64, toast]);

  const handleToggleSidebar = () => {
    setShowSidebar(!showSidebar);
    if (!showSidebar) setShowProperties(false);
  };

  return (
    <div className="h-screen flex flex-col bg-background overflow-hidden">
      {/* Header */}
      <header className="flex items-center justify-between px-3 md:px-6 py-3 md:py-4 bg-card border-b border-border gap-2">
        <div className="flex items-center gap-2 md:gap-4">
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="flex items-center gap-2 md:gap-3"
          >
            <div className="p-1.5 md:p-2 rounded-lg bg-accent/10">
              <FileText className="w-5 h-5 md:w-6 md:h-6 text-accent" />
            </div>
            <div className="hidden sm:block">
              <h1 className="text-base md:text-lg font-semibold text-foreground">BoloForms Signature Engine</h1>
              <p className="text-xs text-muted-foreground">Drag fields • Resize • Sign documents</p>
            </div>
            <h1 className="text-sm font-semibold text-foreground sm:hidden">BoloForms</h1>
          </motion.div>
        </div>

        <div className="flex items-center gap-2 md:gap-4">
          <label className="cursor-pointer">
            <input
              type="file"
              accept="application/pdf"
              onChange={handleFileUpload}
              className="hidden"
            />
            <Button variant="outline" size={isMobile ? "sm" : "default"} asChild>
              <span>
                <Upload className="w-4 h-4 md:mr-2" />
                <span className="hidden md:inline">Upload PDF</span>
              </span>
            </Button>
          </label>
          <div className="hidden lg:flex items-center gap-2 text-sm text-muted-foreground">
            <Shield className="w-4 h-4" />
            <span>SHA-256</span>
          </div>
          <div className="hidden lg:flex items-center gap-2 text-sm text-muted-foreground">
            <Hash className="w-4 h-4" />
            <span>Audit Trail</span>
          </div>
          {documentState.fields.length > 0 && (
            <motion.div 
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="flex items-center gap-1 md:gap-2 text-xs md:text-sm text-success"
            >
              <CheckCircle className="w-4 h-4" />
              <span>{documentState.fields.length}</span>
            </motion.div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Left Sidebar - Field Toolbar */}
        {!isMobile && (
          <FieldToolbar
            onDragStart={setDraggingFieldType}
            onDragEnd={() => setDraggingFieldType(null)}
          />
        )}

        {/* Mobile Sidebar Overlay */}
        <AnimatePresence>
          {isMobile && showSidebar && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-foreground/50 z-40"
                onClick={() => setShowSidebar(false)}
              />
              <motion.div
                initial={{ x: -280 }}
                animate={{ x: 0 }}
                exit={{ x: -280 }}
                transition={{ type: 'spring', damping: 25, stiffness: 300 }}
                className="absolute left-0 top-0 bottom-0 z-50"
              >
                <div className="relative h-full">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setShowSidebar(false)}
                    className="absolute top-2 right-2 z-10"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                  <FieldToolbar
                    onDragStart={(type) => {
                      setDraggingFieldType(type);
                      setShowSidebar(false);
                    }}
                    onDragEnd={() => setDraggingFieldType(null)}
                  />
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>

        {/* PDF Viewer */}
        <PDFViewer
          pdfUrl={pdfUrl}
          documentState={documentState}
          onDocumentLoad={handleDocumentLoad}
          onFieldsUpdate={handleFieldsUpdate}
          onPageChange={handlePageChange}
          onZoomChange={handleZoomChange}
          draggingFieldType={draggingFieldType}
          selectedFieldId={selectedFieldId}
          onFieldSelect={setSelectedFieldId}
          onOpenSignature={handleOpenSignature}
          onSign={handleSign}
          isSigning={isSigning}
          isMobile={isMobile}
          onToggleSidebar={handleToggleSidebar}
        />

        {/* Right Sidebar - Field Properties */}
        {!isMobile && (
          <FieldProperties
            field={selectedField}
            onDelete={handleFieldDelete}
            onUpdate={handleFieldUpdate}
          />
        )}

        {/* Mobile Properties Panel */}
        <AnimatePresence>
          {isMobile && showProperties && selectedField && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-foreground/50 z-40"
                onClick={() => setShowProperties(false)}
              />
              <motion.div
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={{ type: 'spring', damping: 25, stiffness: 300 }}
                className="absolute left-0 right-0 bottom-0 z-50 max-h-[70vh] bg-card rounded-t-2xl shadow-xl overflow-hidden"
              >
                <div className="flex items-center justify-between px-4 py-3 border-b border-border">
                  <span className="font-medium text-foreground">Field Properties</span>
                  <Button variant="ghost" size="icon-sm" onClick={() => setShowProperties(false)}>
                    <X className="w-4 h-4" />
                  </Button>
                </div>
                <div className="p-4 overflow-y-auto max-h-[calc(70vh-60px)]">
                  <FieldProperties
                    field={selectedField}
                    onDelete={(id) => {
                      handleFieldDelete(id);
                      setShowProperties(false);
                    }}
                    onUpdate={handleFieldUpdate}
                  />
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>

      {/* Signature Modal */}
      <SignatureModal
        isOpen={isSignatureModalOpen}
        onClose={() => {
          setIsSignatureModalOpen(false);
          setPendingSignatureFieldId(null);
        }}
        onSave={handleSignatureSave}
      />
    </div>
  );
};
