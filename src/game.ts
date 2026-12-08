export type GameModeId = 'guided' | 'scm' | 'scm-erp' | 'group'

export interface GameSettings {
  rounds: number
  initialInventory: number
  demands: readonly number[]
  salePrice: number
  productionCost: number
  disposalCost: number
  factoryCapacity: number
  erpCost?: number
  erpAvailableFromRound?: number
}

export const GAME_SETTINGS: Record<GameModeId, GameSettings> = {
  guided: {
    rounds: 4,
    initialInventory: 10,
    demands: [4, 20, 15, 4],
    salePrice: 200,
    productionCost: 100,
    disposalCost: 100,
    factoryCapacity: 10,
  },
  scm: {
    rounds: 6,
    initialInventory: 10,
    demands: [4, 4, 20, 15, 10, 4],
    salePrice: 200,
    productionCost: 100,
    disposalCost: 100,
    factoryCapacity: 15,
  },
  'scm-erp': {
    rounds: 6,
    initialInventory: 10,
    // 第15回用シナリオ「話題後も定着」：SCMチャレンジとは別の需要（終了画面で答えが分からないように）
    demands: [4, 8, 18, 14, 14, 12],
    salePrice: 200,
    productionCost: 100,
    disposalCost: 100,
    factoryCapacity: 15,
    erpCost: 1000,
    erpAvailableFromRound: 3,
  },
  group: {
    rounds: 6,
    initialInventory: 10,
    demands: [4, 4, 20, 15, 10, 4],
    salePrice: 200,
    productionCost: 100,
    disposalCost: 100,
    factoryCapacity: 10,
  },
}

export const SETTINGS = GAME_SETTINGS.guided

export function getGameSettings(mode: GameModeId | null): GameSettings {
  return GAME_SETTINGS[mode ?? 'guided']
}

export type Phase = 'store' | 'hq' | 'factory' | 'accounting' | 'scm-decision' | 'scm-feedback' | 'finished'

export type Reason = '在庫不足への対応' | '売れ行きを懸念' | '過剰在庫防止' | '店舗発注を重視' | '外部ニュースを重視' | '需要変化を予測' | 'その他'

export interface RoundResult {
  round: number
  startingInventory: number
  demand: number
  sales: number
  shortage: number
  remainingInventory: number
  requested: number
  approved: number
  produced: number
  endingInventory: number
  revenue: number
  productionCost: number
  disposalCost: number
  erpCost: number
  profit: number
  cumulativeProfit: number
  reason: Reason
}

export interface GameState {
  mode: GameModeId | null
  started: boolean
  tutorial: boolean
  round: number
  phase: Phase
  inventory: number
  requested: number | null
  approved: number | null
  reason: Reason
  produced: number | null
  history: RoundResult[]
  erpPurchased: boolean
  erpPurchaseRound: number | null
}

export const initialState: GameState = {
  mode: null,
  started: false,
  tutorial: true,
  round: 1,
  phase: 'store',
  inventory: SETTINGS.initialInventory,
  requested: null,
  approved: null,
  reason: '在庫不足への対応',
  produced: null,
  history: [],
  erpPurchased: false,
  erpPurchaseRound: null,
}

export function createInitialState(mode: GameModeId | null = null): GameState {
  const settings = getGameSettings(mode)
  return {
    ...initialState,
    mode,
    phase: mode === 'scm' || mode === 'scm-erp' ? 'scm-decision' : 'store',
    inventory: settings.initialInventory,
    history: [],
  }
}

export function salesFor(inventory: number, demand: number) {
  return Math.min(inventory, demand)
}

export function calculateRound(state: GameState): RoundResult {
  if (state.requested === null || state.approved === null || state.produced === null) {
    throw new Error('ラウンドの入力が揃っていません')
  }
  const settings = getGameSettings(state.mode)
  const demand = settings.demands[state.round - 1]
  const sales = salesFor(state.inventory, demand)
  const shortage = Math.max(demand - sales, 0)
  const remainingInventory = state.inventory - sales
  const produced = Math.min(state.produced, state.approved, settings.factoryCapacity)
  const endingInventory = remainingInventory + produced
  const revenue = sales * settings.salePrice
  const productionCost = produced * settings.productionCost
  const disposalCost = state.round === settings.rounds ? endingInventory * settings.disposalCost : 0
  const erpCost = state.mode === 'scm-erp' && state.erpPurchased && state.erpPurchaseRound === state.round
    ? settings.erpCost ?? 0
    : 0
  const profit = revenue - productionCost - disposalCost - erpCost
  const previousProfit = state.history.at(-1)?.cumulativeProfit ?? 0

  return {
    round: state.round,
    startingInventory: state.inventory,
    demand,
    sales,
    shortage,
    remainingInventory,
    requested: state.requested,
    approved: state.approved,
    produced,
    endingInventory,
    revenue,
    productionCost,
    disposalCost,
    erpCost,
    profit,
    cumulativeProfit: previousProfit + profit,
    reason: state.reason,
  }
}

export function finishAccounting(state: GameState): GameState {
  const result = calculateRound(state)
  const settings = getGameSettings(state.mode)
  if (state.round === settings.rounds) {
    return { ...state, history: [...state.history, result], phase: 'finished' }
  }
  return {
    ...state,
    round: state.round + 1,
    phase: 'store',
    inventory: result.endingInventory,
    requested: null,
    approved: null,
    produced: null,
    history: [...state.history, result],
  }
}

export function totals(history: RoundResult[]) {
  return history.reduce(
    (sum, row) => ({
      revenue: sum.revenue + row.revenue,
      productionCost: sum.productionCost + row.productionCost,
      disposalCost: sum.disposalCost + row.disposalCost,
      erpCost: sum.erpCost + (row.erpCost ?? 0),
      sales: sum.sales + row.sales,
      shortage: sum.shortage + row.shortage,
      produced: sum.produced + row.produced,
    }),
    { revenue: 0, productionCost: 0, disposalCost: 0, erpCost: 0, sales: 0, shortage: 0, produced: 0 },
  )
}
