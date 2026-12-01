const FAVICON_BLOCK_START = "<!-- PAPERCLIP_FAVICON_START -->";
const FAVICON_BLOCK_END = "<!-- PAPERCLIP_FAVICON_END -->";
const RUNTIME_BRANDING_BLOCK_START = "<!-- PAPERCLIP_RUNTIME_BRANDING_START -->";
const RUNTIME_BRANDING_BLOCK_END = "<!-- PAPERCLIP_RUNTIME_BRANDING_END -->";

const DEFAULT_FAVICON_LINKS = [
  '<link rel="icon" href="/favicon.ico" sizes="48x48" />',
  '<link rel="icon" href="/favicon.svg" type="image/svg+xml" />',
  '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />',
  '<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />',
].join("\n");

export type WorktreeUiBranding = {
  enabled: boolean;
  name: string | null;
  color: string | null;
  textColor: string | null;
  faviconHref: string | null;
  /**
   * Runtime instance id for this worktree preview. Surfaced to the client so
   * the experimental "Run tasks in this worktree" card can fail closed when a
   * copied settings row was armed in a different instance. Null outside a
   * worktree or when the runtime id is unset.
   */
  instanceId: string | null;
};

function isTruthyEnvValue(value: string | undefined): boolean {
  if (!value) return false;
  const normalized = value.trim().toLowerCase();
  return normalized === "1" || normalized === "true" || normalized === "yes" || normalized === "on";
}

function nonEmpty(value: string | undefined): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  return normalized.length > 0 ? normalized : null;
}

function normalizeHexColor(value: string | undefined): string | null {
  const raw = nonEmpty(value);
  if (!raw) return null;
  const hex = raw.startsWith("#") ? raw.slice(1) : raw;
  if (/^[0-9a-fA-F]{3}$/.test(hex)) {
    return `#${hex.split("").map((char) => `${char}${char}`).join("").toLowerCase()}`;
  }
  if (/^[0-9a-fA-F]{6}$/.test(hex)) {
    return `#${hex.toLowerCase()}`;
  }
  return null;
}

function hslComponentToHex(n: number): string {
  return Math.round(Math.max(0, Math.min(255, n)))
    .toString(16)
    .padStart(2, "0");
}

function hslToHex(hue: number, saturation: number, lightness: number): string {
  const s = Math.max(0, Math.min(100, saturation)) / 100;
  const l = Math.max(0, Math.min(100, lightness)) / 100;
  const c = (1 - Math.abs((2 * l) - 1)) * s;
  const h = ((hue % 360) + 360) % 360;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - (c / 2);

  let r = 0;
  let g = 0;
  let b = 0;

  if (h < 60) {
    r = c;
    g = x;
  } else if (h < 120) {
    r = x;
    g = c;
  } else if (h < 180) {
    g = c;
    b = x;
  } else if (h < 240) {
    g = x;
    b = c;
  } else if (h < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }

  return `#${hslComponentToHex((r + m) * 255)}${hslComponentToHex((g + m) * 255)}${hslComponentToHex((b + m) * 255)}`;
}

function deriveColorFromSeed(seed: string): string {
  let hash = 0;
  for (const char of seed) {
    hash = ((hash * 33) + char.charCodeAt(0)) >>> 0;
  }
  return hslToHex(hash % 360, 68, 56);
}

function hexToRgb(color: string): { r: number; g: number; b: number } {
  const normalized = normalizeHexColor(color) ?? "#000000";
  return {
    r: Number.parseInt(normalized.slice(1, 3), 16),
    g: Number.parseInt(normalized.slice(3, 5), 16),
    b: Number.parseInt(normalized.slice(5, 7), 16),
  };
}

