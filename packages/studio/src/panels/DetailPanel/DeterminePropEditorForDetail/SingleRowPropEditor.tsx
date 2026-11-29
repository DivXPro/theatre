import type * as propTypes from '@dreamerbird/core/types/public'
import {getPointerParts} from '@dreamerbird/dataverse'
import type {Pointer, Prism} from '@dreamerbird/dataverse'
import {last} from 'lodash-es'
import React from 'react'
import type {useEditingToolsForSimplePropInDetailsPanel} from '@dreamerbird/studio/propEditors/useEditingToolsForSimpleProp'
import styled from 'styled-components'
import {pointerEventsAutoInNormalMode} from '@dreamerbird/studio/css'
import {propNameTextCSS} from '@dreamerbird/studio/propEditors/utils/propNameTextCSS'
import type {PropHighlighted} from '@dreamerbird/studio/panels/SequenceEditorPanel/whatPropIsHighlighted'
import {rowIndentationFormulaCSS} from './rowIndentationFormulaCSS'
import {getDetailRowHighlightBackground} from './getDetailRowHighlightBackground'
import {useVal} from '@dreamerbird/react'
import {usePropLabel} from '@dreamerbird/studio/i18n'
import useChordial from '@dreamerbird/studio/uiComponents/chordial/useChodrial'
import type {$FixMe} from '@dreamerbird/core/types/public'
import type SheetObject from '@dreamerbird/core/sheetObjects/SheetObject'
import {PropertyKeyframeField} from '@dreamerbird/studio/propEditors/PropertyKeyframeButton'

const Container = styled.div<{
  $isHighlighted: PropHighlighted
}>`
  display: flex;
  height: 30px;
  justify-content: flex-start;
  align-items: stretch;
  // We cannot calculate both the container (details panel) width and the descendant
  // (this) width dynamically. This leads to the container width being calculated
  // without this percentage being taken into consideration leads to horizontal
  // clipping/scrolling--the same way as if we explicitly fixed either the container
  // width, or the descendant width.
  // The correct solution for tabulated UIs with dynamic container widths is to use
  // CSS grid. For now I fixed this issue by just giving a great enough width
  // to the details panel so most things don't break.
  --right-width: 60%;
  position: relative;
  ${pointerEventsAutoInNormalMode};

  /* background-color: ${getDetailRowHighlightBackground}; */
`

const Left = styled.div`
  box-sizing: border-box;
  padding-left: ${rowIndentationFormulaCSS};
  padding-right: 4px;
  display: flex;
  flex-direction: row;
  justify-content: flex-start;
  align-items: stretch;
  gap: 4px;
  flex-grow: 0;
  flex-shrink: 0;
  width: calc(100% - var(--right-width));
`

const PropNameContainer = styled.div<{
  $isHighlighted: PropHighlighted
}>`
  text-align: left;
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  display: flex;
  align-items: center;
  user-select: none;
  cursor: default;

  > span {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  ${propNameTextCSS};
  &:hover {
    color: var(--theatre-text-primary);
  }
`

const ControlsContainer = styled.div`
  flex: none;
  display: flex;
  align-items: center;
`

const InputContainer = styled.div`
  display: flex;
  align-items: center;
  justify-content: stretch;
  padding: 0 8px 0 2px;
  box-sizing: border-box;
  height: 100%;
  width: var(--right-width);
  flex-shrink: 0;
  flex-grow: 0;
`

type ISingleRowPropEditorProps<T> = {
  propConfig: propTypes.PropTypeConfig
  pointerToProp: Pointer<T>
  obj: SheetObject
  editingTools: ReturnType<typeof useEditingToolsForSimplePropInDetailsPanel>
  isPropHighlightedD: Prism<PropHighlighted>
}

export function SingleRowPropEditor<T>({
  propConfig,
  pointerToProp,
  obj,
  editingTools,
  children,
  isPropHighlightedD,
}: React.PropsWithChildren<ISingleRowPropEditorProps<T>>): React.ReactElement<
  any,
  any
> | null {
  const label =
    usePropLabel(propConfig.label) ?? last(getPointerParts(pointerToProp).path)

  const title = ['obj', 'props', ...getPointerParts(pointerToProp).path].join(
    '.',
  )

  const isHighlighted = useVal(isPropHighlightedD)

  const {targetRef} = useChordial(() => {
    return {
      title,
      items: editingTools.contextMenuItems,
    }
  }, obj.address.projectId)

  return (
    <Container $isHighlighted={isHighlighted}>
      <Left>
        {propConfig.type !== 'number' && (
          <ControlsContainer>
            {editingTools.controlIndicators}
          </ControlsContainer>
        )}
        <PropNameContainer
          $isHighlighted={isHighlighted}
          ref={targetRef as $FixMe}
        >
          <span>{label}</span>
        </PropNameContainer>
      </Left>

      <InputContainer>
        {propConfig.type === 'number' ? (
          <PropertyKeyframeField
            object={obj}
            pointer={pointerToProp as Pointer<number>}
            label={String(label)}
          >
            {children}
          </PropertyKeyframeField>
        ) : (
          children
        )}
      </InputContainer>
    </Container>
  )
}
