import * as path from 'node:path';
import { defineConfig } from '@rspress/core';

const PKG_NAME = '@jswork/http-schema';
const BASE = process.env.DOC_BASE || '/';
const DOC_ROOT = __dirname;

export default defineConfig({
  root: DOC_ROOT,
  title: 'http-schema',
  description: 'A parser for HTTP schema DSL, supporting RESTful APIs and path parsing.',
  lang: 'zh',
  base: BASE,
  route: {
    exclude: ['rspress.config.ts'],
  },
  head: [
    ['link', { rel: 'manifest', href: `${BASE}manifest.webmanifest` }],
    ['link', { rel: 'icon', type: 'image/png', href: `${BASE}icon-192.png` }],
    ['link', { rel: 'apple-touch-icon', href: `${BASE}icon-192.png` }],
    ['meta', { name: 'theme-color', content: '#0b1020' }],
    ['meta', { name: 'mobile-web-app-capable', content: 'yes' }],
    ['meta', { name: 'apple-mobile-web-app-capable', content: 'yes' }],
    ['meta', { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' }],
    ['meta', { name: 'apple-mobile-web-app-title', content: 'http-schema' }],
  ],
  globalUIComponents: [path.join(DOC_ROOT, '_pwa-update.tsx')],
  builderConfig: {
    source: {
      define: {
        __DOC_BASE__: JSON.stringify(BASE),
      },
    },
    resolve: {
      alias: {
        [PKG_NAME]: path.join(DOC_ROOT, '..', 'src'),
      },
    },
  },
  themeConfig: {
    socialLinks: [
      {
        icon: 'github',
        mode: 'link',
        content: 'https://github.com/afeiship/http-schema',
      },
    ],
  },
});
