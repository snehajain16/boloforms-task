export type FieldType = 'signature' | 'text' | 'date' | 'checkbox' | 'image';

export interface Position {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface PDFField {
  id: string;
  type: FieldType;
  // Normalized coordinates (0-1) relative to page dimensions
  // This ensures responsiveness across different screen sizes
  normalizedX: number;
  normalizedY: number;
  normalizedWidth: number;
  normalizedHeight: number;
  pageNumber: number;
  value?: string;
  label?: string;
  required?: boolean;
}

export interface PDFDimensions {
  width: number;
  height: number;
  scale: number;
}

export interface CoordinateConversion {
  // CSS pixels to PDF points (72 DPI)
  // PDF coordinate system: origin at bottom-left
  // CSS coordinate system: origin at top-left
  cssToPoints: (cssX: number, cssY: number, pageHeight: number, scale: number) => { x: number; y: number };
  // Normalized coordinates to CSS pixels
  normalizedToCSS: (normX: number, normY: number, containerWidth: number, containerHeight: number) => Position;
  // CSS pixels to normalized coordinates
  cssToNormalized: (cssX: number, cssY: number, containerWidth: number, containerHeight: number) => Position;
  // Normalized size to CSS size
  normalizedSizeToCSS: (normWidth: number, normHeight: number, containerWidth: number, containerHeight: number) => Size;
  // CSS size to normalized size
  cssSizeToNormalized: (cssWidth: number, cssHeight: number, containerWidth: number, containerHeight: number) => Size;
}

export interface DocumentState {
  id: string;
  name: string;
  originalHash?: string;
  signedHash?: string;
  fields: PDFField[];
  currentPage: number;
  totalPages: number;
  zoom: number;
}

export interface SignatureData {
  dataUrl: string;
  timestamp: Date;
}
