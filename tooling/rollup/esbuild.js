const esbuild = require("rollup-plugin-esbuild").default;

// Transpiles TypeScript without type-checking. Each package's test:typescript task type-checks.
module.exports = function esbuildPlugin(options = {}) {
    // es2015 matches the target in @whereby.com/tsconfig. import.meta isn't ES2015, but TypeScript left it as it was and
    // camera-effects and audio-denoiser use import.meta.url to find their assets. esbuild would replace it with {}.
    const plugin = esbuild({ target: "es2015", supported: { "import-meta": true }, ...options });
    const resolveId = plugin.resolveId;
    return {
        ...plugin,
        // rollup-plugin-esbuild resolves every relative import, also inside node_modules. It runs before
        // @rollup/plugin-node-resolve (order: "post"), so it skips package.json "browser" mappings and pulled axios's
        // Node http adapter into browser-sdk's CDN build. Leave dependencies to node-resolve.
        resolveId(id, importer, ...rest) {
            if (importer && importer.includes("node_modules")) return null;
            return resolveId.call(this, id, importer, ...rest);
        },
    };
};
