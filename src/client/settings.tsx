/** Plugin detail page and General Settings rows for `@miorin/dsh-compact-topbar`. */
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

// Matches @deepseek-ai/dsh-client-ui-settings-general DeveloperToolsRow layout tokens.
const GENERAL_ROW_STYLE = `
  :where(.dsh-ctb-general-row) {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px 24px;
    padding: 16px 0;
    border-bottom: 0.5px solid var(--dsw-alias-border-l2);
  }
  .dsh-ctb-general-row-text {
    flex: 1 1 200px;
    min-width: 0;
  }
  .dsh-ctb-general-row-title {
    font-size: 14px;
    line-height: 20px;
    color: var(--dsw-alias-label-primary);
  }
  .dsh-ctb-general-row-description {
    margin-top: 4px;
    font-size: 12px;
    line-height: 18px;
    color: var(--dsw-alias-label-secondary);
  }
  .dsh-ctb-general-row [role='alert'] {
    color: var(--dsw-alias-state-error-primary);
  }
`

type SettingsProps = {
  readonly preferences: TopbarPreferences
} & PropsLocale<typeof NS>

function useScopeControl({ preferences, t }: SettingsProps) {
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
  return { id, failed, control }
}

export function PluginDetailSettings({ view, preferences, t }: SettingsProps & { readonly view: 'summary' | 'page' }) {
  const { id, failed, control } = useScopeControl({ preferences, t })
  if (view !== 'page') return null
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

export function GeneralSettings({ preferences, t }: SettingsProps) {
  const { failed, control } = useScopeControl({ preferences, t })
  return (
    <>
      <style>{GENERAL_ROW_STYLE + SEGMENT_STYLE}</style>
      <div className="dsh-ctb-general-row" data-dsh-compact-topbar-general-row="">
        <div className="dsh-ctb-general-row-text">
          <div className="dsh-ctb-general-row-title">{t('scopeTitle')}</div>
          <div className="dsh-ctb-general-row-description">{t('scopeDescription')}</div>
          {failed && <div role="alert" className="dsh-ctb-general-row-description">{t('saveFailed')}</div>}
        </div>
        {control}
      </div>
    </>
  )
}
