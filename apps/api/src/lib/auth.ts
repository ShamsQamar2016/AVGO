import { detectLang, isLang, type Lang } from '@garago/shared';
import { eq } from 'drizzle-orm';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { jwtVerify, SignJWT } from 'jose';
import type { Db } from '../db';
import { users } from '../db/schema';
import { AppError, unauthorized } from './errors';

export type UserRow = typeof users.$inferSelect;

declare module 'fastify' {
  interface FastifyRequest {
    authUser: UserRow | null;
    lang: Lang;
  }
}

const TOKEN_TTL = '30d';

export class TokenService {
  private readonly key: Uint8Array;

  constructor(secret: string) {
    this.key = new TextEncoder().encode(secret);
  }

  sign(userId: string): Promise<string> {
    return new SignJWT({})
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(userId)
      .setIssuedAt()
      .setExpirationTime(TOKEN_TTL)
      .sign(this.key);
  }

  async verify(token: string): Promise<string | null> {
    try {
      const { payload } = await jwtVerify(token, this.key, { algorithms: ['HS256'] });
      return typeof payload.sub === 'string' ? payload.sub : null;
    } catch {
      return null;
    }
  }
}

/** Resolves the bearer token (if any) and the response language for every request. */
export function registerAuthHook(app: FastifyInstance, db: Db, tokens: TokenService): void {
  app.decorateRequest('authUser', null);
  app.decorateRequest('lang', 'uz');

  app.addHook('onRequest', async (request) => {
    const header = request.headers.authorization;
    let user: UserRow | null = null;
    if (header?.startsWith('Bearer ')) {
      const userId = await tokens.verify(header.slice(7).trim());
      if (userId && /^[0-9a-f-]{36}$/i.test(userId)) {
        user = (await db.query.users.findFirst({ where: eq(users.id, userId) })) ?? null;
      }
    }
    request.authUser = user;
    const headerLang = request.headers['accept-language'];
    request.lang = isLang(headerLang) ? headerLang : user && isLang(user.lang) ? user.lang : detectLang(headerLang);
  });
}

export function requireUser(request: FastifyRequest): UserRow {
  const user = request.authUser;
  if (!user) throw unauthorized();
  if (user.isBlocked) throw new AppError(403, 'BLOCKED', 'Account is blocked');
  return user;
}

export function requireAdmin(request: FastifyRequest): UserRow {
  const user = requireUser(request);
  if (!user.isAdmin) throw new AppError(403, 'FORBIDDEN', 'Admins only');
  return user;
}
