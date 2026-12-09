import cameraStyles from './cameraStyles.generated'

it('constrains the legacy animation select to the timeline row', () => {
  const rule = cameraStyles.match(
    /\.cs-strip-row-header > select \{[^}]*\}/s,
  )?.[0]
  expect(rule).toBeDefined()
  expect(rule).toContain('width: 100%')
  expect(rule).toContain('min-width: 0px')
  expect(rule).toContain('overflow: hidden')
})
