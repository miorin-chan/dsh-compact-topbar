/** Plugin detail settings for `@miorin/dsh-compact-topbar`. */
import { IconPanelLeftOutlineMedium, SegmentedControl } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { KnobRow, KnobsPanel } from '@miorin/dsh-plugin-knobs-ui'
import { useId, useState, useSyncExternalStore } from 'react'
import type { NS } from './labels.js'
import type { TopbarPreferences, TopbarScope } from './preferences.js'

export const PACKAGE_NAME = '@miorin/dsh-compact-topbar'

const SEGMENT_STYLE = `
  .dsh-ctb-scope {
    grid-auto-columns: minmax(0, 1fr);
    min-width: 0;
    max-width: 100%;
  }
  .dsh-ctb-scope [role='tab'] {
    min-width: 0;
    min-height: 28px;
    height: auto;
    padding-inline: 10px;
    white-space: nowrap;
  }
`

type SettingsProps = {
  readonly preferences: TopbarPreferences
} & PropsLocale<typeof NS>

export function PluginDetailSettings({ preferences, t }: SettingsProps) {
  const id = useId()
  const scope = useSyncExternalStore(preferences.subscribe, preferences.getScope)
  const [failed, setFailed] = useState(false)
  const control = (
    <SegmentedControl<TopbarScope>
      id={id}
      className="dsh-ctb-scope"
      label={t('scopeTitle')}
      value={scope}
      options={[
        { value: 'narrow', label: t('scopeNarrow'), title: t('scopeNarrowHint') },
        { value: 'always', label: t('scopeAlways'), title: t('scopeAlwaysHint') },
      ]}
      onChange={next => {
        setFailed(!preferences.saveScope(next))
      }}
    />
  )
  return (
    <KnobsPanel
      scope={PACKAGE_NAME}
      heading={t('settingsSection')}
      note={t('localOnly')}
      styles={SEGMENT_STYLE}
      data-dsh-compact-topbar-settings=""
    >
      <KnobRow
        data-dsh-compact-topbar-scope=""
        icon={<IconPanelLeftOutlineMedium size={16} />}
        wrap="wide"
        title={t('scopeTitle')}
        description={t('scopeDescription')}
        control={control}
        feedback={failed ? { id: `${id}-error`, text: t('saveFailed'), tone: 'alert' } : undefined}
      />
    </KnobsPanel>
  )
}
