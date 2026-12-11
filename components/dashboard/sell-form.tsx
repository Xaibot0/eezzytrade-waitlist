'use client'

import { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createSellOrder, uploadPaymentProof, cancelDraftOrder } from '@/app/actions/orders'
import type { UserPaymentMethod } from '@/lib/db/schema'
import Link from 'next/link'

type AssetRow = {
  id: string; symbol: string; name: string; network: string | null
  icon: string | null; sellRate: string | null; currency: string; rateId: string | null
  priceUsdt?: number | null
}

type DepositWallet = { address: string; network: string; label: string | null }

const TX_HASH_EXAMPLES: Record<string, string> = {
  'ERC-20': '0x4e3a3754410177e6937ef1f84bba68ea139e8d1e4ac...',
  'BEP-20': '0x4e3a3754410177e6937ef1f84bba68ea139e8d1e4ac...',
  'TRC-20': 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4...',
  'Bitcoin': '4a5e1e4baab89f3a32518a88c31bc87f618f76673e...',
  'SOL':     '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9...',
  'XRP':     'A1B2C3D4E5F6A1B2C3D4E5F6A1B2C3D4E5F6A1B2...',
}

function getTxHashExample(network: string | null) {
  if (!network) return '64-character hexadecimal string provided by your wallet after sending'
  const key = Object.keys(TX_HASH_EXAMPLES).find(k => network.toUpperCase().includes(k.toUpperCase()))
  return key ? TX_HASH_EXAMPLES[key] : '64-character hexadecimal string provided by your wallet after sending'
}

