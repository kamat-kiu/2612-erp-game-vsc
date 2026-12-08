import { useEffect, useMemo, useState } from 'react'
import {
  calculateRound,
  createInitialState,
  finishAccounting,
  getGameSettings,
  initialState,
  totals,
  type GameModeId,
  type GameState,
  type Phase,
  type Reason,
} from './game'
import { GAME_MODES } from './modes'
import { canPurchaseErp, erpCumulativeProfit, purchaseErp } from './erp'
import { advanceScmRound, getScmBriefing, scmTotals, submitScmDecision } from './scm'

const STORAGE_KEY = 'erp-convenience-store-game-v2'
const LEGACY_STORAGE_KEY = 'erp-convenience-store-game-v1'
const yen = new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY', maximumFractionDigits: 0 })

const roles: { phase: Exclude<Phase, 'finished'>; short: string; label: string }[] = [
  { phase: 'store', short: '01', label: '店舗' },
  { phase: 'hq', short: '02', label: '本部' },
  { phase: 'factory', short: '03', label: '工場' },
  { phase: 'accounting', short: '04', label: '経理' },
]

function restore(): GameState {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved) return { ...initialState, ...JSON.parse(saved) }

    const legacy = localStorage.getItem(LEGACY_STORAGE_KEY)
    if (!legacy) return createInitialState()
    const legacyState = JSON.parse(legacy) as Partial<GameState>
    return {
      ...createInitialState(legacyState.started ? 'guided' : null),
      ...legacyState,
      mode: legacyState.started ? 'guided' : null,
    }
  } catch {
    return createInitialState()
  }
}

function NumberInput({ value, onChange, max }: { value: number; onChange: (value: number) => void; max?: number }) {
  return (
    <div className="number-field">
      <button type="button" aria-label="1減らす" onClick={() => onChange(Math.max(0, value - 1))}>−</button>
      <input
        aria-label="数量"
        inputMode="numeric"
        min="0"
        max={max}
        type="number"
        value={value}
        onChange={(event) => onChange(Math.max(0, Math.min(max ?? 999, Number(event.target.value) || 0)))}
      />
      <span>個</span>
      <button type="button" aria-label="1増やす" onClick={() => onChange(Math.min(max ?? 999, value + 1))}>＋</button>
    </div>
  )
}

function Header({ state }: { state: GameState }) {
  const settings = getGameSettings(state.mode)
  return (
    <header className="site-header">
      <div className="brand"><span className="brand-mark">ERP</span><span>ERP LAB</span></div>
      {state.started && state.phase !== 'finished' && (
        <div className="round-chip">ROUND <strong>{state.round}</strong> / {settings.rounds}</div>
      )}
    </header>
  )
}

function ModeSelection({ onSelect }: { onSelect: (mode: GameModeId) => void }) {
  return (
    <section className="mode-main" id="game-modes" aria-labelledby="mode-title">
      <section className="mode-heading">
        <div className="eyebrow">CHOOSE YOUR EXPERIENCE</div>
        <h1 id="mode-title">どの視点で、経営を体験しますか？</h1>
        <p>ゲーム全体を理解するところから、情報が分断された組織での意思決定へ。学びに合わせてモードを選びます。</p>
      </section>
      <section className="mode-grid">
        {GAME_MODES.map((mode) => (
          <article className={`mode-card ${mode.available ? 'available' : 'locked'}`} key={mode.id}>
            <div className="mode-card-top"><span>{mode.number}</span><small>{mode.available ? 'PLAYABLE' : mode.nextPhase}</small></div>
            <div><div className="eyebrow">{mode.player} · {mode.rounds} ROUNDS</div><h2>{mode.title}</h2><h3>{mode.subtitle}</h3><p>{mode.description}</p></div>
            <button
              className={mode.available ? 'primary' : 'mode-disabled'}
              disabled={!mode.available}
              onClick={() => onSelect(mode.id)}
            >
              {mode.available ? <>このモードを選ぶ <span>→</span></> : '開発予定'}
            </button>
          </article>
        ))}
      </section>
      <p className="mode-note">現在は「ガイド付きプレイ」「SCMチャレンジ」「SCM＋ERP」を利用できます。</p>
    </section>
  )
}

