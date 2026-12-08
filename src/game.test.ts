import { describe, expect, it } from 'vitest'
import { calculateRound, createInitialState, finishAccounting, getGameSettings, initialState, salesFor, totals } from './game'

describe('game rules', () => {
  it('モードごとにラウンド設定を分離する', () => {
    expect(getGameSettings('guided').rounds).toBe(4)
    expect(getGameSettings('scm').demands).toEqual([4, 4, 20, 15, 10, 4])
    expect(getGameSettings('scm-erp').factoryCapacity).toBe(15)
    expect(getGameSettings('scm-erp').demands).toEqual([4, 8, 18, 14, 14, 12])
    expect(getGameSettings('scm-erp').demands).not.toEqual(getGameSettings('scm').demands)
    expect(getGameSettings('scm-erp').erpCost).toBe(1000)
  })

  it('選択したモードの初期状態を作る', () => {
    const state = createInitialState('scm')
    expect(state.mode).toBe('scm')
    expect(state.inventory).toBe(10)
    expect(state.history).toEqual([])
  })

  it('在庫を超えて販売しない', () => {
    expect(salesFor(8, 20)).toBe(8)
  })

  it('通常ラウンドの売上・原価・在庫を計算する', () => {
    const result = calculateRound({
      ...initialState,
      started: true,
      requested: 10,
      approved: 4,
      produced: 4,
    })
    expect(result.sales).toBe(4)
    expect(result.endingInventory).toBe(10)
    expect(result.revenue).toBe(800)
    expect(result.productionCost).toBe(400)
    expect(result.profit).toBe(400)
  })

  it('生産量を承認数と工場能力で制限する', () => {
    const result = calculateRound({
      ...initialState,
      requested: 20,
      approved: 15,
      produced: 15,
    })
    expect(result.produced).toBe(10)
  })

  it('最終ラウンドに残在庫を廃棄する', () => {
    const result = calculateRound({
      ...initialState,
      round: 4,
      inventory: 10,
      requested: 0,
      approved: 0,
      produced: 0,
    })
    expect(result.endingInventory).toBe(6)
    expect(result.disposalCost).toBe(600)
    expect(result.profit).toBe(200)
  })

  it('経理確定後に次ラウンドへ進む', () => {
    const next = finishAccounting({
      ...initialState,
      requested: 4,
      approved: 4,
      produced: 4,
    })
    expect(next.round).toBe(2)
    expect(next.phase).toBe('store')
    expect(next.history).toHaveLength(1)
  })

  it('全ラウンドを集計する', () => {
    const first = calculateRound({ ...initialState, requested: 4, approved: 4, produced: 4 })
    expect(totals([first])).toMatchObject({ revenue: 800, productionCost: 400, sales: 4 })
  })

  it('ERP導入ラウンドに導入費を計上する', () => {
    const result = calculateRound({
      ...createInitialState('scm-erp'),
      round: 3,
      requested: 4,
      approved: 4,
      produced: 4,
      erpPurchased: true,
      erpPurchaseRound: 3,
    })
    expect(result.erpCost).toBe(1000)
    expect(result.profit).toBe(600)
  })
})
