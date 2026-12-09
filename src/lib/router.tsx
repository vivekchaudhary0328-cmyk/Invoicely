import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

interface RouterState {
  pathname: string;
  search: Record<string, string>;
}

interface RouterContextValue extends RouterState {
  navigate: (to: string, search?: Record<string, string | undefined>) => void;
}

const RouterContext = createContext<RouterContextValue | null>(null);

function parseLocation(): RouterState {
  if (typeof window === "undefined") {
    return { pathname: "/", search: {} };
  }
  const params = new URLSearchParams(window.location.search);
  const search: Record<string, string> = {};
  params.forEach((value, key) => {
    search[key] = value;
  });
  return {
    pathname: window.location.pathname || "/",
    search,
  };
}

export function buildHref(
  to: string,
  params?: Record<string, string>,
  search?: Record<string, string | undefined>,
): string {
  let resolved = to;
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      resolved = resolved.replace(`$${key}`, encodeURIComponent(value));
      resolved = resolved.replace(`:${key}`, encodeURIComponent(value));
    }
  }
  if (search) {
    const sp = new URLSearchParams();
    for (const [key, value] of Object.entries(search)) {
      if (value !== undefined && value !== "") {
        sp.set(key, value);
      }
    }
    const qs = sp.toString();
    if (qs) resolved += `?${qs}`;
  }
  return resolved;
}

export function RouterProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<RouterState>(() => parseLocation());

  useEffect(() => {
    const onPopState = () => {
      setState(parseLocation());
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const navigate = useCallback((to: string, search?: Record<string, string | undefined>) => {
    const href = buildHref(to, undefined, search);
    window.history.pushState({}, "", href);
    setState(parseLocation());
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, []);

  return (
    <RouterContext.Provider value={{ ...state, navigate }}>
      {children}
    </RouterContext.Provider>
  );
}

export function useRouter() {
  const ctx = useContext(RouterContext);
  if (!ctx) throw new Error("useRouter must be used inside RouterProvider");
  return ctx;
}

export interface LinkProps extends Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href"> {
  to: string;
  params?: Record<string, string>;
  search?: Record<string, string | undefined>;
}

export function Link({ to, params, search, onClick, children, ...rest }: LinkProps) {
  const { navigate } = useRouter();
  const href = buildHref(to, params, search);

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (
      e.defaultPrevented ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      e.button !== 0
    ) {
      return;
    }
    e.preventDefault();
    navigate(buildHref(to, params), search);
  };

  return (
    <a href={href} onClick={handleClick} {...rest}>
      {children}
    </a>
  );
}