function Progress({ phase }: { phase: Phase }) {
  const active = roles.findIndex((role) => role.phase === phase)
  return (
    <nav className="progress" aria-label="ラウンドの進行状況">
      {roles.map((role, index) => (
        <div className={`progress-item ${index === active ? 'active' : ''} ${index < active ? 'done' : ''}`} key={role.phase}>
          <span>{index < active ? '✓' : role.short}</span><strong>{role.label}</strong>
        </div>
      ))}
    </nav>
  )
}

function Landing({ onStart, onExplore }: { onStart: (tutorial: boolean) => void; onExplore: () => void }) {
  return (
    <main className="landing">
      <section className="hero">
        <div className="eyebrow">BUSINESS SIMULATION</div>
        <p className="hero-kicker">情報がつながると、経営が変わる。</p>
        <h1>コンビニ経営<br /><em>ERP</em>ゲーム</h1>
        <p className="hero-copy">鮭おにぎりの需要を読み、発注し、生産する。<br />4つの部門を体験して、利益を最大化しよう。</p>
        <div className="start-actions">
          <button className="primary" onClick={() => onStart(true)}>ガイド付きで始める <span>→</span></button>
          <button className="secondary" onClick={() => onStart(false)}>すぐにプレイ</button>
          <button className="text-button" onClick={onExplore}>ほかのモードを見る ↓</button>
        </div>
      </section>
      <aside className="hero-visual" aria-label="おにぎり商品のイラスト">
        <div className="sun" />
        <div className="onigiri"><div className="rice">🍙</div><span>PREMIUM<br />SALMON</span></div>
        <div className="price-tag"><small>販売価格</small><strong>¥200</strong></div>
      </aside>
      <section className="rules-strip">
        <div><span>01</span><strong>需要を読む</strong><small>店舗</small></div>
        <div><span>02</span><strong>発注を判断</strong><small>本部</small></div>
        <div><span>03</span><strong>生産する</strong><small>工場</small></div>
        <div><span>04</span><strong>利益を知る</strong><small>経理</small></div>
      </section>
    </main>
  )
}

function RoleIntro({ role, title, text }: { role: string; title: string; text: string }) {
  return <div className="role-intro"><div className="eyebrow">{role}</div><h1>{title}</h1><p>{text}</p></div>
}

function InfoCard({ label, value, accent = false, muted = false }: { label: string; value: string; accent?: boolean; muted?: boolean }) {
  return <div className={`info-card ${accent ? 'accent' : ''} ${muted ? 'muted' : ''}`}><span>{label}</span><strong>{value}</strong></div>
}

function StorePhase({ state, update }: { state: GameState; update: (state: GameState) => void }) {
  const settings = getGameSettings(state.mode)
  const demand = settings.demands[state.round - 1]
  const sales = Math.min(state.inventory, demand)
  const remaining = state.inventory - sales
  const shortage = demand - sales
  const [request, setRequest] = useState(state.requested ?? 4)

  return (
    <main className="game-main">
      <RoleIntro role="STORE / 店舗担当" title="今日、お客様は何個ほしい？" text="あなただけが今日の需要を知っています。販売後の在庫を見て、本部へ希望発注数を伝えましょう。" />
      {state.tutorial && <div className="guide">💡 需要は「欲しいお客様の数」です。在庫が足りない分は欠品になります。</div>}
      <section className="metrics four">
        <InfoCard label="開始時在庫" value={`${state.inventory}個`} />
        <InfoCard label="今日の需要" value={`${demand}個`} accent />
        <InfoCard label="実際の販売" value={`${sales}個`} />
        <InfoCard label="欠品" value={`${shortage}個`} muted={shortage === 0} />
      </section>
      <section className="decision-panel">
        <div><div className="eyebrow">YOUR DECISION</div><h2>本部への希望発注数</h2><p>販売後の在庫は <strong>{remaining}個</strong> です。次の需要を予想してください。</p></div>
        <NumberInput value={request} onChange={setRequest} />
        <button className="primary" onClick={() => update({ ...state, requested: request, phase: 'hq' })}>伝票を本部へ送る <span>→</span></button>
      </section>
    </main>
  )
}

