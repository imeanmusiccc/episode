// Optional design export, independent of the app build. Requires the catalog
// assets, Inkscape and ImageMagick. Run from the project root with Node 22+.
import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const temp = mkdtempSync(join(tmpdir(), "epizod-share-"));
const output = resolve(process.argv[2] || "epizod.jpg");
const art = readdirSync("dist/client/art");
const eye = readFileSync("web/icon.svg", "utf8").replace(/<\/?svg[^>]*>/g, "");
const rows = [
  [
    "tt0411008",
    "tt0098936",
    "tt4574334",
    "tt11280740",
    "tt5687612",
    "tt0944947",
    "tt0141842",
  ],
  [
    "tt0108778",
    "tt10986410",
    "tt14452776",
    "tt0903747",
    "tt8772296",
    "tt2243973",
    "tt2356777",
  ],
];

function tile(id, column, row) {
  const name = art.find((f) => f.startsWith(id + "-"));
  if (!name) throw Error("Missing poster " + id);
  const png = execFileSync(
    "magick",
    ["dist/client/art/" + name, "-thumbnail", "520x", "png:-"],
    { maxBuffer: 8e6 },
  );
  const image = "data:image/png;base64," + png.toString("base64");
  const x = column - 3;
  const direction = row ? 1 : -1;
  const y = 315 + direction * (251 - 5.2 * x * x) + (row ? 0 : 7);
  const angle = -direction * x * 3;
  return `<g transform="translate(${600 + 202 * x} ${y}) rotate(${angle})">
    <g clip-path="url(#poster)">
      <image x="-92" y="-138" width="184" height="276" preserveAspectRatio="xMidYMid slice" xlink:href="${image}"/>
      <rect x="-92" y="-138" width="184" height="276" fill="#060610" opacity="${0.04 + 0.045 * x * x}"/>
    </g>
    <rect x="-92" y="-138" width="184" height="276" rx="14" fill="none" stroke="#fff" stroke-opacity=".15" stroke-width="1.5"/>
  </g>`;
}

try {
  const svg = `<svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
  <defs>
    <clipPath id="poster"><rect x="-92" y="-138" width="184" height="276" rx="14"/></clipPath>
    <radialGradient id="glow"><stop stop-color="#37192f"/><stop offset="1" stop-color="#0e0e12" stop-opacity="0"/></radialGradient>
    <linearGradient id="shade" x2="0" y2="100%">
      <stop stop-color="#0e0e12" stop-opacity="0"/>
      <stop offset=".18" stop-color="#0e0e12" stop-opacity=".07"/>
      <stop offset=".40" stop-color="#0e0e12" stop-opacity=".85"/>
      <stop offset=".60" stop-color="#0e0e12" stop-opacity=".85"/>
      <stop offset=".82" stop-color="#0e0e12" stop-opacity=".07"/>
      <stop offset="1" stop-color="#0e0e12" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="#0e0e12"/>
  ${rows.map((ids, r) => ids.map((id, i) => tile(id, i, r)).join("")).join("")}
  <rect width="1200" height="630" fill="url(#shade)"/>
  <ellipse cx="600" cy="315" rx="485" ry="110" fill="url(#glow)" opacity=".5"/>
  <g transform="translate(312 264) scale(2.125)">${eye}</g>
  <text x="0" y="0" transform="translate(461 344) skewX(-11)" style="font-family:Unbounded;font-weight:800;font-size:94px;letter-spacing:-5.64px" fill="#ff9ace">эпизод</text>
  </svg>`;
  const config = join(temp, "fonts.conf");
  writeFileSync(
    config,
    "<fontconfig><include>/etc/fonts/fonts.conf</include><dir>" +
      resolve("web").replaceAll("&", "&amp;").replaceAll("<", "&lt;") +
      "</dir></fontconfig>",
  );
  const layout = join(temp, "share.svg");
  const render = join(temp, "render.png");
  writeFileSync(layout, svg);
  execFileSync(
    "inkscape",
    [layout, "--export-width=2400", "--export-filename=" + render],
    {
      env: { ...process.env, FONTCONFIG_FILE: config },
    },
  );
  execFileSync("magick", [
    render,
    "-resize",
    "1200x630",
    "-strip",
    "-sampling-factor",
    "4:4:4",
    "-quality",
    "87",
    output,
  ]);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
