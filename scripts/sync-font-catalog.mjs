import fs from "fs";
import path from "path";

const REPO_ROOT = process.cwd();
const FONTS_DIR = path.join(REPO_ROOT, "public", "fonts");
const CATALOG_PATH = path.join(REPO_ROOT, "src", "lib", "font-catalog.json");
const LICENSES_PATH = path.join(FONTS_DIR, "OFL-LICENSES.txt");

/**
 * Curated list of 106 distinct SIL OFL 1.1 font families.
 * Existing 17 IDs are preserved verbatim at the top for full backward compatibility.
 */
const FONT_SPECS = [
  // Existing 17 bundled fonts (preserved IDs & files)
  { id: "poppins", label: "Poppins", gf: "Poppins", weight: 700, file: "Poppins-Bold.ttf", category: "Sans", styleTag: "Geometric Sans", devanagari: false, criticalHome: true },
  { id: "montserrat", label: "Montserrat", gf: "Montserrat", weight: 700, file: "Montserrat-Bold.ttf", category: "Sans", styleTag: "Bold Sans", devanagari: false, criticalHome: true },
  { id: "bebas-neue", label: "Bebas Neue", gf: "Bebas Neue", weight: 400, file: "BebasNeue-Regular.ttf", category: "Display", styleTag: "Condensed Display", devanagari: false, criticalHome: true },
  { id: "noto-devanagari", label: "Noto Sans Devanagari", gf: "Noto Sans Devanagari", weight: 700, file: "NotoSansDevanagari-Bold.ttf", category: "Devanagari", styleTag: "Devanagari + Latin", devanagari: true },
  { id: "barlow-condensed", label: "Barlow Condensed", gf: "Barlow Condensed", weight: 700, file: "BarlowCondensed-Bold.ttf", category: "Display", styleTag: "Condensed Sans", devanagari: false },
  { id: "dm-sans", label: "DM Sans", gf: "DM Sans", weight: 700, file: "DMSans-Bold.ttf", category: "Sans", styleTag: "Modern Sans", devanagari: false },
  { id: "outfit", label: "Outfit", gf: "Outfit", weight: 700, file: "Outfit-Bold.ttf", category: "Sans", styleTag: "Geometric Display", devanagari: false },
  { id: "instrument-serif", label: "Instrument Serif", gf: "Instrument Serif", weight: 400, file: "InstrumentSerif-Regular.ttf", category: "Serif", styleTag: "Editorial Serif", devanagari: false },
  { id: "hind", label: "Hind", gf: "Hind", weight: 700, file: "Hind-Bold.ttf", category: "Devanagari", styleTag: "Devanagari + Latin", devanagari: true },
  { id: "mukta", label: "Mukta", gf: "Mukta", weight: 700, file: "Mukta-Bold.ttf", category: "Devanagari", styleTag: "Devanagari + Latin", devanagari: true },
  { id: "tiro-devanagari-hindi", label: "Tiro Devanagari Hindi", gf: "Tiro Devanagari Hindi", weight: 400, file: "TiroDevanagariHindi-Regular.ttf", category: "Devanagari", styleTag: "Devanagari Serif", devanagari: true },
  { id: "inter", label: "Inter", gf: "Inter", weight: 700, file: "Inter-Bold.ttf", category: "Sans", styleTag: "Clean UI Sans", devanagari: false },
  { id: "oswald", label: "Oswald", gf: "Oswald", weight: 700, file: "Oswald-Bold.ttf", category: "Display", styleTag: "Tall Condensed", devanagari: false },
  { id: "archivo-black", label: "Archivo Black", gf: "Archivo Black", weight: 400, file: "ArchivoBlack-Regular.ttf", category: "Display", styleTag: "Heavy Impact", devanagari: false },
  { id: "playfair-display", label: "Playfair Display", gf: "Playfair Display", weight: 700, file: "PlayfairDisplay-Bold.ttf", category: "Serif", styleTag: "Luxury Serif", devanagari: false },
  { id: "space-mono", label: "Space Mono", gf: "Space Mono", weight: 700, file: "SpaceMono-Bold.ttf", category: "Mono", styleTag: "Tech Mono", devanagari: false, criticalHome: true },
  { id: "dm-serif", label: "DM Serif", gf: "DM Serif Display", weight: 400, file: "DMSerifDisplay-Regular.ttf", category: "Serif", styleTag: "Editorial Serif", devanagari: false, criticalHome: true },

  // Additional Devanagari + Latin (+12 -> 16 Devanagari total)
  { id: "baloo-2", label: "Baloo 2", gf: "Baloo 2", weight: 700, file: "Baloo2-Bold.ttf", category: "Devanagari", styleTag: "Rounded Devanagari", devanagari: true },
  { id: "rozha-one", label: "Rozha One", gf: "Rozha One", weight: 400, file: "RozhaOne-Regular.ttf", category: "Devanagari", styleTag: "Display Devanagari", devanagari: true },
  { id: "yatra-one", label: "Yatra One", gf: "Yatra One", weight: 400, file: "YatraOne-Regular.ttf", category: "Devanagari", styleTag: "Brush Devanagari", devanagari: true },
  { id: "kalam", label: "Kalam", gf: "Kalam", weight: 700, file: "Kalam-Bold.ttf", category: "Devanagari", styleTag: "Handwritten Devanagari", devanagari: true },
  { id: "khand", label: "Khand", gf: "Khand", weight: 700, file: "Khand-Bold.ttf", category: "Devanagari", styleTag: "Condensed Devanagari", devanagari: true },
  { id: "teko", label: "Teko", gf: "Teko", weight: 700, file: "Teko-Bold.ttf", category: "Devanagari", styleTag: "Tall Devanagari", devanagari: true },
  { id: "rajdhani", label: "Rajdhani", gf: "Rajdhani", weight: 700, file: "Rajdhani-Bold.ttf", category: "Devanagari", styleTag: "Square Devanagari", devanagari: true },
  { id: "karma", label: "Karma", gf: "Karma", weight: 700, file: "Karma-Bold.ttf", category: "Devanagari", styleTag: "Book Devanagari", devanagari: true },
  { id: "martel", label: "Martel", gf: "Martel", weight: 700, file: "Martel-Bold.ttf", category: "Devanagari", styleTag: "Serif Devanagari", devanagari: true },
  { id: "sarala", label: "Sarala", gf: "Sarala", weight: 700, file: "Sarala-Bold.ttf", category: "Devanagari", styleTag: "Clean Devanagari", devanagari: true },
  { id: "gotu", label: "Gotu", gf: "Gotu", weight: 400, file: "Gotu-Regular.ttf", category: "Devanagari", styleTag: "Editorial Devanagari", devanagari: true },
  { id: "yantramanav", label: "Yantramanav", gf: "Yantramanav", weight: 700, file: "Yantramanav-Bold.ttf", category: "Devanagari", styleTag: "Modern Devanagari", devanagari: true },

  // Sans (+34)
  { id: "plus-jakarta-sans", label: "Plus Jakarta Sans", gf: "Plus Jakarta Sans", weight: 700, file: "PlusJakartaSans-Bold.ttf", category: "Sans", styleTag: "Studio Sans", devanagari: false },
  { id: "manrope", label: "Manrope", gf: "Manrope", weight: 700, file: "Manrope-Bold.ttf", category: "Sans", styleTag: "Modern Geometric", devanagari: false },
  { id: "space-grotesk", label: "Space Grotesk", gf: "Space Grotesk", weight: 700, file: "SpaceGrotesk-Bold.ttf", category: "Sans", styleTag: "Tech Grotesk", devanagari: false },
  { id: "syne", label: "Syne", gf: "Syne", weight: 700, file: "Syne-Bold.ttf", category: "Sans", styleTag: "Artistic Wide", devanagari: false },
  { id: "sora", label: "Sora", gf: "Sora", weight: 700, file: "Sora-Bold.ttf", category: "Sans", styleTag: "Crisp Geometric", devanagari: false },
  { id: "urbanist", label: "Urbanist", gf: "Urbanist", weight: 700, file: "Urbanist-Bold.ttf", category: "Sans", styleTag: "Clean Neo-Sans", devanagari: false },
  { id: "rubik", label: "Rubik", gf: "Rubik", weight: 700, file: "Rubik-Bold.ttf", category: "Sans", styleTag: "Rounded Sans", devanagari: false },
  { id: "work-sans", label: "Work Sans", gf: "Work Sans", weight: 700, file: "WorkSans-Bold.ttf", category: "Sans", styleTag: "Editorial Sans", devanagari: false },
  { id: "nunito", label: "Nunito", gf: "Nunito", weight: 700, file: "Nunito-Bold.ttf", category: "Sans", styleTag: "Friendly Rounded", devanagari: false },
  { id: "raleway", label: "Raleway", gf: "Raleway", weight: 700, file: "Raleway-Bold.ttf", category: "Sans", styleTag: "Elegant Sans", devanagari: false },
  { id: "lato", label: "Lato", gf: "Lato", weight: 700, file: "Lato-Bold.ttf", category: "Sans", styleTag: "Humanist Sans", devanagari: false },
  { id: "open-sans", label: "Open Sans", gf: "Open Sans", weight: 700, file: "OpenSans-Bold.ttf", category: "Sans", styleTag: "Neutral Sans", devanagari: false },
  { id: "roboto", label: "Roboto", gf: "Roboto", weight: 700, file: "Roboto-Bold.ttf", category: "Sans", styleTag: "Classic UI Sans", devanagari: false },
  { id: "source-sans-3", label: "Source Sans 3", gf: "Source Sans 3", weight: 700, file: "SourceSans3-Bold.ttf", category: "Sans", styleTag: "Readable Sans", devanagari: false },
  { id: "figtree", label: "Figtree", gf: "Figtree", weight: 700, file: "Figtree-Bold.ttf", category: "Sans", styleTag: "Friendly Geometric", devanagari: false },
  { id: "lexend", label: "Lexend", gf: "Lexend", weight: 700, file: "Lexend-Bold.ttf", category: "Sans", styleTag: "High-Legibility", devanagari: false },
  { id: "mulish", label: "Mulish", gf: "Mulish", weight: 700, file: "Mulish-Bold.ttf", category: "Sans", styleTag: "Minimal Sans", devanagari: false },
  { id: "quicksand", label: "Quicksand", gf: "Quicksand", weight: 700, file: "Quicksand-Bold.ttf", category: "Sans", styleTag: "Soft Rounded", devanagari: false },
  { id: "karla", label: "Karla", gf: "Karla", weight: 700, file: "Karla-Bold.ttf", category: "Sans", styleTag: "Grotesque Sans", devanagari: false },
  { id: "cabin", label: "Cabin", gf: "Cabin", weight: 700, file: "Cabin-Bold.ttf", category: "Sans", styleTag: "Warm Humanist", devanagari: false },
  { id: "barlow", label: "Barlow", gf: "Barlow", weight: 700, file: "Barlow-Bold.ttf", category: "Sans", styleTag: "Industrial Sans", devanagari: false },
  { id: "heebo", label: "Heebo", gf: "Heebo", weight: 700, file: "Heebo-Bold.ttf", category: "Sans", styleTag: "Compact Sans", devanagari: false },
  { id: "kanit", label: "Kanit", gf: "Kanit", weight: 700, file: "Kanit-Bold.ttf", category: "Sans", styleTag: "Sporty Sans", devanagari: false },
  { id: "prompt", label: "Prompt", gf: "Prompt", weight: 700, file: "Prompt-Bold.ttf", category: "Sans", styleTag: "Wide Geometric", devanagari: false },
  { id: "josefin-sans", label: "Josefin Sans", gf: "Josefin Sans", weight: 700, file: "JosefinSans-Bold.ttf", category: "Sans", styleTag: "Vintage Geometric", devanagari: false },
  { id: "exo-2", label: "Exo 2", gf: "Exo 2", weight: 700, file: "Exo2-Bold.ttf", category: "Sans", styleTag: "Futuristic Sans", devanagari: false },
  { id: "titillium-web", label: "Titillium Web", gf: "Titillium Web", weight: 700, file: "TitilliumWeb-Bold.ttf", category: "Sans", styleTag: "Technical Sans", devanagari: false },
  { id: "fira-sans", label: "Fira Sans", gf: "Fira Sans", weight: 700, file: "FiraSans-Bold.ttf", category: "Sans", styleTag: "Crisp Humanist", devanagari: false },
  { id: "albert-sans", label: "Albert Sans", gf: "Albert Sans", weight: 700, file: "AlbertSans-Bold.ttf", category: "Sans", styleTag: "Nordic Sans", devanagari: false },
  { id: "bricolage-grotesque", label: "Bricolage Grotesque", gf: "Bricolage Grotesque", weight: 700, file: "BricolageGrotesque-Bold.ttf", category: "Sans", styleTag: "Expressive Grotesk", devanagari: false },
  { id: "onest", label: "Onest", gf: "Onest", weight: 700, file: "Onest-Bold.ttf", category: "Sans", styleTag: "Balanced Sans", devanagari: false },
  { id: "geist", label: "Geist", gf: "Geist", weight: 700, file: "Geist-Bold.ttf", category: "Sans", styleTag: "Precision Sans", devanagari: false },
  { id: "red-hat-display", label: "Red Hat Display", gf: "Red Hat Display", weight: 700, file: "RedHatDisplay-Bold.ttf", category: "Sans", styleTag: "Bold Display Sans", devanagari: false },
  { id: "epilogue", label: "Epilogue", gf: "Epilogue", weight: 700, file: "Epilogue-Bold.ttf", category: "Sans", styleTag: "Editorial Grotesk", devanagari: false },

  // Display / Condensed (+20)
  { id: "anton", label: "Anton", gf: "Anton", weight: 400, file: "Anton-Regular.ttf", category: "Display", styleTag: "Ultra Impact", devanagari: false },
  { id: "archivo-narrow", label: "Archivo Narrow", gf: "Archivo Narrow", weight: 700, file: "ArchivoNarrow-Bold.ttf", category: "Display", styleTag: "Narrow Grotesk", devanagari: false },
  { id: "fjalla-one", label: "Fjalla One", gf: "Fjalla One", weight: 400, file: "FjallaOne-Regular.ttf", category: "Display", styleTag: "Headline Condensed", devanagari: false },
  { id: "righteous", label: "Righteous", gf: "Righteous", weight: 400, file: "Righteous-Regular.ttf", category: "Display", styleTag: "Retro Display", devanagari: false },
  { id: "staatliches", label: "Staatliches", gf: "Staatliches", weight: 400, file: "Staatliches-Regular.ttf", category: "Display", styleTag: "Poster Caps", devanagari: false },
  { id: "bangers", label: "Bangers", gf: "Bangers", weight: 400, file: "Bangers-Regular.ttf", category: "Display", styleTag: "Comic Punch", devanagari: false },
  { id: "bungee", label: "Bungee", gf: "Bungee", weight: 400, file: "Bungee-Regular.ttf", category: "Display", styleTag: "Signage Display", devanagari: false },
  { id: "russo-one", label: "Russo One", gf: "Russo One", weight: 400, file: "RussoOne-Regular.ttf", category: "Display", styleTag: "Gaming Bold", devanagari: false },
  { id: "black-ops-one", label: "Black Ops One", gf: "Black Ops One", weight: 400, file: "BlackOpsOne-Regular.ttf", category: "Display", styleTag: "Stencil Impact", devanagari: false },
  { id: "alfa-slab-one", label: "Alfa Slab One", gf: "Alfa Slab One", weight: 400, file: "AlfaSlabOne-Regular.ttf", category: "Display", styleTag: "Heavy Slab", devanagari: false },
  { id: "passion-one", label: "Passion One", gf: "Passion One", weight: 700, file: "PassionOne-Bold.ttf", category: "Display", styleTag: "Punchy Display", devanagari: false },
  { id: "lilita-one", label: "Lilita One", gf: "Lilita One", weight: 400, file: "LilitaOne-Regular.ttf", category: "Display", styleTag: "Chunky Creator", devanagari: false },
  { id: "rubik-mono-one", label: "Rubik Mono One", gf: "Rubik Mono One", weight: 400, file: "RubikMonoOne-Regular.ttf", category: "Display", styleTag: "Block Display", devanagari: false },
  { id: "league-gothic", label: "League Gothic", gf: "League Gothic", weight: 400, file: "LeagueGothic-Regular.ttf", category: "Display", styleTag: "Tall Condensed", devanagari: false },
  { id: "big-shoulders-display", label: "Big Shoulders Display", gf: "Big Shoulders Display", weight: 700, file: "BigShouldersDisplay-Bold.ttf", category: "Display", styleTag: "Compressed Bold", devanagari: false },
  { id: "saira-condensed", label: "Saira Condensed", gf: "Saira Condensed", weight: 700, file: "SairaCondensed-Bold.ttf", category: "Display", styleTag: "Athletic Condensed", devanagari: false },
  { id: "pathway-gothic-one", label: "Pathway Gothic One", gf: "Pathway Gothic One", weight: 400, file: "PathwayGothicOne-Regular.ttf", category: "Display", styleTag: "Slim Gothic", devanagari: false },
  { id: "antonio", label: "Antonio", gf: "Antonio", weight: 700, file: "Antonio-Bold.ttf", category: "Display", styleTag: "Clean Condensed", devanagari: false },
  { id: "chivo", label: "Chivo", gf: "Chivo", weight: 700, file: "Chivo-Bold.ttf", category: "Display", styleTag: "Strong Grotesk", devanagari: false },
  { id: "dela-gothic-one", label: "Dela Gothic One", gf: "Dela Gothic One", weight: 400, file: "DelaGothicOne-Regular.ttf", category: "Display", styleTag: "Ultra Wide Heavy", devanagari: false },

  // Serif (+15)
  { id: "lora", label: "Lora", gf: "Lora", weight: 700, file: "Lora-Bold.ttf", category: "Serif", styleTag: "Warm Editorial", devanagari: false },
  { id: "merriweather", label: "Merriweather", gf: "Merriweather", weight: 700, file: "Merriweather-Bold.ttf", category: "Serif", styleTag: "Classic Serif", devanagari: false },
  { id: "libre-baskerville", label: "Libre Baskerville", gf: "Libre Baskerville", weight: 700, file: "LibreBaskerville-Bold.ttf", category: "Serif", styleTag: "Book Serif", devanagari: false },
  { id: "cormorant-garamond", label: "Cormorant Garamond", gf: "Cormorant Garamond", weight: 700, file: "CormorantGaramond-Bold.ttf", category: "Serif", styleTag: "High-Contrast Serif", devanagari: false },
  { id: "crimson-pro", label: "Crimson Pro", gf: "Crimson Pro", weight: 700, file: "CrimsonPro-Bold.ttf", category: "Serif", styleTag: "Magazine Serif", devanagari: false },
  { id: "fraunces", label: "Fraunces", gf: "Fraunces", weight: 700, file: "Fraunces-Bold.ttf", category: "Serif", styleTag: "Soft Display Serif", devanagari: false },
  { id: "newsreader", label: "Newsreader", gf: "Newsreader", weight: 700, file: "Newsreader-Bold.ttf", category: "Serif", styleTag: "Journal Serif", devanagari: false },
  { id: "bodoni-moda", label: "Bodoni Moda", gf: "Bodoni Moda", weight: 700, file: "BodoniModa-Bold.ttf", category: "Serif", styleTag: "Fashion Serif", devanagari: false },
  { id: "cinzel", label: "Cinzel", gf: "Cinzel", weight: 700, file: "Cinzel-Bold.ttf", category: "Serif", styleTag: "Cinematic Caps", devanagari: false },
  { id: "abril-fatface", label: "Abril Fatface", gf: "Abril Fatface", weight: 400, file: "AbrilFatface-Regular.ttf", category: "Serif", styleTag: "Bold Poster Serif", devanagari: false },
  { id: "bitter", label: "Bitter", gf: "Bitter", weight: 700, file: "Bitter-Bold.ttf", category: "Serif", styleTag: "Slab Serif", devanagari: false },
  { id: "spectral", label: "Spectral", gf: "Spectral", weight: 700, file: "Spectral-Bold.ttf", category: "Serif", styleTag: "Documentary Serif", devanagari: false },
  { id: "eb-garamond", label: "EB Garamond", gf: "EB Garamond", weight: 700, file: "EBGaramond-Bold.ttf", category: "Serif", styleTag: "Classic Literary", devanagari: false },
  { id: "vollkorn", label: "Vollkorn", gf: "Vollkorn", weight: 700, file: "Vollkorn-Bold.ttf", category: "Serif", styleTag: "Sturdy Serif", devanagari: false },
  { id: "prata", label: "Prata", gf: "Prata", weight: 400, file: "Prata-Regular.ttf", category: "Serif", styleTag: "Sharp Didone", devanagari: false },

  // Mono (+8)
  { id: "jetbrains-mono", label: "JetBrains Mono", gf: "JetBrains Mono", weight: 700, file: "JetBrainsMono-Bold.ttf", category: "Mono", styleTag: "Code Mono", devanagari: false },
  { id: "fira-code", label: "Fira Code", gf: "Fira Code", weight: 700, file: "FiraCode-Bold.ttf", category: "Mono", styleTag: "Developer Mono", devanagari: false },
  { id: "ibm-plex-mono", label: "IBM Plex Mono", gf: "IBM Plex Mono", weight: 700, file: "IBMPlexMono-Bold.ttf", category: "Mono", styleTag: "Editorial Mono", devanagari: false },
  { id: "roboto-mono", label: "Roboto Mono", gf: "Roboto Mono", weight: 700, file: "RobotoMono-Bold.ttf", category: "Mono", styleTag: "Clean Mono", devanagari: false },
  { id: "source-code-pro", label: "Source Code Pro", gf: "Source Code Pro", weight: 700, file: "SourceCodePro-Bold.ttf", category: "Mono", styleTag: "Classic Mono", devanagari: false },
  { id: "inconsolata", label: "Inconsolata", gf: "Inconsolata", weight: 700, file: "Inconsolata-Bold.ttf", category: "Mono", styleTag: "Condensed Mono", devanagari: false },
  { id: "ubuntu-mono", label: "Ubuntu Mono", gf: "Ubuntu Mono", weight: 700, file: "UbuntuMono-Bold.ttf", category: "Mono", styleTag: "Humanist Mono", devanagari: false },
  { id: "azeret-mono", label: "Azeret Mono", gf: "Azeret Mono", weight: 700, file: "AzeretMono-Bold.ttf", category: "Mono", styleTag: "Neo-Grotesque Mono", devanagari: false },
];