function HqPhase({ state, update }: { state: GameState; update: (state: GameState) => void }) {
  const settings = getGameSettings(state.mode)
  const [approved, setApproved] = useState(state.approved ?? Math.min(state.requested ?? 0, settings.factoryCapacity))
  const [reason, setReason] = useState<Reason>(state.reason)
  const reasons: Reason[] = ['在庫不足への対応', '売れ行きを懸念', '過剰在庫防止', 'その他']
  return (
    <main className="game-main">
      <RoleIntro role="HEADQUARTERS / 本部需給計画" title="店舗の希望を、どう判断する？" text="あなたに見えるのは店舗から届いた伝票だけです。需要や店舗在庫は共有されていません。" />
      {state.tutorial && <div className="guide warning">🔒 部門間の情報分断を再現中：店舗の需要と在庫は非表示です。</div>}
      <section className="metrics three">
        <InfoCard label="店舗希望発注数" value={`${state.requested}個`} accent />
        <InfoCard label="店舗の需要" value="非公開" muted />
        <InfoCard label="店舗の在庫" value="非公開" muted />
      </section>
      <section className="decision-panel stack">
        <div><div className="eyebrow">YOUR DECISION</div><h2>工場への承認数量</h2></div>
        <NumberInput value={approved} onChange={setApproved} max={state.requested ?? 0} />
        <fieldset><legend>判断理由</legend><div className="reason-grid">{reasons.map((item) => <label className={reason === item ? 'selected' : ''} key={item}><input type="radio" name="reason" checked={reason === item} onChange={() => setReason(item)} />{item}</label>)}</div></fieldset>
        <button className="primary" onClick={() => update({ ...state, approved, reason, phase: 'factory' })}>伝票を工場へ送る <span>→</span></button>
      </section>
    </main>
  )
}

function FactoryPhase({ state, update }: { state: GameState; update: (state: GameState) => void }) {
  const settings = getGameSettings(state.mode)
  const max = Math.min(state.approved ?? 0, settings.factoryCapacity)
  const [produced, setProduced] = useState(state.produced ?? max)
  return (
    <main className="game-main">
      <RoleIntro role="FACTORY / 工場担当" title="限られた能力で、何個つくる？" text="本部の承認数量をもとに生産します。工場が1ラウンドで作れるのは最大10個です。" />
      {state.tutorial && <div className="guide">🏭 承認数量を超えて生産することはできません。</div>}
      <section className="factory-visual"><div className="conveyor">🍙 <span>→</span> 🍙 <span>→</span> 🍙</div><div><small>MAX CAPACITY</small><strong>10</strong><span>個 / ラウンド</span></div></section>
      <section className="metrics two"><InfoCard label="本部承認数量" value={`${state.approved}個`} accent /><InfoCard label="店舗の販売状況" value="非公開" muted /></section>
      <section className="decision-panel">
        <div><div className="eyebrow">YOUR DECISION</div><h2>実際の生産数量</h2><p>生産した分だけ原価が発生します。</p></div>
        <div className="production-input">
          <NumberInput value={produced} onChange={setProduced} max={max} />
          {produced === settings.factoryCapacity && (
            <p className="limit-message" role="status">上限に達しました。工場の生産能力は最大{settings.factoryCapacity}個です。</p>
          )}
          {produced === max && max < settings.factoryCapacity && (
            <p className="limit-message approval" role="status">本部の承認数量は最大{max}個です。</p>
          )}
        </div>
        <button className="primary" onClick={() => update({ ...state, produced, phase: 'accounting' })}>生産伝票を経理へ送る <span>→</span></button>
      </section>
    </main>
  )
}

