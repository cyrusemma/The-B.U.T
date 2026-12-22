-- ============================================================
-- Stop signed-in users downloading files of paid projects they haven't bought.
-- Apply after deploying the code that signs downloads on the server
-- (src/lib/project-files.ts), or downloads stop for everyone but the uploader.
-- ============================================================

UPDATE storage.buckets SET public = FALSE WHERE id = 'project-files';

-- RESTRICTIVE: applies on top of whatever read policies the bucket already has,
-- whatever they were named in the dashboard. Uploads go to <user id>/<file>.
DROP POLICY IF EXISTS "Project files readable by uploader only" ON storage.objects;
CREATE POLICY "Project files readable by uploader only" ON storage.objects
  AS RESTRICTIVE
  FOR SELECT
  USING (
    bucket_id <> 'project-files'
    OR (storage.foldername(name))[1] = auth.uid()::text
  );
