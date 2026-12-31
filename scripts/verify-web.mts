import assert from 'node:assert/strict'
import { mkdir, readFile, realpath, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { zstdCompressSync } from 'node:zlib'
import { sessionProjectKey } from '@miorin/dsh-plugin-shots'
import { sessionJournal } from '../../../tools/dsh-web-dev-sessions.mts'
import { runDisposableWebProfile } from '../../../tools/dsh-web-drive/lib/harness.mts'
import { bySel, dismissWelcomeNotice, type Page } from '../../../tools/dsh-web-drive/lib/page.mts'

const short = '清单'
const cases = [
  { name: 'short', title: short },
  { name: 'long', title: '这是一条在手机上需要省略显示的长会话标题，用来验证左侧栏开关始终可以点击' },
  { name: 'child', title: '核对结果' },
  { name: 'subagent', title: '验收助手' },
] as const

// Use DSH's real session loader and ancestry renderer, including the parent link.
async function seed(home: string, workspace: string, ids: string[]) {
  const cwd = await realpath(workspace)
  const path = join(home, 'storages/workspace.json')
  const storage = JSON.parse(await readFile(path, 'utf8'))
  for (const [index, { name, title }] of cases.entries()) {
    // The shared fixture reserves the first four indexes for long transcripts.
    const [first, second, ...events] = sessionJournal(index + 5, cwd, Date.now() - 60_000)
    const header = JSON.parse(first)
    const rename = JSON.parse(second)
    assert.equal(rename.type, 'session/title')
    rename.data.title = title
    if (name === 'child') Object.assign(header, { origin: 'side', parentSession: ids[0] })
    if (name === 'subagent') {
      Object.assign(header, { origin: 'subagent', parentSession: ids[0], delegationDepth: 1 })
      events.push(JSON.stringify({
        type: 'subagent/descriptor', seq: events.length + 1, time: Date.now(),
        data: { version: 3, mode: 'continuable', provider: 'spawn', label: title },
      }))
    }
    ids.push(header.id)
    const directory = join(home, 'sessions', sessionProjectKey(cwd), header.id)
    await mkdir(directory, { recursive: true })
    // DSH reads the header independently of the event stream.
    await writeFile(join(directory, 'session.v4.jsonl.zstd'), Buffer.concat([
      zstdCompressSync(JSON.stringify(header) + '\n'),
      zstdCompressSync([JSON.stringify(rename), ...events, ''].join('\n')),
    ]))
  }
  storage.tables.workspaces[storage.global.defaultWorkspaceId].sessionIds = ids
  await writeFile(path, JSON.stringify(storage))
}

const opener = bySel('[data-dsh-compact-topbar-leading] [data-sidebar-opener]')
const nav = bySel('[data-dsh-compact-topbar] header nav')

const tray = bySel('[data-dsh-topbar-tray-card]')
const switcher = '[data-subagent-action] button'

async function tap(page: Page, finder: string) {
  const point = await page.center(finder)
  assert.ok(point, `Cannot tap ${finder}`)
  await page.session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
  await page.session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}

async function checkTray(page: Page, subagent: boolean) {
  assert.equal(await page.eval(`document.querySelectorAll('.dsh-ctb-corner button').length`), 1)
  const label = bySel(`header nav > span:last-child ${subagent ? `${switcher} > span` : '> span:not([aria-hidden])'}`)
  const bounds = `(() => {
    const { left, width } = (${label}).getBoundingClientRect()
    const { right } = (${nav}).lastElementChild.getBoundingClientRect()
    const controls = document.querySelectorAll('header [data-session-panel-toggle], header [data-sidebar-right-expand]')
    const limit = Math.min(...[...controls].map(button => button.getBoundingClientRect().left))
    return { left, width, right, clear: width > 0 && right <= limit }
  })()`
  const closed = await page.eval(bounds) as { clear: boolean }
  assert.ok(closed.clear, 'the title must be visible and clear of the right controls')
  await tap(page, label)
  await page.waitFor(`Boolean(${tray})`, 3000)
  assert.deepEqual(await page.eval(bounds), closed, 'opening the tray must preserve the visible title and its clearance')
  await tap(page, label)
  await page.waitFor(`!(${tray})`, 3000)
  await page.eval(`(${nav}).lastElementChild.focus()`)
  await page.key('Enter')
  await page.waitFor(`Boolean(${tray})`, 3000)
  await page.key(' ')
  await page.waitFor(`!(${tray})`, 3000)
  if (subagent) {
    await tap(page, bySel(`header nav ${switcher} svg`))
    await page.waitFor(`!!document.querySelector('header nav ${switcher}[aria-expanded=true]')`, 3000)
    assert.equal(await page.eval(`Boolean(${tray})`), false)
    await page.key('Escape')
    await page.waitFor(`!!document.querySelector('header nav ${switcher}[aria-expanded=false]')`, 3000)
    await page.eval(`(${nav}).querySelector('${switcher}').focus()`)
    await page.key('Enter')
    await page.waitFor(`!!document.querySelector('header nav ${switcher}[aria-expanded=true]')`, 3000)
    assert.equal(await page.eval(`Boolean(${tray})`), false)
    await page.key('Escape')
  }
}

test('compact titles toggle the tray and stay clear of the sidebar opener', async () => {
  const ids: string[] = []
  await runDisposableWebProfile({
    plugins: [resolve(import.meta.dirname, '..')],
    viewport: { width: 390, height: 844, mobile: true },
    environment: { seed: ({ home, workspace }) => seed(home, workspace, ids) },
  }, async ({ page }) => {
    await dismissWelcomeNotice(page)
    for (const [index, { name, title }] of cases.entries()) {
      const selection = JSON.stringify({ sessionId: ids[index] })
      await page.eval(`localStorage.setItem('dsh.sessions.current', ${JSON.stringify(selection)})`)
      await page.reload()
      const expected = name === 'child' || name === 'subagent' ? `${short}/${title}` : title
      await page.waitFor(`(${nav})?.textContent === ${JSON.stringify(expected)} && !!(${opener})`)
      if (name === 'subagent') await page.waitFor(`!!(${nav}).querySelector('[data-subagent-action] button')`)
      for (const width of [320, 390, 430]) {
        await page.session.send('Emulation.setDeviceMetricsOverride', { width, height: 844, mobile: true, deviceScaleFactor: 2 })
        await page.waitFor(`innerWidth === ${width} && !!document.querySelector('[data-sidebar-drawer][data-sidebar-collapsed]')`)
        const gap = await page.eval(`(() => {
          const button = ${opener}
          const { right, top, height } = button.getBoundingClientRect()
          if (!button.contains(document.elementFromPoint(right - 1, top + height / 2))) return null
          const rects = [...(${nav}).children].map(crumb => crumb.getBoundingClientRect())
          if (!rects.length || rects.some(rect => rect.width === 0)) return null
          return Math.min(...rects.map(rect => rect.left)) - right
        })()`)
        assert.ok(typeof gap === 'number' && gap >= 6, `${name} at ${width}px: gap ${gap}px`)
        await checkTray(page, name === 'subagent')
        await tap(page, opener)
        await page.waitFor(`!!document.querySelector('[data-sidebar-drawer]:not([data-sidebar-collapsed])')`)
        console.log(`${name} at ${width}px: gap ${gap}px, drawer opened`)
        await page.key('Escape')
        await page.waitFor(`!!document.querySelector('[data-sidebar-drawer][data-sidebar-collapsed]')`)
      }
      if (name === 'child') {
        await tap(page, bySel('header nav > span:first-child > button'))
        await page.waitFor(`(${nav})?.textContent === ${JSON.stringify(short)}`, 3000)
        assert.equal(await page.eval(`Boolean(${tray})`), false)
      }
    }
  })
})