function AccountingPhase({ state, update }: { state: GameState; update: (state: GameState) => void }) {
  const settings = getGameSettings(state.mode)
  const result = calculateRound(state)
  return (
    <main className="game-main">
      <RoleIntro role="ACCOUNTING / 経理担当" title={`ラウンド${state.round}の経営成績`} text="すべての伝票を集め、売上・原価・在庫・利益を確定しました。" />
      <section className="report">
        <div className="report-main"><span>今ラウンド利益</span><strong className={result.profit < 0 ? 'negative' : ''}>{yen.format(result.profit)}</strong><small>累計利益　{yen.format(result.cumulativeProfit)}</small></div>
        <div className="report-grid">
          <div><span>売上高</span><strong>{yen.format(result.revenue)}</strong><small>{result.sales}個 × ¥200</small></div>
          <div><span>生産原価</span><strong>− {yen.format(result.productionCost)}</strong><small>{result.produced}個 × ¥100</small></div>
          <div><span>次回在庫</span><strong>{result.endingInventory}個</strong><small>販売後 {result.remainingInventory} ＋ 生産 {result.produced}</small></div>
          <div><span>欠品</span><strong>{result.shortage}個</strong><small>需要 {result.demand} − 販売 {result.sales}</small></div>
          {state.round === settings.rounds && <div><span>廃棄コスト</span><strong>− {yen.format(result.disposalCost)}</strong><small>最終在庫を全数廃棄</small></div>}
        </div>
      </section>
      <div className="accounting-note">店舗担当へ共有されるのは「次回在庫 {result.endingInventory}個」だけです。</div>
      <button className="primary wide" onClick={() => update(finishAccounting(state))}>{state.round === settings.rounds ? '最終結果を見る' : `ラウンド${state.round + 1}へ進む`} <span>→</span></button>
    </main>
  )
}

function ErpPurchaseOffer({ state, update }: { state: GameState; update: (state: GameState) => void }) {
  if (!canPurchaseErp(state)) return null
  const settings = getGameSettings(state.mode)
  return (
    <section className="erp-purchase-offer">
      <div>
        <div className="eyebrow light">ERP INTRODUCTION OPTION</div>
        <h2>ERPを導入しますか？</h2>
        <p>導入後は、販売実績・現在庫・累計利益・過去の承認履歴をひとつのレポートで確認できます。</p>
        <small>導入しないままプレイを続けることもできます。</small>
      </div>
      <div className="erp-purchase-action"><span>導入費</span><strong>{yen.format(settings.erpCost ?? 0)}</strong><button className="primary" onClick={() => update(purchaseErp(state))}>ERPを導入する <span>→</span></button></div>
    </section>
  )
}

function ErpReport({ state }: { state: GameState }) {
  if (!state.erpPurchased) return null
  const briefing = getScmBriefing(state)
  return (
    <details className="erp-report" open>
      <summary><span>ERP</span><strong>ERP Report</strong><small>クリックして開閉</small></summary>
      <div className="erp-live-metrics">
        <InfoCard label={`R${state.round} 販売実績`} value={`${briefing.privateSales}個`} accent />
        <InfoCard label="現在店舗在庫" value={`${briefing.privateRemainingInventory}個`} />
        <InfoCard label="累計利益" value={yen.format(erpCumulativeProfit(state))} />
        <InfoCard label="ERP導入ラウンド" value={`R${state.erpPurchaseRound}`} />
      </div>
      <div className="round-table-wrap">
        <table className="round-table erp-history-table">
          <thead><tr><th>Round</th><th>販売実績</th><th>ラウンド終了在庫</th><th>累計利益</th><th>過去承認</th></tr></thead>
          <tbody>
            {state.history.length === 0 && <tr><th colSpan={5}>完了済みのラウンドはありません</th></tr>}
            {state.history.map((row) => <tr key={row.round}><th>R{row.round}</th><td>{row.sales}個</td><td>{row.endingInventory}個</td><td>{yen.format(row.cumulativeProfit)}</td><td>{row.approved}個</td></tr>)}
          </tbody>
        </table>
      </div>
      <p className="erp-report-note">※今ラウンドの利益は、生産数が確定した後に更新されます。</p>
    </details>
  )
}

