import {test, expect} from '@playwright/test'

const isMac = process.platform === 'darwin'

const delay = (dur: number) =>
  new Promise((resolve) => setTimeout(resolve, dur))

test.describe('setting-static-props', () => {
  test('shows properties directly and keeps vector rows aligned', async ({
    page,
  }) => {
    await page.goto('./tests/setting-static-props/?selectObject')

    const detailPanel = page.getByTestId('DetailPanel-Object')
    const expandPosition = detailPanel.getByRole('button', {
      name: 'position',
      exact: true,
    })
    const propertyName = detailPanel.getByText('position', {exact: true})
    const sequenceAll = detailPanel.getByTitle('Sequence this prop')
    const leafKeyframes = detailPanel.locator('[data-keyframe-state]')
    await expect(detailPanel.getByText('Props', {exact: true})).toHaveCount(0)
    await expect(sequenceAll).toHaveCount(0)
    await expect(leafKeyframes).toHaveCount(0)
    await expect(expandPosition).toHaveAttribute('aria-expanded', 'false')
    await expect(detailPanel.getByRole('textbox')).toHaveCount(2)
    const staticPosition = await propertyName.boundingBox()
    expect(staticPosition).not.toBeNull()

    await propertyName.click({button: 'right'})
    await page.getByRole('menuitem', {name: 'Sequence all'}).click()
    await expect(page.getByTitle('x', {exact: true})).toBeVisible()
    await expect(expandPosition.locator('..').locator('svg')).toHaveCount(1)
    await expect(leafKeyframes).toHaveCount(0)

    const animatedPosition = await propertyName.boundingBox()
    expect(animatedPosition?.x).toBe(staticPosition?.x)

    await expandPosition.click()
    await expect(expandPosition).toHaveAttribute('aria-expanded', 'true')
    await expect(detailPanel.getByText('x', {exact: true})).toBeVisible()
    await expect(detailPanel.getByRole('textbox')).toHaveCount(2)
    await expect(leafKeyframes).toHaveCount(0)
  })

  // temporarily skipping this test until undo/redo is implemented in Saaz
  test.skip('Undo/redo', async ({page}) => {
    await page.goto('./tests/setting-static-props/')
    // https://github.com/microsoft/playwright/issues/12298
    // The div does in fact intercept pointer events, but it is meant to 🤦‍
    await page
      .locator('span:has-text("sample object")')
      .first()
      .click({force: true})

    const detailPanel = page.locator('[data-testid="DetailPanel-Object"]')

    const firstInput = detailPanel.locator('input[type="text"]').first()
    // Click input[type="text"] >> nth=0
    await firstInput.click()
    // Fill input[type="text"] >> nth=0
    await firstInput.fill('1')
    // Press Enter
    await firstInput.press('Enter')
    const secondInput = detailPanel.locator('input[type="text"]').nth(1)
    // Click input[type="text"] >> nth=1
    await secondInput.click()
    // Fill input[type="text"] >> nth=1
    await secondInput.fill('2')
    // Press Enter
    await secondInput.press('Enter')

    const metaKey = isMac ? 'Meta' : 'Control'

    // Press z with modifiers
    await page.locator('body').press(`${metaKey}+z`)
    await expect(firstInput).toHaveAttribute('value', '1')
    await expect(secondInput).toHaveAttribute('value', '0')
    await page.locator('body').press(`${metaKey}+Shift+z`)
    await expect(firstInput).toHaveAttribute('value', '1')
    await expect(secondInput).toHaveAttribute('value', '2')

    await expect(page).toHaveScreenshot()
  })
})
