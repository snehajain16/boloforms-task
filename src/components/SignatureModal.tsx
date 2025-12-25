import React, { useRef, useEffect, useState } from 'react';
import SignatureCanvas from 'react-signature-canvas';
import { motion, AnimatePresence } from 'framer-motion';
import { X, RotateCcw, Check, PenTool } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SignatureData } from '@/types/editor';

interface SignatureModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (signature: SignatureData) => void;
}

export const SignatureModal: React.FC<SignatureModalProps> = ({
  isOpen,
  onClose,
  onSave,
}) => {
  const sigCanvas = useRef<SignatureCanvas>(null);
  const [isEmpty, setIsEmpty] = useState(true);

  useEffect(() => {
    if (!isOpen && sigCanvas.current) {
      sigCanvas.current.clear();
      setIsEmpty(true);
    }
  }, [isOpen]);

  const handleClear = () => {
    sigCanvas.current?.clear();
    setIsEmpty(true);
  };

  const handleSave = () => {
    if (sigCanvas.current && !sigCanvas.current.isEmpty()) {
      const dataUrl = sigCanvas.current.toDataURL('image/png');
      onSave({
        dataUrl,
        timestamp: new Date(),
      });
      onClose();
    }
  };

  const handleEnd = () => {
    setIsEmpty(sigCanvas.current?.isEmpty() ?? true);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/50 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="w-full max-w-lg mx-4 bg-card rounded-xl shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-border">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-field-signature/10">
                  <PenTool className="w-5 h-5 text-field-signature" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-foreground">Draw Your Signature</h2>
                  <p className="text-sm text-muted-foreground">Sign in the box below</p>
                </div>
              </div>
              <Button variant="ghost" size="icon-sm" onClick={onClose}>
                <X className="w-4 h-4" />
              </Button>
            </div>

            {/* Canvas Area */}
            <div className="p-6">
              <div className="relative border-2 border-dashed border-field-signature/50 rounded-lg overflow-hidden bg-background">
                <SignatureCanvas
                  ref={sigCanvas}
                  canvasProps={{
                    className: 'w-full h-48',
                    style: { width: '100%', height: '192px' },
                  }}
                  penColor="hsl(222, 47%, 20%)"
                  onEnd={handleEnd}
                />
                {isEmpty && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <p className="text-muted-foreground text-sm">Sign here...</p>
                  </div>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-2 text-center">
                Use your mouse or touch to draw your signature
              </p>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between px-6 py-4 border-t border-border bg-muted/30">
              <Button variant="outline" onClick={handleClear} disabled={isEmpty}>
                <RotateCcw className="w-4 h-4 mr-2" />
                Clear
              </Button>
              <div className="flex gap-2">
                <Button variant="secondary" onClick={onClose}>
                  Cancel
                </Button>
                <Button variant="accent" onClick={handleSave} disabled={isEmpty}>
                  <Check className="w-4 h-4 mr-2" />
                  Apply Signature
                </Button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
