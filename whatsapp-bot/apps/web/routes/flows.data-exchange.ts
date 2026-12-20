/**
 * POST /flows/data-exchange - KATALOG.md §13.2, §13.4 step 4.
 * TODO(WP-12, whatsapp-platform-engineer): decrypt with FLOW_PRIVATE_KEY_PEM, answer `ping` with
 * {"data":{"status":"active"}}, return 421 on decryption failure, small sync work, encrypt response.
 */
import type { FastifyPluginAsync } from 'fastify';
import type { RoutePluginOptions } from '../app.js';

const flowsDataExchange: FastifyPluginAsync<RoutePluginOptions> = async (app) => {
  app.post('/flows/data-exchange', async (_req, reply) =>
    reply.code(501).send({ error: 'not_implemented', owner: 'WP-12', todo: 'WhatsApp Flows data_exchange endpoint' }),
  );
};

export default flowsDataExchange;
