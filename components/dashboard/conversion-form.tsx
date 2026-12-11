'use client'

import { useState, useMemo, useRef } from 'react'
import {
  createQuickConversion, createCustomConversion,
  submitConversionProof,
} from '@/app/actions/conversions'
import { validateWalletAddress } from '@/lib/validate-wallet'

// ─── Shared types ──────────────────────────────────────────────────────────

type LiveConfig = {
  id: string
  fromAssetId: string; toAssetId: string
  fromAssetSymbol: string; toAssetSymbol: string
  depositWalletAddress: string; depositWalletNetwork: string
  estimatedMinutes: string
  spreadPercent: number
  liveFromUsdtPrice: number; liveToUsdtPrice: number
  useFixedRate: boolean
}

type DepositWallet = {
  id: string; assetId: string; address: string; network: string
  label: string | null; isActive: boolean
  createdBy: string; createdAt: Date; updatedAt: Date
}

type LiveAsset = {
  id: string; symbol: string; name: string; network: string | null
  liveUsdtPrice?: number | null
  depositWallet?: { address: string; network: string } | null  // legacy quick-convert shape
  depositWallets?: DepositWallet[]                              // custom-convert shape (per network)
}

const WALLET_NETWORKS: Record<string, string[]> = {
  BTC:        ['Bitcoin'],
  ETH:        ['Ethereum (ERC-20)'],
  USDT:       ['TRON (TRC-20)', 'Ethereum (ERC-20)', 'BNB Smart Chain (BEP-20)'],
  BNB:        ['BNB Smart Chain (BEP-20)'],
  SOL:        ['Solana'],
  TRX:        ['TRON (TRC-20)'],
  LTC:        ['Litecoin'],
  DOGE:       ['Dogecoin'],
}

function getNetworks(symbol: string): string[] {
  return WALLET_NETWORKS[symbol.toUpperCase()] ?? [symbol]
}


async function uploadScreenshot(file: File): Promise<string> {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('side', 'conversion-proof')
  const res = await fetch('/api/upload-kyc', { method: 'POST', body: formData })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.error ?? 'Screenshot upload failed.')
  }
  const { pathname } = await res.json()
  return pathname as string
}

// ─── Shared proof / success flow ───────────────────────────────────────────

type SuccessData = {
  conversionId: string
  conversionNumber: string
  fromAmount: string; fromSymbol: string
  toAmount: string; toSymbol: string
  depositAddress: string; depositNetwork: string
  receiveAddress: string
  estimatedMinutes?: string
  spreadPercent: number
}

