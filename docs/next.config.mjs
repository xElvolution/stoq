import { createMDX } from 'fumadocs-mdx/next';

/** @type {import('next').NextConfig} */
const config = {
  reactStrictMode: true,
  images: { formats: ['image/avif', 'image/webp'] },
};

export default createMDX()(config);
