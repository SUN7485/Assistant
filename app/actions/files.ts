'use server'

import { can, getMe } from '@/lib/me'
import { all } from '@/lib/data'
import { byName, fTime, isId } from '@/lib/util'

export type SolutionLinks = { name: string; sent: string; reviewed: boolean; urls: string[] }

/**
 * Every solution sent for a homework, with short-lived links to its pages, for the browser to put in a PDF.
 * Read as the signed-in person: a teacher gets their own groups' only, as on the screens, and only with the grading permission.
 */
export async function solutionLinks(assignmentId: string, which: 'all' | 'new'): Promise<SolutionLinks[] | null> {
  const { sb, me } = await getMe()
  // the photos are the graders' to see, as on the grading screens
  if (!can(me, 'grade') || !isId(assignmentId)) return null
  const subs = await all((a, b) => {
    let q = sb.from('submissions').select('status, created_at, photo_paths, student:profiles(full_name)', { count: 'exact' }).eq('assignment_id', assignmentId)
    if (which === 'new') q = q.eq('status', 'new')
    return q.order('id').range(a, b)
  })
  const paths = subs.flatMap((s) => s.photo_paths)
  const url = new Map<string, string>()
  for (let i = 0; i < paths.length; i += 500) {
    const { data } = await sb.storage.from('solutions').createSignedUrls(paths.slice(i, i + 500), 600)
    for (const u of data ?? []) if (u.path && u.signedUrl) url.set(u.path, u.signedUrl)
  }
  return subs
    .map((s) => ({ full_name: s.student.full_name, sent: fTime(s.created_at), reviewed: s.status === 'reviewed', urls: s.photo_paths.map((p) => url.get(p) ?? '') }))
    .sort(byName)
    .map(({ full_name, ...rest }) => ({ name: full_name, ...rest }))
}