function SuccessAndProofStep({
  data, onReset,
}: { data: SuccessData; onReset: () => void }) {
  const [txHash, setTxHash] = useState('')
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null)
  const [screenshotPreview, setScreenshotPreview] = useState<string | null>(null)
  const [proofUploading, setProofUploading] = useState(false)
  const [proofSubmitted, setProofSubmitted] = useState(false)
  const [copiedWallet, setCopiedWallet] = useState(false)
  const [error, setError] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  async function copyToClipboard(text: string) {
    await navigator.clipboard.writeText(text)
    setCopiedWallet(true)
    setTimeout(() => setCopiedWallet(false), 2000)
  }

  function handleScreenshotChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setScreenshotFile(file)
    setScreenshotPreview(URL.createObjectURL(file))
  }

  async function handleProofSubmit() {
    if (!txHash.trim()) return setError('Paste your transaction hash / TXID.')
    if (!screenshotFile) return setError('Upload a screenshot of your payment.')
    setProofUploading(true); setError('')
    try {
      const screenshotUrl = await uploadScreenshot(screenshotFile)
      await submitConversionProof({ conversionId: data.conversionId, txHash, screenshotUrl })
      setProofSubmitted(true)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to submit proof.')
    } finally {
      setProofUploading(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* Deposit address card */}
      <div className="border border-green-500/25 bg-green-500/5 rounded-lg p-4 space-y-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-green-500/15 border border-green-500/30 flex items-center justify-center shrink-0">
            <svg className="w-4 h-4 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">Conversion Request Submitted</p>
            <p className="text-xs text-muted-foreground font-mono">{data.conversionNumber}</p>
          </div>
        </div>
        <div className="border-t border-border pt-3 space-y-2">
          <p className="text-xs text-muted-foreground">
            Send exactly <span className="text-primary font-bold font-mono">{data.fromAmount} {data.fromSymbol}</span> to:
          </p>
          <div className="flex items-center gap-2 p-2.5 bg-secondary rounded-lg border border-border">
            <span className="text-xs font-mono text-foreground flex-1 break-all">{data.depositAddress}</span>
            <button
              onClick={() => copyToClipboard(data.depositAddress)}
              className="shrink-0 text-xs px-2 py-1 bg-primary/10 text-primary border border-primary/20 rounded hover:bg-primary/20 transition-colors"
            >
              {copiedWallet ? 'Copied' : 'Copy'}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
            <span className="text-muted-foreground">Network</span>
            <span className="text-foreground text-right">{data.depositNetwork}</span>
            <span className="text-muted-foreground">You receive (approx)</span>
            <span className="text-primary font-semibold text-right font-mono">{data.toAmount} {data.toSymbol}</span>
            <span className="text-muted-foreground">To address</span>
            <span className="text-foreground font-mono truncate text-right">{data.receiveAddress.slice(0, 16)}…</span>
            {data.estimatedMinutes && <>
              <span className="text-muted-foreground">Est. time</span>
              <span className="text-foreground text-right">~{data.estimatedMinutes} min</span>
            </>}
            <span className="text-muted-foreground">Spread</span>
            <span className="text-foreground text-right">{data.spreadPercent}% (baked in)</span>
          </div>
        </div>
      </div>

      {/* Proof */}
      {!proofSubmitted ? (
        <div className="border border-border rounded-lg p-4 space-y-4">
          <div>
            <p className="text-sm font-semibold text-foreground">Confirm Your Payment</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              After sending, paste your TXID and upload a screenshot so we can process your conversion faster.
            </p>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground uppercase tracking-wide">Transaction Hash / TXID</label>
            <input
              value={txHash}
              onChange={e => { setTxHash(e.target.value); setError('') }}
              placeholder="Paste transaction hash here..."
              className="w-full bg-secondary border border-border rounded-lg px-3 py-2.5 text-xs font-mono text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground uppercase tracking-wide">Payment Screenshot</label>
            <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={handleScreenshotChange} className="hidden" />
            {screenshotPreview ? (
              <div className="relative rounded-lg overflow-hidden border border-border">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={screenshotPreview} alt="Payment screenshot preview" className="w-full max-h-48 object-contain bg-secondary" />
                <button onClick={() => { setScreenshotFile(null); setScreenshotPreview(null) }} className="absolute top-2 right-2 w-6 h-6 bg-background/80 border border-border rounded-full flex items-center justify-center text-xs text-muted-foreground hover:text-destructive transition-colors">×</button>
              </div>
            ) : (
              <button onClick={() => fileInputRef.current?.click()} className="w-full h-24 border-2 border-dashed border-border rounded-lg flex flex-col items-center justify-center gap-1.5 text-muted-foreground hover:border-primary/40 hover:text-primary transition-colors">
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
                </svg>
                <span className="text-xs">Click to upload screenshot</span>
              </button>
            )}
          </div>
          {error && <p className="text-xs text-destructive">{error}</p>}
          <button onClick={handleProofSubmit} disabled={proofUploading || !txHash.trim() || !screenshotFile} className="w-full py-2.5 bg-primary text-primary-foreground text-sm font-semibold rounded-lg hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
            {proofUploading ? 'Uploading...' : 'Submit Payment Proof'}
          </button>
        </div>
      ) : (
        <div className="border border-green-500/30 bg-green-500/5 rounded-lg px-4 py-3 flex items-center gap-3">
          <svg className="w-5 h-5 text-green-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <div>
            <p className="text-sm font-semibold text-foreground">Proof received</p>
            <p className="text-xs text-muted-foreground">Our team will verify and release your {data.toSymbol} shortly.</p>
          </div>
        </div>
      )}

      <button onClick={onReset} className="w-full py-2.5 border border-border rounded-lg text-sm text-muted-foreground hover:bg-secondary transition-colors">
        Start a New Conversion
      </button>
    </div>
  )
}

// ─── Quick Convert Tab ─────────────────────────────────────────────────────

