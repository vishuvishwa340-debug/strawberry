import { useEffect, useState, type ReactNode } from 'react'
import { useAuth } from './authStore'
import { TradesContext, type NewTrade, type TradeRecord, type TradesContextValue } from './tradesStore'
import { supabase } from '../lib/supabase'

const tradeColumns = 'id,symbol,side,quantity,entry_price,exit_price,entry_date,brokerage,stt,other_charges,notes,source_type'

type TradeRow = {
  id: string
  symbol: string
  side: 'BUY' | 'SELL'
  quantity: number | string
  entry_price: number | string
  exit_price: number | string | null
  entry_date: string
  brokerage: number | string
  stt: number | string
  other_charges: number | string
  notes: string | null
  source_type: TradeRecord['source']
}

function mapRow(row: TradeRow): TradeRecord {
  const quantity = Number(row.quantity)
  const entryPrice = Number(row.entry_price)
  const exitPrice = row.exit_price === null ? undefined : Number(row.exit_price)
  if (!row.id || !row.symbol || !['BUY', 'SELL'].includes(row.side) || !Number.isFinite(quantity) || !Number.isFinite(entryPrice)) {
    throw new Error('Supabase returned a malformed trade record.')
  }
  return {
    id: row.id,
    symbol: row.symbol,
    side: row.side,
    quantity,
    entryPrice,
    exitPrice,
    charges: Number(row.brokerage) + Number(row.stt) + Number(row.other_charges),
    tradeDate: row.entry_date.slice(0, 10),
    notes: row.notes ?? '',
    source: row.source_type,
  }
}

function toDatabaseRow(trade: NewTrade, userId: string) {
  return {
    user_id: userId,
    symbol: trade.symbol,
    exchange: 'NSE',
    side: trade.side,
    trade_type: 'Delivery',
    quantity: trade.quantity,
    entry_price: trade.entryPrice,
    exit_price: trade.exitPrice ?? null,
    entry_date: `${trade.tradeDate}T00:00:00.000Z`,
    exit_date: trade.exitPrice === undefined ? null : `${trade.tradeDate}T00:00:00.000Z`,
    brokerage: trade.charges,
    stt: 0,
    other_charges: 0,
    notes: trade.notes || null,
    source_type: trade.source ?? 'MANUAL',
    verification_status: 'VERIFIED',
  }
}

export function TradesProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth()
  const userId = session?.user.id
  const [trades, setTrades] = useState<TradeRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    if (!supabase || !userId) return

    let active = true
    void (async () => {
      try {
        const { data, error } = await supabase.from('trades')
          .select(tradeColumns)
          .order('entry_date', { ascending: false })
        if (!active) return
        if (error) {
          setLoadError(`Could not load shared trades: ${error.message}`)
          return
        }
        setTrades((data ?? []).map(row => mapRow(row as TradeRow)))
      } catch (reason) {
        if (!active) return
        setLoadError(reason instanceof Error ? `Could not connect to Supabase: ${reason.message}` : 'Could not connect to Supabase.')
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => { active = false }
  }, [userId])

  async function addTrades(newTrades: NewTrade[]) {
    if (!newTrades.length) return
    if (loading) throw new Error('Trade history is still loading. Please try again in a moment.')
    if (loadError) throw new Error('Trade history could not be loaded. Resolve the connection issue before saving.')
    if (!supabase || !session) throw new Error('Sign in before saving shared trades.')
    const { data, error } = await supabase.from('trades')
      .insert(newTrades.map(trade => toDatabaseRow(trade, session.user.id)))
      .select(tradeColumns)
    if (error) throw new Error(`Could not save trades: ${error.message}`)
    if (!data || data.length !== newTrades.length) throw new Error('Supabase did not confirm every saved trade.')
    setTrades(current => [...data.map(row => mapRow(row as TradeRow)), ...current])
  }

  async function clearTrades() {
    if (loading) throw new Error('Trade history is still loading. Please try again in a moment.')
    if (loadError) throw new Error('Trade history could not be loaded. Resolve the connection issue before deleting records.')
    if (!supabase || !session) throw new Error('Sign in before deleting shared trades.')
    const { error } = await supabase.from('trades').delete()
    if (error) throw new Error(`Could not delete shared trades: ${error.message}`)
    setTrades([])
  }

  async function deleteTrade(tradeId: string) {
    if (loading) throw new Error('Trade history is still loading. Please try again in a moment.')
    if (loadError) throw new Error('Trade history could not be loaded. Resolve the connection issue before deleting records.')
    if (!supabase || !session) throw new Error('Sign in before deleting shared trades.')
    const { data, error } = await supabase.from('trades').delete().eq('id', tradeId).select('id')
    if (error) throw new Error(`Could not delete trade: ${error.message}`)
    if (!data?.length) throw new Error('The trade was not deleted. It may have already been removed.')
    setTrades(current => current.filter(trade => trade.id !== tradeId))
  }

  const value: TradesContextValue = {
    trades,
    loading,
    loadError,
    addTrade: async (trade: NewTrade) => addTrades([trade]),
    addTrades,
    deleteTrade,
    clearTrades,
  }

  return <TradesContext.Provider value={value}>{children}</TradesContext.Provider>
}