function ScmDecisionPhase({ state, update }: { state: GameState; update: (state: GameState) => void }) {
  const settings = getGameSettings(state.mode)
  const briefing = getScmBriefing(state)
  const isErpMode = state.mode === 'scm-erp'
  const [approved, setApproved] = useState(Math.min(briefing.storeRequest, settings.factoryCapacity))
  const [reason, setReason] = useState<Reason>('店舗発注を重視')
  const reasons: Reason[] = ['店舗発注を重視', '外部ニュースを重視', '需要変化を予測', '過剰在庫防止', 'その他']

  return (
    <main className="game-main scm-main">
      <RoleIntro role={`${isErpMode ? 'SCM + ERP' : 'SCM CHALLENGE'} / 本部需給計画`} title={state.erpPurchased ? '統合情報を、意思決定に活かす' : '限られた情報で、生産量を決める'} text={state.erpPurchased ? 'ERPレポートと外部ニュースを組み合わせ、会社全体の利益を考えて承認数を決めてください。' : '店舗から届く発注依頼と外部ニュースを手掛かりに、工場へ承認する数量を決めてください。'} />
      <div className="scm-context"><span>あなたの担当</span><strong>SCM</strong><small>店舗・工場・経理はAIが担当</small></div>

      <section className="scm-inputs">
        <article className="document-card">
          <div className="document-head"><span>店舗AIからの伝票</span><small>ROUND {state.round}</small></div>
          <p>次ラウンドに向けた希望発注数</p>
          <strong>{briefing.storeRequest}<small>個</small></strong>
          <div className="signature">FROM　店舗担当AI</div>
        </article>
        <article className="news-card">
          <div className="eyebrow">EXTERNAL NEWS</div>
          <h2>今週の外部ニュース</h2>
          <p>{briefing.news ?? '今週、意思決定に利用できる外部ニュースはありません。'}</p>
          <small>※店舗の販売実績ではなく、外部から得られた情報です。</small>
        </article>
      </section>

      {isErpMode && <ErpPurchaseOffer state={state} update={update} />}
      {isErpMode && <ErpReport state={state} />}

      {!state.erpPurchased && <section className="hidden-information" aria-label="現在は利用できない社内情報">
        <div><span>販売実績</span><strong>非公開</strong></div>
        <div><span>現在店舗在庫</span><strong>非公開</strong></div>
        <div><span>累計利益</span><strong>非公開</strong></div>
      </section>}

      {state.history.length > 0 && <section className="approval-history"><span>あなたの過去の承認</span>{state.history.map((row) => <strong key={row.round}>R{row.round}　{row.approved}個</strong>)}</section>}

      {state.round === settings.rounds && <div className="guide warning" role="note">⚠ 最終ラウンドです。このラウンドの生産分は販売されず、ゲーム終了時に廃棄になります（1個あたり{yen.format(settings.disposalCost)}の廃棄コスト）。</div>}

      <section className="decision-panel stack scm-decision">
        <div><div className="eyebrow">YOUR DECISION</div><h2>工場への承認数量</h2><p>工場の生産能力は最大{settings.factoryCapacity}個です。店舗希望数をそのまま承認する必要はありません。</p></div>
        <div className="production-input"><NumberInput value={approved} onChange={setApproved} max={settings.factoryCapacity} />{approved === settings.factoryCapacity && <p className="limit-message" role="status">上限に達しました。工場の生産能力は最大{settings.factoryCapacity}個です。</p>}</div>
        <fieldset><legend>判断で最も重視したもの</legend><div className="reason-grid scm-reasons">{reasons.map((item) => <label className={reason === item ? 'selected' : ''} key={item}><input type="radio" name="scm-reason" checked={reason === item} onChange={() => setReason(item)} />{item}</label>)}</div></fieldset>
        <button className="primary" onClick={() => update(submitScmDecision({ ...state, reason }, approved))}>承認伝票を工場へ送る <span>→</span></button>
      </section>
    </main>
  )
}

