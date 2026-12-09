import React from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "./ui/button";

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || "An unexpected error occurred.",
    };
  }

  render() {
    if (this.state.hasError) {
      let friendly = "Something went wrong while syncing with your cloud workspace.";
      try {
        const parsed = JSON.parse(this.state.message) as { error?: string };
        if (parsed.error) friendly = parsed.error;
      } catch {
        if (this.state.message) friendly = this.state.message;
      }

      return (
        <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-xl border bg-card p-8 space-y-4">
            <div className="flex items-center gap-2.5 text-destructive">
              <AlertTriangle className="size-5 shrink-0" />
              <h1 className="font-display text-lg font-semibold">
                Unable to complete request
              </h1>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed break-words">
              {friendly}
            </p>
            <Button
              onClick={() => {
                this.setState({ hasError: false, message: "" });
                window.location.reload();
              }}
            >
              <RotateCcw className="size-4" /> Reload workspace
            </Button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
