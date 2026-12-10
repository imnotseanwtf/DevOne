import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Sign-in arguments and OAuth callback queries can contain credentials.
  logging: {
    serverFunctions: false,
    incomingRequests: {
      ignore: [
        /\/api\/ai\/oauth\/[^/]+\/callback/,
        /^\/callback(?:\?|$)/,
        /^\/api\/auth\//,
        /^\/login\/desktop(?:\?|$)/
      ]
    }
  },
  output: process.env.BUILD_STANDALONE === 'true' ? 'standalone' : undefined,
  // ssh2 loads optional native crypto bindings at runtime; bundling breaks them.
  serverExternalPackages: ['ssh2', 'mongodb', 'ioredis'],
  // Native OpenCode runs in the Node functions; Next's JS tracing cannot discover its executable.
  outputFileTracingIncludes: {
    '/api/ai/v1/*': ['./node_modules/opencode-linux-x64-baseline/bin/opencode'],
    '/api/ai/connections/*/test': ['./node_modules/opencode-linux-x64-baseline/bin/opencode'],
    '/api/projects/*/docs/*': ['./node_modules/opencode-linux-x64-baseline/bin/opencode']
  },
  experimental: {
    // Drawings save their whole Excalidraw scene (pasted images included) through a
    // server action; 1 MB is the default. Vercel caps request bodies at 4.5 MB.
    serverActions: { bodySizeLimit: '5mb' }
  },
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production'
  },
  // The agents page (Paseo, on its own origin) loads DevOne's fonts to match its look
  // (src/features/agents/appearance.ts). They are public files.
  async headers() {
    return [
      {
        source: '/_next/static/media/:path*',
        headers: [{ key: 'Access-Control-Allow-Origin', value: '*' }]
      }
    ];
  }
};

export default nextConfig;
