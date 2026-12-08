import { describe, expect, it } from 'vitest'
import { createInitialState, getGameSettings } from './game'
import { advanceScmRound, getScmBriefing, SCM_ERP_NEWS, SCM_NEWS, submitScmDecision } from './scm'

describe('SCM challenge', () => {
  it('6ラウンドのSCM初期状態を作る', () => {
    const state = createInitialState('scm')
    expect(state.phase).toBe('scm-decision')
    expect(state.round).toBe(1)
  })

  it('店舗AIが販売後在庫から希望発注数を決める', () => {
    const briefing = getScmBriefing(createInitialState('scm'))
    expect(briefing.privateDemand).toBe(4)
    expect(briefing.privateRemainingInventory).toBe(6)
    expect(briefing.storeRequest).toBe(2)
  })

  it('SCM承認後に工場と経理が自動処理する', () => {
    const submitted = submitScmDecision(createInitialState('scm'), 8)
    expect(submitted.phase).toBe('scm-feedback')
    expect(submitted.history).toHaveLength(1)
    expect(submitted.history[0]).toMatchObject({ demand: 4, sales: 4, produced: 8, endingInventory: 14 })
  })

  it('SCM承認数を工場能力で制限する', () => {
    const submitted = submitScmDecision(createInitialState('scm'), 99)
    expect(submitted.approved).toBe(15)
    expect(submitted.history[0].produced).toBe(15)
  })

  it('ガイド付きプレイの工場能力は10個のまま維持する', () => {
    expect(getGameSettings('guided').factoryCapacity).toBe(10)
  })

  it('確定後に次ラウンドへ進み、在庫を引き継ぐ', () => {
    const submitted = submitScmDecision(createInitialState('scm'), 4)
    const next = advanceScmRound(submitted)
    expect(next.round).toBe(2)
    expect(next.phase).toBe('scm-decision')
    expect(next.inventory).toBe(10)
  })

  it('6ラウンドを最後まで完了できる', () => {
    let state = createInitialState('scm')
    for (const approved of [2, 10, 10, 10, 6, 2]) {
      state = submitScmDecision(state, approved)
      state = advanceScmRound(state)
    }
    expect(state.phase).toBe('finished')
    expect(state.history).toHaveLength(6)
    expect(state.history[5].disposalCost).toBeGreaterThanOrEqual(0)
  })

  it('SCM＋ERPモードは専用のニュースを使う', () => {
    expect(getScmBriefing(createInitialState('scm')).news).toBe(SCM_NEWS[0])
    expect(getScmBriefing(createInitialState('scm-erp')).news).toBe(SCM_ERP_NEWS[0])
    expect(SCM_ERP_NEWS).toHaveLength(6)
  })
})
