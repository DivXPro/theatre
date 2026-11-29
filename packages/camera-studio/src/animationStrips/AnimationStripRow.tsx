import {useVal} from '@dreamerbird/react'
import {val} from '@dreamerbird/dataverse'
import type {Pointer} from '@dreamerbird/dataverse'
import {useT} from '@dreamerbird/studio/i18n'
import {
  type SequenceEditorPanelLayout,
  SequenceRowIconButton,
  useDrag,
  useContextMenu,
  useRefAndState,
  PortalContext,
} from '@dreamerbird/studio/camera-studio'
import React, {
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react'
import {createPortal} from 'react-dom'
import {useAnimationEntriesById} from '../assetLibrary/library'
import {getUiConfig} from '../uiConfig'
import {
  useCancelUserEdit,
  useProjectReadOnly,
  useProjectUserEditing,
  useUserEditDialog,
} from '../projectUserEditing'
import {animationStripErrorMessage} from './AnimationStripProperties'
import {AddAnimationStripDialog} from './AnimationStripDialog'
import {
  clampStripEditPosition,
  inlineObjectActionId,
  parseAnimationTracks,
  stripEndMs,
} from './model'
import type {AnimationStrip, AnimationTrack, AnimationTrackKind} from './model'
import {resolveStripDrag} from './snap'
import {
  addAnimationTrack,
  commitAnimationStripEdit,
  previewAnimationStripEdit,
  removeAnimationStrip,
  removeAnimationTrack,
} from './storage'
import type {AnimationTracksObject} from './storage'
import {
  animationObjectAddressKey,
  animationStripSelectionB,
  clearAnimationStripSelection,
  selectAnimationStrip,
} from './stripSelection'
import {getStudioSync} from '@dreamerbird/core'

const PlusIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M12 5v14M5 12h14"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
  </svg>
)

const CloseIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="m6 6 12 12M18 6 6 18"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
  </svg>
)

const snapRadiusPx = 8

function timelineLeft(leftPadding: number, positionMs: number) {
  return `calc(${leftPadding}px + var(--unitSpaceToScaledSpaceMultiplier) * ${
    positionMs / 1000
  }px)`
}

function AddAnimationTrackControl({
  object,
  canAddBone,
}: {
  object: AnimationTracksObject
  canAddBone: boolean
}) {
  const t = useT()
  const portalLayer = useContext(PortalContext)
  const editing = useProjectUserEditing(object.address?.projectId)
  const readOnly = useProjectReadOnly(editing)
  const state = parseAnimationTracks(useVal(object.props.animationTracks))
  const unreadable = state.kind === 'invalid'
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<{top: number; left: number} | null>(
    null,
  )
  const menuGuard = useRef<(() => boolean) | null>(null)
  const open = position !== null && !readOnly

  const closeMenu = useCallback((restoreFocus = false) => {
    menuGuard.current = null
    setPosition(null)
    if (restoreFocus) triggerRef.current?.focus()
  }, [])
  useCancelUserEdit(editing, closeMenu)

  const openMenu = (trigger: HTMLButtonElement) => {
    if (editing.readOnly) return
    menuGuard.current = editing.guard()
    triggerRef.current = trigger
    const rect = trigger.getBoundingClientRect()
    if (!rect) return
    const menuWidth = 156
    const menuHeight = canAddBone ? 64 : 32
    const left = Math.max(
      6,
      Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 6),
    )
    const below = rect.bottom + 4
    const top =
      below + menuHeight <= window.innerHeight
        ? below
        : Math.max(6, rect.top - menuHeight - 4)
    setPosition({top, left})
  }

  useEffect(() => {
    if (!open) return
    menuRef.current
      ?.querySelector<HTMLButtonElement>('[role="menuitem"]')
      ?.focus({preventScroll: true})
  }, [open, closeMenu])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      const path = event.composedPath()
      if (
        (menuRef.current && path.includes(menuRef.current)) ||
        (triggerRef.current && path.includes(triggerRef.current))
      ) {
        return
      }
      closeMenu()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        closeMenu(true)
      }
    }
    const onViewportChange = () => closeMenu()
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeyDown)
    window.addEventListener('resize', onViewportChange)
    window.addEventListener('scroll', onViewportChange, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('resize', onViewportChange)
      window.removeEventListener('scroll', onViewportChange, true)
    }
  }, [open])

  const addTrack = (kind: AnimationTrackKind) => {
    if (!menuGuard.current?.()) return
    closeMenu()
    addAnimationTrack(object, kind)
  }

  const moveMenuFocus = (event: React.KeyboardEvent) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    const items = Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>(
        '[role="menuitem"]:not(:disabled)',
      ) ?? [],
    )
    if (!items.length) return
    event.preventDefault()
    const current = items.indexOf(document.activeElement as HTMLButtonElement)
    const delta = event.key === 'ArrowDown' ? 1 : -1
    items[(current + delta + items.length) % items.length]?.focus()
  }

  return (
    <>
      <SequenceRowIconButton
        ref={triggerRef}
        type="button"
        aria-label={t('pg.strips.addTrack')}
        title={t('pg.strips.addTrack')}
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={unreadable || readOnly}
        onClick={(event) => {
          event.stopPropagation()
          if (open) closeMenu()
          else openMenu(event.currentTarget)
        }}
      >
        <PlusIcon />
      </SequenceRowIconButton>
      {open &&
        createPortal(
          <div
            className="cs-strip-row-add-track-menu"
            ref={menuRef}
            style={{
              top: position.top,
              left: position.left,
              zIndex: getUiConfig().zIndexBase + 1000,
            }}
            role="menu"
            aria-label={t('pg.strips.addTrack')}
            onClick={(event) => event.stopPropagation()}
            onDoubleClick={(event) => event.stopPropagation()}
            onKeyDown={moveMenuFocus}
          >
            {canAddBone && (
              <button
                className="cs-strip-row-add-track-menu-item"
                type="button"
                role="menuitem"
                onClick={() => addTrack('bone')}
              >
                {t('pg.strips.addBoneTrack')}
              </button>
            )}
            <button
              className="cs-strip-row-add-track-menu-item"
              type="button"
              role="menuitem"
              onClick={() => addTrack('object')}
            >
              {t('pg.strips.addObjectTrack')}
            </button>
          </div>,
          portalLayer ?? getUiConfig().portalContainer ?? document.body,
        )}
    </>
  )
}

