import { calculateRound, getGameSettings, salesFor, type GameState, type RoundResult } from './game'

export const SCM_NEWS: readonly (string | null)[] = [
  null,
  '人気インフルエンサーがこのおにぎりを紹介。SNSで話題になっています。',
  '人気は継続。ただし、SNSでの投稿数は先週より減少しています。',
  'SNSでの話題は、少しずつほかの商品へ移り始めています。',
  'SNSの話題ランキングからは外れましたが、一部のファン層には引き続き人気があります。',
  '新商品が話題となり、この商品のSNS投稿はほとんど見られなくなっています。',
]

const STORE_AI_BIAS = [0, 1, 0, 1, 0, -1] as const

export interface ScmBriefing {
  news: string | null
  storeRequest: number
  privateDemand: number
  privateSales: number
  privateRemainingInventory: number
}

export function getScmBriefing(state: GameState): ScmBriefing {
  const settings = getGameSettings(state.mode)
  const privateDemand = settings.demands[state.round - 1]
  const privateSales = salesFor(state.inventory, privateDemand)
  const privateRemainingInventory = state.inventory - privateSales
  const desiredInventory = Math.max(4, privateSales + 4 + STORE_AI_BIAS[state.round - 1])
  const storeRequest = Math.max(0, desiredInventory - privateRemainingInventory)

  return {
    news: SCM_NEWS[state.round - 1],
    storeRequest,
    privateDemand,
    privateSales,
    privateRemainingInventory,
  }
}

export function submitScmDecision(state: GameState, approved: number): GameState {
  const settings = getGameSettings(state.mode)
  const briefing = getScmBriefing(state)
  const safeApproved = Math.max(0, Math.min(approved, settings.factoryCapacity))
  const workingState: GameState = {
    ...state,
    requested: briefing.storeRequest,
    approved: safeApproved,
    produced: safeApproved,
  }
  const result = calculateRound(workingState)
  return {
    ...workingState,
    phase: 'scm-feedback',
    history: [...state.history, result],
  }
}

export function advanceScmRound(state: GameState): GameState {
  const settings = getGameSettings(state.mode)
  const result = state.history.at(-1)
  if (!result) throw new Error('確定済みのラウンド結果がありません')
  if (state.round === settings.rounds) return { ...state, phase: 'finished' }
  return {
    ...state,
    round: state.round + 1,
    phase: 'scm-decision',
    inventory: result.endingInventory,
    requested: null,
    approved: null,
    produced: null,
  }
}

export function scmTotals(history: RoundResult[]) {
  return history.reduce(
    (sum, row) => ({
      profit: row.cumulativeProfit,
      revenue: sum.revenue + row.revenue,
      productionCost: sum.productionCost + row.productionCost,
      disposalCost: sum.disposalCost + row.disposalCost,
      erpCost: sum.erpCost + (row.erpCost ?? 0),
      sales: sum.sales + row.sales,
      shortage: sum.shortage + row.shortage,
      produced: sum.produced + row.produced,
    }),
    { profit: 0, revenue: 0, productionCost: 0, disposalCost: 0, erpCost: 0, sales: 0, shortage: 0, produced: 0 },
  )
}
