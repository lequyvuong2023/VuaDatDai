import { createFileRoute } from '@tanstack/react-router';
import { authenticateCronRequest } from '@/integrations/supabase/cron-auth';
export const Route = createFileRoute('/api/public/economy')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateCronRequest(request);
        if (denied) return denied;
        const { runEconomyBalancer } = await import('@/lib/economy-balancer.server');
        return Response.json(await runEconomyBalancer());
      },
    },
  },
});