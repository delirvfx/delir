'use client'

import dynamic from 'next/dynamic'

const Loading = () => <div className="flex h-full items-center justify-center text-lg">Loading</div>

// The app depends on APIs that exist only in the page, so it can't be rendered in advance
const DelirApp = dynamic(() => import('@/DelirApp').then(({ DelirApp }) => DelirApp), { ssr: false, loading: Loading })

export default function Page() {
  return <DelirApp loading={<Loading />} />
}
