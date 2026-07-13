import fp from 'fastify-plugin';
import jwt from '@fastify/jwt';
import type { FastifyRequest } from 'fastify';
import { env } from '../config/env.js';

type AuthUser = { id: string; email: string; sessionId: string };

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: { sub: string; email: string; sessionId: string };
    user: { sub: string; email: string; sessionId: string };
  }
}

declare module 'fastify' {
  interface FastifyRequest {
    authUser: AuthUser;
    _authUser?: AuthUser;
  }
}

export const authPlugin = fp(async (fastify) => {
  await fastify.register(jwt, {
    secret: env.JWT_ACCESS_SECRET,
  });

  fastify.decorateRequest('_authUser');
  fastify.decorateRequest('authUser', {
    getter(this: FastifyRequest) {
      return this._authUser as AuthUser;
    },
    setter(this: FastifyRequest, value: AuthUser) {
      this._authUser = value;
    },
  });

  fastify.decorate('authenticate', async function authenticate(request: any, reply: any) {
    try {
      await request.jwtVerify();
      request.authUser = {
        id: request.user.sub,
        email: request.user.email,
        sessionId: request.user.sessionId,
      };
    } catch {
      reply.code(401).send({ error: 'Unauthorized' });
    }
  });
});

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (request: any, reply: any) => Promise<void>;
  }
}
