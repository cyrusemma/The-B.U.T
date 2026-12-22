import { createServiceClient } from '@/lib/supabase/server'
import { SETTLED_STATUSES } from '@/lib/adoption-status'

export type FileAccess = 'allowed' | 'sign_in' | 'must_adopt'

interface FileProject {
  id: string
  creator_id: string
  adoption_type: string
  adoption_price: number | null
  project_files?: { id: string; file_name: string; storage_path: string }[] | null
}

const SIGNED_URL_SECONDS = 3600

/** Free projects: anyone signed in. Paid ones: the creator, and whoever paid. */
export async function getFileAccess(project: FileProject, userId: string | null): Promise<FileAccess> {
  if (!userId) return 'sign_in'
  if (userId === project.creator_id) return 'allowed'
  if (project.adoption_type !== 'resurrection_rights' || !project.adoption_price) return 'allowed'

  const { data } = await createServiceClient()
    .from('adoptions')
    .select('id')
    .eq('project_id', project.id)
    .eq('adopter_id', userId)
    .in('status', SETTLED_STATUSES)
    .limit(1)
  return data?.length ? 'allowed' : 'must_adopt'
}

/** Signs with the service role, so call only after getFileAccess says 'allowed'. */
export async function getDownloadUrls(project: FileProject): Promise<Record<string, string>> {
  // storage_path comes from the creator's browser. Never sign a path outside
  // their own folder, or they could list someone else's file on their project.
  const files = (project.project_files ?? []).filter(
    (f) => f.storage_path.startsWith(`${project.creator_id}/`) && !f.storage_path.includes('..')
  )
  if (!files.length) return {}

  const storage = createServiceClient().storage.from('project-files')
  const signed = await Promise.all(files.map(async (f) => {
    const { data } = await storage.createSignedUrl(f.storage_path, SIGNED_URL_SECONDS, { download: f.file_name })
    return [f.id, data?.signedUrl] as const
  }))
  return Object.fromEntries(signed.filter((s): s is [string, string] => !!s[1]))
}
