import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { PenTool, Type, Calendar, CheckSquare, Image, GripVertical } from 'lucide-react';
import { FieldType } from '@/types/editor';

interface FieldToolbarProps {
  onDragStart: (type: FieldType) => void;
  onDragEnd: () => void;
}

interface FieldOption {
  type: FieldType;
  label: string;
  icon: React.ReactNode;
  colorClass: string;
  bgClass: string;
}

const fieldOptions: FieldOption[] = [
  {
    type: 'signature',
    label: 'Signature',
    icon: <PenTool className="w-4 h-4" />,
    colorClass: 'text-field-signature',
    bgClass: 'bg-field-signature/10 hover:bg-field-signature/20 border-field-signature/30',
  },
  {
    type: 'text',
    label: 'Text Box',
    icon: <Type className="w-4 h-4" />,
    colorClass: 'text-field-text',
    bgClass: 'bg-field-text/10 hover:bg-field-text/20 border-field-text/30',
  },
  {
    type: 'date',
    label: 'Date',
    icon: <Calendar className="w-4 h-4" />,
    colorClass: 'text-field-date',
    bgClass: 'bg-field-date/10 hover:bg-field-date/20 border-field-date/30',
  },
  {
    type: 'checkbox',
    label: 'Checkbox',
    icon: <CheckSquare className="w-4 h-4" />,
    colorClass: 'text-field-checkbox',
    bgClass: 'bg-field-checkbox/10 hover:bg-field-checkbox/20 border-field-checkbox/30',
  },
  {
    type: 'image',
    label: 'Image',
    icon: <Image className="w-4 h-4" />,
    colorClass: 'text-field-image',
    bgClass: 'bg-field-image/10 hover:bg-field-image/20 border-field-image/30',
  },
];

export const FieldToolbar: React.FC<FieldToolbarProps> = ({ onDragStart, onDragEnd }) => {
  const renderFieldItems = useMemo(() => {
    return fieldOptions.map((field, index) => (
      <motion.div
        key={field.type}
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: index * 0.05 }}
        draggable
        onDragStart={() => onDragStart(field.type)}
        onDragEnd={onDragEnd}
        className={`flex items-center gap-3 px-3 py-2.5 rounded-lg border cursor-grab active:cursor-grabbing transition-all duration-200 ${field.bgClass}`}
      >
        <GripVertical className="w-3 h-3 text-muted-foreground" />
        <div className={field.colorClass}>{field.icon}</div>
        <span className="text-sm font-medium text-foreground">{field.label}</span>
      </motion.div>
    ));
  }, [onDragStart, onDragEnd]);

  return (
    <div className="w-64 bg-card border-r border-border flex flex-col h-full">
      {/* Header */}
      <div className="px-4 py-4 border-b border-border">
        <h2 className="text-sm font-semibold text-foreground">Fields</h2>
        <p className="text-xs text-muted-foreground mt-1">Drag and drop onto the PDF</p>
      </div>

      {/* Field List */}
      <div className="flex-1 p-4 space-y-2 overflow-y-auto scrollbar-thin">
        {renderFieldItems}
      </div>

      {/* Instructions */}
      <div className="p-4 border-t border-border bg-muted/30">
        <div className="text-xs text-muted-foreground space-y-1">
          <p>💡 <strong>Tip:</strong> Drag fields onto the PDF</p>
          <p>📏 Resize by dragging corners</p>
          <p>🖱️ Click a field to select it</p>
        </div>
      </div>
    </div>
  );
};