function readTtfFamily(filePath) {
  const buf = fs.readFileSync(filePath);
  const magic = buf.subarray(0, 4).toString("hex");
  if (magic !== "00010000" && magic !== "4f54544f" && magic !== "74727565") {
    throw new Error(`Invalid font magic ${magic} in ${filePath}`);
  }
  const numTables = buf.readUInt16BE(4);
  let nameOff = 0;
  for (let i = 0; i < numTables; i++) {
    const off = 12 + i * 16;
    if (buf.toString("ascii", off, off + 4) === "name") {
      nameOff = buf.readUInt32BE(off + 8);
      break;
    }
  }
  const count = buf.readUInt16BE(nameOff + 2);
  const strOff = nameOff + buf.readUInt16BE(nameOff + 4);
  const names = {};
  for (let i = 0; i < count; i++) {
    const rec = nameOff + 6 + i * 12;
    const platformId = buf.readUInt16BE(rec);
    const nameId = buf.readUInt16BE(rec + 6);
    const len = buf.readUInt16BE(rec + 8);
    const off = buf.readUInt16BE(rec + 10);
    if (nameId === 1 || nameId === 16) {
      let val = "";
      if (platformId === 3 || platformId === 0) {
        const slice = buf.subarray(strOff + off, strOff + off + len);
        for (let j = 0; j < slice.length; j += 2) {
          val += String.fromCharCode(slice.readUInt16BE(j));
        }
      } else {
        val = buf.toString("latin1", strOff + off, strOff + off + len);
      }
      if (!names[nameId]) names[nameId] = val.trim();
    }
  }
  return names[16] || names[1] || null;
}

