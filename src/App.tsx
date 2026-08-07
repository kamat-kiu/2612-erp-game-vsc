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
      <p className="mode-note">現在は「ガイド付きプレイ」を利用できます。各モードは段階的に追加します。</p>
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
    const startGuided = (tutorial: boolean) => setState({ ...createInitialState('guided'), started: true, tutorial })
    if (state.mode === null || !state.started) return <><Landing onStart={startGuided} onExplore={() => document.getElementById('game-modes')?.scrollIntoView({ behavior: 'smooth' })} /><ModeSelection onSelect={() => startGuided(true)} /></>
    if (state.phase === 'store') return <StorePhase state={state} update={setState} />
    if (state.phase === 'hq') return <HqPhase state={state} update={setState} />
    if (state.phase === 'factory') return <FactoryPhase state={state} update={setState} />
    if (state.phase === 'accounting') return <AccountingPhase state={state} update={setState} />
    return <Finished state={state} restart={() => setState({ ...createInitialState(state.mode), started: true, tutorial: state.tutorial })} exit={() => setState(createInitialState())} />
  }, [state])

  return <div className="app"><Header state={state} />{state.started && state.phase !== 'finished' && <Progress phase={state.phase} />}{content}<footer>ERP LAB · EDUCATIONAL BUSINESS SIMULATION</footer></div>
}
