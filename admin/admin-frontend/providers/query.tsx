"use client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { api, type Admin } from "../lib/api";
export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () => {
      const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false, staleTime: 15000 } },
      });
      queryClient.setQueryDefaults(["me"], {
        queryFn: () => api<Admin>("/auth/me"),
      });
      return queryClient;
    },
  );
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
