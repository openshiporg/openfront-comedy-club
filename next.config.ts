import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactCompiler: true,
  serverExternalPackages: ['graphql'],
  // Addresses guests guess or old links point at go to the page that answers them.
  async redirects() {
    return [
      { source: '/favicon.ico', destination: '/favicon.svg', permanent: false },
      { source: '/shows', destination: '/#shows', permanent: false },
      ...['/terms', '/privacy', '/refunds', '/refund-policy', '/faq'].map((source) => ({ source, destination: '/policies', permanent: false })),
      ...['/about', '/contact'].map((source) => ({ source, destination: '/policies#contact', permanent: false })),
      ...['/account/signin', '/account/login', '/login', '/signin'].map((source) => ({ source, destination: '/account', permanent: false })),
      { source: '/signup', destination: '/account/signup', permanent: false },
    ];
  },
  // Workaround since we diverged from Keystone reltionship and document views
  // typescript: {
  //   ignoreBuildErrors: true,
  // },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: process.env.S3_ENDPOINT ? process.env.S3_ENDPOINT.replace(/^https?:\/\//, '').replace(/:\d+$/, '') : '/',
        port: '',
        pathname: '/**',
      },
    ],
  },
};

export default nextConfig;