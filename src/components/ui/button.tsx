import React from "react";

type ButtonVariant = "default" | "secondary" | "outline" | "ghost" | "destructive";
type ButtonSize = "default" | "sm" | "lg" | "icon";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  asChild?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  default:
    "bg-primary text-primary-foreground hover:bg-primary/90 border border-transparent",
  secondary:
    "bg-secondary text-secondary-foreground hover:bg-muted border border-transparent",
  outline:
    "bg-card text-foreground border border-border hover:bg-muted",
  ghost:
    "bg-transparent text-foreground hover:bg-muted border border-transparent",
  destructive:
    "bg-destructive text-white hover:bg-destructive/90 border border-transparent",
};

const sizeClasses: Record<ButtonSize, string> = {
  default: "h-10 px-4 py-2 text-sm",
  sm: "h-9 px-3 py-1.5 text-xs",
  lg: "h-11 px-5 py-2.5 text-sm",
  icon: "h-10 w-10 p-0",
};

export function Button({
  variant = "default",
  size = "default",
  asChild = false,
  className = "",
  children,
  ...props
}: ButtonProps) {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

  const composed = `${base} ${variantClasses[variant]} ${sizeClasses[size]} ${className}`.trim();

  if (asChild && React.isValidElement<{ className?: string }>(children)) {
    return React.cloneElement(children, {
      className: `${composed} ${children.props.className ?? ""}`.trim(),
    });
  }

  return (
    <button type={props.type ?? "button"} className={composed} {...props}>
      {children}
    </button>
  );
}
