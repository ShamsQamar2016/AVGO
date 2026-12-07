import { aiChatSchema, aiIdentifySchema, aiListingDraftSchema, aiSearchSchema } from '@garago/shared';
import type { FastifyInstance } from 'fastify';
import type { AppContext } from '../context';
import { requireUser } from '../lib/auth';
import { parse } from '../lib/errors';
import { ownedBusiness } from './helpers';

/** AI features. Each call is logged in ai_usage and counted against the user's hourly limit. */
export function aiRoutes(app: FastifyInstance, ctx: AppContext) {
  const { ai } = ctx;
  const limited = { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } };

  app.get('/ai/status', async () => ai.status());

  app.post('/ai/listing-draft', limited, async (request) => {
    const user = requireUser(request);
    const input = parse(aiListingDraftSchema, request.body);
    if (input.businessId) await ownedBusiness(ctx, request, input.businessId);
    return ai.listingDraft(user, input);
  });

  app.post('/ai/identify', limited, async (request) => {
    const user = requireUser(request);
    return ai.identify(user, parse(aiIdentifySchema, request.body));
  });

  app.post('/ai/chat', limited, async (request) => {
    const user = requireUser(request);
    return ai.chat(user, parse(aiChatSchema, request.body));
  });

  // Works signed out too; without AI (or past the limit) it answers with the rule-based parser.
  app.post('/ai/search', { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } }, async (request) => {
    const user = request.authUser && !request.authUser.isBlocked ? request.authUser : null;
    return ai.search(user, parse(aiSearchSchema, request.body));
  });
}
