import { createContext, useContext } from 'react'

export type TradeRecord = {
  id: string
  symbol: string
  side: 'BUY' | 'SELL'
  quantity: number
  entryPrice: number
  exitPrice?: number
  charges: number
  tradeDate: string
  notes: string
  source: 'MANUAL' | 'OCR_VERIFIED' | 'CSV_IMPORT' | 'EXCEL_IMPORT'
}

export type TradesContextValue = {
  trades: TradeRecord[]
  loading: boolean
  loadError: string | null
  addTrade: (trade: NewTrade) => Promise<void>
  addTrades: (trades: NewTrade[]) => Promise<void>
  deleteTrade: (tradeId: string) => Promise<void>
  clearTrades: () => Promise<void>
}

export type NewTrade = Omit<TradeRecord, 'id' | 'source'> & { source?: TradeRecord['source'] }

export const TradesContext = createContext<TradesContextValue | null>(null)

export function useTrades() {
  const context = useContext(TradesContext)
  if (!context) throw new Error('useTrades must be used within TradesProvider')
  return context
}

export function realizedPnl(trade: TradeRecord) {
  if (trade.exitPrice === undefined) return null
  const direction = trade.side === 'BUY' ? 1 : -1
  return (trade.exitPrice - trade.entryPrice) * trade.quantity * direction - trade.charges
}
