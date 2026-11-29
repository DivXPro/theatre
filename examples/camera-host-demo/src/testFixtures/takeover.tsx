import React, {useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {
  CameraScene,
  useCameraStudio,
  type CameraStudioHandle,
} from '@dreamerbird/camera-studio'

declare global {
  interface Window {
    takeoverHost: CameraStudioHandle & {commits: readonly unknown[]}
  }
}

const commits: unknown[] = []
const captureOnly = new URLSearchParams(location.search).has('capture')

function TakeoverHost() {
  const handle = useCameraStudio({
    project: 'Takeover',
    storage: false,
    scene: {captureOnly, includeDemoModel: false},
    state: {
      throttleMs: 60_000,
      onStateChange: (content) => {
        commits.push(content)
      },
    },
    ui: {locale: 'en'},
  })

  useEffect(() => {
    if (handle.ready) window.takeoverHost = {...handle, commits}
  }, [handle])

  if (handle.error) return <p role="alert">{handle.error.message}</p>
  return handle.ready ? <CameraScene {...handle.sceneProps} /> : null
}

createRoot(document.getElementById('root')!).render(<TakeoverHost />)
