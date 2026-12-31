const securityHeaders = [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig = {
    poweredByHeader: false,
    // On serverless hosts the Quizzes page can only see optional subject pictures if they are bundled with it.
    outputFileTracingIncludes: { "/subjects": ["./public/images/subjects/**/*"] },
    async headers() {
        return [
            { source: "/:path*", headers: securityHeaders },
            // Photos change rarely. A week of caching keeps phones fast. Rename a file to publish a new version sooner.
            { source: "/images/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }] },
        ];
    },
};

export default nextConfig;
