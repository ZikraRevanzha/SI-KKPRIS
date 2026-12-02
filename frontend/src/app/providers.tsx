import { useState } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { BrowserRouter } from 'react-router';
import { createAppQueryClient } from '@/api/queryClient';
import { ToastProvider } from '@/components/ui';
import { AuthProvider } from './AuthProvider';
import { AppRoutes } from './routes';

export function AppProviders() {
  const [queryClient] = useState(() => createAppQueryClient());

  return (
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <ToastProvider>
            <AuthProvider>
              <AppRoutes />
            </AuthProvider>
          </ToastProvider>
        </BrowserRouter>
      </QueryClientProvider>
    </MotionConfig>
  );
}
