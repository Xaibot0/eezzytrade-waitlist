import { getSession } from '@/lib/utils-auth'
import { redirect } from 'next/navigation'
import { AuthForm } from '@/components/auth-form'
import Image from 'next/image'
import Link from 'next/link'

export default async function SignUpPage() {
  const session = await getSession()
  if (session?.user) redirect('/dashboard')

  return (
    <div className="h-screen bg-background flex overflow-hidden">
      {/* Left panel — trading image with copy overlay */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden lg:sticky lg:top-0 lg:h-screen">
        {/* Trading background image */}
        <Image
          src="/trading-bg.png"
          alt="Trading desk"
          fill
          className="object-cover object-center"
          priority
        />
        {/* Dark overlay gradient */}
        <div className="absolute inset-0 bg-gradient-to-br from-black/80 via-black/60 to-black/40" />
        {/* Amber bottom-left glow */}
        <div className="absolute bottom-0 left-0 w-96 h-64 bg-[#F5A623]/10 blur-3xl rounded-full" />

        {/* Content */}
        <div className="relative z-10 flex flex-col justify-between h-full p-12 w-full">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full border border-[#F5A623]/50 flex items-center justify-center">
              <Image src="/eezzy-logo.png" alt="EezzyTrade" width={20} height={20} />
            </div>
            <span className="text-white font-semibold text-[15px] tracking-tight">EezzyTrade</span>
          </Link>

          <div className="space-y-5">
            <p className="text-[#F5A623] text-xs uppercase tracking-[0.25em] font-medium">Join Today</p>
            <h2 className="text-4xl font-bold text-white leading-tight tracking-tight">
              Start trading<br />
              <span className="text-[#F5A623]">instantly.</span>
            </h2>
            <p className="text-white/60 text-sm leading-relaxed max-w-xs font-light">
              Create your account in seconds and get access to the best OTC crypto rates — handled personally by our team.
            </p>

            {/* Stats row */}
            <div className="flex gap-8 pt-2">
              <div>
                <p className="text-white text-xl font-bold">Fast</p>
                <p className="text-white/40 text-xs mt-0.5">Settlement</p>
              </div>
              <div className="w-px bg-white/10" />
              <div>
                <p className="text-white text-xl font-bold">Secure</p>
                <p className="text-white/40 text-xs mt-0.5">Every trade</p>
              </div>
              <div className="w-px bg-white/10" />
              <div>
                <p className="text-white text-xl font-bold">OTC</p>
                <p className="text-white/40 text-xs mt-0.5">Direct desk</p>
              </div>
            </div>
          </div>

          <p className="text-white/30 text-xs">© {new Date().getFullYear()} EezzyTrade. All rights reserved.</p>
        </div>
      </div>

      {/* Right panel — form */}
      <div className="flex-1 self-stretch flex flex-col items-center justify-center overflow-y-auto p-8 bg-background">
        <div className="w-full max-w-sm space-y-6 bg-card border border-border rounded-2xl p-8 shadow-sm">
          <div className="lg:hidden flex justify-center mb-8">
            <Link href="/" className="flex items-center gap-3">
              <Image src="/eezzy-logo.png" alt="EezzyTrade" width={32} height={32} />
              <span className="text-foreground font-semibold text-lg">EezzyTrade</span>
            </Link>
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">Create account</h1>
            <p className="text-muted-foreground text-sm mt-1">Individual or business — get started in seconds</p>
          </div>
          <AuthForm mode="sign-up" />
          <p className="text-center text-sm text-muted-foreground">
            Already have an account?{' '}
            <Link href="/sign-in" className="text-[#F5A623] hover:text-[#f5a623cc] transition-colors">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
