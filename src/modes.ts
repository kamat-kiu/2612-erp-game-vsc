import type { GameModeId } from './game'

export interface GameModeDefinition {
  id: GameModeId
  number: string
  title: string
  subtitle: string
  description: string
  player: string
  rounds: number
  available: boolean
  nextPhase?: string
}

export const GAME_MODES: readonly GameModeDefinition[] = [
  {
    id: 'guided',
    number: '01',
    title: 'ガイド付きプレイ',
    subtitle: '4つの担当を順番に体験',
    description: '店舗・本部・工場・経理を一人で操作し、ゲーム全体の流れと利益計算を理解します。',
    player: '1人 / 4役',
    rounds: 4,
    available: true,
  },
  {
    id: 'scm',
    number: '02',
    title: 'SCMチャレンジ',
    subtitle: '限られた情報で意思決定',
    description: 'あなたはSCM担当。店舗・工場・経理はAIが担当し、6ラウンドの利益最大化に挑みます。',
    player: '1人 / SCM担当',
    rounds: 6,
    available: false,
    nextPhase: '次のフェーズで追加',
  },
  {
    id: 'scm-erp',
    number: '03',
    title: 'SCM＋ERP',
    subtitle: '統合情報で判断を変える',
    description: 'ERPを導入して、販売・在庫・利益・発注履歴を活用する意思決定を体験します。',
    player: '1人 / SCM担当',
    rounds: 6,
    available: false,
    nextPhase: '開発予定',
  },
  {
    id: 'group',
    number: '04',
    title: 'グループワーク',
    subtitle: '4人で部門間連携を体験',
    description: '店舗・SCM・工場・経理に分かれ、電子伝票だけで情報をつなぎます。',
    player: '4人 / 役割分担',
    rounds: 6,
    available: false,
    nextPhase: '開発予定',
  },
]
