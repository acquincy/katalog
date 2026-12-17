/**
 * GET /s/:src - status-link redirect + click count (KATALOG.md §13.2, §8.1, D-15).
 * TODO(WP-18, catalog-orders-engineer): look up status_posts by src, increment link_clicks, redirect
 * immediately to the wa.me deep link with the [AMK-P12.7Q] token.
 */
import type { FastifyPluginAsync } from 'fastify';
import type { RoutePluginOptions } from '../app.js';

const statusRedirect: FastifyPluginAsync<RoutePluginOptions> = async (app) => {
  app.get<{ Params: { src: string } }>('/s/:src', async (_req, reply) =>
    reply.code(501).send({ error: 'not_implemented', owner: 'WP-18', todo: 'status-link redirect' }),
  );
};

export default statusRedirect;
