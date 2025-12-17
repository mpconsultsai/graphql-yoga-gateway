import { GraphQLError } from 'graphql';
import type { Resolvers } from '../generated/graphql';
import { ErrorCode, toGraphQLError } from './error-utils';

export const storeResolvers: Resolvers = {
  Query: {
    inventory: async (_, __, context) => {
      if (!context.services?.storeService) {
        throw new GraphQLError('Store service not available', {
          extensions: {
            code: ErrorCode.SERVICE_UNAVAILABLE,
            requestId: context.requestId,
            correlationId: context.correlationId,
          },
        });
      }

      try {
        const inventory = await context.services.storeService.getInventory();
        return Object.entries(inventory as Record<string, number>).map(
          ([status, count]) => ({
            status: status as any,
            count,
          })
        );
      } catch (error: any) {
        throw toGraphQLError(error, context, 'store');
      }
    },
    order: async (_, { id }, context) => {
      if (!context.services?.storeService) {
        throw new GraphQLError('Store service not available', {
          extensions: {
            code: ErrorCode.SERVICE_UNAVAILABLE,
            requestId: context.requestId,
            correlationId: context.correlationId,
          },
        });
      }

      try {
        const order = await context.services.storeService.getOrderById(Number(id));
        if (!order) {
          return null;
        }

        return {
          id: order.id?.toString(),
          petId: order.petId?.toString(),
          quantity: order.quantity || null,
          shipDate: order.shipDate || null,
          status: order.status || null,
          complete: order.complete || false,
        };
      } catch (error: any) {
        const statusCode = error.statusCode || (error as any).status;
        if (statusCode === 404 || statusCode === 500) {
          const errorMessage = error.message || error.apiMessage || '';
          const isNotFound =
            errorMessage.toLowerCase().includes('not found') ||
            errorMessage.toLowerCase().includes('invalid') ||
            errorMessage.toLowerCase().includes('does not exist');

          if (statusCode === 404 || (statusCode === 500 && isNotFound)) {
            return null;
          }
        }
        throw toGraphQLError(error, context, 'store');
      }
    },
  },
  Mutation: {
    placeOrder: async (_, { input }, context) => {
      if (!context.services?.storeService) {
        throw new GraphQLError('Store service not available', {
          extensions: {
            code: ErrorCode.SERVICE_UNAVAILABLE,
            requestId: context.requestId,
            correlationId: context.correlationId,
          },
        });
      }

      try {
        const order = await context.services.storeService.placeOrder({
          petId: Number(input.petId),
          quantity: input.quantity || undefined,
          shipDate: input.shipDate || undefined,
          status: input.status ? (input.status as any) : undefined,
        });

        return {
          id: order.id?.toString(),
          petId: order.petId?.toString(),
          quantity: order.quantity || null,
          shipDate: order.shipDate || null,
          status: order.status || null,
          complete: order.complete || false,
        };
      } catch (error: any) {
        throw toGraphQLError(error, context, 'store');
      }
    },
    deleteOrder: async (_, { id }, context) => {
      if (!context.services?.storeService) {
        throw new GraphQLError('Store service not available', {
          extensions: {
            code: ErrorCode.SERVICE_UNAVAILABLE,
            requestId: context.requestId,
            correlationId: context.correlationId,
          },
        });
      }

      try {
        await context.services.storeService.deleteOrder(Number(id));
        return true;
      } catch (error: any) {
        if (error.statusCode === 404) {
          return false;
        }
        throw toGraphQLError(error, context, 'store');
      }
    },
  },
};