function ScmFeedbackPhase({ state, update }: { state: GameState; update: (state: GameState) => void }) {
  const result = state.history.at(-1)!
  const settings = getGameSettings(state.mode)
  const lastRound = state.round === settings.rounds
  return (
    <main className="game-main scm-main">
      <RoleIntro role="AI PROCESSING COMPLETE" title={`ラウンド${state.round}の処理が完了しました`} text="あなたの承認伝票を受け取り、工場AIと経理AIが処理を完了しました。" />
      <section className="ai-process">
        <div className="done"><span>01</span><div><small>SCM / あなた</small><strong>{result.approved}個を承認</strong></div></div>
        <div className="done"><span>02</span><div><small>FACTORY AI</small><strong>{result.produced}個を生産</strong></div></div>
        <div className={`done ${state.erpPurchased ? 'connected' : 'private'}`}><span>03</span><div><small>ACCOUNTING AI</small><strong>経営成績を集計</strong><p>{state.erpPurchased ? `販売 ${result.sales}個 · 終了在庫 ${result.endingInventory}個 · 累計利益 ${yen.format(result.cumulativeProfit)}` : '売上・在庫・利益はSCMに共有されません'}</p></div></div>
      </section>
      <div className={`guide ${state.erpPurchased ? '' : 'warning'}`}>{state.erpPurchased ? '✓ ERPにより、店舗・生産・経理の数字がSCMに共有されました。' : '🔒 今見えていない情報も、企業内には存在しています。限られた情報のまま次の判断へ進みます。'}</div>
      <button className="primary wide" onClick={() => update(advanceScmRound(state))}>{lastRound ? '全社の最終レポートを見る' : `ラウンド${state.round + 1}へ進む`} <span>→</span></button>
    </main>
  )
}

