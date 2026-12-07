import { useEffect, useState, type ReactNode } from 'react'
import { useAuth } from './authStore'
import { TradesContext, type NewTrade, type TradeRecord, type TradesContextValue } from './tradesStore'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

const STORAGE_KEY = 'strawberry.trade-records.v1'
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

function readLocalTrades(): TradeRecord[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (!saved) return []
    const parsed: unknown = JSON.parse(saved)
    if (!Array.isArray(parsed)) throw new Error('Saved trade data is not a list.')
    return parsed as TradeRecord[]
  } catch (error) {
    console.error('Could not read saved trade records', error)
    return []
  }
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
  const { session, loading: authLoading } = useAuth()
  const userId = session?.user.id
  const cloudStorage = isSupabaseConfigured && Boolean(userId)
  const [localTrades, setLocalTrades] = useState<TradeRecord[]>(readLocalTrades)
  const [remoteTrades, setRemoteTrades] = useState<TradeRecord[]>([])
  const [remoteLoading, setRemoteLoading] = useState(isSupabaseConfigured)
  const [remoteLoadError, setRemoteLoadError] = useState<string | null>(null)
  const trades = cloudStorage ? remoteTrades : localTrades
  const loading = (isSupabaseConfigured && authLoading) || (cloudStorage && remoteLoading)
  const loadError = cloudStorage ? remoteLoadError : null

  useEffect(() => {
    if (!cloudStorage || !supabase || !userId) return

    let active = true
    void (async () => {
      try {
        const { data, error } = await supabase.from('trades')
          .select(tradeColumns)
          .eq('user_id', userId)
          .order('entry_date', { ascending: false })
        if (!active) return
        if (error) {
          setRemoteLoadError(`Could not load trades: ${error.message}`)
          return
        }
        setRemoteTrades((data ?? []).map(row => mapRow(row as TradeRow)))
      } catch (reason) {
        if (!active) return
        setRemoteLoadError(reason instanceof Error ? `Could not connect to Supabase: ${reason.message}` : 'Could not connect to Supabase.')
      } finally {
        if (active) setRemoteLoading(false)
      }
    })()
    return () => { active = false }
  }, [cloudStorage, userId])

  async function addTrades(newTrades: NewTrade[]) {
    if (!newTrades.length) return
    if (loading) throw new Error('Trade history is still loading. Please try again in a moment.')
    if (loadError) throw new Error('Trade history could not be loaded. Resolve the connection issue before saving.')
    if (!cloudStorage) {
      const additions = [
        ...newTrades.map(trade => ({ ...trade, source: trade.source ?? 'MANUAL', id: crypto.randomUUID() })),
      ]
      const updated = [...additions, ...localTrades]
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
      } catch (error) {
        console.error('Could not save trade records on this device', error)
        throw new Error('Could not save trade records on this device. Check available browser storage.')
      }
      setLocalTrades(updated)
      return
    }
    if (!supabase || !session) throw new Error('Sign in before saving trades.')
    const { data, error } = await supabase.from('trades')
      .insert(newTrades.map(trade => toDatabaseRow(trade, session.user.id)))
      .select(tradeColumns)
    if (error) throw new Error(`Could not save trades: ${error.message}`)
    if (!data || data.length !== newTrades.length) throw new Error('Supabase did not confirm every saved trade.')
    setRemoteTrades(current => [...data.map(row => mapRow(row as TradeRow)), ...current])
  }

  async function clearTrades() {
    if (loading) throw new Error('Trade history is still loading. Please try again in a moment.')
    if (loadError) throw new Error('Trade history could not be loaded. Resolve the connection issue before deleting records.')
    if (cloudStorage) {
      if (!supabase || !session) throw new Error('Supabase is unavailable.')
      const { error } = await supabase.from('trades').delete().eq('user_id', session.user.id)
      if (error) throw new Error(`Could not delete trades: ${error.message}`)
    } else {
      try {
        localStorage.setItem(STORAGE_KEY, '[]')
      } catch (error) {
        console.error('Could not clear local trade records', error)
        throw new Error('Could not clear trade records from this device.')
      }
    }
    if (cloudStorage) setRemoteTrades([])
    else setLocalTrades([])
  }

  const value: TradesContextValue = {
    trades,
    loading,
    loadError,
    addTrade: async (trade: NewTrade) => addTrades([trade]),
    addTrades,
    clearTrades,
  }

  return <TradesContext.Provider value={value}>{children}</TradesContext.Provider>
}