function QuickConvertTab({ configs }: { configs: LiveConfig[] }) {
  const [step, setStep] = useState<'form' | 'confirm' | 'success'>('form')
  const [selectedConfigId, setSelectedConfigId] = useState('')
  const [fromAmount, setFromAmount] = useState('')
  const [receiveAddress, setReceiveAddress] = useState('')
  const [confirmReceiveAddress, setConfirmReceiveAddress] = useState('')
  const [receiveNetwork, setReceiveNetwork] = useState('')
  const [walletConfirmed, setWalletConfirmed] = useState(false)
  const [addrCopied, setAddrCopied] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [successData, setSuccessData] = useState<SuccessData | null>(null)

  const selectedConfig = configs.find(c => c.id === selectedConfigId) ?? null

  const { toAmount, effectiveRate } = useMemo(() => {
    if (!selectedConfig || !fromAmount || isNaN(Number(fromAmount)) || Number(fromAmount) <= 0)
      return { toAmount: null, effectiveRate: null }
    const from = Number(fromAmount)
    const usdtValue = from * selectedConfig.liveFromUsdtPrice
    const toAmt = usdtValue / (selectedConfig.liveToUsdtPrice * (1 + selectedConfig.spreadPercent / 100))
    const rate = selectedConfig.liveFromUsdtPrice / (selectedConfig.liveToUsdtPrice * (1 + selectedConfig.spreadPercent / 100))
    return { toAmount: toAmt.toFixed(8), effectiveRate: rate.toFixed(8) }
  }, [selectedConfig, fromAmount])

  const toNetworks = useMemo(() => selectedConfig ? getNetworks(selectedConfig.toAssetSymbol) : [], [selectedConfig])

  function handleProceed() {
    setError('')
    if (!selectedConfig) return setError('Select a conversion pair.')
    if (!fromAmount || isNaN(Number(fromAmount)) || Number(fromAmount) <= 0) return setError('Enter a valid amount.')
    if (!receiveAddress.trim()) return setError('Enter your receive wallet address.')
    const validation = validateWalletAddress(receiveAddress, receiveNetwork || selectedConfig.toAssetSymbol)
    if (!validation.valid) return setError(validation.reason)
    if (!confirmReceiveAddress.trim()) return setError('Please confirm your receive wallet address.')
    if (receiveAddress.trim() !== confirmReceiveAddress.trim()) return setError('Addresses do not match. Please check and try again.')
    if (!receiveNetwork) return setError('Select your receive wallet network.')
    setStep('confirm')
  }

  async function handleConfirm() {
    if (!selectedConfig) return
    setSubmitting(true); setError('')
    try {
      const result = await createQuickConversion({
        configId: selectedConfig.id,
        fromAmount,
        receiveWalletAddress: receiveAddress,
        receiveWalletNetwork: receiveNetwork,
      })
      setSuccessData({
        conversionId: result.id,
        conversionNumber: result.conversionNumber,
        fromAmount, fromSymbol: selectedConfig.fromAssetSymbol,
        toAmount: toAmount ?? '0', toSymbol: selectedConfig.toAssetSymbol,
        depositAddress: selectedConfig.depositWalletAddress,
        depositNetwork: selectedConfig.depositWalletNetwork,
        receiveAddress,
        estimatedMinutes: selectedConfig.estimatedMinutes,
        spreadPercent: selectedConfig.spreadPercent,
      })
      setStep('success')
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to submit conversion.')
      setStep('form')
    } finally { setSubmitting(false) }
  }

  function reset() {
    setStep('form'); setSelectedConfigId(''); setFromAmount('')
    setReceiveAddress(''); setConfirmReceiveAddress(''); setReceiveNetwork('')
    setWalletConfirmed(false); setError(''); setSuccessData(null)
  }

  if (step === 'success' && successData) return <SuccessAndProofStep data={successData} onReset={reset} />

  if (step === 'confirm' && selectedConfig) {
    return (
      <div className="space-y-4">
        <h3 className="text-sm font-semibold text-foreground">Confirm Conversion</h3>
        <div className="border border-border rounded-lg divide-y divide-border text-sm">
          {([
            ['You send', `${fromAmount} ${selectedConfig.fromAssetSymbol}`],
            ['You receive (approx)', `${toAmount} ${selectedConfig.toAssetSymbol}`],
            ['Rate', `1 ${selectedConfig.fromAssetSymbol} = ${effectiveRate} ${selectedConfig.toAssetSymbol}`],
            ['Spread', `${selectedConfig.spreadPercent}% (included in rate)`],
            ['Send to', selectedConfig.depositWalletAddress],
            ['Deposit network', selectedConfig.depositWalletNetwork],
            ['Your receive address', receiveAddress],
            ['Receive network', receiveNetwork],
            ['Estimated time', `~${selectedConfig.estimatedMinutes} minutes`],
          ] as [string, string][]).map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4 px-4 py-2.5">
              <span className="text-muted-foreground shrink-0 text-xs">{label}</span>
              <span className="text-foreground font-mono text-right break-all text-xs">{value}</span>
            </div>
          ))}
        </div>
        <div className="bg-primary/5 border border-primary/20 rounded-md px-3 py-2 text-xs text-muted-foreground">
          The quoted rate includes a {selectedConfig.spreadPercent}% spread covering market volatility. No additional fees apply. Conversions are irreversible once payment is detected.
        </div>

        {/* Receive address — full, copyable */}
        <div className="space-y-1.5">
          <span className="text-xs text-muted-foreground uppercase tracking-wider">Your receive address</span>
          <div className="flex items-center justify-between gap-2 bg-secondary border border-border rounded-md px-3 py-2">
            <span className="text-foreground font-mono text-xs break-all leading-relaxed">{receiveAddress}</span>
            <button
              type="button"
              onClick={() => { navigator.clipboard.writeText(receiveAddress); setAddrCopied(true); setTimeout(() => setAddrCopied(false), 2000) }}
              className="shrink-0 text-muted-foreground hover:text-foreground transition-colors"
            >
              {addrCopied
                ? <svg className="w-4 h-4 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                : <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
              }
            </button>
          </div>
        </div>

        {/* Wallet confirmation checkbox */}
        <label className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${walletConfirmed ? 'border-green-500/40 bg-green-500/5' : 'border-border bg-secondary/50'}`}>
          <input
            type="checkbox"
            checked={walletConfirmed}
            onChange={e => { setWalletConfirmed(e.target.checked); setError('') }}
            className="mt-0.5 accent-green-500"
          />
          <span className="text-sm text-foreground leading-snug">
            I confirm the receive address above is correct. I understand that {selectedConfig.toAssetSymbol} sent to a wrong address cannot be recovered.
          </span>
        </label>

        {error && <p className="text-xs text-destructive">{error}</p>}
        <div className="flex gap-3">
          <button onClick={() => { setStep('form'); setWalletConfirmed(false) }} className="flex-1 py-2.5 border border-border rounded-lg text-sm text-muted-foreground hover:bg-secondary transition-colors">Back</button>
          <button onClick={handleConfirm} disabled={submitting || !walletConfirmed} className="flex-1 py-2.5 bg-primary text-primary-foreground text-sm font-semibold rounded-lg hover:bg-primary/90 disabled:opacity-50 transition-colors">
            {submitting ? 'Submitting...' : 'Confirm & Get Deposit Address'}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* Pair selector */}
      <div className="space-y-1.5">
        <label className="text-xs text-muted-foreground uppercase tracking-wide">Conversion Pair</label>
        <div className="grid grid-cols-2 gap-2">
          {configs.length === 0 ? (
            <p className="col-span-2 text-sm text-muted-foreground text-center py-6">No conversion pairs are available yet.</p>
          ) : configs.map(c => (
            <button
              key={c.id}
              type="button"
              onClick={() => { setSelectedConfigId(c.id); setFromAmount(''); setReceiveAddress(''); setReceiveNetwork(''); setError('') }}
              className={`flex items-center justify-between px-3 py-2.5 rounded-lg border text-sm transition-colors ${
                selectedConfigId === c.id
                  ? 'border-primary bg-primary/10 text-foreground'
                  : 'border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground'
              }`}
            >
              <span className="font-semibold">{c.fromAssetSymbol}</span>
              <svg className="w-3.5 h-3.5 mx-1 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
              <span className="font-semibold">{c.toAssetSymbol}</span>
            </button>
          ))}
        </div>
      </div>

      {selectedConfig && (
        <>
          {/* Live rate bar */}
          <div className="flex items-center justify-between px-3 py-2 bg-primary/5 border border-primary/15 rounded-lg text-xs">
            <span className="text-muted-foreground">Live rate</span>
            <span className="text-primary font-semibold font-mono">
              1 {selectedConfig.fromAssetSymbol} ≈ {effectiveRate ?? '—'} {selectedConfig.toAssetSymbol}
            </span>
            <span className="text-muted-foreground flex items-center gap-1">
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <circle cx="12" cy="12" r="10" strokeWidth="2" /><path d="M12 6v6l4 2" strokeWidth="2" strokeLinecap="round" />
              </svg>
              ~{selectedConfig.estimatedMinutes}m
            </span>
          </div>

          {/* Spread notice */}
          <p className="text-xs text-muted-foreground bg-secondary/50 border border-border rounded-md px-3 py-2">
            A <span className="text-foreground font-medium">{selectedConfig.spreadPercent}% spread</span> is built into the quoted rate to cover market volatility. No separate fees.
          </p>

          {/* Amount */}
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground uppercase tracking-wide">Amount to Send ({selectedConfig.fromAssetSymbol})</label>
            <div className="relative">
              <input
                type="number" step="any" min="0"
                value={fromAmount}
                onChange={e => setFromAmount(e.target.value)}
                placeholder="0.00000000"
                className="w-full bg-secondary border border-border rounded-lg px-3 py-2.5 pr-20 text-sm font-mono text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground font-medium">{selectedConfig.fromAssetSymbol}</span>
            </div>
          </div>

          {toAmount && (
            <div className="flex items-center justify-between px-3 py-2.5 border border-border rounded-lg bg-card text-sm">
              <span className="text-muted-foreground text-xs">You receive (approx)</span>
              <span className="text-foreground font-mono font-semibold">{toAmount} <span className="text-primary">{selectedConfig.toAssetSymbol}</span></span>
            </div>
          )}

          <div className="pt-1 border-t border-border space-y-4">
            <p className="text-xs text-muted-foreground pt-1">Where should we send your <span className="text-foreground font-medium">{selectedConfig.toAssetSymbol}</span>?</p>
            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground uppercase tracking-wide">Your {selectedConfig.toAssetSymbol} Wallet Address</label>
              <input
                value={receiveAddress}
                onChange={e => { setReceiveAddress(e.target.value); setError('') }}
                placeholder="Paste your wallet address..."
                className="w-full bg-secondary border border-border rounded-lg px-3 py-2.5 text-xs font-mono text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
              />
              {receiveAddress.length > 0 && (() => {
                const v = validateWalletAddress(receiveAddress, receiveNetwork || selectedConfig.toAssetSymbol)
                return !v.valid
                  ? <p className="text-xs text-destructive mt-1">{v.reason}</p>
                  : <p className="text-xs text-green-500 mt-1 flex items-center gap-1"><svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>Address looks valid</p>
              })()}
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground uppercase tracking-wide">Confirm Wallet Address</label>
              <input
                value={confirmReceiveAddress}
                onChange={e => { setConfirmReceiveAddress(e.target.value); setError('') }}
                placeholder="Re-enter your wallet address..."
                className={`w-full bg-secondary border rounded-lg px-3 py-2.5 text-xs font-mono text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/50 ${
                  confirmReceiveAddress.length > 0
                    ? receiveAddress === confirmReceiveAddress ? 'border-green-500/60' : 'border-destructive/60'
                    : 'border-border'
                }`}
              />
              {confirmReceiveAddress.length > 0 && receiveAddress !== confirmReceiveAddress && (
                <p className="text-xs text-destructive mt-1">Addresses do not match.</p>
              )}
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground uppercase tracking-wide">Receive Network</label>
              <select value={receiveNetwork} onChange={e => { setReceiveNetwork(e.target.value); setError('') }} className="w-full bg-secondary border border-border rounded-lg px-3 py-2.5 text-sm text-foreground">
                <option value="">Select network...</option>
                {toNetworks.map(n => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
          </div>
        </>
      )}

      {error && <p className="text-xs text-destructive">{error}</p>}
      <button onClick={handleProceed} disabled={!selectedConfig} className="w-full py-3 bg-primary text-primary-foreground text-sm font-semibold rounded-lg hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
        Review Conversion
      </button>
    </div>
  )
}

// ─── Custom Convert Tab ────────────────────────────────────────────────────

function CustomConvertTab({ assets, defaultSpread }: { assets: LiveAsset[]; defaultSpread: number }) {
  const [step, setStep] = useState<'form' | 'confirm' | 'success'>('form')
  const [fromAssetId, setFromAssetId] = useState('')
  const [toAssetId, setToAssetId] = useState('')
  const [fromAmount, setFromAmount] = useState('')
  const [receiveAddress, setReceiveAddress] = useState('')
  const [confirmReceiveAddress, setConfirmReceiveAddress] = useState('')
  const [receiveNetwork, setReceiveNetwork] = useState('')
  const [walletConfirmed, setWalletConfirmed] = useState(false)
  const [addrCopied, setAddrCopied] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [successData, setSuccessData] = useState<SuccessData | null>(null)

  const fromAsset = assets.find(a => a.id === fromAssetId) ?? null
  const toAsset = assets.find(a => a.id === toAssetId) ?? null
  const toAssets = assets.filter(a => a.id !== fromAssetId)

  const { toAmount, effectiveRate } = useMemo(() => {
    if (!fromAsset || !toAsset || !fromAmount || isNaN(Number(fromAmount)) || Number(fromAmount) <= 0) return { toAmount: null, effectiveRate: null }
    if (!fromAsset.liveUsdtPrice || !toAsset.liveUsdtPrice) return { toAmount: null, effectiveRate: null }
    const from = Number(fromAmount)
    const usdtValue = from * fromAsset.liveUsdtPrice
    const toAmt = usdtValue / (toAsset.liveUsdtPrice * (1 + defaultSpread / 100))
    const rate = fromAsset.liveUsdtPrice / (toAsset.liveUsdtPrice * (1 + defaultSpread / 100))
    return { toAmount: toAmt.toFixed(8), effectiveRate: rate.toFixed(8) }
  }, [fromAsset, toAsset, fromAmount, defaultSpread])

  const toNetworks = useMemo(() => toAsset ? getNetworks(toAsset.symbol) : [], [toAsset])

  function handleProceed() {
    setError('')
    if (!fromAsset) return setError('Select the asset you are converting from.')
    if (!toAsset) return setError('Select the asset you are converting to.')
    if (fromAssetId === toAssetId) return setError('Cannot convert an asset to itself.')
    if (!fromAmount || isNaN(Number(fromAmount)) || Number(fromAmount) <= 0) return setError('Enter a valid amount.')
    if (!fromAsset.depositWallet) return setError(`No deposit wallet configured for ${fromAsset.symbol}. Please contact support.`)
    if (!receiveAddress.trim()) return setError('Enter your receive wallet address.')
    const validation = validateWalletAddress(receiveAddress, receiveNetwork || toAsset?.symbol)
    if (!validation.valid) return setError(validation.reason)
    if (!confirmReceiveAddress.trim()) return setError('Please confirm your receive wallet address.')
    if (receiveAddress.trim() !== confirmReceiveAddress.trim()) return setError('Addresses do not match. Please check and try again.')
    if (!receiveNetwork) return setError('Select your receive wallet network.')
    setStep('confirm')
  }

  async function handleConfirm() {
    if (!fromAsset || !toAsset || !fromAsset.depositWallet) return
    setSubmitting(true); setError('')
    try {
      const result = await createCustomConversion({
        fromAssetId: fromAsset.id,
        toAssetId: toAsset.id,
        fromAssetSymbol: fromAsset.symbol,
        toAssetSymbol: toAsset.symbol,
        fromAmount,
        depositWalletAddress: fromAsset.depositWallet.address,
        depositWalletNetwork: fromAsset.depositWallet.network,
        receiveWalletAddress: receiveAddress,
        receiveWalletNetwork: receiveNetwork,
      })
      setSuccessData({
        conversionId: result.id,
        conversionNumber: `CV-CUSTOM-${result.id.slice(0, 6).toUpperCase()}`,
        fromAmount, fromSymbol: fromAsset.symbol,
        toAmount: toAmount ?? '0', toSymbol: toAsset.symbol,
        depositAddress: fromAsset.depositWallet.address,
        depositNetwork: fromAsset.depositWallet.network,
        receiveAddress,
        spreadPercent: defaultSpread,
      })
      setStep('success')
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to submit conversion.')
      setStep('form')
    } finally { setSubmitting(false) }
  }

  function reset() {
    setStep('form'); setFromAssetId(''); setToAssetId(''); setFromAmount('')
    setReceiveAddress(''); setConfirmReceiveAddress(''); setReceiveNetwork('')
    setWalletConfirmed(false); setError(''); setSuccessData(null)
  }

  if (step === 'success' && successData) return <SuccessAndProofStep data={successData} onReset={reset} />

  if (step === 'confirm' && fromAsset && toAsset && fromAsset.depositWallet) {
    return (
      <div className="space-y-4">
        <h3 className="text-sm font-semibold text-foreground">Confirm Custom Conversion</h3>
        <div className="border border-border rounded-lg divide-y divide-border text-sm">
          {([
            ['You send', `${fromAmount} ${fromAsset.symbol}`],
            ['You receive (approx)', `${toAmount} ${toAsset.symbol}`],
            ['Rate', `1 ${fromAsset.symbol} ≈ ${effectiveRate} ${toAsset.symbol}`],
            ['Spread', `${defaultSpread}% (included in rate)`],
            ['Send to', fromAsset.depositWallet.address],
            ['Deposit network', fromAsset.depositWallet.network],
            ['Receive network', receiveNetwork],
          ] as [string, string][]).map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4 px-4 py-2.5">
              <span className="text-muted-foreground shrink-0 text-xs">{label}</span>
              <span className="text-foreground font-mono text-right break-all text-xs">{value}</span>
            </div>
          ))}
        </div>

        {/* Receive address — full, copyable */}
        <div className="space-y-1.5">
          <span className="text-xs text-muted-foreground uppercase tracking-wider">Your receive address ({toAsset.symbol})</span>
          <div className="flex items-center justify-between gap-2 bg-secondary border border-border rounded-md px-3 py-2">
            <span className="text-foreground font-mono text-xs break-all leading-relaxed">{receiveAddress}</span>
            <button
              type="button"
              onClick={() => { navigator.clipboard.writeText(receiveAddress); setAddrCopied(true); setTimeout(() => setAddrCopied(false), 2000) }}
              className="shrink-0 text-muted-foreground hover:text-foreground transition-colors"
            >
              {addrCopied
                ? <svg className="w-4 h-4 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                : <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
              }
            </button>
          </div>
        </div>

        <div className="bg-primary/5 border border-primary/20 rounded-md px-3 py-2 text-xs text-muted-foreground">
          This is a custom conversion request. The quoted rate includes a {defaultSpread}% spread. No additional fees. Conversions are irreversible once payment is detected.
        </div>

        {/* Wallet confirmation checkbox */}
        <label className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${walletConfirmed ? 'border-green-500/40 bg-green-500/5' : 'border-border bg-secondary/50'}`}>
          <input
            type="checkbox"
            checked={walletConfirmed}
            onChange={e => { setWalletConfirmed(e.target.checked); setError('') }}
            className="mt-0.5 accent-green-500"
          />
          <span className="text-sm text-foreground leading-snug">
            I confirm the receive address above is correct. I understand that {toAsset.symbol} sent to a wrong address cannot be recovered.
          </span>
        </label>

        {error && <p className="text-xs text-destructive">{error}</p>}
        <div className="flex gap-3">
          <button onClick={() => { setStep('form'); setWalletConfirmed(false) }} className="flex-1 py-2.5 border border-border rounded-lg text-sm text-muted-foreground hover:bg-secondary transition-colors">Back</button>
          <button onClick={handleConfirm} disabled={submitting || !walletConfirmed} className="flex-1 py-2.5 bg-primary text-primary-foreground text-sm font-semibold rounded-lg hover:bg-primary/90 disabled:opacity-50 transition-colors">
            {submitting ? 'Submitting...' : 'Confirm & Get Deposit Address'}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <p className="text-xs text-muted-foreground bg-secondary/50 border border-border rounded-md px-3 py-2">
        Convert any supported asset to any other. A <span className="text-foreground font-medium">{defaultSpread}% spread</span> is included in the quoted rate. No separate fees.
      </p>

      {/* From / To selectors */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label className="text-xs text-muted-foreground uppercase tracking-wide">From</label>
          <select value={fromAssetId} onChange={e => { setFromAssetId(e.target.value); setFromAmount(''); setError('') }} className="w-full bg-secondary border border-border rounded-lg px-3 py-2.5 text-sm text-foreground">
            <option value="">Select asset...</option>
            {assets.filter(a => a.depositWallet).map(a => (
              <option key={a.id} value={a.id}>{a.symbol} — {a.name}</option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <label className="text-xs text-muted-foreground uppercase tracking-wide">To</label>
          <select value={toAssetId} onChange={e => { setToAssetId(e.target.value); setError('') }} className="w-full bg-secondary border border-border rounded-lg px-3 py-2.5 text-sm text-foreground" disabled={!fromAssetId}>
            <option value="">Select asset...</option>
            {toAssets.map(a => (
              <option key={a.id} value={a.id}>{a.symbol} — {a.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Live rate bar */}
      {fromAsset && toAsset && fromAsset.liveUsdtPrice && toAsset.liveUsdtPrice && (
        <div className="flex items-center justify-between px-3 py-2 bg-primary/5 border border-primary/15 rounded-lg text-xs">
          <span className="text-muted-foreground">Live rate</span>
          <span className="text-primary font-semibold font-mono">
            1 {fromAsset.symbol} ≈ {effectiveRate ?? '—'} {toAsset.symbol}
          </span>
        </div>
      )}

      {/* Amount */}
      {fromAsset && (
        <div className="space-y-1.5">
          <label className="text-xs text-muted-foreground uppercase tracking-wide">Amount to Send ({fromAsset.symbol})</label>
          <div className="relative">
            <input
              type="number" step="any" min="0"
              value={fromAmount}
              onChange={e => setFromAmount(e.target.value)}
              placeholder="0.00000000"
              className="w-full bg-secondary border border-border rounded-lg px-3 py-2.5 pr-20 text-sm font-mono text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground font-medium">{fromAsset.symbol}</span>
          </div>
        </div>
      )}

      {toAmount && toAsset && (
        <div className="flex items-center justify-between px-3 py-2.5 border border-border rounded-lg bg-card text-sm">
          <span className="text-muted-foreground text-xs">You receive (approx)</span>
          <span className="text-foreground font-mono font-semibold">{toAmount} <span className="text-primary">{toAsset.symbol}</span></span>
        </div>
      )}

      {toAsset && (
        <div className="pt-1 border-t border-border space-y-4">
          <p className="text-xs text-muted-foreground pt-1">Where should we send your <span className="text-foreground font-medium">{toAsset.symbol}</span>?</p>
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground uppercase tracking-wide">Your {toAsset.symbol} Wallet Address</label>
            <input
              value={receiveAddress}
              onChange={e => { setReceiveAddress(e.target.value); setError('') }}
              placeholder="Paste your wallet address..."
              className="w-full bg-secondary border border-border rounded-lg px-3 py-2.5 text-xs font-mono text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
            />
            {receiveAddress.length > 0 && (() => {
              const v = validateWalletAddress(receiveAddress, receiveNetwork || toAsset.symbol)
              return !v.valid
                ? <p className="text-xs text-destructive mt-1">{v.reason}</p>
                : <p className="text-xs text-green-500 mt-1 flex items-center gap-1"><svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>Address looks valid</p>
            })()}
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground uppercase tracking-wide">Confirm Wallet Address</label>
            <input
              value={confirmReceiveAddress}
              onChange={e => { setConfirmReceiveAddress(e.target.value); setError('') }}
              placeholder="Re-enter your wallet address..."
              className={`w-full bg-secondary border rounded-lg px-3 py-2.5 text-xs font-mono text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/50 ${
                confirmReceiveAddress.length > 0
                  ? receiveAddress === confirmReceiveAddress ? 'border-green-500/60' : 'border-destructive/60'
                  : 'border-border'
              }`}
            />
            {confirmReceiveAddress.length > 0 && receiveAddress !== confirmReceiveAddress && (
              <p className="text-xs text-destructive mt-1">Addresses do not match.</p>
            )}
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground uppercase tracking-wide">Receive Network</label>
            <select value={receiveNetwork} onChange={e => { setReceiveNetwork(e.target.value); setError('') }} className="w-full bg-secondary border border-border rounded-lg px-3 py-2.5 text-sm text-foreground">
              <option value="">Select network...</option>
              {toNetworks.map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
        </div>
      )}

      {error && <p className="text-xs text-destructive">{error}</p>}
      <button onClick={handleProceed} disabled={!fromAsset || !toAsset} className="w-full py-3 bg-primary text-primary-foreground text-sm font-semibold rounded-lg hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
        Review Conversion
      </button>
    </div>
  )
}

// ─── Main export ───────────────────────────────────────────────────────────

export function ConversionForm({
  configs,
  customAssets,
  defaultSpread,
}: {
  configs: LiveConfig[]
  customAssets: LiveAsset[]
  defaultSpread: number
}) {
  const [activeTab, setActiveTab] = useState<'quick' | 'custom'>('quick')

  return (
    <div className="space-y-4">
      {/* Tab switcher */}
      <div className="flex bg-secondary rounded-lg p-1 gap-1">
        <button
          type="button"
          onClick={() => setActiveTab('quick')}
          className={`flex-1 py-2 text-sm font-semibold rounded-md transition-colors ${
            activeTab === 'quick'
              ? 'bg-card text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          Quick Convert
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('custom')}
          className={`flex-1 py-2 text-sm font-semibold rounded-md transition-colors ${
            activeTab === 'custom'
              ? 'bg-card text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          Custom Convert
        </button>
      </div>

      {activeTab === 'quick'
        ? <QuickConvertTab configs={configs} />
        : <CustomConvertTab assets={customAssets} defaultSpread={defaultSpread} />
      }
    </div>
  )
}
