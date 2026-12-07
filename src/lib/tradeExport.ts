import { realizedPnl, type TradeRecord } from '../contexts/tradesStore'

export function exportTrades(trades: TradeRecord[], filename = 'strawberry-trades.csv') {
  const header = ['Date', 'Symbol', 'Side', 'Quantity', 'Entry Price', 'Exit Price', 'Charges', 'Realized P&L', 'Source', 'Notes']
  const rows = trades.map(trade => [
    trade.tradeDate, trade.symbol, trade.side, trade.quantity, trade.entryPrice, trade.exitPrice ?? '',
    trade.charges, realizedPnl(trade) ?? '', trade.source ?? 'MANUAL', trade.notes,
  ])
  const csv = [header, ...rows].map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}
