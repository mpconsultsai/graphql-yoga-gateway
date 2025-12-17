/**
 * Wrapper for OpenAPI generated clients
 * This integrates the generated clients with our ApiClient for tracing headers
 * 
 * Works with both @hey-api/openapi-ts and openapi-typescript-codegen.
 * Hey API passes full URLs (baseUrl + path) to fetch, so we extract the path
 * and use our ApiClient which also has a baseURL configured.
 */

import { ApiClient } from './api-client';
import type { GraphQLContext } from '../types';

/**
 * Creates a fetch wrapper that adds tracing headers and uses our ApiClient
 * 
 * @param context - GraphQL context containing requestId and correlationId
 * @param baseURL - Base URL of the microservice (e.g., 'http://localhost:3001')
 * @returns A fetch-compatible function that can be used by generated OpenAPI clients
 */
export function createApiClientWrapper(
  context: GraphQLContext,
  baseURL: string
): typeof fetch {
  const apiClient = new ApiClient({
    baseURL,
    getTracingHeaders: () => ({
      'x-request-id': context.requestId,
      'x-correlation-id': context.correlationId,
    }),
  });

  // Return a fetch-compatible function
  // Generated clients will call this with full URLs like 'http://localhost:3001/api/users'
  return async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    let urlString: string;
    if (typeof input === 'string') {
      urlString = input;
    } else if (input instanceof URL) {
      urlString = input.toString();
    } else if (input instanceof Request) {
      urlString = input.url;
      if (!init) {
        // If a Request is passed, merge its init with ours for method, headers, etc.
        init = {
          method: input.method,
          headers: input.headers,
          body: input.body,
          credentials: input.credentials,
          cache: input.cache,
          mode: input.mode,
          redirect: input.redirect,
          referrer: input.referrer,
          referrerPolicy: input.referrerPolicy,
          integrity: input.integrity,
          keepalive: input.keepalive,
          signal: input.signal,
          ...(init ?? {}),
        };
      }
    } else {
      throw new TypeError('Invalid input type for fetch wrapper');
    }

    // Extract path from full URL
    // Remove baseURL and any trailing slashes
    const baseUrlNormalized = baseURL.replace(/\/$/, '');
    const path = urlString.replace(baseUrlNormalized, '') || '/';
    
    // Use ApiClient's request method
    const method = (init?.method || 'GET').toUpperCase();
    const headers = init?.headers ? Object.fromEntries(new Headers(init.headers).entries()) : {};
    
    // Parse body if present
    let body: unknown = undefined;
    if (init?.body) {
      if (typeof init.body === 'string') {
        try {
          body = JSON.parse(init.body);
        } catch {
          body = init.body;
        }
      } else {
        body = init.body;
      }
    }
    
    try {
      let result: unknown;
      switch (method) {
        case 'GET':
          result = await apiClient.get(path, { headers });
          break;
        case 'POST':
          result = await apiClient.post(path, body, { headers });
          break;
        case 'PUT':
          result = await apiClient.put(path, body, { headers });
          break;
        case 'PATCH':
          result = await apiClient.patch(path, body, { headers });
          break;
        case 'DELETE':
          result = await apiClient.delete(path, { headers });
          break;
        default:
          throw new Error(`Unsupported method: ${method}`);
      }

      // Return a Response-like object for successful requests
      return new Response(JSON.stringify(result), {
        status: 200,
        statusText: 'OK',
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (error: any) {
      const status = error.statusCode || 500;
      const errorBody = error.response || { error: error.message };
      
      // Don't duplicate apiCode/apiMessage in response body - they'll be extracted by ApiClient
      // Just return the original error body
      return new Response(JSON.stringify(errorBody), {
        status,
        statusText: error.statusText || 'Error',
        headers: { 'Content-Type': 'application/json' },
      });
    }
  };
}

