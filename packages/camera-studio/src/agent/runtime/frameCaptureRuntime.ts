import {val} from '@dreamerbird/core'
import {PerspectiveCamera} from 'three'
import {
  getIsolatedExportRenderContext,
  type ExportRenderContext,
} from '../../videoExport/exportRenderContext'
import {startStillExport} from '../../videoExport/previsExporter'
import {
  resolveRenderOptions,
  type CaptureFrameArgs,
  type RuntimeCaptureCameraOptions,
} from '../../videoExport/previsTypes'
import {AgentApiError} from '../errors'
import type {AgentRuntime} from '../runtime'

export type CaptureTask = {
  readonly camera: PerspectiveCamera
  jobId?: string
}

const busyContexts = new WeakSet<ExportRenderContext>()

function requireIsolatedContext() {
  const registration = getIsolatedExportRenderContext()
  if (!registration) {
    throw new AgentApiError('SCENE_UNAVAILABLE', '隔离的帧捕获场景尚未挂载')
  }
  return registration
}

function requireCaptureTask(
  runtime: AgentRuntime,
  taskId: string,
): CaptureTask {
  const task = runtime.captureTasks.get(taskId)
  if (!task) {
    throw new AgentApiError('OBJECT_NOT_FOUND', `捕获任务不存在: ${taskId}`, {
      details: {taskId},
    })
  }
  return task
}

export function createCaptureTask(
  runtime: AgentRuntime,
  {position, target, fov, near, far}: RuntimeCaptureCameraOptions,
): {taskId: string} {
  runtime.assertCurrent()
  requireIsolatedContext()
  const camera = new PerspectiveCamera(fov, 1, near, far)
  if (!camera.projectionMatrix.elements.every(Number.isFinite)) {
    throw new AgentApiError('INVALID_ARGUMENT', '无效的相机投影矩阵')
  }
  camera.position.set(position.x, position.y, position.z)
  camera.lookAt(target.x, target.y, target.z)
  camera.updateMatrixWorld(true)
  const taskId = camera.uuid
  runtime.captureTasks.set(taskId, {camera})
  return {taskId}
}

export function releaseCaptureTask(
  runtime: AgentRuntime,
  taskId: string,
): {released: true} {
  runtime.assertCurrent()
  const task = requireCaptureTask(runtime, taskId)
  runtime.captureTasks.delete(taskId)
  if (task.jobId && runtime.jobs.get(task.jobId).state === 'running') {
    runtime.jobs.cancel(task.jobId)
  }
  return {released: true}
}

export function captureFrame(
  runtime: AgentRuntime,
  args: CaptureFrameArgs,
): {jobId: string} {
  runtime.assertCurrent()
  const {context, signal: sceneSignal} = requireIsolatedContext()
  const {camera: reference, timeMs} = args
  const task = reference.taskId
    ? requireCaptureTask(runtime, reference.taskId)
    : undefined
  const camera =
    reference.key === undefined
      ? task?.camera
      : context.getCamera(reference.key)
  if (!camera) {
    throw new AgentApiError(
      'OBJECT_NOT_FOUND',
      `相机不存在: ${reference.key}`,
      {details: {cameraKey: reference.key}},
    )
  }
  const sequence = runtime.sheet.sequence
  const sequenceLengthMs = Math.max(0, val(sequence.pointer.length) * 1000)
  if (timeMs > sequenceLengthMs) {
    throw new AgentApiError('INVALID_ARGUMENT', 'timeMs 超出 sequence 长度', {
      details: {timeMs, sequenceLengthMs},
    })
  }
  if (busyContexts.has(context)) {
    throw new AgentApiError('INVALID_STATE', '已有帧捕获任务进行中')
  }
  const options = resolveRenderOptions(args, context.getCanvasSize())
  busyContexts.add(context)
  let locked = true
  const unlock = () => {
    if (!locked) return
    locked = false
    busyContexts.delete(context)
  }

  const {jobId} = runtime.jobs.start({
    kind: 'exports.captureFrame',
    cancelable: true,
    execute: async (controls) => {
      try {
        if (
          controls.signal.aborted ||
          sceneSignal.aborted ||
          (reference.taskId &&
            runtime.captureTasks.get(reference.taskId) !== task)
        ) {
          throw new AgentApiError('JOB_CANCELLED', '帧捕获已取消')
        }
        const handle = startStillExport({
          context,
          sequence,
          camera,
          timeMs,
          options,
          signal: controls.signal,
          onProgress: (progress) => controls.update({progress}),
        })
        const abortOnUnmount = () => {
          handle.abort()
          unlock()
        }
        sceneSignal.addEventListener('abort', abortOnUnmount, {once: true})
        controls.signal.addEventListener('abort', unlock, {once: true})
        try {
          const result = await handle.done
          controls.update({phase: 'loaded', progress: 1})
          return result
        } finally {
          sceneSignal.removeEventListener('abort', abortOnUnmount)
          controls.signal.removeEventListener('abort', unlock)
        }
      } finally {
        unlock()
      }
    },
  })
  if (task) task.jobId = jobId
  return {jobId}
}
