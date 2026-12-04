import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

function buildContentSecurityPolicy(isDevelopmentServer: boolean): string {
  const supabaseOrigin = (() => {
    try {
      const raw = process.env.NEXT_PUBLIC_SUPABASE_URL;
      return raw ? new URL(raw).origin : null;
    } catch {
      return null;
    }
  })();

  const supabaseWsOrigin = supabaseOrigin
    ? supabaseOrigin.replace(/^http/, "ws")
    : null;

  const razorpayTestEnabled =
    process.env.RAZORPAY_BILLING_MODE?.trim().toLowerCase() === "test";

  const connectSources = [
    "'self'",
    "https://*.supabase.co",
    "wss://*.supabase.co",
    ...(supabaseOrigin ? [supabaseOrigin] : []),
    ...(supabaseWsOrigin ? [supabaseWsOrigin] : []),
    ...(razorpayTestEnabled ? ["https://api.razorpay.com", "https://lumberjack.razorpay.com"] : []),
  ];

  const mediaSources = [
    "'self'",
    "blob:",
    "https://*.supabase.co",
    ...(supabaseOrigin ? [supabaseOrigin] : []),
  ];

  const imgSources = [
    "'self'",
    "data:",
    "blob:",
    "https://*.supabase.co",
    ...(supabaseOrigin ? [supabaseOrigin] : []),
  ];

  // Next.js development runtime requires 'unsafe-eval' for source-mapped client chunks;
  // production builds and servers keep 'unsafe-eval' strictly disabled.
  const scriptParts = [
    "'self'",
    "'unsafe-inline'",
    ...(isDevelopmentServer ? ["'unsafe-eval'"] : []),
    ...(razorpayTestEnabled ? ["https://checkout.razorpay.com"] : []),
  ];
  const scriptSrc = `script-src ${scriptParts.join(" ")}`;

  return [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    ...(razorpayTestEnabled ? ["frame-src https://api.razorpay.com https://checkout.razorpay.com"] : []),
    scriptSrc,
    "style-src 'self' 'unsafe-inline'",
    `img-src ${imgSources.join(" ")}`,
    "font-src 'self' data:",
    `media-src ${mediaSources.join(" ")}`,
    `connect-src ${connectSources.join(" ")}`,
    "worker-src 'self' blob:",
  ].join("; ");
}

function buildSecurityHeaders(isDevelopmentServer: boolean) {
  return [
    {
      key: "Content-Security-Policy",
      value: buildContentSecurityPolicy(isDevelopmentServer),
    },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    ...(!isDevelopmentServer && process.env.NODE_ENV === "production"
      ? [
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains",
          },
        ]
      : []),
  ];
}

const noStoreHeaders = [
  {
    key: "Cache-Control",
    value: "no-store, no-cache, must-revalidate, private",
  },
  { key: "Pragma", value: "no-cache" },
];

export default function nextConfig(phase: string): NextConfig {
  const isDevelopmentServer = phase === PHASE_DEVELOPMENT_SERVER;
  return {
    reactStrictMode: true,
    poweredByHeader: false,
    serverExternalPackages: ["@google/genai"],
    webpack(config) {
      if (config.output) {
        config.output.hashFunction = "sha256";
      }
      return config;
    },
    async headers() {
      return [
        {
          source: "/:path*",
          headers: buildSecurityHeaders(isDevelopmentServer),
        },
        {
          source: "/api/:path*",
          headers: noStoreHeaders,
        },
        {
          source: "/admin/:path*",
          headers: noStoreHeaders,
        },
        {
          source: "/projects/:path*",
          headers: noStoreHeaders,
        },
        {
          source: "/:policy(privacy|terms|copyright)",
          headers: noStoreHeaders,
        },
        {
          source: "/upload/:path*",
          headers: noStoreHeaders,
        },
        {
          source: "/billing/:path*",
          headers: noStoreHeaders,
        },
      ];
    },
  };
}