function ScmFinished({ state, restart, exit }: { state: GameState; restart: () => void; exit: () => void }) {
  const sum = scmTotals(state.history)
  const serviceRate = Math.round((sum.sales / Math.max(sum.sales + sum.shortage, 1)) * 100)
  const isErpMode = state.mode === 'scm-erp'
  return (
    <main className="results-main scm-results">
      <div className="eyebrow">{isErpMode ? 'SCM + ERP' : 'SCM CHALLENGE'} · FINAL REPORT</div><h1>{isErpMode ? 'ERPを使った経営結果' : '全社情報を開示します'}</h1><p>{isErpMode ? 'ERPで得た統合情報と、あなたの意思決定が最終利益にどう反映されたか確認しましょう。' : '6ラウンドを終え、経理AIが持っていた販売・在庫・利益の全情報が届きました。'}</p>
      <section className="score"><span>最終利益</span><strong>{yen.format(sum.profit)}</strong><small>{state.erpPurchased ? `ERP導入 R${state.erpPurchaseRound} · 導入費 ${yen.format(sum.erpCost)}を反映` : 'ERPなし · 限定情報での意思決定結果'}</small></section>
      <section className="result-cards"><InfoCard label="販売数" value={`${sum.sales}個`} /><InfoCard label="欠品数" value={`${sum.shortage}個`} /><InfoCard label="需要充足率" value={`${serviceRate}%`} />{isErpMode && <InfoCard label="ERP導入費" value={yen.format(sum.erpCost)} />}<InfoCard label="廃棄コスト" value={yen.format(sum.disposalCost)} /></section>

      <section className="round-table-panel"><div className="eyebrow">INFORMATION REVEALED</div><h2>ラウンド別の全社実績</h2><div className="round-table-wrap"><table className="round-table"><thead><tr><th>Round</th><th>開始在庫</th><th>需要</th><th>販売</th><th>欠品</th><th>店舗発注</th><th>SCM承認</th><th>終了在庫</th><th>利益</th></tr></thead><tbody>{state.history.map((row) => <tr key={row.round}><th>R{row.round}</th><td>{row.startingInventory}</td><td>{row.demand}</td><td>{row.sales}</td><td>{row.shortage}</td><td>{row.requested}</td><td className="decision-cell">{row.approved}</td><td>{row.endingInventory}</td><td>{yen.format(row.profit)}</td></tr>)}</tbody></table></div></section>

      <section className="erp-section"><div><div className="eyebrow light">{state.erpPurchased ? 'CONNECTED DATA, BETTER JUDGMENT' : 'THE PAIN OF DISCONNECTED DATA'}</div><h2>{state.erpPurchased ? 'ERPは答えではなく、判断のための共通基盤です' : '欲しかった情報は、社内に存在していました'}</h2><p>{state.erpPurchased ? '販売・在庫・生産・会計の数字を同じレポートで確認できました。それでも、ニュースの解釈と将来需要の予測はプレイヤーの判断です。' : '販売実績、店舗在庫、利益は企業内に存在していましたが、SCMには届いていませんでした。情報が部門ごとに分散すると、全社最適の判断が難しくなります。'}</p></div><div className="erp-grid">{['販売実績', '店舗在庫', '発注履歴', '生産実績', '売上', '累計利益'].map((item) => <span key={item}>{state.erpPurchased ? '✓' : '🔒'} {item}</span>)}</div></section>
      <section className="reflection"><h2>判断を振り返りましょう</h2><ul>{state.erpPurchased ? <><li>ERP導入の前後で、承認数の決め方はどう変わりましたか？</li><li>販売実績、在庫、利益のどの情報が最も役立ちましたか？</li><li>ERPが見せた数字と外部ニュースを、どのように組み合わせましたか？</li></> : <><li>実際の需要を知っていたら、どのラウンドの承認数を変えましたか？</li><li>店舗の希望発注数と実需要には、どのような差がありましたか？</li><li>意思決定のために、最も欲しかった社内情報は何ですか？</li></>}</ul>{!isErpMode && <p className="next-mode-note">「SCM＋ERP」モードでは、別の需要シナリオでERPを活用した意思決定に挑戦できます。</p>}</section>
      <div className="result-actions"><button className="primary" onClick={restart}>もう一度挑戦する <span>→</span></button><button className="secondary" onClick={exit}>モード選択へ戻る</button></div>
    </main>
  )
}

