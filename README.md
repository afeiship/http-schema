# http-schema

> A parser for HTTP schema DSL, supporting RESTful APIs and path parsing.

[![version][version-image]][version-url]
[![license][license-image]][license-url]
[![download][download-image]][download-url]

## Installation

```shell
pnpm add @jswork/http-schema @jswork/universal-request-adapter-fetch
```

## Quick Start

```ts
// schema.ts
export default {
  baseURL: '/api',
  request: ['', 'json'],
  items: [
    { resources: ['badges'] },                 // auto CRUD
    {
      request: ['/v1', 'json'],                // group path prefix
      items: { profile: ['get', '/me'] }       // leaf: [method, path, config?]
    }
  ]
};

// api.ts
import httpSchema from '@jswork/http-schema';
import { FetchAdapter } from '@jswork/universal-request-adapter-fetch';
import schema from './schema';

const api = httpSchema(schema, {
  adapter: new FetchAdapter(),
  transformResponse: (res) => res.data
});

await api.badges_index();                  // GET /api/badges
await api.badges_show({ id: 1 });          // GET /api/badges/1
await api.profile();                       // GET /api/v1/me
```

## Docs

- [Basic Usage](./__sites__/basic-usage.mdx): DSL definition & creating an API instance
- [RESTful Resources](./__sites__/restful-resources.mdx): auto CRUD from `resources`
- [Typed API](./__sites__/typed-api.mdx): multi-business-line routing via `type` + `resolveType`
- [Path Params](./__sites__/path-params.mdx): `{id}` / `:param` placeholders
- [Prefix & Suffix](./__sites__/prefix-suffix.mdx): function name prefix/suffix
- [Interceptors](./__sites__/interceptors.mdx): request/response hooks & `transformResponse`
- [Schema Config](./__sites__/schema-config.mdx): full options reference
- [DSL Rules](./__sites__/dsl-rules.mdx): complete DSL rule reference
- [API](./__sites__/api.mdx): exported symbols and types

## Development

```shell
pnpm install
pnpm typecheck
pnpm test      # bun test
pnpm build     # rslib -> dist/index.esm.js, dist/index.cjs.js, dist/index.d.ts
pnpm docs:dev
```

## CommonJS

`require('@jswork/http-schema')` returns the module namespace; the parser is `require('@jswork/http-schema').default`.

## License

Code released under the MIT license in [LICENSE.txt](./LICENSE.txt).

[version-image]: https://img.shields.io/npm/v/@jswork/http-schema
[version-url]: https://npmjs.org/package/@jswork/http-schema
[license-image]: https://img.shields.io/npm/l/@jswork/http-schema
[license-url]: https://github.com/afeiship/http-schema/blob/main/LICENSE.txt
[download-image]: https://img.shields.io/npm/dm/@jswork/http-schema
[download-url]: https://www.npmjs.com/package/@jswork/http-schema