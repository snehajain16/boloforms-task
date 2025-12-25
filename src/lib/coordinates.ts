import { CoordinateConversion, Position, Size } from '@/types/editor';

/**
 * Coordinate Conversion System for PDF Signature Injection
 * 
 * The Challenge:
 * - Browsers use CSS pixels, origin at TOP-LEFT
 * - PDFs use points (72 DPI), origin at BOTTOM-LEFT
 * - Screens vary in size, but PDFs are static
 * 
 * The Solution:
 * We use NORMALIZED COORDINATES (0-1) as the universal language.
 * This way, a field placed at (0.5, 0.5) is always in the center,
 * regardless of screen size or zoom level.
 * 
 * Conversion Flow:
 * 1. User places field → CSS pixels
 * 2. Convert to normalized (0-1) → Store in state
 * 3. On render → Normalized to CSS pixels for display
 * 4. On export → Normalized to PDF points for burn-in
 */

// PDF standard: 72 points per inch
const PDF_POINTS_PER_INCH = 72;

// Standard A4 dimensions in points (8.27 x 11.69 inches)
export const A4_WIDTH_POINTS = 595.28;
export const A4_HEIGHT_POINTS = 841.89;

export const coordinateConverter: CoordinateConversion = {
  /**
   * Convert CSS pixels to PDF points
   * 
   * Key transformation: Y-axis flip
   * CSS: Y increases downward (0 at top)
   * PDF: Y increases upward (0 at bottom)
   * 
   * Formula: pdfY = pageHeight - (cssY / scale)
   */
  cssToPoints: (cssX: number, cssY: number, pageHeight: number, scale: number) => {
    // Convert CSS pixels to points (accounting for zoom scale)
    const pointsX = cssX / scale;
    
    // Flip Y-axis: PDF origin is bottom-left
    const pointsY = pageHeight - (cssY / scale);
    
    return { x: pointsX, y: pointsY };
  },

  /**
   * Convert normalized coordinates (0-1) to CSS pixels
   * Used when rendering fields on the PDF viewer
   */
  normalizedToCSS: (normX: number, normY: number, containerWidth: number, containerHeight: number): Position => {
    return {
      x: normX * containerWidth,
      y: normY * containerHeight,
    };
  },

  /**
   * Convert CSS pixels to normalized coordinates (0-1)
   * Used when user places or moves a field
   */
  cssToNormalized: (cssX: number, cssY: number, containerWidth: number, containerHeight: number): Position => {
    return {
      x: containerWidth > 0 ? cssX / containerWidth : 0,
      y: containerHeight > 0 ? cssY / containerHeight : 0,
    };
  },

  /**
   * Convert normalized size to CSS size
   */
  normalizedSizeToCSS: (normWidth: number, normHeight: number, containerWidth: number, containerHeight: number): Size => {
    return {
      width: normWidth * containerWidth,
      height: normHeight * containerHeight,
    };
  },

  /**
   * Convert CSS size to normalized size
   */
  cssSizeToNormalized: (cssWidth: number, cssHeight: number, containerWidth: number, containerHeight: number): Size => {
    return {
      width: containerWidth > 0 ? cssWidth / containerWidth : 0,
      height: containerHeight > 0 ? cssHeight / containerHeight : 0,
    };
  },
};

/**
 * Convert normalized coordinates to PDF points for the backend
 * This is used when sending field positions to the burn-in engine
 */
export function normalizedToPDFPoints(
  normX: number,
  normY: number,
  normWidth: number,
  normHeight: number,
  pageWidthPoints: number = A4_WIDTH_POINTS,
  pageHeightPoints: number = A4_HEIGHT_POINTS
) {
  // Convert normalized to PDF points
  const x = normX * pageWidthPoints;
  const width = normWidth * pageWidthPoints;
  const height = normHeight * pageHeightPoints;
  
  // Flip Y-axis: PDF origin is bottom-left
  // The normY represents top of the box, so we calculate bottom position
  const y = pageHeightPoints - (normY * pageHeightPoints) - height;
  
  return { x, y, width, height };
}

/**
 * Calculate aspect-ratio-preserving dimensions
 * Used to fit a signature image within a box without distortion
 */
export function fitImageInBox(
  imageWidth: number,
  imageHeight: number,
  boxWidth: number,
  boxHeight: number
): { width: number; height: number; offsetX: number; offsetY: number } {
  const imageAspect = imageWidth / imageHeight;
  const boxAspect = boxWidth / boxHeight;
  
  let finalWidth: number;
  let finalHeight: number;
  
  if (imageAspect > boxAspect) {
    // Image is wider than box - fit to width
    finalWidth = boxWidth;
    finalHeight = boxWidth / imageAspect;
  } else {
    // Image is taller than box - fit to height
    finalHeight = boxHeight;
    finalWidth = boxHeight * imageAspect;
  }
  
  // Center the image in the box
  const offsetX = (boxWidth - finalWidth) / 2;
  const offsetY = (boxHeight - finalHeight) / 2;
  
  return { width: finalWidth, height: finalHeight, offsetX, offsetY };
}

/**
 * Generate SHA-256 hash of data (for audit trail)
 */
export async function generateHash(data: ArrayBuffer): Promise<string> {
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}
