import { build } from "esbuild";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(await readFile(join(root, "package.json"), "utf8"));
// Git checkouts on Windows may use CRLF. Normalize only the raw text inserted
// into the standalone document so all native packages embed identical bytes.
const readBundledText = async (path) => (await readFile(join(root, path), "utf8")).replace(/\r\n?/g, "\n");
const [template, styles, notices] = await Promise.all([
  readBundledText("src/index.html"),
  readBundledText("src/styles.css"),
  readBundledText("THIRD_PARTY_NOTICES.txt"),
]);

function replaceOnce(source, marker, replacement) {
  if (source.split(marker).length !== 2) {
    throw new Error(`Le modèle HTML doit contenir exactement une fois ${marker}.`);
  }
  return source.replace(marker, () => replacement);
}

const common = {
  absWorkingDir: root,
  bundle: true,
  write: false,
  format: "iife",
  platform: "browser",
  target: ["chrome109", "edge109"],
  minify: true,
  legalComments: "inline",
  charset: "utf8",
  logLevel: "warning",
};

// The decoder (ZXing WebAssembly, recovery passes) is its own IIFE. The page
// embeds it as text and starts it in a dedicated worker from a blob: URL, so
// frame analysis never blocks the interface.
const decoderBuild = await build({
  ...common,
  entryPoints: ["src/decode-worker.js"],
  loader: { ".wasm": "base64" },
});
const decoderSource = decoderBuild.outputFiles[0].text;
const embedDecoder = {
  name: "scancam-decode-worker",
  setup(context) {
    context.onResolve({ filter: /^scancam:decode-worker$/ }, ({ path }) => ({ path, namespace: "scancam" }));
    context.onLoad({ filter: /.*/, namespace: "scancam" }, () => ({
      contents: `export default ${JSON.stringify(decoderSource)};`,
      loader: "js",
    }));
  },
};

// A single IIFE works from file:/// without module loading, fetch, a local
// server, a service worker, or an installation on the end user's computer.
const result = await build({
  ...common,
  entryPoints: ["src/app.js"],
  plugins: [embedDecoder],
  define: { __SCANCAM_VERSION__: JSON.stringify(pkg.version) },
});
// The page must carry the decoder once, as the worker text, never bundled twice.
if (result.outputFiles[0].text.split("readBarcodesFromPixmap").length !== 2) {
  throw new Error("Le décodeur doit exister une seule fois, dans le texte du worker.");
}

const escapeScript = (text) => text.replace(/<\/script/gi, "<\\/script");
const script = escapeScript(result.outputFiles[0].text);
let html = replaceOnce(template, "__SCANCAM_VERSION__", pkg.version);
html = replaceOnce(html, "/*__STYLES__*/", styles);
html = replaceOnce(html, "/*__APP__*/", script);

// The distributable contains the complete third-party terms, even when it is
// copied on its own. This inert block is also available to the About dialog.
const licenseBlock = `<script type="text/plain" id="third-party-notices">${escapeScript(notices)}</script>`;
if (!html.includes("</body>")) throw new Error("Le modèle HTML doit contenir </body>.");
html = html.replace("</body>", () => `${licenseBlock}\n</body>`);

if (/<(?:script|link)\b[^>]*(?:src|href)\s*=\s*["']\s*https?:/i.test(html)) {
  throw new Error("Le fichier autonome ne doit pas charger de script ou de style distant.");
}

const outDir = join(root, "dist");
const outPath = join(outDir, "ScanCam.html");
await mkdir(outDir, { recursive: true });
await writeFile(outPath, html, "utf8");
const sha = createHash("sha256").update(html, "utf8").digest("hex");
console.log(`ScanCam ${pkg.version} : dist/ScanCam.html (${Buffer.byteLength(html)} octets)`);
console.log(`SHA-256 : ${sha}`);
