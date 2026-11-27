import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const build = spawnSync(
  process.platform === "win32" ? "npm.cmd" : "npm",
  ["run", "mobile:build"],
  { cwd: root, stdio: "inherit" },
);
if (build.status !== 0) process.exit(build.status || 1);
const dest = path.join(root, "ios/RayFlow/Web");
await rm(dest, { recursive: true, force: true });
await cp(path.join(root, "dist/mobile"), dest, { recursive: true });
const icons = path.join(root, "ios/RayFlow/Assets.xcassets/AppIcon.appiconset");
await mkdir(icons, { recursive: true });
// Reuse the existing optical icon for iOS. Xcode requires a 1024px source.
await cp(
  path.join(root, "src-tauri/icons/icon.png"),
  path.join(icons, "AppIcon.png"),
);
if (process.platform === "darwin") {
  const cache = await mkdtemp(path.join(tmpdir(), "rayflow-icon-"));
  try {
    const icon = spawnSync(
      "xcrun",
      [
        "swift",
        "-module-cache-path",
        cache,
        path.join(root, "scripts/prepare_ios_icon.swift"),
        path.join(root, "src-tauri/icons/icon.png"),
        path.join(icons, "AppIcon.png"),
      ],
      { stdio: "inherit" },
    );
    if (icon.status !== 0)
      throw new Error("Unable to prepare opaque iOS app icon");
  } finally {
    await rm(cache, { recursive: true, force: true });
  }
}
await writeFile(
  path.join(icons, "Contents.json"),
  JSON.stringify(
    {
      images: [
        {
          filename: "AppIcon.png",
          idiom: "universal",
          platform: "ios",
          size: "1024x1024",
        },
      ],
      info: { author: "xcode", version: 1 },
    },
    null,
    2,
  ),
);
await writeFile(
  path.dirname(icons) + "/Contents.json",
  JSON.stringify({ info: { author: "xcode", version: 1 } }),
);
console.log(
  "iOS bundled resources prepared. Open ios/RayFlow.xcodeproj to build.",
);
