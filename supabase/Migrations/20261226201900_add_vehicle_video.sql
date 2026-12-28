
-- Add one optional video URL per vehicle
ALTER TABLE public.vehicles
ADD COLUMN IF NOT EXISTS video_url TEXT;

-- Create or update the vehicle video bucket
INSERT INTO storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
VALUES (
  'vehicle-videos',
  'vehicle-videos',
  true,
  52428800,
  ARRAY[
    'video/mp4',
    'video/webm',
    'video/quicktime'
  ]
)
ON CONFLICT (id)
DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Remove existing policies before recreating them
DROP POLICY IF EXISTS "Public can view vehicle videos"
ON storage.objects;

DROP POLICY IF EXISTS "Staff can upload vehicle videos"
ON storage.objects;

DROP POLICY IF EXISTS "Staff can update vehicle videos"
ON storage.objects;

DROP POLICY IF EXISTS "Staff can delete vehicle videos"
ON storage.objects;

-- Public video playback
CREATE POLICY "Public can view vehicle videos"
ON storage.objects
FOR SELECT
TO anon, authenticated
USING (
  bucket_id = 'vehicle-videos'
);

-- Staff video uploads
CREATE POLICY "Staff can upload vehicle videos"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'vehicle-videos'
  AND public.is_staff()
);

-- Staff video updates
CREATE POLICY "Staff can update vehicle videos"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'vehicle-videos'
  AND public.is_staff()
)
WITH CHECK (
  bucket_id = 'vehicle-videos'
  AND public.is_staff()
);

-- Staff video deletion
CREATE POLICY "Staff can delete vehicle videos"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'vehicle-videos'
  AND public.is_staff()
);
