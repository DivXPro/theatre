import React from 'react'
import styled from 'styled-components'

const Field = styled.div`
  display: flex;
  align-items: center;
  gap: 2px;
  flex: 1;
  min-width: 0;
  min-height: 23px;
  padding: 1px 2px;
  border: 1px solid transparent;
  border-radius: 4px;
  background: var(--theatre-input-bg);

  &:focus-within {
    border-color: var(--theatre-selected-border);
  }

  > div {
    min-width: 0;
  }
  input {
    min-width: 0;
    padding-inline: 3px;
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
`

const Axis = styled.span`
  flex: none;
  padding-left: 4px;
  color: var(--theatre-text-muted);
  font: 10px monospace;

  &[data-axis='x'] {
    color: var(--theatre-ui-axis-x, #d9a39c);
  }
  &[data-axis='y'] {
    color: var(--theatre-ui-axis-y, #a9c8a2);
  }
  &[data-axis='z'] {
    color: var(--theatre-ui-axis-z, #a3b8d6);
  }
`

export function PropertyNumberField({
  axis,
  children,
}: React.PropsWithChildren<{axis?: string}>) {
  return (
    <Field>
      {axis && <Axis data-axis={axis}>{axis.toUpperCase()}</Axis>}
      {children}
    </Field>
  )
}
