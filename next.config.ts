import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// Le plugin lit la configuration des textes dans i18n/request.ts.
const withNextIntl = createNextIntlPlugin();

const nextConfig: NextConfig = {};

export default withNextIntl(nextConfig);
