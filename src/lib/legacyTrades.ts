import type { TradeRecord } from '../contexts/tradesStore'

const STORAGE_KEY = 'strawberry.trade-records.v1'

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isSource(value: unknown): value is TradeRecord['source'] {
  return value === 'MANUAL' || value === 'OCR_VERIFIED' || value === 'CSV_IMPORT' || value === 'EXCEL_IMPORT'
}

function parseTradeRecord(value: unknown): TradeRecord | null {
  if (!isObject(value)) return null
  if (
    typeof value.id !== 'string'
    || typeof value.symbol !== 'string'
    || (value.side !== 'BUY' && value.side !== 'SELL')
    || typeof value.quantity !== 'number' || !Number.isFinite(value.quantity) || value.quantity <= 0
    || typeof value.entryPrice !== 'number' || !Number.isFinite(value.entryPrice) || value.entryPrice <= 0
    || (value.exitPrice !== undefined && (typeof value.exitPrice !== 'number' || !Number.isFinite(value.exitPrice) || value.exitPrice <= 0))
    || typeof value.charges !== 'number' || !Number.isFinite(value.charges) || value.charges < 0
    || typeof value.tradeDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value.tradeDate)
    || typeof value.notes !== 'string'
  ) return null

  return {
    id: value.id,
    symbol: value.symbol,
    side: value.side,
    quantity: value.quantity,
    entryPrice: value.entryPrice,
    exitPrice: value.exitPrice,
    charges: value.charges,
    tradeDate: value.tradeDate,
    notes: value.notes,
    source: isSource(value.source) ? value.source : 'MANUAL',
  }
}

export function readLegacyTrades(): TradeRecord[] {
  const saved = localStorage.getItem(STORAGE_KEY)
  if (!saved) return []

  const parsed: unknown = JSON.parse(saved)
  if (!Array.isArray(parsed)) {
    throw new Error('Saved local trades are invalid and could not be exported.')
  }

  const trades: TradeRecord[] = []
  for (const candidate of parsed) {
    const trade = parseTradeRecord(candidate)
    if (!trade) throw new Error('Saved local trades are invalid and could not be exported.')
    trades.push(trade)
  }
  return trades
}
