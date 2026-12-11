'use client'

import { useState, useMemo, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { createBuyOrder, uploadPaymentProof, cancelDraftOrder } from '@/app/actions/orders'
import type { AdminPaymentAccount } from '@/lib/db/schema'
import { validateWalletAddress } from '@/lib/validate-wallet'
import { saveWalletAddress } from '@/app/actions/wallets'
import type { SavedWallet } from '@/lib/db/schema'
import { PaymentAccountCard } from '@/components/dashboard/payment-account-card'

type AssetRow = {
  id: string; symbol: string; name: string; network: string | null
  icon: string | null; networkFee: string | null; buyRate: string | null; currency: string; rateId: string | null
  priceUsdt?: number | null
}

export function BuyForm({ assets, paymentAccounts, savedWallets = [] }: {
  assets: AssetRow[]
  paymentAccounts: AdminPaymentAccount[]
  savedWallets?: SavedWallet[]
}) {
  const router = useRouter()
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [createdOrderId, setCreatedOrderId] = useState<string | null>(null)
  // Step 3 — proof upload
  const [proofFile, setProofFile] = useState<File | null>(null)
  const [proofPreview, setProofPreview] = useState<string | null>(null)
  const [txId, setTxId] = useState('')
  const [proofUploading, setProofUploading] = useState(false)
  const [proofUploaded, setProofUploaded] = useState(false)

  // Cancel draft order when user leaves step 3 without submitting proof
  useEffect(() => {
    if (step !== 3 || !createdOrderId || proofUploaded) return
    const orderId = createdOrderId
    return () => {
      if (!proofUploaded) cancelDraftOrder(orderId).catch(() => {})
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, createdOrderId, proofUploaded])
  const [proofError, setProofError] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [selectedAsset, setSelectedAsset] = useState<AssetRow | null>(null)
  const [fiatAmount, setFiatAmount] = useState('')
  const [walletAddress, setWalletAddress] = useState('')
  const [confirmWallet, setConfirmWallet] = useState('')
  const [showTooltip, setShowTooltip] = useState(false)
  const [showSavePopup, setShowSavePopup] = useState(false)
  const [walletLabel, setWalletLabel] = useState('')
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'exists'>('idle')
  const [popupDismissed, setPopupDismissed] = useState(false)
  const [walletMode, setWalletMode] = useState<'choose' | 'saved' | 'new' | null>(null)
  // Randomly rotate between all active admin payment accounts so volume is
  // spread across them (e.g. to avoid hitting limits on a single MoMo number).
  const [selectedAccount, setSelectedAccount] = useState<AdminPaymentAccount | null>(
    () => paymentAccounts[Math.floor(Math.random() * paymentAccounts.length)] ?? null
  )
  const [networkFeeAgreed, setNetworkFeeAgreed] = useState(false)
  const [showFeeTooltip, setShowFeeTooltip] = useState(false)
  const [currency, setCurrency] = useState<'GHS' | 'USD'>('GHS')
  const [walletConfirmed, setWalletConfirmed] = useState(false)
  const [walletCopied, setWalletCopied] = useState(false)

  // Wallets that match the currently selected asset's network or symbol
  const matchingWallets = selectedAsset
    ? savedWallets.filter(
        (w) =>
          w.network.toLowerCase() === (selectedAsset.network ?? '').toLowerCase() ||
          w.symbol.toLowerCase() === selectedAsset.symbol.toLowerCase(),
      )
    : []

  const rate = selectedAsset?.buyRate ? Number(selectedAsset.buyRate) : 0
  // USD rate = live Binance price per token (priceUsdt)
  const usdRate = selectedAsset?.priceUsdt ?? null

  // Minimum order amounts in GHS (50 USDT equivalent for all assets, 100 USDT for BTC)
  const usdtGhsRate = assets.find(a => a.symbol.toUpperCase() === 'USDT')?.buyRate
    ? Number(assets.find(a => a.symbol.toUpperCase() === 'USDT')!.buyRate)
    : rate
  const isBtc = selectedAsset?.symbol.toUpperCase() === 'BTC'
  const minUsdtMultiple = isBtc ? 100 : 50
  const minGhs = usdtGhsRate * minUsdtMultiple
  const minDisplay = currency === 'USD' && usdRate ? (minUsdtMultiple).toFixed(2) : minGhs.toFixed(2)
  const minDisplaySymbol = currency === 'USD' ? 'USD' : 'GHS'
  const enteredGhs = currency === 'USD' && usdRate && fiatAmount
    ? Number(fiatAmount) * rate / usdRate
    : Number(fiatAmount)
  const belowMinimum = fiatAmount ? enteredGhs < minGhs : false
  const displayRate = currency === 'USD' && usdRate ? usdRate : rate
  const displaySymbol = currency === 'USD' ? 'USD' : 'GHS'
  // fiatAmount is always stored in GHS internally; input shown in chosen currency
  const internalFiat = currency === 'USD' && usdRate && fiatAmount
    ? (Number(fiatAmount) * rate / usdRate).toFixed(2)
    : fiatAmount
  const assetAmount = rate > 0 && fiatAmount
    ? (currency === 'USD' && usdRate
        ? (Number(fiatAmount) * usdRate / (usdRate * rate) * rate / rate).toFixed(8)
        : (Number(fiatAmount) / rate).toFixed(8))
    : '0.00000000'
  // Simpler: asset = fiat_input / display_rate regardless of currency
  const assetAmountClean = displayRate > 0 && fiatAmount
    ? (Number(fiatAmount) / displayRate).toFixed(8)
    : '0.00000000'
  const networkFee = Number(selectedAsset?.networkFee ?? 0)
  const hasNetworkFee = networkFee > 0

  // Live wallet address validation
  const walletValidation = useMemo(
    () => walletAddress ? validateWalletAddress(walletAddress, selectedAsset?.network) : null,
    [walletAddress, selectedAsset?.network],
  )
  const walletTouched = walletAddress.length > 0
  const confirmTouched = confirmWallet.length > 0
  const addressesMatch = walletAddress === confirmWallet

  // Show save popup once both addresses match (and not dismissed yet)
  const shouldShowSavePopup = addressesMatch && confirmTouched && walletValidation?.valid && !popupDismissed && saveStatus === 'idle'

  // When asset changes, reset wallet fields and show chooser if matching wallets exist
  useEffect(() => {
    setWalletAddress('')
    setConfirmWallet('')
    setPopupDismissed(false)
    setSaveStatus('idle')
    setNetworkFeeAgreed(false)
    setWalletMode(matchingWallets.length > 0 ? 'choose' : 'new')
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedAsset?.id])

  // Open save popup automatically when shouldShowSavePopup becomes true
  useEffect(() => {
    if (shouldShowSavePopup) setShowSavePopup(true)
  }, [shouldShowSavePopup])

  const handleSaveWallet = async () => {
    if (!selectedAsset || !walletLabel.trim()) return
    setSaveStatus('saving')
    const result = await saveWalletAddress({
      label: walletLabel.trim(),
      address: walletAddress,
      network: selectedAsset.network ?? selectedAsset.symbol,
      symbol: selectedAsset.symbol,
    })
    setSaveStatus(result.saved ? 'saved' : 'exists')
    setTimeout(() => setShowSavePopup(false), 1500)
  }

  const inputClass = 'w-full bg-card border border-border text-foreground text-sm rounded-md px-4 py-3 placeholder:text-muted-foreground focus:outline-none focus:border-[#F5A623] transition-colors'

  const handleNext = () => {
    if (!selectedAsset) return setError('Please select an asset')
    if (!fiatAmount || Number(fiatAmount) < 1) return setError('Enter a valid amount')
    if (belowMinimum) return setError(`Minimum order is ${minDisplaySymbol} ${Number(minDisplay).toLocaleString('en-GB', { minimumFractionDigits: 2 })} (${minUsdtMultiple} USDT equivalent)${isBtc ? ' for Bitcoin orders' : ''}`)
    if (!walletAddress.trim()) return setError('Enter your wallet address')
    if (walletValidation && !walletValidation.valid) return setError(walletValidation.reason)
    if (walletMode !== 'saved') {
      if (!confirmWallet.trim()) return setError('Please confirm your wallet address')
      if (!addressesMatch) return setError('Wallet addresses do not match. Please check and try again.')
    }
    if (!selectedAccount) return setError('No payment account available')
    if (hasNetworkFee && !networkFeeAgreed) return setError('Please agree to the network fee to continue.')
    setError('')
    setStep(2)
  }

  const handleSubmit = async () => {
    if (!walletConfirmed) return setError('Please confirm your wallet address is correct before submitting.')
    if (!selectedAsset || !selectedAccount) return
    setLoading(true)
    setError('')
    try {
      // Always submit in GHS regardless of display currency
      const ghsFiatAmount = currency === 'USD' && usdRate
        ? (Number(fiatAmount) / (usdRate / Number(selectedAsset.buyRate))).toFixed(2)
        : fiatAmount
      const { orderId } = await createBuyOrder({
        assetId: selectedAsset.id,
        assetAmount: assetAmountClean,
        fiatAmount: ghsFiatAmount,
        rate: selectedAsset.buyRate ?? '0',
        adminPaymentAccountId: selectedAccount.id,
        walletAddress,
        network: selectedAsset.network ?? '',
        networkFee: selectedAsset.networkFee ?? '0',
        networkFeeAgreed,
      })
      setCreatedOrderId(orderId)
      setStep(3)
    } catch (err) {
      console.log('[v0] createBuyOrder failed:', err)
      const message = err instanceof Error ? err.message : ''
      if (message === 'KYC_REQUIRED') {
        setError('Please complete identity verification before placing an order.')
      } else if (message) {
        setError(message)
      } else {
        setError('Failed to place order. Please try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setProofFile(file)
    setProofPreview(URL.createObjectURL(file))
  }

  const handleProofSubmit = async () => {
    if (!proofFile || !txId.trim() || !createdOrderId) return
    setProofUploading(true)
    setProofError('')
    try {
      const fd = new FormData()
      fd.append('file', proofFile)
      const res = await fetch('/api/upload-proof', { method: 'POST', body: fd })
      if (!res.ok) throw new Error('Upload failed')
      const { pathname } = await res.json()
      await uploadPaymentProof(createdOrderId, pathname, txId.trim())
      setProofUploaded(true)
      setTimeout(() => router.push(`/dashboard/orders`), 4000)
    } catch {
      setProofError('Upload failed. Please try again.')
    } finally {
      setProofUploading(false)
    }
  }

  const ghsAmountLabel = selectedAsset && fiatAmount
    ? `GHS ${Number(currency === 'USD' && usdRate ? (Number(fiatAmount) / (usdRate / Number(selectedAsset.buyRate))) : fiatAmount).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    : undefined

  if (step === 3 && proofUploaded) {
    return (
      <div className="bg-card border border-[#22c55e]/30 rounded-lg p-8 flex flex-col items-center text-center gap-4" role="status">
        <div className="w-14 h-14 rounded-full bg-[#22c55e]/10 border border-[#22c55e]/30 flex items-center justify-center">
          <svg className="w-7 h-7 text-[#22c55e]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <div className="flex flex-col gap-1">
          <p className="text-foreground font-semibold text-lg text-balance">Trade placed successfully</p>
          <p className="text-muted-foreground text-sm leading-relaxed text-pretty">
            We&apos;ve received your payment proof and reference. Our team will verify it and send your crypto shortly.
          </p>
        </div>
        <button
          type="button"
          onClick={() => router.push('/dashboard/orders')}
          className="px-6 py-3 bg-[#F5A623] text-[#080808] font-semibold rounded-md text-sm hover:bg-[#d9921e] transition-colors"
        >
          View my orders
        </button>
      </div>
    )
  }

  if (step === 3) {
    const inputClass = 'w-full bg-sidebar border border-border text-foreground text-sm rounded-md px-4 py-3 placeholder:text-muted-foreground/70 focus:outline-none focus:border-[#F5A623] transition-colors'
    return (
      <div className="space-y-6">
        <div className="bg-[#F5A623]/5 border border-[#F5A623]/20 rounded-lg p-5">
          <p className="text-[#F5A623] text-xs font-semibold uppercase tracking-wider">Final step</p>
          <p className="text-foreground font-semibold text-sm mt-1">Pay and upload your proof</p>
          <p className="text-muted-foreground text-xs leading-relaxed mt-2">
            Send the exact amount to the number below, then upload a screenshot of your debit alert and enter the payment reference number. Your trade is only placed once both are submitted.
          </p>
        </div>

        {selectedAccount && (
          <PaymentAccountCard
            account={selectedAccount}
            amountLabel={ghsAmountLabel}
            title="Send payment to this number"
          />
        )}

        {/* Proof upload */}
        <div className="bg-card border border-border rounded-lg p-5 space-y-4">
          <p className="text-foreground font-semibold text-sm">Proof of Payment</p>
          <div className="space-y-4">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full border-2 border-dashed border-border rounded-lg p-6 flex flex-col items-center gap-2 hover:border-[#F5A623]/50 transition-colors text-center"
            >
              {proofPreview ? (
                <img src={proofPreview} alt="Payment screenshot" className="max-h-48 rounded-md object-contain" />
              ) : (
                <>
                  <svg className="w-8 h-8 text-muted-foreground/50" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
                  </svg>
                  <span className="text-muted-foreground text-sm font-medium">Upload screenshot</span>
                  <span className="text-muted-foreground text-xs">PNG, JPG, WEBP — debit alert or receipt</span>
                </>
              )}
            </button>
            {proofPreview && (
              <p className="text-xs text-muted-foreground text-center">{proofFile?.name} — tap above to change</p>
            )}
            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground uppercase tracking-wider">
                Transaction ID / Reference <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                placeholder="e.g. MTN-TXN-2024-XXXXXX"
                className={inputClass}
                value={txId}
                onChange={(e) => setTxId(e.target.value)}
              />
              <p className="text-muted-foreground text-xs">The reference number from your bank or MoMo debit alert.</p>
            </div>
          </div>

          {proofError && <p className="text-red-500 text-sm">{proofError}</p>}

          {(
            <button
              onClick={handleProofSubmit}
              disabled={proofUploading || !proofFile || !txId.trim()}
              className="w-full py-3 bg-[#F5A623] text-[#080808] font-semibold rounded-md text-sm hover:bg-[#d9921e] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {proofUploading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-[#080808] border-t-transparent rounded-full animate-spin" />
                  Uploading...
                </span>
              ) : 'Submit payment proof'}
            </button>
          )}
        </div>
      </div>
    )
  }

  if (step === 2 && selectedAsset && selectedAccount) {
    return (
      <div className="space-y-6">
        {/* Summary card */}
        <div className="bg-card border border-border rounded-lg p-5 space-y-3">
          <p className="text-muted-foreground text-xs uppercase tracking-wider mb-4">Order Summary</p>
          {[
            { label: 'You pay', value: `GHS ${Number(currency === 'USD' && usdRate ? (Number(fiatAmount) / (usdRate / Number(selectedAsset.buyRate))) : fiatAmount).toLocaleString('en-GB', { maximumFractionDigits: 2 })}` },
            { label: 'You receive', value: `${assetAmountClean} ${selectedAsset.symbol}` },
            { label: 'Rate', value: `GHS ${Number(selectedAsset.buyRate).toLocaleString('en-GB', { maximumFractionDigits: 2 })} / ${selectedAsset.symbol}${usdRate ? ` ≈ $${usdRate.toLocaleString('en-GB', { maximumFractionDigits: 4 })}` : ''}` },
            ...(hasNetworkFee ? [{ label: 'Network fee', value: `${networkFee} USDT` }] : []),
            { label: 'Network', value: selectedAsset.network ?? '—' },
          ].map(({ label, value }) => (
            <div key={label} className="flex justify-between text-sm">
              <span className="text-muted-foreground">{label}</span>
              <span className="text-foreground font-medium max-w-[60%] text-right truncate">{value}</span>
            </div>
          ))}
          {/* Wallet address — full width, copyable, prominent */}
          <div className="pt-2 border-t border-border space-y-1.5">
            <span className="text-muted-foreground text-xs uppercase tracking-wider">Receiving wallet</span>
            <div className="flex items-center justify-between gap-2 bg-secondary rounded-md px-3 py-2">
              <span className="text-foreground font-mono text-xs break-all leading-relaxed">{walletAddress}</span>
              <button
                type="button"
                onClick={() => { navigator.clipboard.writeText(walletAddress); setWalletCopied(true); setTimeout(() => setWalletCopied(false), 2000) }}
                className="shrink-0 text-muted-foreground hover:text-foreground transition-colors"
                title="Copy address"
              >
                {walletCopied
                  ? <svg className="w-4 h-4 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                  : <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
                }
              </button>
            </div>
          </div>
        </div>

        {/* Payment instruction */}
        <PaymentAccountCard account={selectedAccount} amountLabel={ghsAmountLabel} />

        {/* Wallet confirmation checkbox */}
        <label className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${walletConfirmed ? 'border-green-500/40 bg-green-500/5' : 'border-border bg-secondary/50 hover:border-border/80'}`}>
          <input
            type="checkbox"
            checked={walletConfirmed}
            onChange={e => { setWalletConfirmed(e.target.checked); setError('') }}
            className="mt-0.5 accent-green-500"
          />
          <span className="text-sm text-foreground leading-snug">
            I confirm the wallet address above is correct. I understand that {selectedAsset.symbol} sent to a wrong address cannot be recovered.
          </span>
        </label>

        {error && <p className="text-[#ef4444] text-sm">{error}</p>}

        <div className="flex gap-3">
          <button onClick={() => { setStep(1); setWalletConfirmed(false) }} className="flex-1 py-3 border border-border text-muted-foreground rounded-md text-sm hover:border-border hover:text-foreground transition-colors">
            Back
          </button>
          <button
            onClick={handleSubmit}
            disabled={loading || !walletConfirmed}
            className="flex-1 py-3 bg-[#F5A623] text-[#080808] font-semibold rounded-md text-sm hover:bg-[#d9921e] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <span className="w-4 h-4 border-2 border-[#080808] border-t-transparent rounded-full animate-spin" />
                Placing order...
              </span>
            ) : 'Confirm order'}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* Asset selector */}
      <div>
        <label className="block text-xs text-muted-foreground mb-2 uppercase tracking-wider">Select asset</label>
        <div className="grid grid-cols-2 gap-2">
          {assets.filter(a => a.buyRate).map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => setSelectedAsset(a)}
              className={`flex items-center gap-3 p-3 rounded-md border text-left transition-all ${
                selectedAsset?.id === a.id
                  ? 'border-[#F5A623] bg-[#F5A623]/5'
                  : 'border-border bg-card hover:border-border'
              }`}
            >
              <div className="w-8 h-8 rounded-full bg-secondary border border-border flex items-center justify-center text-[#F5A623] text-sm font-bold shrink-0">
                {a.icon ?? a.symbol[0]}
              </div>
              <div>
                <p className="text-foreground text-sm font-medium">{a.symbol}</p>
                <p className="text-muted-foreground text-xs">{a.network}</p>
              </div>
            </button>
          ))}
        </div>
        {assets.filter(a => a.buyRate).length === 0 && (
          <p className="text-muted-foreground text-sm text-center py-4">No assets available. Check back soon.</p>
        )}
      </div>

      {selectedAsset && (
        <div className="bg-card border border-border rounded-md px-4 py-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground text-xs">Rate</span>
            <div className="flex items-center gap-2">
              <span className="text-foreground text-sm font-medium">
                {displaySymbol === 'USD' ? '$' : 'GHS'} {displayRate > 0 ? displayRate.toLocaleString('en-GB', { maximumFractionDigits: 6 }) : '—'} / {selectedAsset.symbol}
              </span>
              {/* GHS / USD toggle */}
              <div className="flex items-center bg-sidebar border border-border rounded-md overflow-hidden text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setCurrency('GHS')}
                  className={`px-2 py-1 transition-colors ${currency === 'GHS' ? 'bg-[#F5A623] text-[#080808]' : 'text-muted-foreground hover:text-foreground'}`}
                >
                  GHS
                </button>
                <button
                  type="button"
                  onClick={() => setCurrency('USD')}
                  disabled={!usdRate}
                  className={`px-2 py-1 transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${currency === 'USD' ? 'bg-[#F5A623] text-[#080808]' : 'text-muted-foreground hover:text-foreground'}`}
                >
                  USD
                </button>
              </div>
            </div>
          </div>
          {/* Show both rates when USD is active */}
          {currency === 'USD' && usdRate && (
            <p className="text-muted-foreground text-[11px] text-right">
              �� GHS {Number(selectedAsset.buyRate).toLocaleString('en-GB', { maximumFractionDigits: 2 })} / {selectedAsset.symbol}
            </p>
          )}
        </div>
      )}

      {/* Amount */}
      <div>
        <label className="block text-xs text-muted-foreground mb-2 uppercase tracking-wider">
          Amount ({displaySymbol})
        </label>
        <input
          type="number"
          min="1"
          placeholder={currency === 'USD' ? 'e.g. 40' : 'e.g. 500'}
          className={`${inputClass} ${belowMinimum ? 'border-amber-500/50 focus:border-amber-500' : ''}`}
          value={fiatAmount}
          onChange={(e) => setFiatAmount(e.target.value)}
        />
        {selectedAsset && fiatAmount && (
          <p className="text-muted-foreground text-xs mt-1.5">
            You receive ≈ <span className="text-foreground">{assetAmountClean} {selectedAsset.symbol}</span>
            {currency === 'USD' && usdRate && (
              <span className="ml-2 text-muted-foreground/70">
                (GHS {(Number(fiatAmount) / (usdRate / Number(selectedAsset.buyRate))).toLocaleString('en-GB', { maximumFractionDigits: 2 })})
              </span>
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
                Minimum order: {minDisplaySymbol} {Number(minDisplay).toLocaleString('en-GB', { minimumFractionDigits: 2 })} ({minUsdtMultiple} USDT equivalent{isBtc ? ' for Bitcoin' : ''})
              </p>
              {isBtc && (
                <p className="text-amber-400/70 text-xs mt-0.5">
                  Need a smaller Bitcoin amount?{' '}
                  <a href="/dashboard/support" className="underline hover:text-amber-300 transition-colors">Chat with support</a>
                </p>
              )}
            </div>
          </div>
        )}
        {selectedAsset && !belowMinimum && (
          <p className="text-muted-foreground/60 text-xs mt-1">
            Min. order: {minDisplaySymbol} {Number(minDisplay).toLocaleString('en-GB', { minimumFractionDigits: 2 })} ({minUsdtMultiple} USDT equivalent{isBtc ? ' — Bitcoin' : ''})
          </p>
        )}
      </div>

      {/* Network Fee — shown when asset has a fee set */}
      {selectedAsset && hasNetworkFee && (
        <div className="bg-card border border-border rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground text-xs uppercase tracking-wider">Network Fee</span>
              {/* Tooltip */}
              <div className="relative">
                <button
                  type="button"
                  onMouseEnter={() => setShowFeeTooltip(true)}
                  onMouseLeave={() => setShowFeeTooltip(false)}
                  onFocus={() => setShowFeeTooltip(true)}
                  onBlur={() => setShowFeeTooltip(false)}
                  className="w-4 h-4 rounded-full border border-[#555] text-muted-foreground hover:border-[#F5A623] hover:text-[#F5A623] transition-colors flex items-center justify-center text-[10px] font-bold leading-none"
                  aria-label="What is a network fee?"
                >
                  ?
                </button>
                {showFeeTooltip && (
                  <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 bg-secondary border border-[#F5A623]/30 rounded-lg p-3 z-50 shadow-xl pointer-events-none">
                    <p className="text-muted-foreground text-xs leading-relaxed">
                      A <span className="text-foreground font-semibold">network fee</span> covers the cost of broadcasting your transaction on the blockchain. This is a fixed charge paid in USDT, separate from the amount you are buying.
                    </p>
                    <div className="absolute top-full left-1/2 -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-4 border-l-transparent border-r-transparent border-t-[#F5A623]/30" />
                  </div>
                )}
              </div>
            </div>
            <span className="text-[#F5A623] font-semibold text-sm">{networkFee} USDT</span>
          </div>

          {/* Agreement checkbox */}
          <label className="flex items-start gap-3 cursor-pointer group">
            <div className="relative mt-0.5 shrink-0">
              <input
                type="checkbox"
                className="sr-only"
                checked={networkFeeAgreed}
                onChange={(e) => setNetworkFeeAgreed(e.target.checked)}
              />
              <div className={`w-4 h-4 rounded border flex items-center justify-center transition-all ${
                networkFeeAgreed
                  ? 'bg-[#F5A623] border-[#F5A623]'
                  : 'bg-transparent border-border group-hover:border-[#F5A623]/50'
              }`}>
                {networkFeeAgreed && (
                  <svg className="w-3 h-3 text-[#080808]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                  </svg>
                )}
              </div>
            </div>
            <span className="text-xs text-muted-foreground leading-relaxed group-hover:text-muted-foreground transition-colors">
              I understand and agree to pay a network fee of{' '}
              <span className="text-[#F5A623] font-semibold">{networkFee} USDT</span>{' '}
              for this {selectedAsset.symbol} transaction.
            </span>
          </label>
        </div>
      )}

      {/* Saved wallet chooser — shown when matching saved wallets exist */}
      {walletMode === 'choose' && matchingWallets.length > 0 && (
        <div className="bg-sidebar border border-[#F5A623]/20 rounded-lg p-4 space-y-3">
          <div className="flex items-center gap-2 mb-1">
            <svg className="w-4 h-4 text-[#F5A623]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M17.593 3.322c1.1.128 1.907 1.077 1.907 2.185V21L12 17.25 4.5 21V5.507c0-1.108.806-2.057 1.907-2.185a48.507 48.507 0 0111.186 0z" />
            </svg>
            <p className="text-foreground text-sm font-medium">You have a saved {selectedAsset?.symbol} wallet</p>
          </div>
          <p className="text-muted-foreground text-xs">Would you like to use a saved wallet or enter a new one?</p>
          <div className="space-y-2">
            {matchingWallets.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => {
                  setWalletAddress(w.address)
                  setConfirmWallet(w.address)
                  setWalletMode('saved')
                  setPopupDismissed(true)
                }}
                className="w-full flex items-center justify-between p-3 bg-card border border-border rounded-md hover:border-[#F5A623]/50 hover:bg-[#F5A623]/5 transition-all text-left group"
              >
                <div className="min-w-0">
                  <p className="text-foreground text-sm font-medium">{w.label}</p>
                  <p className="text-muted-foreground text-xs font-mono truncate">{w.address}</p>
                </div>
                <span className="text-[#F5A623] text-xs font-medium ml-3 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">Use this</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setWalletMode('new')}
            className="w-full py-2 text-muted-foreground text-sm hover:text-foreground transition-colors border border-border rounded-md hover:border-border"
          >
            Enter a new address instead
          </button>
        </div>
      )}

      {/* Selected saved wallet summary */}
      {walletMode === 'saved' && walletAddress && (
        <div className="bg-sidebar border border-emerald-500/20 rounded-lg p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-0.5">
              <svg className="w-4 h-4 text-emerald-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
              </svg>
              <p className="text-foreground text-sm font-medium">Saved wallet selected</p>
            </div>
            <p className="text-muted-foreground text-xs font-mono truncate">{walletAddress}</p>
          </div>
          <button
            type="button"
            onClick={() => { setWalletAddress(''); setConfirmWallet(''); setWalletMode('choose') }}
            className="text-muted-foreground hover:text-foreground text-xs shrink-0 transition-colors underline underline-offset-2"
          >
            Change
          </button>
        </div>
      )}

      {/* Manual wallet address entry */}
      {walletMode === 'new' && (
      <div className="space-y-3">
        {/* Label + liability tooltip */}
        <div className="flex items-center gap-2">
          <label className="text-xs text-muted-foreground uppercase tracking-wider">Your wallet address</label>
          <div className="relative">
            <button
              type="button"
              onMouseEnter={() => setShowTooltip(true)}
              onMouseLeave={() => setShowTooltip(false)}
              onFocus={() => setShowTooltip(true)}
              onBlur={() => setShowTooltip(false)}
              className="w-4 h-4 rounded-full border border-[#555] text-muted-foreground hover:border-[#F5A623] hover:text-[#F5A623] transition-colors flex items-center justify-center text-[10px] font-bold leading-none"
              aria-label="Important notice about wallet addresses"
            >
              !
            </button>
            {showTooltip && (
              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 bg-secondary border border-[#F5A623]/30 rounded-lg p-3 z-50 shadow-xl">
                <div className="flex gap-2">
                  <svg className="w-4 h-4 text-[#F5A623] shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
                  </svg>
                  <p className="text-muted-foreground text-xs leading-relaxed">
                    Double-check your wallet address carefully. If an incorrect address is provided, <span className="text-[#F5A623] font-semibold">we are not liable for any lost or unrecoverable funds.</span>
                  </p>
                </div>
                {/* Arrow */}
                <div className="absolute top-full left-1/2 -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-4 border-l-transparent border-r-transparent border-t-[#F5A623]/30" />
              </div>
            )}
          </div>
        </div>

        {/* First input */}
        <div className="relative">
          <input
            type="text"
            placeholder={`Your ${selectedAsset?.network ?? selectedAsset?.symbol ?? 'crypto'} address`}
            className={`${inputClass} pr-10 ${
              walletTouched && walletValidation
                ? walletValidation.valid
                  ? 'border-emerald-500/60 focus:border-emerald-500'
                  : 'border-red-500/60 focus:border-red-500'
                : ''
            }`}
            value={walletAddress}
            onChange={(e) => { setWalletAddress(e.target.value); setConfirmWallet('') }}
          />
          {walletTouched && walletValidation && (
            <span className="absolute right-3 top-1/2 -translate-y-1/2">
              {walletValidation.valid ? (
                <svg className="w-5 h-5 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                </svg>
              ) : (
                <svg className="w-5 h-5 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              )}
            </span>
          )}
        </div>
        {walletTouched && walletValidation && !walletValidation.valid && (
          <p className="text-red-500 text-xs -mt-1">{walletValidation.reason}</p>
        )}

        {/* Confirm input — only show once first address is valid */}
        {walletTouched && walletValidation?.valid && (
          <div>
            <label className="block text-xs text-muted-foreground mb-2 uppercase tracking-wider">Confirm wallet address</label>
            <div className="relative">
              <input
                type="text"
                placeholder="Re-enter your wallet address"
                className={`${inputClass} pr-10 ${
                  confirmTouched
                    ? addressesMatch
                      ? 'border-emerald-500/60 focus:border-emerald-500'
                      : 'border-red-500/60 focus:border-red-500'
                    : ''
                }`}
                value={confirmWallet}
                onChange={(e) => setConfirmWallet(e.target.value)}
              />
              {confirmTouched && (
                <span className="absolute right-3 top-1/2 -translate-y-1/2">
                  {addressesMatch ? (
                    <svg className="w-5 h-5 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                    </svg>
                  ) : (
                    <svg className="w-5 h-5 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  )}
                </span>
              )}
            </div>
            {confirmTouched && !addressesMatch && (
              <p className="text-red-500 text-xs mt-1.5">Addresses do not match.</p>
            )}
            {confirmTouched && addressesMatch && (
              <p className="text-emerald-500 text-xs mt-1.5">Addresses match.</p>
            )}
          </div>
        )}
      </div>
      )} {/* end walletMode === 'new' */}

      {error && <p className="text-[#ef4444] text-sm">{error}</p>}

      <button
        type="button"
        onClick={handleNext}
        disabled={!selectedAsset}
        className="w-full py-3 bg-[#F5A623] text-[#080808] font-semibold rounded-md text-sm hover:bg-[#d9921e] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
      >
        Continue
      </button>

      {/* Save wallet popup */}
      {showSavePopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => { setShowSavePopup(false); setPopupDismissed(true) }}
          />
          {/* Modal */}
          <div className="relative w-full max-w-sm bg-card border border-border rounded-xl p-6 shadow-2xl">
            {/* Icon */}
            <div className="w-10 h-10 rounded-full bg-[#F5A623]/10 border border-[#F5A623]/20 flex items-center justify-center mb-4">
              <svg className="w-5 h-5 text-[#F5A623]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M17.593 3.322c1.1.128 1.907 1.077 1.907 2.185V21L12 17.25 4.5 21V5.507c0-1.108.806-2.057 1.907-2.185a48.507 48.507 0 0111.186 0z" />
              </svg>
            </div>

            <h3 className="text-foreground font-semibold text-base mb-1">Save this wallet?</h3>
            <p className="text-muted-foreground text-sm mb-5 leading-relaxed">
              Save this address to your profile so you can select it instantly on future trades — no retyping needed.
            </p>

            {saveStatus === 'saved' ? (
              <div className="flex items-center gap-2 text-emerald-500 text-sm font-medium">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                </svg>
                Wallet saved to your profile!
              </div>
            ) : saveStatus === 'exists' ? (
              <p className="text-muted-foreground text-sm">This wallet is already saved to your profile.</p>
            ) : (
              <>
                <div className="mb-4">
                  <label className="block text-xs text-muted-foreground mb-2 uppercase tracking-wider">Wallet label <span className="text-muted-foreground">(optional)</span></label>
                  <input
                    type="text"
                    placeholder={`My ${selectedAsset?.symbol ?? ''} wallet`}
                    className="w-full bg-sidebar border border-border text-foreground text-sm rounded-md px-4 py-3 placeholder:text-muted-foreground/70 focus:outline-none focus:border-[#F5A623] transition-colors"
                    value={walletLabel}
                    onChange={(e) => setWalletLabel(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) handleSaveWallet() }}
                  />
                  <p className="text-muted-foreground text-xs mt-1.5 truncate">{walletAddress}</p>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => { setShowSavePopup(false); setPopupDismissed(true) }}
                    className="flex-1 py-2.5 border border-border text-muted-foreground rounded-md text-sm hover:border-border hover:text-foreground transition-colors"
                  >
                    Not now
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveWallet}
                    disabled={saveStatus === 'saving'}
                    className="flex-1 py-2.5 bg-[#F5A623] text-[#080808] font-semibold rounded-md text-sm hover:bg-[#d9921e] transition-colors disabled:opacity-50"
                  >
                    {saveStatus === 'saving' ? (
                      <span className="flex items-center justify-center gap-2">
                        <span className="w-3.5 h-3.5 border-2 border-[#080808] border-t-transparent rounded-full animate-spin" />
                        Saving...
                      </span>
                    ) : 'Save wallet'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
