import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A stray ~/pnpm-lock.yaml makes Next infer the home dir as the workspace
  // root. Pin Turbopack to this project so tracing and env loading stay local.
  turbopack: {
    root: __dirname,
  },
};

export default nextConfig;
