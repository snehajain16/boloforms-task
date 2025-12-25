import React from 'react';
import { motion } from 'framer-motion';
import { Trash2, PenTool, Type, Calendar, CheckSquare, Image, Info } from 'lucide-react';
import { PDFField, FieldType } from '@/types/editor';
import { normalizedToPDFPoints, A4_WIDTH_POINTS, A4_HEIGHT_POINTS } from '@/lib/coordinates';
import { Button } from '@/components/ui/button';

interface FieldPropertiesProps {
  field: PDFField | null;
  onDelete: (id: string) => void;
  onUpdate: (id: string, updates: Partial<PDFField>) => void;
}

const fieldLabels: Record<FieldType, { label: string; icon: React.ReactNode; color: string }> = {
  signature: { label: 'Signature Field', icon: <PenTool className="w-4 h-4" />, color: 'text-field-signature' },
  text: { label: 'Text Box', icon: <Type className="w-4 h-4" />, color: 'text-field-text' },
  date: { label: 'Date Picker', icon: <Calendar className="w-4 h-4" />, color: 'text-field-date' },
  checkbox: { label: 'Checkbox', icon: <CheckSquare className="w-4 h-4" />, color: 'text-field-checkbox' },
  image: { label: 'Image Box', icon: <Image className="w-4 h-4" />, color: 'text-field-image' },
};

export const FieldProperties: React.FC<FieldPropertiesProps> = ({
  field,
  onDelete,
  onUpdate,
}) => {
  if (!field) {
    return (
      <div className="w-72 bg-card border-l border-border flex flex-col h-full">
        <div className="px-4 py-4 border-b border-border">
          <h2 className="text-sm font-semibold text-foreground">Properties</h2>
        </div>
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="text-center">
            <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mx-auto mb-3">
              <Info className="w-6 h-6 text-muted-foreground" />
            </div>
            <p className="text-sm text-muted-foreground">
              Select a field to view its properties
            </p>
          </div>
        </div>
      </div>
    );
  }

  const { label, icon, color } = fieldLabels[field.type];
  const pdfCoords = normalizedToPDFPoints(
    field.normalizedX,
    field.normalizedY,
    field.normalizedWidth,
    field.normalizedHeight,
    A4_WIDTH_POINTS,
    A4_HEIGHT_POINTS
  );

  const content = (
    <>
      {/* Position Section */}
      <div>
        <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
          Position (Normalized)
        </h3>
        <div className="grid grid-cols-2 gap-2">
          <div className="bg-muted rounded-lg p-2">
            <span className="text-xs text-muted-foreground">X</span>
            <p className="text-sm font-mono text-foreground">
              {(field.normalizedX * 100).toFixed(1)}%
            </p>
          </div>
          <div className="bg-muted rounded-lg p-2">
            <span className="text-xs text-muted-foreground">Y</span>
            <p className="text-sm font-mono text-foreground">
              {(field.normalizedY * 100).toFixed(1)}%
            </p>
          </div>
        </div>
      </div>

      {/* Size Section */}
      <div>
        <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
          Size (Normalized)
        </h3>
        <div className="grid grid-cols-2 gap-2">
          <div className="bg-muted rounded-lg p-2">
            <span className="text-xs text-muted-foreground">Width</span>
            <p className="text-sm font-mono text-foreground">
              {(field.normalizedWidth * 100).toFixed(1)}%
            </p>
          </div>
          <div className="bg-muted rounded-lg p-2">
            <span className="text-xs text-muted-foreground">Height</span>
            <p className="text-sm font-mono text-foreground">
              {(field.normalizedHeight * 100).toFixed(1)}%
            </p>
          </div>
        </div>
      </div>

      {/* PDF Coordinates Section */}
      <div>
        <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
          PDF Points (72 DPI)
        </h3>
        <div className="bg-muted rounded-lg p-3 space-y-2">
          <div className="flex justify-between">
            <span className="text-xs text-muted-foreground">X (from left)</span>
            <span className="text-xs font-mono text-foreground">{pdfCoords.x.toFixed(2)} pt</span>
          </div>
          <div className="flex justify-between">
            <span className="text-xs text-muted-foreground">Y (from bottom)</span>
            <span className="text-xs font-mono text-foreground">{pdfCoords.y.toFixed(2)} pt</span>
          </div>
          <div className="flex justify-between">
            <span className="text-xs text-muted-foreground">Width</span>
            <span className="text-xs font-mono text-foreground">{pdfCoords.width.toFixed(2)} pt</span>
          </div>
          <div className="flex justify-between">
            <span className="text-xs text-muted-foreground">Height</span>
            <span className="text-xs font-mono text-foreground">{pdfCoords.height.toFixed(2)} pt</span>
          </div>
        </div>
      </div>

      {/* Page Info */}
      <div>
        <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
          Page
        </h3>
        <div className="bg-muted rounded-lg p-2">
          <p className="text-sm text-foreground">Page {field.pageNumber}</p>
        </div>
      </div>

      {/* Required Toggle */}
      <div>
        <label className="flex items-center justify-between cursor-pointer">
          <span className="text-sm font-medium text-foreground">Required Field</span>
          <input
            type="checkbox"
            checked={field.required || false}
            onChange={(e) => onUpdate(field.id, { required: e.target.checked })}
            className="w-5 h-5 accent-accent"
          />
        </label>
      </div>
    </>
  );

  // Mobile version (inside sheet)
  if (!document.querySelector('.w-72')) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 mb-4">
          <div className={`p-2 rounded-lg bg-muted ${color}`}>
            {icon}
          </div>
          <div>
            <h2 className="text-sm font-semibold text-foreground">{label}</h2>
            <p className="text-xs text-muted-foreground truncate max-w-[200px]">{field.id}</p>
          </div>
        </div>
        {content}
        <Button 
          variant="destructive" 
          className="w-full mt-4"
          onClick={() => onDelete(field.id)}
        >
          <Trash2 className="w-4 h-4 mr-2" />
          Delete Field
        </Button>
      </div>
    );
  }

  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      className="w-72 bg-card border-l border-border flex flex-col h-full"
    >
      {/* Header */}
      <div className="px-4 py-4 border-b border-border">
        <div className="flex items-center gap-2">
          <div className={`p-2 rounded-lg bg-muted ${color}`}>
            {icon}
          </div>
          <div>
            <h2 className="text-sm font-semibold text-foreground">{label}</h2>
            <p className="text-xs text-muted-foreground truncate max-w-[180px]">{field.id}</p>
          </div>
        </div>
      </div>

      {/* Properties */}
      <div className="flex-1 p-4 space-y-4 overflow-y-auto scrollbar-thin">
        {content}
      </div>

      {/* Actions */}
      <div className="p-4 border-t border-border">
        <Button 
          variant="destructive" 
          className="w-full"
          onClick={() => onDelete(field.id)}
        >
          <Trash2 className="w-4 h-4 mr-2" />
          Delete Field
        </Button>
      </div>
    </motion.div>
  );
};
