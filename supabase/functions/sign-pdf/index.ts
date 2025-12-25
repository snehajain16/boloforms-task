import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { PDFDocument, rgb } from "https://esm.sh/pdf-lib@1.17.1";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Calculate SHA-256 hash of a Uint8Array
async function calculateSHA256(data: Uint8Array): Promise<string> {
  const arrayBuffer = new ArrayBuffer(data.length);
  const view = new Uint8Array(arrayBuffer);
  view.set(data);
  const hashBuffer = await crypto.subtle.digest('SHA-256', arrayBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

// Convert base64 to Uint8Array
function base64ToUint8Array(base64: string): Uint8Array {
  // Remove data URL prefix if present
  const base64Data = base64.includes(',') ? base64.split(',')[1] : base64;
  const binaryString = atob(base64Data);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

// Convert Uint8Array to base64
function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

// Convert normalized coordinates to PDF points
// PDF coordinate system: origin at bottom-left, units in points (72 points = 1 inch)
// A4: 595.28 x 841.89 points
function normalizedToPdfPoints(
  x: number,
  y: number,
  width: number,
  height: number,
  pageWidth: number,
  pageHeight: number
): { x: number; y: number; width: number; height: number } {
  const pdfX = x * pageWidth;
  const pdfWidth = width * pageWidth;
  const pdfHeight = height * pageHeight;
  // Convert from top-left origin to bottom-left origin
  // y is the top of the field in normalized coords (0 = top, 1 = bottom)
  // We need to find the bottom of the field in PDF coords
  const pdfY = pageHeight - (y * pageHeight) - pdfHeight;
  
  return { x: pdfX, y: pdfY, width: pdfWidth, height: pdfHeight };
}

// Embed image with aspect ratio constraint (contain within box)
async function embedImageContained(
  pdfDoc: PDFDocument,
  imageBase64: string,
  boxX: number,
  boxY: number,
  boxWidth: number,
  boxHeight: number
): Promise<{ image: any; x: number; y: number; width: number; height: number }> {
  const imageBytes = base64ToUint8Array(imageBase64);
  
  // Detect image type and embed accordingly
  let image;
  const base64Lower = imageBase64.toLowerCase();
  if (base64Lower.includes('image/png')) {
    image = await pdfDoc.embedPng(imageBytes);
  } else {
    // Default to JPEG
    image = await pdfDoc.embedJpg(imageBytes);
  }
  
  const imageWidth = image.width;
  const imageHeight = image.height;
  
  // Calculate scale to fit within box while maintaining aspect ratio
  const scaleX = boxWidth / imageWidth;
  const scaleY = boxHeight / imageHeight;
  const scale = Math.min(scaleX, scaleY); // Use smaller scale to contain
  
  const scaledWidth = imageWidth * scale;
  const scaledHeight = imageHeight * scale;
  
  // Center the image within the box
  const offsetX = (boxWidth - scaledWidth) / 2;
  const offsetY = (boxHeight - scaledHeight) / 2;
  
  return {
    image,
    x: boxX + offsetX,
    y: boxY + offsetY,
    width: scaledWidth,
    height: scaledHeight,
  };
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { documentId, pdfBase64, fields } = await req.json();

    console.log(`Processing document: ${documentId}`);
    console.log(`Number of fields: ${fields?.length || 0}`);

    if (!pdfBase64 || !fields) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields: pdfBase64 and fields' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Convert base64 PDF to bytes
    const originalPdfBytes = base64ToUint8Array(pdfBase64);
    
    // Calculate SHA-256 hash of original PDF
    const originalHash = await calculateSHA256(originalPdfBytes);
    console.log(`Original PDF hash: ${originalHash}`);

    // Load the PDF document
    const pdfDoc = await PDFDocument.load(originalPdfBytes);
    const pages = pdfDoc.getPages();

    // Process each field
    for (const field of fields) {
      const { type, pageNumber = 1, x, y, width, height, value } = field;
      
      if (!value) continue; // Skip fields without values
      
      const pageIndex = Math.max(0, Math.min(pageNumber - 1, pages.length - 1));
      const page = pages[pageIndex];
      const { width: pageWidth, height: pageHeight } = page.getSize();
      
      // Convert normalized coordinates to PDF points
      const pdfCoords = normalizedToPdfPoints(x, y, width, height, pageWidth, pageHeight);
      
      console.log(`Field ${type} at page ${pageNumber}:`);
      console.log(`  Normalized: x=${x}, y=${y}, w=${width}, h=${height}`);
      console.log(`  PDF Points: x=${pdfCoords.x}, y=${pdfCoords.y}, w=${pdfCoords.width}, h=${pdfCoords.height}`);

      switch (type) {
        case 'signature':
        case 'image':
          if (value.startsWith('data:image')) {
            const embedded = await embedImageContained(
              pdfDoc,
              value,
              pdfCoords.x,
              pdfCoords.y,
              pdfCoords.width,
              pdfCoords.height
            );
            page.drawImage(embedded.image, {
              x: embedded.x,
              y: embedded.y,
              width: embedded.width,
              height: embedded.height,
            });
          }
          break;
          
        case 'text':
          // Draw text centered in the field box
          const fontSize = Math.min(pdfCoords.height * 0.6, 14);
          page.drawText(value, {
            x: pdfCoords.x + 4,
            y: pdfCoords.y + (pdfCoords.height - fontSize) / 2,
            size: fontSize,
            color: rgb(0, 0, 0),
          });
          break;
          
        case 'date':
          const dateFontSize = Math.min(pdfCoords.height * 0.6, 12);
          page.drawText(value, {
            x: pdfCoords.x + 4,
            y: pdfCoords.y + (pdfCoords.height - dateFontSize) / 2,
            size: dateFontSize,
            color: rgb(0, 0, 0),
          });
          break;
          
        case 'checkbox':
          if (value === 'true' || value === true) {
            // Draw a checkmark
            const checkSize = Math.min(pdfCoords.width, pdfCoords.height) * 0.6;
            const centerX = pdfCoords.x + pdfCoords.width / 2;
            const centerY = pdfCoords.y + pdfCoords.height / 2;
            page.drawText('✓', {
              x: centerX - checkSize / 2,
              y: centerY - checkSize / 2,
              size: checkSize,
              color: rgb(0, 0.5, 0),
            });
          }
          break;
      }
    }

    // Save the modified PDF
    const signedPdfBytes = await pdfDoc.save();
    const signedPdfUint8 = new Uint8Array(signedPdfBytes);
    
    // Calculate SHA-256 hash of signed PDF
    const signedHash = await calculateSHA256(signedPdfUint8);
    console.log(`Signed PDF hash: ${signedHash}`);

    // Upload signed PDF to storage
    const fileName = `signed_${documentId}_${Date.now()}.pdf`;
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('pdfs')
      .upload(fileName, signedPdfUint8, {
        contentType: 'application/pdf',
        upsert: false,
      });

    if (uploadError) {
      console.error('Upload error:', uploadError);
      throw new Error(`Failed to upload signed PDF: ${uploadError.message}`);
    }

    // Get public URL for the signed PDF
    const { data: urlData } = supabase.storage
      .from('pdfs')
      .getPublicUrl(fileName);

    const signedUrl = urlData.publicUrl;

    // Create or update document record
    let docId = documentId;
    if (!documentId || documentId === 'new') {
      const { data: newDoc, error: docError } = await supabase
        .from('documents')
        .insert({
          name: `Document ${Date.now()}`,
          signed_url: signedUrl,
          status: 'signed',
        })
        .select()
        .single();
      
      if (docError) {
        console.error('Document insert error:', docError);
      } else {
        docId = newDoc.id;
      }
    } else {
      await supabase
        .from('documents')
        .update({ signed_url: signedUrl, status: 'signed' })
        .eq('id', documentId);
    }

    // Store field positions
    if (docId && docId !== 'new') {
      for (const field of fields) {
        await supabase.from('document_fields').insert({
          document_id: docId,
          field_type: field.type,
          page_number: field.pageNumber || 1,
          x_normalized: field.x,
          y_normalized: field.y,
          width_normalized: field.width,
          height_normalized: field.height,
          value: field.type === 'signature' || field.type === 'image' ? '[image data]' : field.value,
        });
      }

      // Record audit trail
      await supabase.from('audit_trail').insert({
        document_id: docId,
        event_type: 'signed',
        original_hash: originalHash,
        signed_hash: signedHash,
        ip_address: req.headers.get('x-forwarded-for') || 'unknown',
        user_agent: req.headers.get('user-agent') || 'unknown',
        metadata: {
          fieldCount: fields.length,
          signedAt: new Date().toISOString(),
        },
      });
    }

    // Return signed PDF as base64 and metadata
    const signedPdfBase64 = uint8ArrayToBase64(signedPdfUint8);

    return new Response(
      JSON.stringify({
        success: true,
        documentId: docId,
        signedUrl,
        signedPdfBase64: `data:application/pdf;base64,${signedPdfBase64}`,
        hashes: {
          original: originalHash,
          signed: signedHash,
        },
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: unknown) {
    console.error('Error in sign-pdf function:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
