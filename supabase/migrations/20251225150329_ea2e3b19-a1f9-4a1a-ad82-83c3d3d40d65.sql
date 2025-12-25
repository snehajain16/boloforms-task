-- Create documents table
CREATE TABLE public.documents (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  original_url TEXT,
  signed_url TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'pending', 'signed')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create document_fields table to store field positions
CREATE TABLE public.document_fields (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  document_id UUID NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  field_type TEXT NOT NULL CHECK (field_type IN ('signature', 'text', 'date', 'checkbox', 'image')),
  page_number INTEGER NOT NULL DEFAULT 1,
  -- Normalized coordinates (0-1 range for responsiveness)
  x_normalized NUMERIC NOT NULL,
  y_normalized NUMERIC NOT NULL,
  width_normalized NUMERIC NOT NULL,
  height_normalized NUMERIC NOT NULL,
  -- Field value (signature base64, text content, etc.)
  value TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create audit_trail table for SHA-256 hashes
CREATE TABLE public.audit_trail (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  document_id UUID NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (event_type IN ('created', 'signed', 'viewed')),
  original_hash TEXT, -- SHA-256 of original PDF
  signed_hash TEXT,   -- SHA-256 of signed PDF
  ip_address TEXT,
  user_agent TEXT,
  metadata JSONB,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on all tables
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_fields ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_trail ENABLE ROW LEVEL SECURITY;

-- Create public read/write policies (for demo - in production, add user_id and proper auth)
CREATE POLICY "Allow public read on documents" ON public.documents FOR SELECT USING (true);
CREATE POLICY "Allow public insert on documents" ON public.documents FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update on documents" ON public.documents FOR UPDATE USING (true);

CREATE POLICY "Allow public read on document_fields" ON public.document_fields FOR SELECT USING (true);
CREATE POLICY "Allow public insert on document_fields" ON public.document_fields FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update on document_fields" ON public.document_fields FOR UPDATE USING (true);

CREATE POLICY "Allow public read on audit_trail" ON public.audit_trail FOR SELECT USING (true);
CREATE POLICY "Allow public insert on audit_trail" ON public.audit_trail FOR INSERT WITH CHECK (true);

-- Create indexes for performance
CREATE INDEX idx_document_fields_document_id ON public.document_fields(document_id);
CREATE INDEX idx_audit_trail_document_id ON public.audit_trail(document_id);

-- Create storage bucket for PDFs
INSERT INTO storage.buckets (id, name, public) VALUES ('pdfs', 'pdfs', true);

-- Storage policies
CREATE POLICY "Allow public read on pdfs" ON storage.objects FOR SELECT USING (bucket_id = 'pdfs');
CREATE POLICY "Allow public upload on pdfs" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'pdfs');
CREATE POLICY "Allow public update on pdfs" ON storage.objects FOR UPDATE USING (bucket_id = 'pdfs');