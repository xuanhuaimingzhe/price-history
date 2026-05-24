import { useState, useRef, useEffect } from 'react'
import { parseProductUrl } from './lib/parser'
import { fetchPriceHistory } from './lib/api'
import { drawPriceChart } from './lib/chart'
import type { PricePoint, PriceHistory } from './shared/types'

export default function App() {
  const [url, setUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [data, setData] = useState<PriceHistory | null>(null)
  const chartRef = useRef<HTMLCanvasElement>(null)

  const handleQuery = async () => {
    const trimmed = url.trim()
    if (!trimmed) return

    setError('')
    setData(null)

    const product = parseProductUrl(trimmed)
    if (!product) {
      setError('无法识别该链接，请粘贴淘宝/天猫/京东/拼多多商品链接')
      return
    }

    setLoading(true)
    try {
      const result = await fetchPriceHistory(product)
      setData(result)
    } catch (e) {
      setError(
        e instanceof Error
          ? `查询失败：${e.message}`
          : '查询失败，请确认后端服务已启动（npm run server）'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (data && data.history.length > 0 && chartRef.current) {
      drawPriceChart(chartRef.current, data.history)
    }
  }, [data])

  const getAdvice = () => {
    if (!data) return null
    const { currentPrice, lowestPrice, highestPrice } = data
    const range = highestPrice - lowestPrice || 1
    const position = (currentPrice - lowestPrice) / range

    if (position < 0.2) return { level: 'good' as const, text: '当前价格接近历史最低，推荐入手' }
    if (position < 0.5) return { level: 'normal' as const, text: '价格处于历史中低位，可以观望' }
    return { level: 'bad' as const, text: '当前价格偏高，建议等降价再买' }
  }

  const advice = data ? getAdvice() : null
  const platformNames: Record<string, string> = {
    taobao: '淘宝', tmall: '天猫', jd: '京东', pinduoduo: '拼多多',
  }

  return (
    <div className="app">
      <header className="header">
        <h1>📊 历史价格查询</h1>
        <p>支持淘宝、天猫、京东、拼多多</p>
      </header>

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
            <span style={{ fontSize: 13, color: '#666' }}>
              ID: {data.productInfo.productId}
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
        </div>
      )}

      <div className="footer">数据来源：慢慢买 · 仅供参考</div>
    </div>
  )
}
