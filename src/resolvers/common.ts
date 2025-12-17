import type { Resolvers } from '../generated/graphql';

export const commonResolvers: Resolvers = {
  Query: {
    health: () => ({
      status: 'ok',
      timestamp: new Date().toISOString(),
    }),
  },
};

