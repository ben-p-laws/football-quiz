import { redirect } from 'next/navigation'

// The geo lobby was removed (Ben, 2026-12-02): every geography game is listed on the landing page.
// Kept as a redirect so old and shared /geo links still land somewhere useful.
export default function GeoPage() {
  redirect('/')
}
