import { createYoga } from 'graphql-yoga';
import { createServer } from 'node:http';
import { schema } from './schema';
import { costLimitPlugin } from '@escape.tech/graphql-armor-cost-limit';
import { maxAliasesPlugin } from '@escape.tech/graphql-armor-max-aliases';
import { maxDepthPlugin } from '@escape.tech/graphql-armor-max-depth';
import { maxDirectivesPlugin } from '@escape.tech/graphql-armor-max-directives';
import { maxTokensPlugin } from '@escape.tech/graphql-armor-max-tokens';
import type { GraphQLYogaOptions, GraphQLContext } from './types';
import { createServices } from './services';
import { errorLoggingPlugin } from './plugins/errorLoggingPlugin';

export function createGraphQLServer(options: GraphQLYogaOptions = {}) {
  const { cors = true, port = 4000 } = options;
  const isProduction = process.env.NODE_ENV === 'production';

 

  const yoga = createYoga<GraphQLContext>({
    schema,
    cors,
    graphiql: !isProduction,
    maskedErrors: isProduction,
    plugins: [
      costLimitPlugin(),
      maxAliasesPlugin(),
      maxDepthPlugin(),
      maxDirectivesPlugin(),
      maxTokensPlugin,
      errorLoggingPlugin,
    ],
    parserCache: false,
    validationCache: false,
    context: ({ request }: { request: Request }): GraphQLContext => {
      // Extract or generate request tracing headers
      const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
      const correlationId = request.headers.get('x-correlation-id') || requestId;
      
      const context: GraphQLContext = {
        request,
        requestId,
        correlationId,
        user: null,
      };

      // Create services with context-aware tracing headers
      context.services = createServices(context);

      return context;
    },
  });

  // Wrap the HTTP server to add tracing headers to all responses
  const server = createServer(async (req, res) => {
    // Read request body if present
    let body: Buffer | undefined;
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      const chunks: Buffer[] = [];
      for await (const chunk of req) {
        chunks.push(chunk);
      }
      body = Buffer.concat(chunks);
    }

    // Convert Node.js request to Web Request
    const url = `http://${req.headers.host}${req.url}`;
    const request = new Request(url, {
      method: req.method,
      headers: req.headers as HeadersInit,
      body: body ? new Uint8Array(body) : undefined,
    });

    // Get response from yoga
    const response = await yoga.fetch(request);
    
    // Extract requestId and correlationId from request headers or generate
    const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
    const correlationId = request.headers.get('x-correlation-id') || requestId;
    
    // Copy response headers and add tracing headers
    response.headers.forEach((value, key) => {
      res.setHeader(key, value);
    });
    res.setHeader('x-request-id', requestId);
    res.setHeader('x-correlation-id', correlationId);
    
    // Set status and send body
    res.statusCode = response.status;
    res.statusMessage = response.statusText;
    
    if (response.body) {
      const reader = response.body.getReader();
      const pump = async () => {
        const { done, value } = await reader.read();
        if (done) {
          res.end();
        } else {
          res.write(Buffer.from(value));
          await pump();
        }
      };
      await pump();
    } else {
      res.end();
    }
  });
  return { server, port };
}
