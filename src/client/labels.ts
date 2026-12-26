/** Eight-language runtime labels for `@miorin/dsh-compact-topbar`. */
import { withKnobsLabels, type KnobsLabelKey, type KnobsLocale } from '@miorin/dsh-plugin-knobs-ui'

export const NS = 'dsh-compact-topbar'

export type CompactTopbarOwnKey =
  | 'settingsSection'
  | 'scopeTitle'
  | 'scopeDescription'
  | 'scopeNarrow'
  | 'scopeNarrowHint'
  | 'scopeAlways'
  | 'scopeAlwaysHint'
  | 'openSidebar'
  | 'backToConversation'
  | 'trayOpen'
  | 'trayClose'
  | 'rightOpen'
  | 'rightClose'
  | 'attentionWaiting'
  | 'attentionRunning'
  | 'attentionCompleted'
  | 'attentionSeparator'

export type CompactTopbarKey = CompactTopbarOwnKey | KnobsLabelKey

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    'dsh-compact-topbar': CompactTopbarKey
  }
}

const OWN_LABELS = {
  en: {
    settingsSection: 'Top bar',
    scopeTitle: 'Activation scope',
    scopeDescription: 'Choose whether the single-row top bar applies only on narrow screens or at every window width.',
    scopeNarrow: 'Narrow only',
    scopeNarrowHint: 'Apply in drawer mode or at widths up to 767 px',
    scopeAlways: 'Always on',
    scopeAlwaysHint: 'Apply at every window width',
    openSidebar: 'Open sidebar',
    backToConversation: 'Back to conversation',
    trayOpen: 'Show badges, views, and tools',
    trayClose: 'Hide badges, views, and tools',
    rightOpen: 'Open right sidebar',
    rightClose: 'Close right sidebar',
    attentionWaiting: 'Waiting: {n}',
    attentionRunning: 'Running: {n}',
    attentionCompleted: 'Unread: {n}',
    attentionSeparator: ' · ',
  },
  zh: {
    settingsSection: '顶栏',
    scopeTitle: '生效范围',
    scopeDescription: '选择单行顶栏仅在窄屏生效，还是在所有窗口宽度下全局生效。',
    scopeNarrow: '仅窄屏',
    scopeNarrowHint: '抽屉模式或视口宽度不超过 767 px 时生效',
    scopeAlways: '始终启用',
    scopeAlwaysHint: '在所有窗口宽度下生效',
    openSidebar: '打开侧边栏',
    backToConversation: '返回对话',
    trayOpen: '展开徽章、视图与工具',
    trayClose: '收起徽章、视图与工具',
    rightOpen: '打开右侧栏',
    rightClose: '收起右侧栏',
    attentionWaiting: '待处理: {n}',
    attentionRunning: '运行中: {n}',
    attentionCompleted: '未读: {n}',
    attentionSeparator: ' · ',
  },
  ja: {
    settingsSection: 'トップバー',
    scopeTitle: '適用範囲',
    scopeDescription: '1行のトップバーを狭い画面のみで使うか、すべてのウィンドウ幅で使うかを選択します。',
    scopeNarrow: '狭い画面のみ',
    scopeNarrowHint: 'ドロワー表示または幅 767 px 以下で適用します',
    scopeAlways: '常に有効',
    scopeAlwaysHint: 'すべてのウィンドウ幅で適用します',
    openSidebar: 'サイドバーを開く',
    backToConversation: '会話に戻る',
    trayOpen: 'バッジ・表示・ツールを表示',
    trayClose: 'バッジ・表示・ツールを閉じる',
    rightOpen: '右サイドバーを開く',
    rightClose: '右サイドバーを閉じる',
    attentionWaiting: '要対応: {n}',
    attentionRunning: '実行中: {n}',
    attentionCompleted: '未読: {n}',
    attentionSeparator: ' · ',
  },
  de: {
    settingsSection: 'Kopfleiste',
    scopeTitle: 'Geltungsbereich',
    scopeDescription: 'Wählen Sie, ob die einzeilige Kopfleiste nur auf schmalen Bildschirmen oder bei jeder Fensterbreite gilt.',
    scopeNarrow: 'Nur schmal',
    scopeNarrowHint: 'Im Schubladenmodus oder bis 767 px Breite aktiv',
    scopeAlways: 'Immer aktiv',
    scopeAlwaysHint: 'Bei jeder Fensterbreite aktiv',
    openSidebar: 'Seitenleiste öffnen',
    backToConversation: 'Zurück zur Sitzung',
    trayOpen: 'Abzeichen, Ansichten und Werkzeuge anzeigen',
    trayClose: 'Abzeichen, Ansichten und Werkzeuge ausblenden',
    rightOpen: 'Rechte Seitenleiste öffnen',
    rightClose: 'Rechte Seitenleiste schließen',
    attentionWaiting: 'Wartend: {n}',
    attentionRunning: 'Aktiv: {n}',
    attentionCompleted: 'Ungelesen: {n}',
    attentionSeparator: ' · ',
  },
  es: {
    settingsSection: 'Barra superior',
    scopeTitle: 'Ámbito de activación',
    scopeDescription: 'Elija si la barra superior de una fila se aplica solo en pantallas estrechas o en cualquier ancho de ventana.',
    scopeNarrow: 'Solo estrecho',
    scopeNarrowHint: 'Se aplica en modo panel desplegable o hasta 767 px de ancho',
    scopeAlways: 'Siempre activa',
    scopeAlwaysHint: 'Se aplica en cualquier ancho de ventana',
    openSidebar: 'Abrir barra lateral',
    backToConversation: 'Volver a la conversación',
    trayOpen: 'Mostrar insignias, vistas y herramientas',
    trayClose: 'Ocultar insignias, vistas y herramientas',
    rightOpen: 'Abrir barra lateral derecha',
    rightClose: 'Cerrar barra lateral derecha',
    attentionWaiting: 'Pendientes: {n}',
    attentionRunning: 'En curso: {n}',
    attentionCompleted: 'Sin leer: {n}',
    attentionSeparator: ' · ',
  },
  fr: {
    settingsSection: 'Barre supérieure',
    scopeTitle: 'Portée d’activation',
    scopeDescription: 'Choisissez si la barre supérieure d’une ligne s’applique uniquement aux écrans étroits ou à toutes les largeurs.',
    scopeNarrow: 'Écran étroit',
    scopeNarrowHint: 'Active en mode tiroir ou jusqu’à 767 px de large',
    scopeAlways: 'Toujours active',
    scopeAlwaysHint: 'Active à toutes les largeurs de fenêtre',
    openSidebar: 'Ouvrir la barre latérale',
    backToConversation: 'Retour à la conversation',
    trayOpen: 'Afficher les badges, vues et outils',
    trayClose: 'Masquer les badges, vues et outils',
    rightOpen: 'Ouvrir la barre latérale droite',
    rightClose: 'Fermer la barre latérale droite',
    attentionWaiting: 'En attente : {n}',
    attentionRunning: 'En cours : {n}',
    attentionCompleted: 'Non lus : {n}',
    attentionSeparator: ' · ',
  },
  pt: {
    settingsSection: 'Barra superior',
    scopeTitle: 'Escopo de ativação',
    scopeDescription: 'Escolha se a barra superior de uma linha vale apenas em telas estreitas ou em todas as larguras de janela.',
    scopeNarrow: 'Só estreita',
    scopeNarrowHint: 'Aplicada no modo gaveta ou até 767 px de largura',
    scopeAlways: 'Sempre ativa',
    scopeAlwaysHint: 'Aplicada em todas as larguras de janela',
    openSidebar: 'Abrir barra lateral',
    backToConversation: 'Voltar para a conversa',
    trayOpen: 'Mostrar selos, visualizações e ferramentas',
    trayClose: 'Ocultar selos, visualizações e ferramentas',
    rightOpen: 'Abrir barra lateral direita',
    rightClose: 'Fechar barra lateral direita',
    attentionWaiting: 'Aguardando: {n}',
    attentionRunning: 'Em execução: {n}',
    attentionCompleted: 'Não lidas: {n}',
    attentionSeparator: ' · ',
  },
  ru: {
    settingsSection: 'Верхняя панель',
    scopeTitle: 'Область действия',
    scopeDescription: 'Выберите, действует ли однострочная верхняя панель только на узких экранах или при любой ширине окна.',
    scopeNarrow: 'Только узкий',
    scopeNarrowHint: 'Включается в режиме выдвижной панели или при ширине до 767 px',
    scopeAlways: 'Всегда',
    scopeAlwaysHint: 'Включается при любой ширине окна',
    openSidebar: 'Открыть боковую панель',
    backToConversation: 'Вернуться к сеансу',
    trayOpen: 'Показать значки, представления и инструменты',
    trayClose: 'Скрыть значки, представления и инструменты',
    rightOpen: 'Открыть правую панель',
    rightClose: 'Закрыть правую панель',
    attentionWaiting: 'Ожидают: {n}',
    attentionRunning: 'В работе: {n}',
    attentionCompleted: 'Непрочитано: {n}',
    attentionSeparator: ' · ',
  },
} satisfies Record<KnobsLocale, Record<CompactTopbarOwnKey, string>>

export const LABELS = withKnobsLabels(OWN_LABELS)
