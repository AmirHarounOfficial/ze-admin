import React, { useState } from "react";
import { RouterProvider } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { router } from "@/router/appRouter";
import { PreloaderScreen } from "@/pages/auth/PreloaderScreen";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      // Don't retry auth/permission/validation errors.
      retry: (count, err: any) => count < 2 && !(err?.status >= 400 && err?.status < 500),
    },
  },
});

export function App() {
  // Customers open the support form from the app: no "Admin Console" screen for them.
  const [loading, setLoading] = useState(() => !window.location.pathname.startsWith("/support/new"));

  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      {loading && <PreloaderScreen onDone={() => setLoading(false)} />}
    </QueryClientProvider>
  );
}

export default App;

