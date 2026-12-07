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
import {useVal} from '@dreamerbird/react'
import {usePropLabel} from '@dreamerbird/studio/i18n'
import useChordial from '@dreamerbird/studio/uiComponents/chordial/useChodrial'
import type {$FixMe} from '@dreamerbird/core/types/public'
import type SheetObject from '@dreamerbird/core/sheetObjects/SheetObject'
import {PropertyNumberField} from './PropertyNumberField'

const Container = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 54%);
  min-height: var(--detail-row-height);
  ${pointerEventsAutoInNormalMode};
`

const Left = styled.div`
  box-sizing: border-box;
  padding-inline: ${rowIndentationFormulaCSS} 4px;
  display: flex;
  align-items: center;
`

const PropNameContainer = styled.div<{
  $isHighlighted: PropHighlighted
}>`
  text-align: left;
  flex: 1;
  align-self: stretch;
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
  text-shadow: none;

  &:hover {
    color: var(--theatre-text-primary);
  }
`

const InputContainer = styled.div`
  display: flex;
  align-items: center;
  min-width: 0;
  padding: 1px 6px 1px 2px;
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
    <Container>
      <Left>
        <PropNameContainer
          $isHighlighted={isHighlighted}
          ref={targetRef as $FixMe}
        >
          <span>{label}</span>
        </PropNameContainer>
      </Left>

      <InputContainer>
        {propConfig.type === 'number' ? (
          <PropertyNumberField>{children}</PropertyNumberField>
        ) : (
          children
        )}
      </InputContainer>
    </Container>
  )
}