export function SellForm({
  assets,
  paymentMethods,
  depositWalletMap = {},
}: {
  assets: AssetRow[]
  paymentMethods: UserPaymentMethod[]
  depositWalletMap?: Record<string, DepositWallet>
}) {
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [selectedAsset, setSelectedAsset] = useState<AssetRow | null>(null)
  const [cryptoAmount, setCryptoAmount] = useState('')
  const [selectedMethod, setSelectedMethod] = useState<UserPaymentMethod | null>(
    paymentMethods.find(m => m.isDefault) ?? paymentMethods[0] ?? null
  )
  const [orderId, setOrderId] = useState<string | null>(null)
  const [txHash, setTxHash] = useState('')
  const [proofFile, setProofFile] = useState<File | null>(null)
  const [proofPreview, setProofPreview] = useState<string | null>(null)
  const [uploadLoading, setUploadLoading] = useState(false)
  const [showTxTooltip, setShowTxTooltip] = useState(false)
  const [copiedAddress, setCopiedAddress] = useState(false)
  const [currency, setCurrency] = useState<'GHS' | 'USD'>('GHS')
  const [proofSubmitted, setProofSubmitted] = useState(false)

  // Cancel draft order when user leaves step 3 without submitting proof
  useEffect(() => {
    if (step !== 3 || !orderId || proofSubmitted) return
    const id = orderId
    return () => {
      if (!proofSubmitted) cancelDraftOrder(id).catch(() => {})
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, orderId, proofSubmitted])

  const rate = selectedAsset?.sellRate ? Number(selectedAsset.sellRate) : 0
  const usdRate = selectedAsset?.priceUsdt ?? null

  // Minimum order: 50 USDT GHS equivalent for all assets, 100 for BTC
  const usdtGhsRate = assets.find(a => a.symbol.toUpperCase() === 'USDT')?.sellRate
    ? Number(assets.find(a => a.symbol.toUpperCase() === 'USDT')!.sellRate)
    : rate
  const isBtc = selectedAsset?.symbol.toUpperCase() === 'BTC'
  const minUsdtMultiple = isBtc ? 100 : 50
  const minGhs = usdtGhsRate * minUsdtMultiple
  // ghsFiatAmount from cryptoAmount * rate
  const belowMinimum = cryptoAmount && rate > 0 ? Number(cryptoAmount) * rate < minGhs : false
  const minDisplay = minGhs.toFixed(2)
  const displayRate = currency === 'USD' && usdRate ? usdRate : rate
  const displaySymbol = currency === 'USD' ? 'USD' : 'GHS'
  // fiatAmount always in GHS for order submission; display amount in chosen currency
  const ghsFiatAmount = rate > 0 && cryptoAmount ? (Number(cryptoAmount) * rate).toFixed(2) : '0.00'
  const displayFiatAmount = currency === 'USD' && usdRate && cryptoAmount
    ? (Number(cryptoAmount) * usdRate).toFixed(2)
    : ghsFiatAmount
  const depositWallet = selectedAsset ? depositWalletMap[selectedAsset.id] ?? null : null

  const inputClass = 'w-full bg-card border border-border text-foreground text-sm rounded-md px-4 py-3 placeholder:text-muted-foreground focus:outline-none focus:border-[#22c55e] transition-colors'

  const handleCopyAddress = () => {
    if (!depositWallet) return
    navigator.clipboard.writeText(depositWallet.address)
    setCopiedAddress(true)
    setTimeout(() => setCopiedAddress(false), 2000)
  }

  const handleNext = () => {
    if (!selectedAsset) return setError('Please select an asset')
    if (!cryptoAmount || Number(cryptoAmount) <= 0) return setError('Enter a valid amount')
    if (belowMinimum) return setError(`Minimum order is GHS ${Number(minDisplay).toLocaleString('en-GB', { minimumFractionDigits: 2 })} (${minUsdtMultiple} USDT equivalent)${isBtc ? ' for Bitcoin orders' : ''}`)
    if (!selectedMethod) return setError('Add a payment method in your profile first')
    setError('')
    setStep(2)
  }

  const handlePlaceOrder = async () => {
    if (!selectedAsset || !selectedMethod) return
    setLoading(true)
    setError('')
    try {
      const result = await createSellOrder({
        assetId: selectedAsset.id,
        assetAmount: cryptoAmount,
        fiatAmount: ghsFiatAmount, // always GHS for the order record
        rate: selectedAsset.sellRate ?? '0',
        walletAddress: depositWallet?.address ?? '',
        network: selectedAsset.network ?? '',
        userPaymentMethodId: selectedMethod.id,
      })
      setOrderId(result.orderId)
      setStep(3)
    } catch {
      setError('Failed to place order. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleProofSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setProofFile(file)
    if (file.type.startsWith('image/')) {
      setProofPreview(URL.createObjectURL(file))
    } else {
      setProofPreview(null)
    }
  }

  const handleSubmitProof = async () => {
    if (!orderId || !proofFile) return setError('Please attach a proof of transfer')
    if (!txHash.trim()) return setError('Please enter the transaction hash')
    setUploadLoading(true)
    setError('')
    try {
      const fd = new FormData()
      fd.append('file', proofFile)
      const res = await fetch('/api/upload-proof', { method: 'POST', body: fd })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error ?? 'Upload failed')
      }
      const { pathname } = await res.json()
      await uploadPaymentProof(orderId, pathname, txHash.trim())
      setProofSubmitted(true)
      router.push(`/dashboard/orders`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload proof')
    } finally {
      setUploadLoading(false)
    }
  }

  // ─── Step 3: Send proof ──────────────────────────────────────────────────────
  if (step === 3 && depositWallet && selectedAsset) {
    return (
      <div className="space-y-6">
        {/* Deposit address */}
        <div className="bg-sidebar border border-[#22c55e]/20 rounded-lg p-5 space-y-3">
          <p className="text-[#22c55e] text-xs uppercase tracking-wider font-semibold">Send your crypto here</p>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-foreground font-bold">{selectedAsset.symbol}</span>
            <span className="text-[10px] bg-secondary text-muted-foreground px-2 py-0.5 rounded-full">{depositWallet.network}</span>
            {depositWallet.label && <span className="text-muted-foreground text-xs">{depositWallet.label}</span>}
          </div>
          <div className="bg-card border border-border rounded-md p-3 flex items-center gap-3">
            <p className="text-foreground text-sm font-mono break-all flex-1">{depositWallet.address}</p>
            <button onClick={handleCopyAddress} className="shrink-0 p-1.5 text-muted-foreground hover:text-foreground transition-colors" title="Copy address">
              {copiedAddress
                ? <svg className="w-5 h-5 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>
                : <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M15.666 3.888A2.25 2.25 0 0013.5 2.25h-3c-1.03 0-1.9.693-2.166 1.638m7.332 0c.055.194.084.4.084.612v0a.75.75 0 01-.75.75H9a.75.75 0 01-.75-.75v0c0-.212.03-.418.084-.612m7.332 0c.646.049 1.288.11 1.927.184 1.1.128 1.907 1.077 1.907 2.185V19.5a2.25 2.25 0 01-2.25 2.25H6.75A2.25 2.25 0 014.5 19.5V6.257c0-1.108.806-2.057 1.907-2.185a48.208 48.208 0 011.927-.184" /></svg>
              }
            </button>
          </div>
          <p className="text-amber-500/80 text-xs">
            Only send <strong>{selectedAsset.symbol}</strong> on the <strong>{depositWallet.network}</strong> network to this address. Sending any other asset will result in permanent loss.
          </p>
        </div>

        {/* Tx hash */}
        <div>
          <div className="flex items-center gap-2 mb-2">
            <label className="text-xs text-muted-foreground uppercase tracking-wider">Transaction hash</label>
            <div className="relative">
              <button
                type="button"
                onMouseEnter={() => setShowTxTooltip(true)}
                onMouseLeave={() => setShowTxTooltip(false)}
                onFocus={() => setShowTxTooltip(true)}
                onBlur={() => setShowTxTooltip(false)}
                className="w-4 h-4 rounded-full border border-[#555] text-muted-foreground hover:border-[#22c55e] hover:text-[#22c55e] transition-colors flex items-center justify-center text-[10px] font-bold"
                aria-label="What is a transaction hash?"
              >?</button>
              {showTxTooltip && (
                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-72 bg-secondary border border-[#22c55e]/20 rounded-lg p-3 z-50 shadow-xl">
                  <p className="text-foreground text-xs font-semibold mb-1">What is a transaction hash?</p>
                  <p className="text-muted-foreground text-xs leading-relaxed mb-2">
                    A transaction hash (TxID) is a unique identifier generated by your wallet when you send crypto. You can find it in your wallet&apos;s transaction history after sending.
                  </p>
                  <p className="text-muted-foreground text-[11px] font-mono break-all">
                    Example: {getTxHashExample(selectedAsset.network)}
                  </p>
                  <div className="absolute top-full left-1/2 -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-4 border-l-transparent border-r-transparent border-t-[#22c55e]/20" />
                </div>
              )}
            </div>
          </div>
          <input
            type="text"
            placeholder={`Paste your ${selectedAsset.network ?? selectedAsset.symbol} transaction hash`}
            className={inputClass}
            value={txHash}
            onChange={e => setTxHash(e.target.value)}
          />
        </div>

        {/* Proof upload */}
        <div>
          <label className="block text-xs text-muted-foreground mb-2 uppercase tracking-wider">Proof of transfer</label>
          <div
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors ${proofFile ? 'border-[#22c55e]/40 bg-[#22c55e]/5' : 'border-border hover:border-border'}`}
          >
            {proofPreview ? (
              <img src={proofPreview} alt="Proof preview" className="mx-auto max-h-40 rounded object-contain" />
            ) : proofFile ? (
              <div className="flex items-center justify-center gap-2 text-[#22c55e]">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" /></svg>
                <span className="text-sm font-medium">{proofFile.name}</span>
              </div>
            ) : (
              <>
                <svg className="w-8 h-8 text-muted-foreground/70 mx-auto mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" /></svg>
                <p className="text-muted-foreground text-sm">Click to upload screenshot or PDF</p>
                <p className="text-muted-foreground/70 text-xs mt-1">JPG, PNG, PDF up to 10MB</p>
              </>
            )}
            <input ref={fileInputRef} type="file" accept="image/*,application/pdf" className="hidden" onChange={handleProofSelect} />
          </div>
          {proofFile && (
            <button type="button" onClick={() => { setProofFile(null); setProofPreview(null) }} className="text-muted-foreground text-xs mt-1.5 hover:text-foreground transition-colors">
              Remove file
            </button>
          )}
        </div>

        {error && <p className="text-[#ef4444] text-sm">{error}</p>}

        <button
          type="button"
          onClick={handleSubmitProof}
          disabled={uploadLoading || !proofFile || !txHash.trim()}
          className="w-full py-3 bg-[#22c55e] text-[#080808] font-semibold rounded-md text-sm hover:bg-[#16a34a] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {uploadLoading ? (
            <span className="flex items-center justify-center gap-2">
              <span className="w-4 h-4 border-2 border-[#080808] border-t-transparent rounded-full animate-spin" />
              Submitting proof...
            </span>
          ) : 'Submit proof of transfer'}
        </button>
      </div>
    )
  }

  // ─── Step 2: Confirm + deposit wallet preview ─────────────────────────────────
  if (step === 2 && selectedAsset && selectedMethod) {
    return (
      <div className="space-y-6">
        <div className="bg-card border border-border rounded-lg p-5 space-y-3">
          <p className="text-muted-foreground text-xs uppercase tracking-wider mb-4">Order Summary</p>
          {[
            { label: 'You send', value: `${cryptoAmount} ${selectedAsset.symbol}` },
            { label: 'You receive', value: `GHS ${Number(ghsFiatAmount).toLocaleString('en-GB', { maximumFractionDigits: 2 })}${usdRate ? ` ≈ $${(Number(cryptoAmount) * usdRate).toLocaleString('en-GB', { maximumFractionDigits: 2 })}` : ''}` },
            { label: 'Rate', value: `GHS ${Number(selectedAsset.sellRate).toLocaleString('en-GB', { maximumFractionDigits: 2 })} / ${selectedAsset.symbol}${usdRate ? ` ≈ $${usdRate.toLocaleString('en-GB', { maximumFractionDigits: 4 })}` : ''}` },
            { label: 'Network', value: selectedAsset.network ?? '—' },
          ].map(({ label, value }) => (
            <div key={label} className="flex justify-between text-sm">
              <span className="text-muted-foreground">{label}</span>
              <span className="text-foreground font-medium">{value}</span>
            </div>
          ))}
        </div>

        {/* Deposit wallet preview */}
        {depositWallet ? (
          <div className="bg-sidebar border border-[#22c55e]/20 rounded-lg p-4">
            <p className="text-[#22c55e] text-xs uppercase tracking-wider font-semibold mb-3">You will send crypto to</p>
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              <span className="text-foreground font-bold text-sm">{selectedAsset.symbol}</span>
              <span className="text-[10px] bg-secondary text-muted-foreground px-2 py-0.5 rounded-full">{depositWallet.network}</span>
            </div>
            <p className="text-muted-foreground text-xs font-mono truncate">{depositWallet.address}</p>
            <p className="text-muted-foreground text-[11px] mt-2">Full address and copy button shown after confirming.</p>
          </div>
        ) : (
          <div className="bg-amber-500/5 border border-amber-500/20 rounded-lg p-4 flex gap-3">
            <svg className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" /></svg>
            <p className="text-amber-500/80 text-xs">No deposit wallet set up for this asset yet. Please contact support.</p>
          </div>
        )}

        <div className="bg-[#22c55e]/5 border border-[#22c55e]/20 rounded-lg p-5">
          <p className="text-[#22c55e] text-xs uppercase tracking-wider mb-3 font-semibold">Payout to</p>
          <div className="space-y-2">
            {[
              { label: 'Type', value: selectedMethod.type === 'momo' ? 'Mobile Money' : 'Bank' },
              ...(selectedMethod.provider ? [{ label: 'Provider', value: selectedMethod.provider }] : []),
              { label: 'Account name', value: selectedMethod.accountName },
              { label: 'Account number', value: selectedMethod.accountNumber },
            ].map(({ label, value }) => (
              <div key={label} className="flex justify-between text-sm">
                <span className="text-muted-foreground">{label}</span>
                <span className="text-foreground font-medium">{value}</span>
              </div>
            ))}
          </div>
        </div>

        {error && <p className="text-[#ef4444] text-sm">{error}</p>}

        <div className="flex gap-3">
          <button onClick={() => setStep(1)} className="flex-1 py-3 border border-border text-muted-foreground rounded-md text-sm hover:border-border hover:text-foreground transition-colors">Back</button>
          <button
            onClick={handlePlaceOrder}
            disabled={loading || !depositWallet}
            className="flex-1 py-3 bg-[#22c55e] text-[#080808] font-semibold rounded-md text-sm hover:bg-[#16a34a] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <span className="w-4 h-4 border-2 border-[#080808] border-t-transparent rounded-full animate-spin" />
                Placing order...
              </span>
            ) : 'Confirm sell order'}
          </button>
        </div>
      </div>
    )
  }

  // ─── Step 1: Select asset + amount + payout ───────────────────────────────────
  return (
    <div className="space-y-5">
      <div>
        <label className="block text-xs text-muted-foreground mb-2 uppercase tracking-wider">Select asset</label>
        <div className="grid grid-cols-2 gap-2">
          {assets.filter(a => a.sellRate).map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => setSelectedAsset(a)}
              className={`flex items-center gap-3 p-3 rounded-md border text-left transition-all ${
                selectedAsset?.id === a.id ? 'border-[#22c55e] bg-[#22c55e]/5' : 'border-border bg-card hover:border-border'
              }`}
            >
              <div className="w-8 h-8 rounded-full bg-secondary border border-border flex items-center justify-center text-[#22c55e] text-sm font-bold shrink-0">
                {a.icon ?? a.symbol[0]}
              </div>
              <div>
                <p className="text-foreground text-sm font-medium">{a.symbol}</p>
                <p className="text-muted-foreground text-xs">{a.network}</p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {selectedAsset && (
        <div className="bg-card border border-border rounded-md px-4 py-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground text-xs">Rate</span>
            <div className="flex items-center gap-2">
              <span className="text-foreground text-sm font-medium">
                {displaySymbol === 'USD' ? '$' : 'GHS'} {displayRate > 0 ? displayRate.toLocaleString('en-GB', { maximumFractionDigits: 6 }) : '—'} / {selectedAsset.symbol}
              </span>
              <div className="flex items-center bg-sidebar border border-border rounded-md overflow-hidden text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setCurrency('GHS')}
                  className={`px-2 py-1 transition-colors ${currency === 'GHS' ? 'bg-[#22c55e] text-[#080808]' : 'text-muted-foreground hover:text-foreground'}`}
                >
                  GHS
                </button>
                <button
                  type="button"
                  onClick={() => setCurrency('USD')}
                  disabled={!usdRate}
                  className={`px-2 py-1 transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${currency === 'USD' ? 'bg-[#22c55e] text-[#080808]' : 'text-muted-foreground hover:text-foreground'}`}
                >
                  USD
                </button>
              </div>
            </div>
          </div>
          {currency === 'USD' && usdRate && (
            <p className="text-muted-foreground text-[11px] text-right">
              ≈ GHS {Number(selectedAsset.sellRate).toLocaleString('en-GB', { maximumFractionDigits: 2 })} / {selectedAsset.symbol}
            </p>
          )}
        </div>
      )}

      <div>
        <label className="block text-xs text-muted-foreground mb-2 uppercase tracking-wider">Amount to sell ({selectedAsset?.symbol ?? 'crypto'})</label>
        <input
          type="number"
          min="0"
          step="any"
          placeholder="e.g. 0.01"
          className={`${inputClass} ${belowMinimum ? 'border-amber-500/50 focus:border-amber-500' : ''}`}
          value={cryptoAmount}
          onChange={e => setCryptoAmount(e.target.value)}
        />
        {selectedAsset && cryptoAmount && (
          <p className="text-muted-foreground text-xs mt-1.5">
            You receive ≈ <span className="text-foreground">
              {displaySymbol === 'USD' ? '$' : 'GHS'} {Number(displayFiatAmount).toLocaleString('en-GB', { maximumFractionDigits: 2 })}
            </span>
            {currency === 'USD' && usdRate && (
              <span className="ml-2 text-muted-foreground/70">(GHS {Number(ghsFiatAmount).toLocaleString('en-GB', { maximumFractionDigits: 2 })})</span>
            )}
          </p>
        )}
        {selectedAsset && belowMinimum && (
          <div className="mt-2 flex items-start gap-2 bg-amber-500/10 border border-amber-500/20 rounded-md px-3 py-2">
            <svg className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126z" />
            </svg>
            <div>
              <p className="text-amber-400 text-xs font-medium">
                Minimum order: GHS {Number(minDisplay).toLocaleString('en-GB', { minimumFractionDigits: 2 })} ({minUsdtMultiple} USDT equivalent{isBtc ? ' for Bitcoin' : ''})
              </p>
              {isBtc && (
                <p className="text-amber-400/70 text-xs mt-0.5">
                  Need to sell a smaller Bitcoin amount?{' '}
                  <a href="/dashboard/support" className="underline hover:text-amber-300 transition-colors">Chat with support</a>
                </p>
              )}
            </div>
          </div>
        )}
        {selectedAsset && !belowMinimum && (
          <p className="text-muted-foreground/60 text-xs mt-1">
            Min. order: GHS {Number(minDisplay).toLocaleString('en-GB', { minimumFractionDigits: 2 })} ({minUsdtMultiple} USDT equivalent{isBtc ? ' — Bitcoin' : ''})
          </p>
        )}
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="block text-xs text-muted-foreground uppercase tracking-wider">Payout method</label>
          <Link href="/dashboard/profile" className="text-[#F5A623] text-xs hover:underline">+ Add method</Link>
        </div>
        {paymentMethods.length === 0 ? (
          <div className="border border-dashed border-border rounded-md p-4 text-center">
            <p className="text-muted-foreground text-sm">No payment methods yet.</p>
            <Link href="/dashboard/profile" className="text-[#F5A623] text-xs hover:underline mt-1 inline-block">Add one in profile</Link>
          </div>
        ) : (
          <div className="space-y-2">
            {paymentMethods.map((m) => (
              <button key={m.id} type="button" onClick={() => setSelectedMethod(m)}
                className={`w-full flex items-center justify-between p-3 rounded-md border text-left transition-all ${selectedMethod?.id === m.id ? 'border-[#22c55e] bg-[#22c55e]/5' : 'border-border bg-card hover:border-border'}`}
              >
                <div>
                  <p className="text-foreground text-sm font-medium">{m.accountName}</p>
                  <p className="text-muted-foreground text-xs">{m.type === 'momo' ? 'Mobile Money' : 'Bank'} · {m.provider} · {m.accountNumber}</p>
                </div>
                {m.isDefault && <span className="text-[#22c55e] text-xs">Default</span>}
              </button>
            ))}
          </div>
        )}
      </div>

      {error && <p className="text-[#ef4444] text-sm">{error}</p>}

      <button
        type="button"
        onClick={handleNext}
        disabled={!selectedAsset || paymentMethods.length === 0}
        className="w-full py-3 bg-[#22c55e] text-[#080808] font-semibold rounded-md text-sm hover:bg-[#16a34a] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
      >
        Continue
      </button>
    </div>
  )
}
