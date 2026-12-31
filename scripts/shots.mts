import { byLabel, bySel, chatNode, clickControl, fixtureText, pointerAway, sendDraft, type Pilot } from '@miorin/dsh-plugin-shots'

const header = bySel('[data-dsh-compact-topbar] [data-slot="conversation.header"] > header')
const trayOpen = bySel('[data-dsh-compact-topbar] [data-slot="conversation.header"] > header[data-dsh-topbar-tray="open"]')
const trayCard = bySel('[data-dsh-topbar-tray-card]')
const currentTitle = bySel('[data-dsh-topbar-title-interactive] > span:last-child > span:not([aria-hidden])')

export default {
  viewport: { width: 390, height: 844, mobile: true, deviceScaleFactor: 2 },
  locales: ['zh', 'en'],
  scenes: [{
    id: 'main',
    async capture(page, { locale, pick }) {
      const { prompt, reply, title } = fixtureText(locale)
      if (!await page.eval(`Boolean(${chatNode(reply)})`)) {
        await sendDraft(page, prompt)
        await page.waitFor(`Boolean(${chatNode(reply)}) && !(${byLabel(pick('停止', 'Stop'))}) && document.body.innerText.includes(${JSON.stringify(title)})`)
        await page.eval('document.activeElement instanceof HTMLElement && document.activeElement.blur()')
      }
      await page.waitFor(`Boolean(${header})`)
      const closedMetrics = await page.eval(`(() => {
        const h = ${header}
        if (!h) return null
        const r = h.getBoundingClientRect()
        return { height: Math.round(r.height), overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth }
      })()`)
      if (!await page.eval(`Boolean(${trayOpen})`)) {
        await clickControl(page, currentTitle, 'Session title')
      }
      await pointerAway(page)
      const witness = await page.waitFor(`(() => {
        const h = ${trayOpen}
        const card = ${trayCard}
        if (!h || !card) return false
        const hr = h.getBoundingClientRect()
        const cr = card.getBoundingClientRect()
        return cr.height > 12 && Math.round(hr.height) <= 46
          ? { headerHeight: Math.round(hr.height), trayHeight: Math.round(cr.height), closedMetrics: ${JSON.stringify(closedMetrics)} }
          : false
      })()`)
      return { finder: 'document.documentElement', frame: [header, trayCard], padding: 12, witness }
    },
  }],
} satisfies Pilot
