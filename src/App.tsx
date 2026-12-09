import { useState } from "react";
import { FilePlus, Menu, X } from "lucide-react";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { SignInScreen } from "./components/SignInScreen";
import { Button } from "./components/ui/button";
import { AuthProvider, useAuth } from "./lib/auth";
import { Link, RouterProvider, useRouter } from "./lib/router";
import { StoreProvider } from "./lib/store";
import { Clients } from "./pages/Clients";
import { Dashboard } from "./pages/Dashboard";
import { InvoiceDetail } from "./pages/InvoiceDetail";
import { InvoiceEditor } from "./pages/InvoiceEditor";
import { Invoices } from "./pages/Invoices";
import { Profile } from "./pages/Profile";

const NAV_LINKS = [
  { to: "/", label: "Dashboard" },
  { to: "/invoices", label: "Invoices" },
  { to: "/clients", label: "Clients" },
  { to: "/profile", label: "My Profile" },
];

function RouteView() {
  const { pathname } = useRouter();

  if (pathname === "/" || pathname === "") {
    return <Dashboard />;
  }
  if (pathname === "/invoices") {
    return <Invoices />;
  }
  if (pathname === "/invoices/new") {
    return <InvoiceEditor />;
  }
  if (pathname.startsWith("/invoices/") && pathname.endsWith("/edit")) {
    const id = decodeURIComponent(
      pathname.slice("/invoices/".length, -"/edit".length),
    );
    return <InvoiceEditor invoiceId={id} />;
  }
  if (pathname.startsWith("/invoices/")) {
    const id = decodeURIComponent(pathname.slice("/invoices/".length));
    return <InvoiceDetail invoiceId={id} />;
  }
  if (pathname === "/clients") {
    return <Clients />;
  }
  if (pathname === "/profile") {
    return <Profile />;
  }

  return <Dashboard />;
}

function AppShell() {
  const { pathname } = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isActive = (to: string) => {
    if (to === "/") return pathname === "/" || pathname === "";
    return pathname === to || pathname.startsWith(`${to}/`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-site-backdrop text-foreground">
      <header className="no-print sticky top-0 z-40 border-b bg-card/95 backdrop-blur-sm">
        <div className="mx-auto max-w-6xl h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          <Link
            to="/"
            className="font-display text-lg font-bold tracking-tight text-foreground whitespace-nowrap shrink-0"
          >
            Invoicely
          </Link>

          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {NAV_LINKS.map((link) => {
              const active = isActive(link.to);
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  className={`whitespace-nowrap shrink-0 transition-colors underline-offset-4 ${
                    active
                      ? "text-foreground underline decoration-primary decoration-2"
                      : "text-muted-foreground hover:text-foreground hover:underline"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 shrink-0 md:hidden">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileMenuOpen}
              className="md:hidden h-10 w-10 inline-flex items-center justify-center rounded-lg border bg-card text-foreground cursor-pointer"
            >
              {mobileMenuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t bg-card px-4 py-4 space-y-2">
            <nav className="flex flex-col gap-1">
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.to}
                  to={link.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`px-3 py-2 rounded-md text-sm font-medium ${
                    isActive(link.to)
                      ? "bg-muted text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {link.label}
                </Link>
              ))}
              <div className="pt-2">
                <Button asChild size="sm" className="w-full">
                  <Link
                    to="/invoices/new"
                    search={{}}
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <FilePlus className="size-4" /> New invoice
                  </Link>
                </Button>
              </div>
            </nav>
          </div>
        )}
      </header>

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-8">
        <RouteView />
      </main>

      <footer className="no-print border-t bg-card">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-muted-foreground">
          <p>Invoicely — Simple invoices for freelancers.</p>
          <p>Synced securely to your cloud workspace.</p>
        </div>
      </footer>
    </div>
  );
}

function AuthGate() {
  const { user, authReady } = useAuth();

  if (!authReady) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <div className="w-full max-w-sm rounded-xl border bg-card p-6 space-y-3">
          <div className="h-5 w-28 rounded bg-muted animate-pulse" />
          <div className="h-4 w-56 rounded bg-muted animate-pulse" />
        </div>
      </div>
    );
  }

  if (!user) {
    return <SignInScreen />;
  }

  return (
    <StoreProvider>
      <RouterProvider>
        <AppShell />
      </RouterProvider>
    </StoreProvider>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AuthGate />
      </AuthProvider>
    </ErrorBoundary>
  );
}