export function AnimationStripObjectActions({
  object,
  canAddBone,
}: {
  object: AnimationTracksObject
  canAddBone: boolean
}) {
  return (
    <div
      className="cs-strip-row-object-actions"
      onClick={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
    >
      <AddAnimationTrackControl object={object} canAddBone={canAddBone} />
    </div>
  )
}

export function AnimationStripToolbar({
  object,
  legacyControl,
  status,
}: {
  object: AnimationTracksObject
  legacyControl?: React.ReactNode
  status?: string
}) {
  const t = useT()
  const state = parseAnimationTracks(useVal(object.props.animationTracks))
  const unreadable = state.kind === 'invalid'
  const message = status || (unreadable ? t('pg.strips.unreadable') : '')
  return (
    <div className="cs-strip-row-header">
      {legacyControl}
      {message && (
        <span
          className="cs-strip-row-header-status"
          role="status"
          title={message}
        >
          {message}
        </span>
      )}
    </div>
  )
}

function tracksForKind(
  tracks: readonly AnimationTrack[],
  kind: AnimationTrackKind,
  t: ReturnType<typeof useT>,
) {
  const label = t(
    kind === 'object' ? 'pg.strips.objectTrack' : 'pg.strips.boneTrack',
  )
  return tracks
    .filter((track) => (track.kind ?? 'bone') === kind)
    .map((track, index) => ({id: track.id, name: `${label} ${index + 1}`}))
}

export function AnimationStripHeader({
  object,
  trackId,
  rig,
  trackKind = 'bone',
}: {
  object: AnimationTracksObject
  trackId: string
  rig: string | null
  trackKind?: AnimationTrackKind
}) {
  const t = useT()
  const editing = useProjectUserEditing(object.address?.projectId)
  const readOnly = useProjectReadOnly(editing)
  const state = parseAnimationTracks(useVal(object.props.animationTracks))
  const addDialog = useUserEditDialog(editing)
  const trackName =
    state.kind === 'tracks'
      ? tracksForKind(state.document.tracks, trackKind, t).find(
          (track) => track.id === trackId,
        )?.name
      : undefined
  if (!trackName) return null
  return (
    <div className="cs-strip-row-header">
      <span className="cs-strip-row-track-name" title={trackName}>
        {trackName}
      </span>
      <SequenceRowIconButton
        type="button"
        aria-label={t('pg.strips.addClip')}
        title={t('pg.strips.addClip')}
        disabled={readOnly}
        onClick={addDialog.show}
      >
        <PlusIcon />
      </SequenceRowIconButton>
      <SequenceRowIconButton
        className="cs-strip-remove-track"
        type="button"
        aria-label={t('pg.strips.removeTrack')}
        title={t('pg.strips.removeTrack')}
        disabled={readOnly}
        onClick={() => {
          if (!editing.readOnly) removeAnimationTrack(object, trackId)
        }}
      >
        <CloseIcon />
      </SequenceRowIconButton>
      {addDialog.open && !readOnly && (
        <AddAnimationStripDialog
          object={object}
          trackId={trackId}
          trackName={trackName}
          trackKind={trackKind}
          rig={rig}
          onClose={addDialog.close}
        />
      )}
    </div>
  )
}

export function AnimationStripTrack({
  object,
  layout,
  statuses,
  trackId,
  trackKind = 'bone',
  onEditAction,
}: {
  object: AnimationTracksObject
  layout: Pointer<SequenceEditorPanelLayout>
  statuses: ReadonlyMap<string, 'loading' | 'error' | 'ready'>
  trackId: string
  trackKind?: AnimationTrackKind
  onEditAction?: (strip: AnimationStrip) => void
}) {
  const t = useT()
  const assets = useAnimationEntriesById()
  const state = parseAnimationTracks(useVal(object.props.animationTracks))
  const selection = useVal(animationStripSelectionB.prism)
  const selectionKey = animationObjectAddressKey(object.address)
  const selected =
    selection?.objectAddressKey === selectionKey ? selection.stripId : null
  const tracks = state.kind === 'tracks' ? state.document.tracks : []
  const track = tracks.find(
    (entry) => entry.id === trackId && (entry.kind ?? 'bone') === trackKind,
  )
  const allStrips = tracks.flatMap((entry) => entry.strips)
  const selectedExists = allStrips.some((strip) => strip.id === selected)
  useEffect(() => {
    if (selected && !selectedExists) clearAnimationStripSelection()
  }, [selected, selectedExists])
  if (!track) return null
  return (
    <div
      className="cs-strip-row-track"
      onClick={(event) => {
        if (event.target === event.currentTarget) clearAnimationStripSelection()
      }}
    >
      {track.strips.map((strip) => {
        const asset = assets.get(strip.assetId)
        const isObjectAction =
          trackKind === 'object' && strip.assetId === inlineObjectActionId
        return (
          <Strip
            key={strip.id}
            object={object}
            layout={layout}
            strip={strip}
            strips={allStrips}
            selected={strip.id === selected}
            onSelect={() => {
              selectAnimationStrip(object.address, strip.id)
              getStudioSync()?.setSelection([object])
            }}
            onEditAction={onEditAction}
            onRemove={() => {
              removeAnimationStrip(object, strip.id)
              clearAnimationStripSelection()
            }}
            name={
              isObjectAction
                ? t('pg.strips.objectAction')
                : asset?.name ?? strip.assetId
            }
            assetDurationMs={
              asset?.kind === 'animation' && asset.duration > 0
                ? asset.duration * 1000
                : strip.sourceDurationMs ?? strip.sourceOutMs
            }
            status={isObjectAction ? undefined : statuses.get(strip.assetId)}
          />
        )
      })}
    </div>
  )
}

function Strip({
  object,
  layout,
  strip,
  strips,
  selected,
  onEditAction,
  onSelect,
  onRemove,
  name,
  assetDurationMs,
  status,
}: {
  object: AnimationTracksObject
  layout: Pointer<SequenceEditorPanelLayout>
  strip: AnimationStrip
  strips: readonly AnimationStrip[]
  selected: boolean
  onEditAction?: (strip: AnimationStrip) => void
  onSelect: () => void
  onRemove: () => void
  name: string
  assetDurationMs: number
  status: 'loading' | 'error' | 'ready' | undefined
}) {
  const t = useT()
  const editing = useProjectUserEditing(object.address?.projectId)
  const readOnly = useProjectReadOnly(editing)
  const [nodeRef, node] = useRefAndState<HTMLDivElement | null>(null)
  const [draft, setDraft] = useState<{
    strip: AnimationStrip
    error?: string
    snapMs?: number | null
  } | null>(null)
  const [editError, setEditError] = useState('')
  const active = useRef<{cancel: () => void} | null>(null)
  const contextCancel = useRef<(() => void) | undefined>(undefined)
  const cancelEdit = useCallback(() => {
    active.current?.cancel()
    active.current = null
    contextCancel.current?.()
  }, [])
  useCancelUserEdit(editing, cancelEdit)
  const leftPadding = useVal(layout.scaledSpace.leftPadding)
  const assetHint =
    status === 'error'
      ? t('pg.strips.assetError')
      : status === 'loading'
        ? t('pg.strips.loading')
        : ''
  const editAction =
    onEditAction &&
    (() => {
      if (editing.readOnly) return
      onSelect()
      onEditAction(strip)
    })

  const [contextMenu, closeContextMenu] = useContextMenu(
    readOnly ? null : node,
    {
      displayName: name,
      items: () => [
        {
          type: 'normal',
          label: t('pg.strips.remove'),
          callback: () => {
            if (!editing.readOnly) onRemove()
          },
        },
      ],
    },
  )
  contextCancel.current = closeContextMenu
  useDrag(readOnly ? null : node, {
    debugName: 'AnimationStrip',
    lockCSSCursorTo: 'grabbing',
    onDragStart(event) {
      if (editing.readOnly) return false
      const canEdit = editing.guard()
      if (event.shiftKey || event.metaKey || event.ctrlKey || event.altKey)
        return false
      const edit = 'move'
      const sequence = object.sheet.sequence
      const toUnitSpace = val(layout.scaledSpace.toUnitSpace)
      const initialMs = strip.startMs
      const neighboringEdges = strips
        .filter((other) => other.id !== strip.id)
        .flatMap((other) => [other.startMs, stripEndMs(other)])
      let candidate: number | undefined
      let candidateError = ''
      let cancelled = false
      const cancel = () => {
        cancelled = true
        setDraft(null)
      }
      active.current = {cancel}
      node?.focus({preventScroll: true})
      setEditError('')
      return {
        onDrag(deltaX) {
          if (cancelled || !canEdit()) return
          try {
            const result = resolveStripDrag({
              strip,
              edit,
              positionMs: initialMs + toUnitSpace(deltaX) * 1000,
              radiusMs: toUnitSpace(snapRadiusPx) * 1000,
              targetsMs: [
                sequence.position * 1000,
                0,
                val(sequence.pointer.length) * 1000,
                ...neighboringEdges,
              ],
              grid: (timeMs) =>
                sequence.closestGridPosition(timeMs / 1000) * 1000,
              clamp: (timeMs) =>
                clampStripEditPosition(
                  strip,
                  edit,
                  timeMs,
                  assetDurationMs,
                  val(sequence.pointer.length) * 1000,
                ),
              preview: (timeMs) =>
                previewAnimationStripEdit(
                  object,
                  strip,
                  edit,
                  timeMs,
                  assetDurationMs,
                ),
            })
            candidate = result.candidateMs
            candidateError = ''
            setDraft({
              strip: result.strip,
              snapMs: result.snapMs,
            })
          } catch (error) {
            candidate = undefined
            candidateError = animationStripErrorMessage(t, error)
            setDraft({strip, error: candidateError})
          }
        },
        onDragEnd(didDrag) {
          active.current = null
          if (!node?.isConnected) return
          setDraft(null)
          if (cancelled || !canEdit() || !didDrag) return
          onSelect()
          if (candidate === undefined) {
            setEditError(candidateError || t('pg.strips.rangeError'))
            return
          }
          try {
            commitAnimationStripEdit(
              object,
              strip,
              edit,
              candidate,
              assetDurationMs,
            )
          } catch (error) {
            setEditError(animationStripErrorMessage(t, error))
          }
        },
        onClick() {
          if (!cancelled && canEdit() && node?.isConnected) onSelect()
        },
      }
    },
  })
  const displayed = draft?.strip ?? strip
  const duration = (stripEndMs(displayed) - displayed.startMs) / 1000
  const error = Boolean(draft?.error || editError || status === 'error')
  const hint = draft?.error || editError || assetHint
  const label =
    (displayed.repeat ?? 1) > 1 ? `${name} ×${displayed.repeat}` : name
  const title = `${label} (${(displayed.startMs / 1000).toFixed(2)}–${(
    stripEndMs(displayed) / 1000
  ).toFixed(2)}s)${hint ? ` · ${hint}` : ''}`
  return (
    <>
      <div
        className="cs-strip-row-span"
        ref={nodeRef}
        data-error={error ? '' : undefined}
        role="button"
        aria-pressed={selected}
        title={title}
        aria-label={title}
        tabIndex={0}
        onFocus={() => {
          if (!active.current) onSelect()
        }}
        onClick={() => {
          if (editing.readOnly) onSelect()
        }}
        onDoubleClick={
          editAction &&
          ((event) => {
            event.stopPropagation()
            editAction()
          })
        }
        style={{
          left: timelineLeft(leftPadding, displayed.startMs),
          width: `calc(var(--unitSpaceToScaledSpaceMultiplier) * ${duration}px)`,
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && active.current) {
            event.stopPropagation()
            active.current.cancel()
          } else if (event.key === 'Escape' && selected) {
            event.stopPropagation()
            clearAnimationStripSelection()
          }
          if (event.key === 'Delete' || event.key === 'Backspace') {
            event.preventDefault()
            event.stopPropagation()
            if (!editing.readOnly) onRemove()
          }
          if ((event.key === 'Enter' || event.key === ' ') && node) {
            event.preventDefault()
            event.stopPropagation()
            onSelect()
          }
        }}
      >
        <div className="cs-strip-row-label">{label}</div>
        {error && <span className="cs-strip-row-error-badge">!</span>}
      </div>
      {draft?.snapMs != null && (
        <div
          className="cs-strip-row-snap-guide"
          aria-hidden="true"
          data-snap-guide=""
          style={{left: timelineLeft(leftPadding, draft.snapMs)}}
        />
      )}
      {!readOnly && contextMenu}
    </>
  )
}