function Finished({ state, restart, exit }: { state: GameState; restart: () => void; exit: () => void }) {
  const settings = getGameSettings(state.mode)
  const sum = totals(state.history)
  const profit = state.history.at(-1)?.cumulativeProfit ?? 0
  const maxValue = Math.max(...state.history.flatMap((row) => [row.demand, row.sales, row.produced]), 1)
  return (
    <main className="results-main">
      <div className="eyebrow">FINAL REPORT</div><h1>あなたの経営結果</h1><p>{settings.rounds}ラウンドの意思決定が、会社全体にどう影響したか確認しましょう。</p>
      <section className="score"><span>最終利益</span><strong>{yen.format(profit)}</strong><small>売上 {yen.format(sum.revenue)} − 生産原価 {yen.format(sum.productionCost)} − 廃棄 {yen.format(sum.disposalCost)}</small></section>
      <section className="result-cards"><InfoCard label="販売数" value={`${sum.sales}個`} /><InfoCard label="欠品数" value={`${sum.shortage}個`} /><InfoCard label="生産数" value={`${sum.produced}個`} /><InfoCard label="廃棄コスト" value={yen.format(sum.disposalCost)} /></section>
      <section className="chart-panel"><div><div className="eyebrow">ROUND BY ROUND</div><h2>需要・販売・生産の推移</h2></div><div className="legend"><span className="demand">需要</span><span className="sales">販売</span><span className="production">生産</span></div><div className="chart">{state.history.map((row) => <div className="chart-group" key={row.round}><div className="bars"><i className="demand" style={{ height: `${(row.demand / maxValue) * 100}%` }} title={`需要 ${row.demand}`} /><i className="sales" style={{ height: `${(row.sales / maxValue) * 100}%` }} title={`販売 ${row.sales}`} /><i className="production" style={{ height: `${(row.produced / maxValue) * 100}%` }} title={`生産 ${row.produced}`} /></div><strong>R{row.round}</strong></div>)}</div></section>
      <section className="erp-section"><div><div className="eyebrow light">ERP INSIGHT</div><h2>もし、全員が同じ数字を見られたら？</h2><p>ゲーム中、各部門には限られた情報しかありませんでした。ERPは販売・在庫・発注・生産・会計を統合し、会社全体でより良い判断を可能にします。</p></div><div className="erp-grid">{['需要', '在庫', '発注', '生産', '売上', '利益'].map((item) => <span key={item}>✓ {item}</span>)}</div></section>
      <section className="reflection"><h2>振り返ってみましょう</h2><ul><li>店舗の需要が本部や工場にも見えていたら、承認数を変えましたか？</li><li>欠品と廃棄のどちらを減らせそうですか？</li><li>次に同じゲームをしたら、どの判断を変えますか？</li></ul></section>
      <div className="result-actions"><button className="primary" onClick={restart}>もう一度プレイする <span>→</span></button><button className="secondary" onClick={exit}>モード選択へ戻る</button></div>
    </main>
  )
}

export default function App() {
  const [state, setState] = useState<GameState>(restore)
  useEffect(() => localStorage.setItem(STORAGE_KEY, JSON.stringify(state)), [state])
  const content = useMemo(() => {
    const startMode = (mode: GameModeId, tutorial = true) => setState({ ...createInitialState(mode), started: true, tutorial })
    const startGuided = (tutorial: boolean) => startMode('guided', tutorial)
    if (state.mode === null || !state.started) return <><Landing onStart={startGuided} onExplore={() => document.getElementById('game-modes')?.scrollIntoView({ behavior: 'smooth' })} /><ModeSelection onSelect={(mode) => startMode(mode)} /></>
    if ((state.mode === 'scm' || state.mode === 'scm-erp') && state.phase === 'scm-decision') return <ScmDecisionPhase state={state} update={setState} />
    if ((state.mode === 'scm' || state.mode === 'scm-erp') && state.phase === 'scm-feedback') return <ScmFeedbackPhase state={state} update={setState} />
    if ((state.mode === 'scm' || state.mode === 'scm-erp') && state.phase === 'finished') return <ScmFinished state={state} restart={() => startMode(state.mode as GameModeId)} exit={() => setState(createInitialState())} />
    if (state.phase === 'store') return <StorePhase state={state} update={setState} />
    if (state.phase === 'hq') return <HqPhase state={state} update={setState} />
    if (state.phase === 'factory') return <FactoryPhase state={state} update={setState} />
    if (state.phase === 'accounting') return <AccountingPhase state={state} update={setState} />
    return <Finished state={state} restart={() => setState({ ...createInitialState(state.mode), started: true, tutorial: state.tutorial })} exit={() => setState(createInitialState())} />
  }, [state])

  return <div className="app"><Header state={state} />{state.started && state.mode === 'guided' && state.phase !== 'finished' && <Progress phase={state.phase} />}{content}<footer>ERP LAB · EDUCATIONAL BUSINESS SIMULATION</footer></div>
}
