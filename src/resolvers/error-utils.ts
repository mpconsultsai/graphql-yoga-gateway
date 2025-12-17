import { GraphQLError } from 'graphql';
import type { GraphQLContext } from '../types';
import type { ApiError } from '../services/api-client';

export enum ErrorCode {
  SERVICE_UNAVAILABLE = 'SERVICE_UNAVAILABLE',
  UPSTREAM_ERROR = 'UPSTREAM_ERROR',
  NETWORK_ERROR = 'NETWORK_ERROR',
  INTERNAL_SERVER_ERROR = 'INTERNAL_SERVER_ERROR',
  BAD_USER_INPUT = 'BAD_USER_INPUT',
  UNAUTHENTICATED = 'UNAUTHENTICATED',
  FORBIDDEN = 'FORBIDDEN',
  NOT_FOUND = 'NOT_FOUND',
}

/**
 * Normalizes errors from upstream REST/OpenAPI calls and network/timeout
 * into consistent GraphQL errors with tracing IDs.
 */
export function toGraphQLError(
  err: unknown,
  context: GraphQLContext,
  upstream?: string
): GraphQLError {
  const baseExt = {
    requestId: context.requestId,
    correlationId: context.correlationId,
  };

  // Upstream REST/OpenAPI errors (non-2xx)
  // Could be from ApiClient (our ApiError with statusCode) or Hey API client errors
  const ourApiErr = err as ApiError;
  // Hey API throws errors with response.status, check for that too
  const heyApiErr = err as { response?: { status?: number } };
  
  if (ourApiErr?.statusCode || heyApiErr?.response?.status) {
    const statusCode = ourApiErr.statusCode || heyApiErr.response?.status || 500;
    
    // Map HTTP status codes to GraphQL error codes
    let code: ErrorCode;
    let message: string;
    
    switch (statusCode) {
      case 400:
        code = ErrorCode.BAD_USER_INPUT;
        message = 'Invalid request';
        break;
      case 401:
        code = ErrorCode.UNAUTHENTICATED;
        message = 'Authentication required';
        break;
      case 403:
        code = ErrorCode.FORBIDDEN;
        message = 'Access forbidden';
        break;
      case 404:
        code = ErrorCode.NOT_FOUND;
        message = 'Resource not found';
        break;
      case 408:
        code = ErrorCode.NETWORK_ERROR;
        message = 'Request timeout';
        break;
      default:
        // 500+ server errors
        code = ErrorCode.UPSTREAM_ERROR;
        message = 'Upstream service error';
        break;
    }
    
    // Extract apiCode and apiMessage from either ApiClient error or generated client error body
    let apiCode: string | undefined;
    let apiMessage: string | undefined;
    
    // Check if it's our ApiClient error (has apiCode/apiMessage directly)
    if (ourApiErr.apiCode || ourApiErr.apiMessage) {
      apiCode = ourApiErr.apiCode;
      apiMessage = ourApiErr.apiMessage;
    } 
    // Otherwise, check if it's Hey API client error (has response body with apiCode/apiMessage)
    else if (heyApiErr.response) {
      // Hey API errors might have response body accessible via error.response or error.data
      const errorWithData = err as { data?: unknown; response?: { data?: unknown } };
      const body = errorWithData.data || errorWithData.response?.data;
      if (body && typeof body === 'object') {
        const bodyObj = body as Record<string, unknown>;
        apiCode = typeof bodyObj.apiCode === 'string' ? bodyObj.apiCode : undefined;
        apiMessage = typeof bodyObj.apiMessage === 'string' ? bodyObj.apiMessage : undefined;
      }
    }
    
    // Use a generic message for GraphQL error, keep API message in extensions
    const errorMessage = message;
    
    // Build extensions with API error details
    const extensions: Record<string, unknown> = {
      code,
      statusCode,
      upstream,
      ...baseExt,
    };
    
    // Include API error code and message if available
    if (apiCode) {
      extensions.apiCode = apiCode;
    }
    if (apiMessage) {
      extensions.apiMessage = apiMessage;
    }
    
    // Include full response in non-production for debugging (without duplicating apiMessage)
    const errorWithResponse = err as { response?: { data?: unknown }; data?: unknown };
    const responseBody = ourApiErr.response || errorWithResponse.response?.data || errorWithResponse.data;
    if (process.env.NODE_ENV !== 'production' && responseBody) {
      // Clean up response body to avoid duplication
      const cleanedResponse = typeof responseBody === 'object' && responseBody !== null
        ? { ...responseBody as Record<string, unknown> }
        : responseBody;
      // Remove apiMessage from response if it's already in extensions
      if (typeof cleanedResponse === 'object' && cleanedResponse !== null && apiMessage) {
        delete (cleanedResponse as Record<string, unknown>).apiMessage;
      }
      extensions.apiResponse = cleanedResponse;
    }
    
    return new GraphQLError(errorMessage, {
      extensions,
    });
  }

  // Network/timeout
  if ((err as Error)?.name === 'AbortError') {
    return new GraphQLError('Network timeout', {
      extensions: { code: ErrorCode.NETWORK_ERROR, ...baseExt },
    });
  }

  // Fallback internal error
  return new GraphQLError('Internal error', {
    extensions: { code: ErrorCode.INTERNAL_SERVER_ERROR, ...baseExt },
  });
}