function relativeLuminanceChannel(value: number): number {
  const normalized = value / 255;
  return normalized <= 0.03928 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(color: string): number {
  const { r, g, b } = hexToRgb(color);
  return (
    (0.2126 * relativeLuminanceChannel(r)) +
    (0.7152 * relativeLuminanceChannel(g)) +
    (0.0722 * relativeLuminanceChannel(b))
  );
}

function pickReadableTextColor(background: string): string {
  const backgroundLuminance = relativeLuminance(background);
  const whiteContrast = 1.05 / (backgroundLuminance + 0.05);
  const blackContrast = (backgroundLuminance + 0.05) / 0.05;
  return whiteContrast >= blackContrast ? "#f8fafc" : "#111827";
}

function escapeHtmlAttribute(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function createFaviconDataUrl(background: string, foreground: string): string {
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none">',
    `<rect width="24" height="24" rx="6" fill="${background}"/>`,
    `<g transform="translate(7.84 4) scale(0.128)"><path fill="${foreground}" d="M31 0h3v1h-3ZM31 1h3v1h-3ZM31 2h3v1h-3ZM31 3h3v1h-3ZM31 4h3v1h-3ZM31 5h3v1h-3ZM31 6h3v1h-3ZM31 7h3v1h-3ZM31 8h3v1h-3ZM31 9h3v1h-3ZM47 9h3v1h-3ZM31 10h3v1h-3ZM47 10h3v1h-3ZM31 11h3v1h-3ZM47 11h3v1h-3ZM31 12h3v1h-3ZM47 12h3v1h-3ZM31 13h3v1h-3ZM47 13h3v1h-3ZM15 14h3v1h-3ZM31 14h3v1h-3ZM47 14h3v1h-3ZM15 15h3v1h-3ZM31 15h3v1h-3ZM47 15h3v1h-3ZM15 16h3v1h-3ZM31 16h3v1h-3ZM47 16h3v1h-3ZM15 17h3v1h-3ZM31 17h3v1h-3ZM47 17h3v1h-3ZM15 18h3v1h-3ZM31 18h3v1h-3ZM47 18h3v1h-3ZM15 19h3v1h-3ZM31 19h3v1h-3ZM47 19h3v1h-3ZM15 20h3v1h-3ZM31 20h3v1h-3ZM47 20h3v1h-3ZM15 21h3v1h-3ZM31 21h3v1h-3ZM47 21h3v1h-3ZM15 22h3v1h-3ZM31 22h3v1h-3ZM47 22h3v1h-3ZM15 23h3v1h-3ZM31 23h3v1h-3ZM47 23h3v1h-3ZM15 24h3v1h-3ZM31 24h3v1h-3ZM47 24h3v1h-3ZM15 25h3v1h-3ZM31 25h3v1h-3ZM47 25h3v1h-3ZM15 26h3v1h-3ZM31 26h3v1h-3ZM47 26h3v1h-3ZM15 27h3v1h-3ZM31 27h3v1h-3ZM47 27h3v1h-3ZM15 28h3v1h-3ZM31 28h3v1h-3ZM47 28h3v1h-3ZM15 29h3v1h-3ZM31 29h3v1h-3ZM47 29h3v1h-3ZM15 30h3v1h-3ZM31 30h3v1h-3ZM47 30h3v1h-3ZM15 31h3v1h-3ZM31 31h3v1h-3ZM47 31h3v1h-3ZM15 32h3v1h-3ZM31 32h3v1h-3ZM47 32h3v1h-3ZM15 33h3v1h-3ZM31 33h3v1h-3ZM47 33h3v1h-3ZM15 34h3v1h-3ZM31 34h3v1h-3ZM47 34h3v1h-3ZM15 35h3v1h-3ZM31 35h3v1h-3ZM47 35h3v1h-3ZM62 35h3v1h-3ZM15 36h3v1h-3ZM31 36h3v1h-3ZM47 36h3v1h-3ZM62 36h3v1h-3ZM15 37h3v1h-3ZM31 37h3v1h-3ZM47 37h3v1h-3ZM62 37h3v1h-3ZM15 38h3v1h-3ZM31 38h3v1h-3ZM47 38h3v1h-3ZM62 38h3v1h-3ZM15 39h3v1h-3ZM31 39h3v1h-3ZM47 39h3v1h-3ZM62 39h3v1h-3ZM15 40h3v1h-3ZM31 40h3v1h-3ZM47 40h3v1h-3ZM62 40h3v1h-3ZM15 41h3v1h-3ZM31 41h3v1h-3ZM47 41h3v1h-3ZM62 41h3v1h-3ZM15 42h3v1h-3ZM31 42h3v1h-3ZM47 42h3v1h-3ZM62 42h3v1h-3ZM15 43h3v1h-3ZM31 43h3v1h-3ZM47 43h3v1h-3ZM62 43h3v1h-3ZM15 44h3v1h-3ZM31 44h3v1h-3ZM47 44h3v1h-3ZM62 44h3v1h-3ZM15 45h3v1h-3ZM31 45h3v1h-3ZM47 45h3v1h-3ZM62 45h3v1h-3ZM15 46h3v1h-3ZM31 46h3v1h-3ZM47 46h3v1h-3ZM62 46h3v1h-3ZM15 47h3v1h-3ZM31 47h3v1h-3ZM47 47h3v1h-3ZM62 47h3v1h-3ZM15 48h3v1h-3ZM31 48h3v1h-3ZM47 48h3v1h-3ZM62 48h3v1h-3ZM15 49h3v1h-3ZM31 49h3v1h-3ZM47 49h3v1h-3ZM62 49h3v1h-3ZM15 50h3v1h-3ZM31 50h3v1h-3ZM47 50h3v1h-3ZM62 50h3v1h-3ZM15 51h3v1h-3ZM31 51h3v1h-3ZM47 51h3v1h-3ZM62 51h3v1h-3ZM15 52h3v1h-3ZM31 52h3v1h-3ZM47 52h3v1h-3ZM62 52h3v1h-3ZM15 53h3v1h-3ZM31 53h3v1h-3ZM47 53h3v1h-3ZM62 53h3v1h-3ZM15 54h3v1h-3ZM31 54h3v1h-3ZM47 54h3v1h-3ZM62 54h3v1h-3ZM15 55h3v1h-3ZM31 55h3v1h-3ZM47 55h3v1h-3ZM62 55h3v1h-3ZM15 56h3v1h-3ZM31 56h3v1h-3ZM47 56h3v1h-3ZM62 56h3v1h-3ZM15 57h3v1h-3ZM31 57h3v1h-3ZM47 57h3v1h-3ZM62 57h3v1h-3ZM15 58h3v1h-3ZM31 58h3v1h-3ZM47 58h3v1h-3ZM62 58h3v1h-3ZM15 59h3v1h-3ZM31 59h3v1h-3ZM47 59h3v1h-3ZM62 59h3v1h-3ZM0 60h3v1h-3ZM15 60h3v1h-3ZM31 60h3v1h-3ZM47 60h3v1h-3ZM62 60h3v1h-3ZM0 61h3v1h-3ZM15 61h3v1h-3ZM31 61h3v1h-3ZM47 61h3v1h-3ZM62 61h3v1h-3ZM0 62h3v1h-3ZM15 62h3v1h-3ZM31 62h3v1h-3ZM47 62h3v1h-3ZM62 62h3v1h-3ZM0 63h3v1h-3ZM15 63h3v1h-3ZM31 63h3v1h-3ZM47 63h3v1h-3ZM62 63h3v1h-3ZM0 64h3v1h-3ZM15 64h3v1h-3ZM31 64h3v1h-3ZM47 64h3v1h-3ZM62 64h3v1h-3ZM0 65h3v1h-3ZM15 65h3v1h-3ZM31 65h3v1h-3ZM47 65h3v1h-3ZM62 65h3v1h-3ZM0 66h3v1h-3ZM15 66h3v1h-3ZM31 66h3v1h-3ZM47 66h3v1h-3ZM62 66h3v1h-3ZM0 67h3v1h-3ZM15 67h3v1h-3ZM31 67h3v1h-3ZM47 67h3v1h-3ZM62 67h3v1h-3ZM0 68h3v1h-3ZM15 68h3v1h-3ZM31 68h3v1h-3ZM47 68h3v1h-3ZM62 68h3v1h-3ZM0 69h3v1h-3ZM15 69h3v1h-3ZM31 69h3v1h-3ZM47 69h3v1h-3ZM62 69h3v1h-3ZM0 70h3v1h-3ZM15 70h3v1h-3ZM31 70h3v1h-3ZM47 70h3v1h-3ZM62 70h3v1h-3ZM0 71h3v1h-3ZM15 71h3v1h-3ZM31 71h3v1h-3ZM47 71h3v1h-3ZM62 71h3v1h-3ZM0 72h3v1h-3ZM15 72h3v1h-3ZM31 72h3v1h-3ZM47 72h3v1h-3ZM62 72h3v1h-3ZM0 73h3v1h-3ZM15 73h3v1h-3ZM31 73h3v1h-3ZM47 73h3v1h-3ZM62 73h3v1h-3ZM0 74h3v1h-3ZM15 74h3v1h-3ZM31 74h3v1h-3ZM47 74h3v1h-3ZM62 74h3v1h-3ZM0 75h3v1h-3ZM15 75h3v1h-3ZM30 75h5v1h-5ZM47 75h3v1h-3ZM62 75h3v1h-3ZM0 76h3v1h-3ZM15 76h3v1h-3ZM29 76h7v1h-7ZM47 76h3v1h-3ZM62 76h3v1h-3ZM0 77h3v1h-3ZM15 77h3v1h-3ZM28 77h4v1h-4ZM33 77h4v1h-4ZM47 77h3v1h-3ZM62 77h3v1h-3ZM0 78h3v1h-3ZM15 78h3v1h-3ZM27 78h4v1h-4ZM34 78h4v1h-4ZM47 78h3v1h-3ZM62 78h3v1h-3ZM0 79h3v1h-3ZM15 79h3v1h-3ZM26 79h4v1h-4ZM35 79h4v1h-4ZM47 79h3v1h-3ZM62 79h3v1h-3ZM0 80h3v1h-3ZM15 80h3v1h-3ZM25 80h4v1h-4ZM36 80h4v1h-4ZM47 80h3v1h-3ZM62 80h3v1h-3ZM0 81h3v1h-3ZM15 81h3v1h-3ZM24 81h4v1h-4ZM37 81h4v1h-4ZM47 81h3v1h-3ZM62 81h3v1h-3ZM0 82h3v1h-3ZM15 82h3v1h-3ZM23 82h4v1h-4ZM38 82h4v1h-4ZM47 82h3v1h-3ZM62 82h3v1h-3ZM0 83h3v1h-3ZM15 83h4v1h-4ZM22 83h4v1h-4ZM39 83h4v1h-4ZM46 83h4v1h-4ZM62 83h3v1h-3ZM0 84h3v1h-3ZM15 84h5v1h-5ZM21 84h4v1h-4ZM40 84h4v1h-4ZM45 84h5v1h-5ZM62 84h3v1h-3ZM0 85h3v1h-3ZM16 85h8v1h-8ZM41 85h8v1h-8ZM62 85h3v1h-3ZM0 86h3v1h-3ZM17 86h6v1h-6ZM42 86h6v1h-6ZM62 86h3v1h-3ZM0 87h3v1h-3ZM18 87h4v1h-4ZM42 87h5v1h-5ZM62 87h3v1h-3ZM0 88h3v1h-3ZM17 88h4v1h-4ZM41 88h5v1h-5ZM62 88h3v1h-3ZM0 89h3v1h-3ZM16 89h4v1h-4ZM40 89h5v1h-5ZM62 89h3v1h-3ZM0 90h3v1h-3ZM15 90h4v1h-4ZM24 90h2v1h-2ZM39 90h5v1h-5ZM49 90h2v1h-2ZM62 90h3v1h-3ZM0 91h4v1h-4ZM14 91h4v1h-4ZM23 91h4v1h-4ZM38 91h5v1h-5ZM48 91h4v1h-4ZM62 91h3v1h-3ZM0 92h5v1h-5ZM13 92h4v1h-4ZM24 92h4v1h-4ZM37 92h5v1h-5ZM48 92h5v1h-5ZM61 92h4v1h-4ZM1 93h5v1h-5ZM12 93h4v1h-4ZM25 93h4v1h-4ZM36 93h5v1h-5ZM49 93h5v1h-5ZM60 93h4v1h-4ZM2 94h5v1h-5ZM11 94h4v1h-4ZM26 94h4v1h-4ZM35 94h5v1h-5ZM50 94h5v1h-5ZM59 94h4v1h-4ZM3 95h5v1h-5ZM10 95h4v1h-4ZM27 95h4v1h-4ZM34 95h5v1h-5ZM51 95h5v1h-5ZM58 95h4v1h-4ZM4 96h9v1h-9ZM28 96h4v1h-4ZM33 96h5v1h-5ZM52 96h9v1h-9ZM5 97h7v1h-7ZM29 97h8v1h-8ZM53 97h7v1h-7ZM6 98h5v1h-5ZM30 98h6v1h-6ZM54 98h5v1h-5ZM7 99h5v1h-5ZM31 99h4v1h-4ZM54 99h4v1h-4ZM8 100h5v1h-5ZM32 100h4v1h-4ZM53 100h4v1h-4ZM9 101h5v1h-5ZM33 101h4v1h-4ZM52 101h4v1h-4ZM10 102h5v1h-5ZM27 102h2v1h-2ZM34 102h4v1h-4ZM51 102h4v1h-4ZM11 103h5v1h-5ZM26 103h4v1h-4ZM35 103h4v1h-4ZM50 103h4v1h-4ZM12 104h5v1h-5ZM25 104h4v1h-4ZM36 104h4v1h-4ZM49 104h4v1h-4ZM13 105h5v1h-5ZM24 105h4v1h-4ZM37 105h4v1h-4ZM48 105h4v1h-4ZM14 106h5v1h-5ZM23 106h4v1h-4ZM38 106h4v1h-4ZM47 106h4v1h-4ZM15 107h5v1h-5ZM22 107h4v1h-4ZM39 107h4v1h-4ZM46 107h4v1h-4ZM16 108h9v1h-9ZM40 108h9v1h-9ZM17 109h7v1h-7ZM41 109h7v1h-7ZM18 110h5v1h-5ZM42 110h5v1h-5ZM19 111h5v1h-5ZM42 111h4v1h-4ZM20 112h5v1h-5ZM41 112h4v1h-4ZM21 113h5v1h-5ZM40 113h4v1h-4ZM22 114h5v1h-5ZM39 114h4v1h-4ZM23 115h5v1h-5ZM38 115h4v1h-4ZM24 116h5v1h-5ZM37 116h4v1h-4ZM25 117h5v1h-5ZM36 117h4v1h-4ZM26 118h5v1h-5ZM35 118h4v1h-4ZM27 119h5v1h-5ZM34 119h4v1h-4ZM28 120h9v1h-9ZM29 121h7v1h-7ZM30 122h5v1h-5ZM31 123h3v1h-3ZM32 124h1v1h-1Z"/></g>`,
    "</svg>",
  ].join("");
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export function isWorktreeUiBrandingEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return isTruthyEnvValue(env.PAPERCLIP_IN_WORKTREE);
}

export function getWorktreeUiBranding(env: NodeJS.ProcessEnv = process.env): WorktreeUiBranding {
  if (!isWorktreeUiBrandingEnabled(env)) {
    return {
      enabled: false,
      name: null,
      color: null,
      textColor: null,
      faviconHref: null,
      instanceId: null,
    };
  }

  const name = nonEmpty(env.PAPERCLIP_WORKTREE_NAME) ?? nonEmpty(env.PAPERCLIP_INSTANCE_ID) ?? "worktree";
  const color = normalizeHexColor(env.PAPERCLIP_WORKTREE_COLOR) ?? deriveColorFromSeed(name);
  const textColor = pickReadableTextColor(color);

  return {
    enabled: true,
    name,
    color,
    textColor,
    faviconHref: createFaviconDataUrl(color, textColor),
    instanceId: nonEmpty(env.PAPERCLIP_INSTANCE_ID),
  };
}

export function renderFaviconLinks(branding: WorktreeUiBranding): string {
  if (!branding.enabled || !branding.faviconHref) return DEFAULT_FAVICON_LINKS;

  const href = escapeHtmlAttribute(branding.faviconHref);
  return [
    `<link rel="icon" href="${href}" type="image/svg+xml" sizes="any" />`,
    `<link rel="shortcut icon" href="${href}" type="image/svg+xml" />`,
  ].join("\n");
}

export function renderRuntimeBrandingMeta(branding: WorktreeUiBranding): string {
  if (!branding.enabled || !branding.name || !branding.color || !branding.textColor) return "";

  const tags = [
    '<meta name="paperclip-worktree-enabled" content="true" />',
    `<meta name="paperclip-worktree-name" content="${escapeHtmlAttribute(branding.name)}" />`,
    `<meta name="paperclip-worktree-color" content="${escapeHtmlAttribute(branding.color)}" />`,
    `<meta name="paperclip-worktree-text-color" content="${escapeHtmlAttribute(branding.textColor)}" />`,
  ];
  if (branding.instanceId) {
    tags.push(`<meta name="paperclip-instance-id" content="${escapeHtmlAttribute(branding.instanceId)}" />`);
  }
  return tags.join("\n");
}

function replaceMarkedBlock(html: string, startMarker: string, endMarker: string, content: string): string {
  const start = html.indexOf(startMarker);
  const end = html.indexOf(endMarker);
  if (start === -1 || end === -1 || end < start) return html;

  const before = html.slice(0, start + startMarker.length);
  const after = html.slice(end);
  const indentedContent = content
    ? `\n${content
      .split("\n")
      .map((line) => `    ${line}`)
      .join("\n")}\n    `
    : "\n    ";
  return `${before}${indentedContent}${after}`;
}

export function applyUiBranding(html: string, env: NodeJS.ProcessEnv = process.env): string {
  const branding = getWorktreeUiBranding(env);
  const withFavicon = replaceMarkedBlock(html, FAVICON_BLOCK_START, FAVICON_BLOCK_END, renderFaviconLinks(branding));
  return replaceMarkedBlock(
    withFavicon,
    RUNTIME_BRANDING_BLOCK_START,
    RUNTIME_BRANDING_BLOCK_END,
    renderRuntimeBrandingMeta(branding),
  );
}
