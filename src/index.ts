import { createGraphQLServer } from './server';

const { server, port } = createGraphQLServer({
  port: Number(process.env.PORT) || 4000,
});

server.listen(port, () => {
  console.info(`Server is running on http://localhost:${port}/graphql`);
});

// Export types and server for use in other modules
export { createGraphQLServer } from './server';
export * from './types';
export { schema } from './schema';

