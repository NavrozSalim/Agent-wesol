import { mkdtemp, mkdir, writeFile, symlink, rm, realpath } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { createAcpxPackageJsonResolver } from "./installation-integrity.js";
import { resolveInstalledProviderAuthority } from "./installed-provider-authority.js";

const roots: string[] = [];
afterEach(async () => { await Promise.all(roots.splice(0).map(root => rm(root, { recursive: true, force: true }))); });
async function fixture(name = "@paperclipai/server") {
  const root = await realpath(await mkdtemp(join(tmpdir(), "installed-acpx-authority-")));
  roots.push(root);
  const directory = join(root, "dist/vendor/paperclip-runner/drivers/acpx");
  await mkdir(directory, { recursive: true });
  const module = join(directory, "installation-integrity.js");
  await writeFile(module, "export {};\n");
  const manifest = join(root, "package.json");
  await writeFile(manifest, JSON.stringify({ name }));
  return { root, module, manifest };
}

describe("installed provider authority", () => {
  it("derives the owning server only from the normal installed verifier layout", async () => {
    const f = await fixture();
    expect(resolveInstalledProviderAuthority(pathToFileURL(f.module).href)).toEqual({ root: f.root, manifest: f.manifest });
    expect(resolveInstalledProviderAuthority(pathToFileURL(join(f.root, "src/drivers/acpx/installation-integrity.ts")).href)).toBeUndefined();
    expect(resolveInstalledProviderAuthority(pathToFileURL(join(f.root, "dist/drivers/acpx/installation-integrity.js")).href)).toBeUndefined();
  });

  it("rejects a substituted package owner", async () => {
    const f = await fixture("unrelated-package");
    expect(() => resolveInstalledProviderAuthority(pathToFileURL(f.module).href)).toThrow("owning server package");
  });

  it("rejects a symlinked manifest before adopting its declarations", async () => {
    const f = await fixture();
    const other = join(f.root, "other.json");
    await writeFile(other, JSON.stringify({ name: "@paperclipai/server" }));
    await rm(f.manifest);
    await symlink(other, f.manifest);
    expect(() => resolveInstalledProviderAuthority(pathToFileURL(f.module).href)).toThrow();
  });

  it("rejects a redirected verifier directory", async () => {
    const f = await fixture();
    const old = join(f.root, "dist/vendor/paperclip-runner/drivers/acpx");
    const other = join(f.root, "other");
    await mkdir(other);
    await writeFile(join(other, "installation-integrity.js"), "export {};\n");
    await rm(old, { recursive: true });
    await symlink(other, old);
    expect(() => resolveInstalledProviderAuthority(pathToFileURL(f.module).href)).toThrow("package layout");
  });

  it("admits a pnpm workspace store that the server package links into", async () => {
    const workspace = await realpath(await mkdtemp(join(tmpdir(), "installed-acpx-workspace-")));
    roots.push(workspace);
    const server = join(workspace, "server");
    const module = join(server, "dist/vendor/paperclip-runner/drivers/acpx/installation-integrity.js");
    const storePackage = join(workspace, "node_modules/.pnpm/claude-agent-acp/node_modules/@agentclientprotocol/claude-agent-acp");
    await mkdir(join(server, "dist/vendor/paperclip-runner/drivers/acpx"), { recursive: true });
    await mkdir(storePackage, { recursive: true });
    await mkdir(join(server, "node_modules/@agentclientprotocol"), { recursive: true });
    await Promise.all([
      writeFile(module, "export {};\n"),
      writeFile(join(server, "package.json"), JSON.stringify({ name: "@paperclipai/server" })),
      writeFile(join(workspace, "package.json"), JSON.stringify({ name: "paperclip", private: true })),
      writeFile(join(workspace, "pnpm-workspace.yaml"), "packages:\n  - server\n"),
      writeFile(join(storePackage, "package.json"), JSON.stringify({ name: "@agentclientprotocol/claude-agent-acp", version: "0.73.0", bin: "server.js" })),
    ]);
    await symlink(storePackage, join(server, "node_modules/@agentclientprotocol/claude-agent-acp"), process.platform === "win32" ? "junction" : "dir");
    const authority = resolveInstalledProviderAuthority(pathToFileURL(module).href);
    expect(authority).toEqual({ root: workspace, manifest: join(server, "package.json") });
    expect(createAcpxPackageJsonResolver(authority!.root, authority!.manifest)("@agentclientprotocol/claude-agent-acp"))
      .toBe(await realpath(join(storePackage, "package.json")));
    expect(() => createAcpxPackageJsonResolver(server)("@agentclientprotocol/claude-agent-acp"))
      .toThrow("outside the selected provider root");
  });

  it("keeps a self-rooted server install closed", async () => {
    const workspace = await realpath(await mkdtemp(join(tmpdir(), "installed-acpx-self-root-")));
    roots.push(workspace);
    const server = join(workspace, "server");
    const module = join(server, "dist/vendor/paperclip-runner/drivers/acpx/installation-integrity.js");
    await mkdir(join(server, "dist/vendor/paperclip-runner/drivers/acpx"), { recursive: true });
    await mkdir(join(server, "node_modules/.pnpm"), { recursive: true });
    await mkdir(join(workspace, "node_modules/.pnpm"), { recursive: true });
    await Promise.all([
      writeFile(module, "export {};\n"),
      writeFile(join(server, "package.json"), JSON.stringify({ name: "@paperclipai/server" })),
      writeFile(join(workspace, "package.json"), JSON.stringify({ name: "paperclip", private: true })),
      writeFile(join(workspace, "pnpm-workspace.yaml"), "packages:\n  - server\n"),
    ]);
    expect(resolveInstalledProviderAuthority(pathToFileURL(module).href)).toEqual({
      root: server, manifest: join(server, "package.json"),
    });
    await writeFile(join(workspace, "package.json"), JSON.stringify({ name: "other-workspace", private: true }));
    await rm(join(server, "node_modules"), { recursive: true, force: true });
    expect(resolveInstalledProviderAuthority(pathToFileURL(module).href)).toEqual({
      root: server, manifest: join(server, "package.json"),
    });
  });

  it.each(["", " ".repeat(256 * 1024 + 1)])("rejects unbounded or empty owner metadata", async contents => {
    const f = await fixture();
    await writeFile(f.manifest, contents);
    expect(() => resolveInstalledProviderAuthority(pathToFileURL(f.module).href)).toThrow("bounded regular file");
  });
});
