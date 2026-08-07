import { getGameSettings, type GameState } from './game'

export function canPurchaseErp(state: GameState) {
  const settings = getGameSettings(state.mode)
  return state.mode === 'scm-erp'
    && !state.erpPurchased
    && state.round >= (settings.erpAvailableFromRound ?? Number.POSITIVE_INFINITY)
}

export function purchaseErp(state: GameState): GameState {
  if (!canPurchaseErp(state)) return state
  return {
    ...state,
    erpPurchased: true,
    erpPurchaseRound: state.round,
  }
}

export function erpCumulativeProfit(state: GameState) {
  const completedProfit = state.history.at(-1)?.cumulativeProfit ?? 0
  const settings = getGameSettings(state.mode)
  const pendingPurchaseCost = state.erpPurchased && state.erpPurchaseRound === state.round
    ? settings.erpCost ?? 0
    : 0
  return completedProfit - pendingPurchaseCost
}
