import React from 'react'
import styled from 'styled-components'
import getStudio from '@dreamerbird/studio/getStudio'
import type {PathToProp} from '@dreamerbird/utils/pathToProp'
import type SheetObject from '@dreamerbird/core/sheetObjects/SheetObject'
import type {PropTypeConfig} from '@dreamerbird/core/types/public'
import {__private} from '@dreamerbird/core'
import {
  isProjectReadOnly,
  useProjectReadOnly,
} from '@dreamerbird/studio/projectUserEditing'
const {isPropConfigComposite, iteratePropType} = __private.propTypeUtils

const Container = styled.div<{
  $hasStaticOverride: boolean
}>`
  width: 16px;
  height: 20px;
  display: flex;
  justify-content: center;
  align-items: center;
  cursor: pointer;
  color: var(--theatre-text-muted);
  opacity: ${({$hasStaticOverride}) => ($hasStaticOverride ? 0.85 : 0.55)};

  &:hover {
    color: var(--theatre-ui-keyframe-selected, #e0c917);
    opacity: 1;
  }
`

const DefaultIcon = styled.div`
  width: 5px;
  height: 5px;
  border-radius: 1px;
  transform: rotate(45deg);
  /* border: 1px solid currentColor; */
  background-color: currentColor;
`

const FilledIcon = styled.div`
  width: 5px;
  height: 5px;
  background-color: currentColor;
  border-radius: 1px;
  transform: rotate(45deg);
`

const DefaultOrStaticValueIndicator: React.FC<{
  hasStaticOverride: boolean
  pathToProp: PathToProp
  obj: SheetObject
  propConfig: PropTypeConfig
}> = (props) => {
  const {hasStaticOverride, obj, propConfig, pathToProp} = props
  const readOnly = useProjectReadOnly(obj.address.projectId)
  const sequenceCb = () => {
    if (isProjectReadOnly(obj.address.projectId)) return
    getStudio()!.transaction(({stateEditors}) => {
      for (const {path, conf} of iteratePropType(propConfig, pathToProp)) {
        if (isPropConfigComposite(conf)) continue
        const propAddress = {...obj.address, pathToProp: path}

        stateEditors.coreByProject.historic.sheetsById.sequence.setPrimitivePropAsSequenced(
          propAddress,
        )
      }
    })
  }
  return (
    <Container
      $hasStaticOverride={hasStaticOverride}
      aria-disabled={readOnly}
      onClick={sequenceCb}
      title="Sequence this prop"
    >
      {hasStaticOverride ? (
        <FilledIcon title="The default value is overridden" />
      ) : (
        <DefaultIcon title="This is the default value for this prop" />
      )}
    </Container>
  )
}

export default DefaultOrStaticValueIndicator
