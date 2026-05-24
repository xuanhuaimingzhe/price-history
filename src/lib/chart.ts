interface PricePoint {
  date: string
  price: number
}

export function drawPriceChart(canvas: HTMLCanvasElement, data: PricePoint[]) {
  if (data.length === 0) return

  const dpr = window.devicePixelRatio || 1
  const rect = canvas.getBoundingClientRect()
  canvas.width = rect.width * dpr
  canvas.height = 220 * dpr
  const ctx = canvas.getContext('2d')!
  ctx.scale(dpr, dpr)
  canvas.style.width = rect.width + 'px'
  canvas.style.height = '220px'

  const W = rect.width
  const H = 220
  const pad = { top: 16, right: 12, bottom: 36, left: 48 }
  const w = W - pad.left - pad.right
  const h = H - pad.top - pad.bottom

  ctx.clearRect(0, 0, W, H)

  const prices = data.map((d) => d.price)
  const minP = Math.min(...prices)
  const maxP = Math.max(...prices)
  const range = maxP - minP || 1
  const yMin = minP - range * 0.15
  const yMax = maxP + range * 0.15

  const toX = (i: number) => pad.left + (i / (data.length - 1 || 1)) * w
  const toY = (p: number) => pad.top + h - ((p - yMin) / (yMax - yMin)) * h

  // 网格线 + Y 轴标签
  ctx.strokeStyle = '#f0f0f0'
  ctx.lineWidth = 1
  const ySteps = 4
  for (let i = 0; i <= ySteps; i++) {
    const y = pad.top + (h / ySteps) * i
    const val = yMax - ((yMax - yMin) / ySteps) * i
    ctx.beginPath()
    ctx.moveTo(pad.left, y)
    ctx.lineTo(W - pad.right, y)
    ctx.setLineDash(i === 0 ? [] : [4, 4])
    ctx.stroke()

    ctx.fillStyle = '#999'
    ctx.font = '10px sans-serif'
    ctx.textAlign = 'right'
    ctx.fillText('¥' + val.toFixed(0), pad.left - 6, y + 3)
  }
  ctx.setLineDash([])

  // 渐变填充区域
  ctx.beginPath()
  ctx.moveTo(toX(0), pad.top + h)
  for (let i = 0; i < data.length; i++) {
    ctx.lineTo(toX(i), toY(data[i].price))
  }
  ctx.lineTo(toX(data.length - 1), pad.top + h)
  ctx.closePath()
  const grad = ctx.createLinearGradient(0, pad.top, 0, pad.top + h)
  grad.addColorStop(0, 'rgba(255,107,53,0.18)')
  grad.addColorStop(1, 'rgba(255,107,53,0.02)')
  ctx.fillStyle = grad
  ctx.fill()

  // 折线
  ctx.beginPath()
  ctx.strokeStyle = '#ff6b35'
  ctx.lineWidth = 2
  for (let i = 0; i < data.length; i++) {
    const pt = toX(i)
    const py = toY(data[i].price)
    i === 0 ? ctx.moveTo(pt, py) : ctx.lineTo(pt, py)
  }
  ctx.stroke()

  // 终点圆点
  const lastPoint = data[data.length - 1]
  const lx = toX(data.length - 1)
  const ly = toY(lastPoint.price)
  ctx.beginPath()
  ctx.arc(lx, ly, 4.5, 0, Math.PI * 2)
  ctx.fillStyle = '#ff6b35'
  ctx.fill()
  ctx.strokeStyle = '#fff'
  ctx.lineWidth = 2
  ctx.stroke()

  // 终点价格标签
  ctx.fillStyle = '#333'
  ctx.font = 'bold 11px sans-serif'
  ctx.textAlign = 'left'
  const labelOffset = lx > W - 80 ? -60 : 8
  ctx.fillText('¥' + lastPoint.price.toFixed(2), lx + labelOffset, ly - 8)

  // X 轴
  ctx.fillStyle = '#999'
  ctx.font = '9px sans-serif'
  ctx.textAlign = 'center'
  const showLabels = Math.min(data.length, 6)
  const step = Math.max(1, Math.floor((data.length - 1) / (showLabels - 1)))
  for (let i = 0; i < data.length; i += step) {
    const label = data[i].date.length > 7 ? data[i].date.slice(5).replace('-', '/') : data[i].date
    ctx.fillText(label, toX(i), H - pad.bottom + 16)
  }

  // 水平参考线
  const avg = prices.reduce((s, p) => s + p, 0) / prices.length
  const ay = toY(avg)
  ctx.beginPath()
  ctx.strokeStyle = '#ccc'
  ctx.setLineDash([6, 4])
  ctx.moveTo(pad.left, ay)
  ctx.lineTo(W - pad.right, ay)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.fillStyle = '#aaa'
  ctx.textAlign = 'left'
  ctx.font = '9px sans-serif'
  ctx.fillText('均价 ¥' + avg.toFixed(0), W - pad.right - 68, ay - 4)
}
