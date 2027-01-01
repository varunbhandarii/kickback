import localFont from "next/font/local";
// Shipped with the app, so pages never fetch a font from another company.
// Licences: src/fonts/LICENSES.txt
export const displayFont = localFont({
  src: "../fonts/archivo-latin.woff2",
  weight: "100 900",
  declarations: [{ prop: "font-stretch", value: "62% 125%" }],
  variable: "--kb-font-display",
  display: "swap",
});

export const sansFont = localFont({
  src: "../fonts/instrument-sans-latin.woff2",
  weight: "400 700",
  declarations: [{ prop: "font-stretch", value: "75% 100%" }],
  variable: "--kb-font-sans",
  display: "swap",
});

export const monoFont = localFont({
  src: [
    { path: "../fonts/ibm-plex-mono-latin-400.woff2", weight: "400" },
    { path: "../fonts/ibm-plex-mono-latin-500.woff2", weight: "500" },
    { path: "../fonts/ibm-plex-mono-latin-600.woff2", weight: "600" },
  ],
  variable: "--kb-font-mono",
  display: "swap",
});
