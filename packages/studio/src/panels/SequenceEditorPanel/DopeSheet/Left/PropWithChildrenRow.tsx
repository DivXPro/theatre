import type {
  SequenceEditorTree_PrimitiveProp,
  SequenceEditorTree_PropWithChildren,
} from '@dreamerbird/studio/panels/SequenceEditorPanel/layout/tree'
import {__private} from '@dreamerbird/core'
import type {$IntentionalAny} from '@dreamerbird/core/types/public'
import {useT} from '@dreamerbird/studio/i18n'
import getStudio from '@dreamerbird/studio/getStudio'
import useContextMenu from '@dreamerbird/studio/uiComponents/simpleContextMenu/useContextMenu'
import useRefAndState from '@dreamerbird/studio/utils/useRefAndState'
import pointerDeep from '@dreamerbird/utils/pointerDeep'
import React from 'react'
import AnyCompositeRow from './AnyCompositeRow'
import PrimitivePropRow from './PrimitivePropRow'
import {setCollapsedSheetItem} from '@dreamerbird/studio/panels/SequenceEditorPanel/DopeSheet/setCollapsedSheetObjectOrCompoundProp'

const {iteratePropType, isPropConfigComposite} = __private.propTypeUtils

export const decideRowByPropType = (
  leaf: SequenceEditorTree_PropWithChildren | SequenceEditorTree_PrimitiveProp,
): React.ReactElement => {
  const key = 'prop' + leaf.pathToProp[leaf.pathToProp.length - 1]
  return leaf.shouldRender ? (
    leaf.type === 'propWithChildren' ? (
      <PropWithChildrenRow leaf={leaf} key={key} />
    ) : (
      <PrimitivePropRow leaf={leaf} key={key} />
    )
  ) : (
    <React.Fragment key={key} />
  )
}

const PropWithChildrenRow: React.FC<{
  leaf: SequenceEditorTree_PropWithChildren
}> = ({leaf}) => {
  const t = useT()
  const [headerRef, headerNode] = useRefAndState<HTMLDivElement | null>(null)
  const [contextMenu] = useContextMenu(headerNode, {
    projectId: leaf.sheetObject.address.projectId,
    items: () => [
      {
        type: 'normal',
        label: t('workspace.timeline.removeProp'),
        callback: () => {
          getStudio()!.transaction(({stateEditors}) => {
            for (const descendant of iteratePropType(leaf.propConf, [])) {
              if (isPropConfigComposite(descendant.conf)) continue
              const pathToProp = [...leaf.pathToProp, ...descendant.path]
              stateEditors.coreByProject.historic.sheetsById.sequence.setPrimitivePropAsStatic(
                {
                  ...leaf.sheetObject.address,
                  pathToProp,
                  value: leaf.sheetObject.getValueByPointer(
                    pointerDeep(
                      leaf.sheetObject.propsP,
                      pathToProp,
                    ) as $IntentionalAny,
                  ),
                },
              )
            }
          })
        },
      },
    ],
  })
  return (
    <>
      {contextMenu}
      <AnyCompositeRow
        leaf={leaf}
        headerRef={headerRef}
        label={leaf.pathToProp[leaf.pathToProp.length - 1]}
        isCollapsed={leaf.isCollapsed}
        toggleCollapsed={() =>
          setCollapsedSheetItem(!leaf.isCollapsed, {
            sheetAddress: leaf.sheetObject.address,
            sheetItemKey: leaf.sheetItemKey,
          })
        }
      >
        {leaf.children.map((propLeaf) => decideRowByPropType(propLeaf))}
      </AnyCompositeRow>
    </>
  )
}

export default PropWithChildrenRow
