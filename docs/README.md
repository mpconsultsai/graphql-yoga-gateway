# Documentation Index

Welcome to the GraphQL Yoga Gateway documentation. This directory contains comprehensive guides for understanding, using, and maintaining the gateway.

## 📚 Documentation

### [Architecture Guide](./ARCHITECTURE.md)
**Complete end-to-end architecture documentation**

- Full process flow from OpenAPI specs to GraphQL clients
- Step-by-step workflows for adding new microservices
- Managing deprecations and breaking changes
- Versioning strategies
- Code generation pipeline
- Best practices and troubleshooting

**Start here** if you want to understand how the entire system works.

### [Architecture Diagrams](./ARCHITECTURE_DIAGRAM.md)
**Visual representations of the architecture**

- End-to-end flow diagrams
- Service integration sequences
- Change management workflows
- Error handling flows
- File structure overview

**Use this** for visual understanding and presentations.

### [Quick Reference](./QUICK_REFERENCE.md)
**Fast lookup for common tasks**

- Code generation commands
- Adding new microservice checklist
- Common patterns and code snippets
- File structure reference
- Environment variables
- Testing examples

**Use this** as a cheat sheet for daily development.

### [Tracing Architecture](./TRACING_ARCHITECTURE.md)
**Distributed tracing implementation**

- Request ID and correlation ID flow
- Header propagation
- Error tracking
- Logging strategy

**Use this** to understand how distributed tracing works.

## 🚀 Getting Started

1. **New to the project?** → Start with [Architecture Guide](./ARCHITECTURE.md)
2. **Adding a microservice?** → See [Quick Reference](./QUICK_REFERENCE.md) → "Adding a New Microservice"
3. **Need a visual?** → Check [Architecture Diagrams](./ARCHITECTURE_DIAGRAM.md)
4. **Understanding tracing?** → Read [Tracing Architecture](./TRACING_ARCHITECTURE.md)

## 📋 Common Workflows

### Adding a New Microservice
1. Get OpenAPI spec from microservice
2. Generate TypeScript client: `npm run openapi:generate:new-service`
3. Create service wrapper: `src/services/new-service.ts`
4. Register in `services/index.ts`
5. Update `GraphQLContext` type
6. Design GraphQL schema: `src/schema/new-service.graphql`
7. Implement resolvers: `src/resolvers/new-service.ts`
8. Merge resolvers in `resolvers/index.ts`
9. Test and deploy

See [Quick Reference](./QUICK_REFERENCE.md) for detailed steps.

### Handling Changes
- **Non-breaking changes**: Regenerate client, update schema if needed
- **Breaking changes**: Use versioning strategy or coordinate deployment
- **Deprecations**: Mark with `@deprecated` directive, monitor usage, remove after timeline

See [Architecture Guide](./ARCHITECTURE.md) → "Managing Deprecations and Changes" for details.

### Code Generation
```bash
# Generate OpenAPI clients
npm run openapi:generate:petstore

# Generate GraphQL types
npm run codegen

# Watch mode
npm run codegen:watch
```

## 🔗 Related Resources

- [GraphQL Yoga Documentation](https://the-guild.dev/graphql/yoga-server)
- [Hey API Documentation](https://heyapi.dev/openapi-ts/get-started)
- [GraphQL Code Generator](https://the-guild.dev/graphql/codegen)

## 📝 Contributing

When updating documentation:
1. Keep diagrams up to date with code changes
2. Update quick reference when adding new patterns
3. Document breaking changes in architecture guide
4. Add examples for new features

## 🆘 Need Help?

- Check [Quick Reference](./QUICK_REFERENCE.md) for common issues
- Review [Architecture Guide](./ARCHITECTURE.md) troubleshooting section
- Check code comments in service files
- Review test files for usage examples

