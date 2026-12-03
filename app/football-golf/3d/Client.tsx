'use client'
import dynamic from 'next/dynamic'

// ssr:false must sit in a client component (node_modules/next/dist/docs/01-app/02-guides/lazy-loading.md)
const Golf3D = dynamic(() => import('@/components/golf3d/Golf3D'), {
  ssr: false,
  loading: () => <div style={{ position: 'fixed', inset: 0, display: 'grid', placeItems: 'center', background: '#0a0f1e', color: '#fff', fontWeight: 600 }}>Loading course…</div>,
})

export default function Client() {
  return <Golf3D />
}
