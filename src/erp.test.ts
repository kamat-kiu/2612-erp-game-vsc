import { describe, expect, it } from 'vitest'
import { createInitialState } from './game'
import { canPurchaseErp, erpCumulativeProfit, purchaseErp } from './erp'
import { advanceScmRound, submitScmDecision } from './scm'

function advanceWithProduction(state = createInitialState('scm-erp'), produced = 4) {
  return advanceScmRound(submitScmDecision(state, produced))
}

describe('ERP mode', () => {
  it('ERPはラウンド3から導入できる', () => {
    let state = createInitialState('scm-erp')
    expect(canPurchaseErp(state)).toBe(false)
    state = advanceWithProduction(state)
    expect(canPurchaseErp(state)).toBe(false)
    state = advanceWithProduction(state)
    expect(state.round).toBe(3)
    expect(canPurchaseErp(state)).toBe(true)
  })

  it('導入時に購入ラウンドを記録する', () => {
    let state = advanceWithProduction(advanceWithProduction())
    state = purchaseErp(state)
    expect(state.erpPurchased).toBe(true)
    expect(state.erpPurchaseRound).toBe(3)
    expect(canPurchaseErp(state)).toBe(false)
  })

  it('導入直後の累計利益に購入費を反映する', () => {
    let state = advanceWithProduction(advanceWithProduction())
    const beforePurchase = state.history.at(-1)?.cumulativeProfit ?? 0
    state = purchaseErp(state)
    expect(erpCumulativeProfit(state)).toBe(beforePurchase - 1000)
  })

  it('ERPなしのSCMモードでは購入できない', () => {
    const state = { ...createInitialState('scm'), round: 3 }
    expect(purchaseErp(state)).toBe(state)
  })

  it('ERP導入費は購入ラウンドだけに計上する', () => {
    let state = purchaseErp(advanceWithProduction(advanceWithProduction()))
    state = submitScmDecision(state, 4)
    expect(state.history[2].erpCost).toBe(1000)
    state = advanceScmRound(state)
    state = submitScmDecision(state, 4)
    expect(state.history[3].erpCost).toBe(0)
  })
})