async function downloadFont(spec) {
  const dest = path.join(FONTS_DIR, spec.file);
  if (fs.existsSync(dest) && fs.statSync(dest).size > 8000) {
    return dest;
  }
  const familyParam = encodeURIComponent(spec.gf).replace(/%20/g, "+");
  const urls = [
    `https://fonts.googleapis.com/css2?family=${familyParam}:wght@${spec.weight}`,
    `https://fonts.googleapis.com/css2?family=${familyParam}`,
  ];
  for (const cssUrl of urls) {
    const cssRes = await fetch(cssUrl, { headers: { "User-Agent": "curl/7.68.0" } });
    if (!cssRes.ok) continue;
    const css = await cssRes.text();
    const match = css.match(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+\.ttf)\)/);
    if (!match) continue;
    const fontRes = await fetch(match[1]);
    if (!fontRes.ok) continue;
    const buf = Buffer.from(await fontRes.arrayBuffer());
    const magic = buf.subarray(0, 4).toString("hex");
    if (buf.length > 8000 && (magic === "00010000" || magic === "4f54544f" || magic === "74727565")) {
      fs.writeFileSync(dest, buf);
      return dest;
    }
  }
  throw new Error(`Could not download ${spec.id} (${spec.gf})`);
}

async function main() {
  const catalog = [];
  const failed = [];

  // Process in batches of 8 for speed
  for (let i = 0; i < FONT_SPECS.length; i += 8) {
    const batch = FONT_SPECS.slice(i, i + 8);
    await Promise.all(
      batch.map(async (spec) => {
        try {
          const dest = await downloadFont(spec);
          const assFamily = readTtfFamily(dest);
          if (!assFamily) throw new Error("Missing TTF name table");
          const fallbackStack =
            spec.category === "Serif"
              ? "Georgia, serif"
              : spec.category === "Mono"
                ? "ui-monospace, monospace"
                : spec.devanagari
                  ? '"Noto Sans Devanagari", sans-serif'
                  : '"Plus Jakarta Sans", sans-serif';
          catalog.push({
            id: spec.id,
            label: spec.label,
            cssFamily: `"${assFamily}", ${fallbackStack}`,
            assFamily,
            file: spec.file,
            weight: spec.weight,
            category: spec.category,
            styleTag: spec.styleTag,
            supportsDevanagari: Boolean(spec.devanagari),
            license: "SIL OFL 1.1",
            source: `https://fonts.google.com/specimen/${spec.gf.replace(/\s+/g, "+")}`,
          });
        } catch (err) {
          failed.push({ id: spec.id, error: err.message });
        }
      })
    );
  }

  // Preserve original FONT_SPECS ordering
  const orderMap = new Map(FONT_SPECS.map((s, idx) => [s.id, idx]));
  catalog.sort((a, b) => (orderMap.get(a.id) ?? 999) - (orderMap.get(b.id) ?? 999));

  fs.writeFileSync(CATALOG_PATH, JSON.stringify(catalog, null, 2) + "\n", "utf8");

  const licenseLines = [
    "ClipCaptions Bundled Caption Fonts — SIL Open Font License (OFL 1.1)",
    "",
    "All caption fonts bundled in public/fonts/ are redistributable open-source",
    "fonts licensed under the SIL Open Font License, Version 1.1",
    "(https://openfontlicense.org), sourced from Google Fonts:",
    "",
    ...catalog.map(
      (f, idx) =>
        `${idx + 1}. ${f.label} (${f.file}) — ${f.license} — ${f.source}`
    ),
    "",
  ];
  fs.writeFileSync(LICENSES_PATH, licenseLines.join("\n"), "utf8");

  console.log(
    JSON.stringify(
      {
        totalShipped: catalog.length,
        devanagariCount: catalog.filter((f) => f.supportsDevanagari).length,
        failedCount: failed.length,
        failed,
      },
      null,
      2
    )
  );
  if (catalog.length < 101) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
