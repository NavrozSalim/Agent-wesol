import { closeSync, constants, existsSync, fstatSync, lstatSync, openSync, readFileSync, realpathSync } from "node:fs";
import { basename, dirname, isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export function resolveInstalledProviderAuthority(moduleUrl: string): { root: string; manifest: string } | undefined {
  const url = new URL(moduleUrl);
  if (url.protocol !== "file:") return undefined;
  const modulePath = fileURLToPath(url);
  const suffix = "/dist/vendor/paperclip-runner/drivers/acpx/installation-integrity.js";
  if (!modulePath.replaceAll("\\", "/").endsWith(suffix)) return undefined;
  const root = modulePath.slice(0, -suffix.length);
  if (!isAbsolute(root) || resolve(root) !== root || realpathSync(root) !== root) {
    throw new Error("Installed ACPX server authority must be a canonical package directory");
  }
  for (const relative of ["", "dist", "dist/vendor", "dist/vendor/paperclip-runner", "dist/vendor/paperclip-runner/drivers", "dist/vendor/paperclip-runner/drivers/acpx"]) {
    const path = join(root, relative);
    const metadata = lstatSync(path);
    if (!metadata.isDirectory() || metadata.isSymbolicLink() || realpathSync(path) !== path) {
      throw new Error("Installed ACPX server authority escapes its package layout");
    }
  }
  const moduleMetadata = lstatSync(modulePath);
  if (!moduleMetadata.isFile() || moduleMetadata.isSymbolicLink() || realpathSync(modulePath) !== modulePath) {
    throw new Error("Installed ACPX verifier must remain in its package layout");
  }
  const manifest = join(root, "package.json");
  const fd = openSync(manifest, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    const before = fstatSync(fd, { bigint: true });
    if (!before.isFile() || before.size < 1n || before.size > 256n * 1024n) {
      throw new Error("Installed ACPX server manifest must be a bounded regular file");
    }
    const bytes = readFileSync(fd);
    const after = fstatSync(fd, { bigint: true });
    const named = lstatSync(manifest, { bigint: true });
    if (before.dev !== after.dev || before.ino !== after.ino || before.size !== after.size
      || before.mtimeNs !== after.mtimeNs || before.ctimeNs !== after.ctimeNs
      || named.dev !== before.dev || named.ino !== before.ino || named.isSymbolicLink()
      || bytes.length !== Number(before.size) || realpathSync(manifest) !== manifest) {
      throw new Error("Installed ACPX server manifest changed during admission");
    }
    const value = JSON.parse(bytes.toString("utf8"));
    if (!value || typeof value !== "object" || Array.isArray(value)
      || !Object.hasOwn(value, "name") || value.name !== "@paperclipai/server") {
      throw new Error("Installed ACPX verifier requires the owning server package");
    }
  } finally {
    closeSync(fd);
  }
  // A pnpm workspace keeps provider packages in the workspace store. The
  // server directory's node_modules entries are links into that store, so
  // treating the server directory as the closed root rejects the install.
  // Published and self-rooted installs keep their own store and stay closed.
  return { root: workspaceProviderRoot(root) ?? root, manifest };
}

function workspaceProviderRoot(serverRoot: string): string | undefined {
  if (basename(serverRoot) !== "server") return undefined;
  const workspaceRoot = dirname(serverRoot);
  const workspaceNodeModules = join(workspaceRoot, "node_modules");
  if (existsSync(join(serverRoot, "node_modules", ".pnpm"))
    || !existsSync(join(workspaceNodeModules, ".pnpm"))
    || !existsSync(join(workspaceRoot, "pnpm-workspace.yaml"))
    || !existsSync(join(workspaceRoot, "package.json"))) return undefined;
  if (realpathSync(workspaceRoot) !== workspaceRoot) return undefined;
  const nodeModules = lstatSync(workspaceNodeModules);
  if (!nodeModules.isDirectory() || nodeModules.isSymbolicLink() || realpathSync(workspaceNodeModules) !== workspaceNodeModules) return undefined;
  let fd: number | undefined;
  try {
    fd = openSync(join(workspaceRoot, "package.json"), constants.O_RDONLY | constants.O_NOFOLLOW);
    const bytes = readFileSync(fd);
    if (bytes.length < 1 || bytes.length > 256 * 1024) return undefined;
    const value: unknown = JSON.parse(bytes.toString("utf8"));
    if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
    const workspace = value as Record<string, unknown>;
    return workspace.name === "paperclip" && workspace.private === true ? workspaceRoot : undefined;
  } catch {
    return undefined;
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
}
