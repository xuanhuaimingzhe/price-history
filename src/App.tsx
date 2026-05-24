import { useState, useRef, useEffect, useCallback } from 'react'
import { parseProductUrl } from './lib/parser'
import { fetchPriceHistory } from './lib/api'
import { drawPriceChart } from './lib/chart'
import type { PricePoint, PriceHistory } from './shared/types'

interface WatchItem {
  id: string
  platform: string
  productId: string
  url: string
  targetPrice: number
  createdAt: string
  lastPrice?: number
  lastCheckAt?: string
}

type Tab = 'search' | 'watches'

export default function App() {
  const [tab, setTab] = useState<Tab>('search')
  const [url, setUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [data, setData] = useState<PriceHistory | null>(null)
  const [targetPrice, setTargetPrice] = useState('')
  const [watchMsg, setWatchMsg] = useState('')
  const chartRef = useRef<HTMLCanvasElement>(null)

  // 关注列表
  const [watches, setWatches] = useState<WatchItem[]>([])
  const [checkingWatches, setCheckingWatches] = useState(false)
  const [checkedResults, setCheckedResults] = useState<Record<string, { dropped: boolean; currentPrice: number }>>({})

  const loadWatches = useCallback(async () => {
    try {
      const res = await fetch('/api/watches')
      if (res.ok) setWatches(await res.json())
    } catch { /* 后端未启动 */ }
  }, [])

  useEffect(() => {
    if (tab === 'watches') loadWatches()
  }, [tab, loadWatches])

  const handleQuery = async () => {
    const trimmed = url.trim()
    if (!trimmed) return
    setError('')
    setData(null)
    setWatchMsg('')

    const product = parseProductUrl(trimmed)
    if (!product) {
      setError('无法识别该链接，请粘贴淘宝/天猫/京东/拼多多商品链接')
      return
    }

    setLoading(true)
    try {
      const result = await fetchPriceHistory(product)
      setData(result)
      setTargetPrice('')
    } catch (e) {
      setError(e instanceof Error ? `查询失败：${e.message}` : '查询失败')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (data && data.history.length > 0 && chartRef.current) {
      drawPriceChart(chartRef.current, data.history)
    }
  }, [data])

  const handleAddWatch = async () => {
    if (!data || !targetPrice) return
    const tp = parseFloat(targetPrice)
    if (isNaN(tp) || tp <= 0) {
      setWatchMsg('请输入有效的目标价格')
      return
    }

    try {
      const res = await fetch('/api/watches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platform: data.productInfo.platform,
          productId: data.productInfo.productId,
          url: data.productInfo.url,
          targetPrice: tp,
        }),
      })
      if (res.ok) {
        setWatchMsg(`已设置提醒：降价到 ¥${tp.toFixed(2)} 以下时通知你`)
        setTargetPrice('')
      } else {
        setWatchMsg('设置失败，请确认后端服务已启动')
      }
    } catch {
      setWatchMsg('设置失败，请确认后端服务已启动')
    }
  }

  const handleRemoveWatch = async (id: string) => {
    await fetch(`/api/watches/${id}`, { method: 'DELETE' })
    setWatches((prev) => prev.filter((w) => w.id !== id))
  }

  const handleCheckWatches = async () => {
    setCheckingWatches(true)
    try {
      const res = await fetch('/api/check-watches', { method: 'POST' })
      if (res.ok) {
        const data = await res.json()
        const map: Record<string, { dropped: boolean; currentPrice: number }> = {}
        for (const r of data.results) {
          map[r.id] = r
        }
        setCheckedResults(map)
      }
    } catch { /* ok */ }
    setCheckingWatches(false)
    loadWatches()
  }

  const getAdvice = () => {
    if (!data) return null
    const { currentPrice, lowestPrice, highestPrice } = data
    const range = highestPrice - lowestPrice || 1
    const pos = (currentPrice - lowestPrice) / range
    if (pos < 0.2) return { level: 'good' as const, text: '当前价格接近历史最低，推荐入手' }
    if (pos < 0.5) return { level: 'normal' as const, text: '价格处于历史中低位，可以观望' }
    return { level: 'bad' as const, text: '当前价格偏高，建议等降价再买' }
  }

  const advice = data ? getAdvice() : null
  const platformNames: Record<string, string> = {
    taobao: '淘宝', tmall: '天猫', jd: '京东', pinduoduo: '拼多多',
  }

  const formatDate = (iso: string) => {
    const d = new Date(iso)
    return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`
  }

  return (
    <div className="app">
      <header className="header">
        <h1>📊 历史价格查询</h1>
        <p>支持淘宝、天猫、京东、拼多多</p>
      </header>

      {/* 标签切换 */}
      <div className="tab-bar">
        <button className={`tab-btn ${tab === 'search' ? 'active' : ''}`} onClick={() => setTab('search')}>
          查价格
        </button>
        <button className={`tab-btn ${tab === 'watches' ? 'active' : ''}`} onClick={() => setTab('watches')}>
          我的关注
          {watches.length > 0 && <span className="badge">{watches.length}</span>}
        </button>
      </div>

      {/* ===== 查询 Tab ===== */}
      {tab === 'search' && (
        <>
          <div className="search-section">
            <label>粘贴商品链接</label>
            <div className="input-row">
              <input
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleQuery()}
                placeholder="https://item.taobao.com/..."
              />
              <button className="btn-query" onClick={handleQuery} disabled={loading}>
                {loading ? '查询中' : '查询'}
              </button>
            </div>
          </div>

          {error && <div className="error-bar">{error}</div>}
          {loading && <div className="spinner" />}

          {data && (
            <div className="result-card">
              <div className="product-info">
                <span className={`platform-tag ${data.productInfo.platform}`}>
                  {platformNames[data.productInfo.platform] || data.productInfo.platform}
                </span>
              </div>

              <div className="price-stats">
                <div className="stat-item">
                  <div className="stat-label">当前价</div>
                  <div className="stat-value">¥{data.currentPrice.toFixed(2)}</div>
                </div>
                <div className="stat-item">
                  <div className="stat-label">历史最低</div>
                  <div className="stat-value low">¥{data.lowestPrice.toFixed(2)}</div>
                </div>
                <div className="stat-item">
                  <div className="stat-label">历史最高</div>
                  <div className="stat-value high">¥{data.highestPrice.toFixed(2)}</div>
                </div>
              </div>

              <div className="chart-section">
                <canvas ref={chartRef} />
              </div>

              {advice && (
                <div className="advice-section">
                  <div className={`advice-bar ${advice.level}`}>{advice.text}</div>
                </div>
              )}

              {/* 降价提醒 */}
              <div className="watch-section">
                <div className="watch-title">🔔 降价提醒</div>
                <p className="watch-desc">设置目标价格，后台自动监控，降价时通知你</p>
                <div className="input-row">
                  <input
                    type="number"
                    value={targetPrice}
                    onChange={(e) => setTargetPrice(e.target.value)}
                    placeholder={`建议目标价：¥${(data.currentPrice * 0.8).toFixed(0)}`}
                    className="target-input"
                  />
                  <button className="btn-watch" onClick={handleAddWatch}>
                    添加提醒
                  </button>
                </div>
                {watchMsg && <div className="watch-msg">{watchMsg}</div>}
              </div>
            </div>
          )}
        </>
      )}

      {/* ===== 关注列表 Tab ===== */}
      {tab === 'watches' && (
        <>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
            <button
              className="btn-check-all"
              onClick={handleCheckWatches}
              disabled={checkingWatches || watches.length === 0}
            >
              {checkingWatches ? '检查中...' : '🔄 检查全部价格'}
            </button>
          </div>

          {watches.length === 0 && (
            <div className="empty-state">
              <div className="empty-icon">🔔</div>
              <p>暂无关注的商品</p>
              <p className="empty-sub">在"查价格"中查询商品后，可设置降价提醒</p>
            </div>
          )}

          <div className="watch-list">
            {watches.map((w) => {
              const result = checkedResults[w.id]
              const isDropped = result?.dropped
              return (
                <div key={w.id} className={`watch-item ${isDropped ? 'dropped' : ''}`}>
                  <div className="watch-item-top">
                    <span className={`platform-tag ${w.platform}`}>
                      {platformNames[w.platform] || w.platform}
                    </span>
                    <button className="btn-remove" onClick={() => handleRemoveWatch(w.id)}>
                      删除
                    </button>
                  </div>
                  <div className="watch-item-url" title={w.url}>
                    {w.url.length > 50 ? w.url.slice(0, 50) + '...' : w.url}
                  </div>
                  <div className="watch-item-prices">
                    <div className="watch-price-row">
                      <span className="watch-label">目标价</span>
                      <span className="watch-target">¥{w.targetPrice.toFixed(2)}</span>
                    </div>
                    <div className="watch-price-row">
                      <span className="watch-label">最新价</span>
                      <span className={`watch-current ${isDropped ? 'low' : ''}`}>
                        {result
                          ? `¥${result.currentPrice.toFixed(2)}`
                          : w.lastPrice
                            ? `¥${w.lastPrice.toFixed(2)}`
                            : '未检查'}
                      </span>
                    </div>
                  </div>
                  {isDropped && (
                    <div className="dropped-badge">🎉 已降到目标价以下！</div>
                  )}
                  {w.lastCheckAt && (
                    <div className="check-time">上次检查：{formatDate(w.lastCheckAt)}</div>
                  )}
                </div>
              )
            })}
          </div>
        </>
      )}

      <div className="footer">数据来源：慢慢买 · 仅供参考</div>
    </div>
  )
}
