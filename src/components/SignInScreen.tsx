import { CheckCircle2, FileText, Lock, Printer } from "lucide-react";
import { Button } from "./ui/button";
import { useAuth } from "../lib/auth";

export function SignInScreen() {
  const { signInWithGoogle, signingIn, authError } = useAuth();

  return (
    <div className="min-h-screen bg-site-backdrop text-foreground flex flex-col">
      <header className="border-b bg-card">
        <div className="mx-auto max-w-6xl h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between">
          <span className="font-display text-lg font-bold tracking-tight text-foreground">
            Invoicely
          </span>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-12 flex items-center">
        <div className="grid gap-10 lg:grid-cols-12 items-stretch w-full">
          <section className="lg:col-span-7 rounded-xl bg-hero p-8 sm:p-12 text-hero-foreground flex flex-col justify-between gap-8">
            <div className="space-y-4">
              <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight [text-wrap:balance]">
                Invoice in under a minute.
              </h1>
              <p className="text-base opacity-90 leading-relaxed max-w-xl">
                Every total shown with its math. Print-ready on A4 with scannable UPI QR codes.
                Synced privately to your cloud account.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-3 pt-4 border-t border-hero-foreground/20 text-xs">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 font-medium">
                  <FileText className="size-4" />
                  <span>Transparent math</span>
                </div>
                <p className="opacity-80">Exact paise math with GST & discounts shown step by step.</p>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 font-medium">
                  <Printer className="size-4" />
                  <span>A4 print & UPI QR</span>
                </div>
                <p className="opacity-80">Clean A4 PDF export with automatic UPI payment QR codes.</p>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 font-medium">
                  <Lock className="size-4" />
                  <span>Private workspace</span>
                </div>
                <p className="opacity-80">Your clients, invoices, and bank details stay tied to your account.</p>
              </div>
            </div>
          </section>

          <section className="lg:col-span-5 rounded-xl border bg-card p-8 sm:p-10 flex flex-col justify-center space-y-6">
            <div className="space-y-2">
              <h2 className="font-display text-2xl font-semibold tracking-tight text-foreground">
                Sign in to your workspace
              </h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Continue with your Google account to save clients, business profile details, and
                invoices across sessions and devices.
              </p>
            </div>

            <div className="space-y-3">
              <Button
                size="lg"
                className="w-full"
                disabled={signingIn}
                onClick={() => void signInWithGoogle()}
              >
                {signingIn ? "Connecting..." : "Continue with Google"}
              </Button>

              {authError && (
                <p className="text-xs font-medium text-destructive" role="alert">
                  {authError}
                </p>
              )}
            </div>

            <div className="pt-4 border-t space-y-2 text-xs text-muted-foreground">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="size-3.5 text-success shrink-0" />
                <span>Isolated per-user cloud database</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="size-3.5 text-success shrink-0" />
                <span>JSON export & backup included</span>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
