import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { PenTool, Type, Calendar, CheckSquare, Image, Trash2, Move } from 'lucide-react';
import { PDFField, FieldType, Size, Position } from '@/types/editor';
import { coordinateConverter } from '@/lib/coordinates';

interface DraggableFieldProps {
  field: PDFField;
  containerWidth: number;
  containerHeight: number;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onUpdate: (id: string, updates: Partial<PDFField>) => void;
  onDelete: (id: string) => void;
  onOpenSignature: (fieldId: string) => void;
}

const fieldIcons: Record<FieldType, React.ReactNode> = {
  signature: <PenTool className="w-4 h-4" />,
  text: <Type className="w-4 h-4" />,
  date: <Calendar className="w-4 h-4" />,
  checkbox: <CheckSquare className="w-4 h-4" />,
  image: <Image className="w-4 h-4" />,
};

const fieldColors: Record<FieldType, string> = {
  signature: 'field-signature',
  text: 'field-text',
  date: 'field-date',
  checkbox: 'field-checkbox',
  image: 'field-image',
};

const MIN_SIZE = 40;

export const DraggableField: React.FC<DraggableFieldProps> = ({
  field,
  containerWidth,
  containerHeight,
  isSelected,
  onSelect,
  onUpdate,
  onDelete,
  onOpenSignature,
}) => {
  const fieldRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [dragOffset, setDragOffset] = useState<Position>({ x: 0, y: 0 });
  const [textValue, setTextValue] = useState(field.value || '');

  // Calculate CSS position and size from normalized values
  const position = coordinateConverter.normalizedToCSS(
    field.normalizedX,
    field.normalizedY,
    containerWidth,
    containerHeight
  );
  
  const size = coordinateConverter.normalizedSizeToCSS(
    field.normalizedWidth,
    field.normalizedHeight,
    containerWidth,
    containerHeight
  );

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onSelect(field.id);
    
    const rect = fieldRef.current?.getBoundingClientRect();
    if (rect) {
      setDragOffset({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      });
    }
    setIsDragging(true);
  }, [field.id, onSelect]);

  const handleResizeMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onSelect(field.id);
    setIsResizing(true);
  }, [field.id, onSelect]);

  useEffect(() => {
    if (!isDragging && !isResizing) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (isDragging && fieldRef.current) {
        const parent = fieldRef.current.parentElement;
        if (!parent) return;

        const parentRect = parent.getBoundingClientRect();
        let newX = e.clientX - parentRect.left - dragOffset.x;
        let newY = e.clientY - parentRect.top - dragOffset.y;

        // Clamp to container bounds
        newX = Math.max(0, Math.min(newX, containerWidth - size.width));
        newY = Math.max(0, Math.min(newY, containerHeight - size.height));

        // Convert to normalized coordinates
        const normalized = coordinateConverter.cssToNormalized(
          newX,
          newY,
          containerWidth,
          containerHeight
        );

        onUpdate(field.id, {
          normalizedX: normalized.x,
          normalizedY: normalized.y,
        });
      }

      if (isResizing && fieldRef.current) {
        const parent = fieldRef.current.parentElement;
        if (!parent) return;

        const parentRect = parent.getBoundingClientRect();
        let newWidth = e.clientX - parentRect.left - position.x;
        let newHeight = e.clientY - parentRect.top - position.y;

        // Enforce minimum size
        newWidth = Math.max(MIN_SIZE, Math.min(newWidth, containerWidth - position.x));
        newHeight = Math.max(MIN_SIZE, Math.min(newHeight, containerHeight - position.y));

        // Convert to normalized size
        const normalizedSize = coordinateConverter.cssSizeToNormalized(
          newWidth,
          newHeight,
          containerWidth,
          containerHeight
        );

        onUpdate(field.id, {
          normalizedWidth: normalizedSize.width,
          normalizedHeight: normalizedSize.height,
        });
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
      setIsResizing(false);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, isResizing, dragOffset, position, size, containerWidth, containerHeight, field.id, onUpdate]);

  const handleDoubleClick = () => {
    if (field.type === 'signature') {
      onOpenSignature(field.id);
    }
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setTextValue(e.target.value);
    onUpdate(field.id, { value: e.target.value });
  };

  const handleCheckboxChange = () => {
    const newValue = field.value === 'checked' ? '' : 'checked';
    onUpdate(field.id, { value: newValue });
  };

  const handleDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onUpdate(field.id, { value: e.target.value });
  };

  const colorClass = fieldColors[field.type];

  return (
    <motion.div
      ref={fieldRef}
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ 
        opacity: 1, 
        scale: 1,
        boxShadow: isSelected ? '0 0 0 2px hsl(var(--accent))' : 'none',
      }}
      className={`absolute rounded-lg ${isDragging || isResizing ? 'z-50' : 'z-10'}`}
      style={{
        left: position.x,
        top: position.y,
        width: size.width,
        height: size.height,
        cursor: isDragging ? 'grabbing' : 'grab',
      }}
      onMouseDown={handleMouseDown}
      onDoubleClick={handleDoubleClick}
    >
      {/* Field Content */}
      <div 
        className={`w-full h-full rounded-lg border-2 ${isSelected ? 'border-solid border-accent' : 'border-dashed'} flex items-center justify-center transition-all duration-150`}
        style={{
          borderColor: isSelected ? undefined : `hsl(var(--${colorClass}))`,
          backgroundColor: isSelected ? 'hsl(var(--accent) / 0.1)' : `hsl(var(--${colorClass}) / 0.1)`,
        }}
      >
        {/* Signature Field */}
        {field.type === 'signature' && (
          field.value ? (
            <img 
              src={field.value} 
              alt="Signature" 
              className="max-w-full max-h-full object-contain p-2"
              draggable={false}
            />
          ) : (
            <div className="flex flex-col items-center gap-1 text-muted-foreground">
              <PenTool className="w-5 h-5" style={{ color: `hsl(var(--${colorClass}))` }} />
              <span className="text-xs">Double-click to sign</span>
            </div>
          )
        )}

        {/* Text Field */}
        {field.type === 'text' && (
          <textarea
            value={textValue}
            onChange={handleTextChange}
            placeholder="Enter text..."
            className="w-full h-full p-2 bg-transparent border-none outline-none resize-none text-sm text-foreground placeholder:text-muted-foreground"
            onMouseDown={(e) => e.stopPropagation()}
          />
        )}

        {/* Date Field */}
        {field.type === 'date' && (
          <input
            type="date"
            value={field.value || ''}
            onChange={handleDateChange}
            className="w-full h-full p-2 bg-transparent border-none outline-none text-sm text-foreground"
            onMouseDown={(e) => e.stopPropagation()}
          />
        )}

        {/* Checkbox Field */}
        {field.type === 'checkbox' && (
          <label 
            className="flex items-center gap-2 cursor-pointer"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <input
              type="checkbox"
              checked={field.value === 'checked'}
              onChange={handleCheckboxChange}
              className="w-5 h-5 accent-accent"
            />
            <span className="text-sm text-foreground">Check</span>
          </label>
        )}

        {/* Image Field */}
        {field.type === 'image' && (
          field.value ? (
            <img 
              src={field.value} 
              alt="Uploaded" 
              className="max-w-full max-h-full object-contain p-2"
              draggable={false}
            />
          ) : (
            <div className="flex flex-col items-center gap-1 text-muted-foreground">
              <Image className="w-5 h-5" style={{ color: `hsl(var(--${colorClass}))` }} />
              <span className="text-xs">Image</span>
            </div>
          )
        )}
      </div>

      {/* Selected Controls */}
      {isSelected && (
        <>
          {/* Delete Button */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete(field.id);
            }}
            className="absolute -top-3 -right-3 w-6 h-6 bg-destructive text-destructive-foreground rounded-full flex items-center justify-center shadow-md hover:bg-destructive/90 transition-colors"
          >
            <Trash2 className="w-3 h-3" />
          </button>

          {/* Move Indicator */}
          <div className="absolute -top-3 -left-3 w-6 h-6 bg-accent text-accent-foreground rounded-full flex items-center justify-center shadow-md">
            <Move className="w-3 h-3" />
          </div>

          {/* Resize Handle */}
          <div
            onMouseDown={handleResizeMouseDown}
            className="absolute -bottom-2 -right-2 w-5 h-5 bg-accent rounded-full cursor-se-resize flex items-center justify-center shadow-md hover:scale-110 transition-transform"
          >
            <div className="w-2 h-2 border-r-2 border-b-2 border-accent-foreground" />
          </div>
        </>
      )}
    </motion.div>
  );
};
