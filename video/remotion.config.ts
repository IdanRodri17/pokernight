import path from "node:path";

import { Config } from "@remotion/cli/config";
import { enableTailwind } from "@remotion/tailwind-v4";

const WEB = path.resolve(process.cwd(), "../web");
const MODULES = path.resolve(process.cwd(), "node_modules");

// The app's stylesheet imports Tailwind. This lets it be found here, so that the video
// renders without `npm install` in web/.
process.env.NODE_PATH = MODULES;

Config.setVideoImageFormat("jpeg");
Config.setJpegQuality(95);
Config.setConcurrency(4);
Config.setChromiumOpenGlRenderer("angle");

// The scenes are built from the app's own components, so the video looks like the app.
Config.overrideWebpackConfig((current) => {
  const config = enableTailwind(current);
  return {
    ...config,
    resolve: {
      ...config.resolve,
      modules: [MODULES, "node_modules"],
      alias: {
        ...config.resolve?.alias,
        "next/link": path.resolve(process.cwd(), "src/stubs/link.tsx"),
        "@": WEB,
      },
    },
  };
});
