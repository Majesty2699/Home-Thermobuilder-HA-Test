# Third-party notices / Hinweise zu Drittsoftware

The ThermoBuilder core license does not apply to the separately licensed third-party components below. Their original terms, copyright notices and grants remain applicable; they may be used, modified or redistributed according to their respective licenses. The original license files are included in this installation directory.

| Component | Source and version | License and included notice |
| --- | --- | --- |
| Three.js | [r180](https://github.com/mrdoob/three.js/tree/r180) | MIT, [`www/three/LICENSE`](www/three/LICENSE) |
| SunCalc | [2.1.4](https://github.com/mourner/suncalc/tree/v2.1.4) | BSD-2-Clause, [`www/studio/vendor/suncalc-2.1.4/LICENSE`](www/studio/vendor/suncalc-2.1.4/LICENSE) |
| PDF.js distribution | [6.5.438](https://github.com/mozilla/pdf.js/tree/v6.5.438) | Apache-2.0, [`www/pdfjs/LICENSE`](www/pdfjs/LICENSE) |
| Adobe CMaps bundled with PDF.js | [PDF.js external resources](https://github.com/mozilla/pdf.js/tree/v6.5.438/external) | separate BSD-style notice, [`www/pdfjs/cmaps/LICENSE`](www/pdfjs/cmaps/LICENSE) |
| ICC profiles bundled with PDF.js | PDF.js 6.5.438 | CC0, [`www/pdfjs/iccs/LICENSE`](www/pdfjs/iccs/LICENSE) |
| Foxit/PDFium standard fonts in PDF.js | PDF.js 6.5.438 | separate notice, [`www/pdfjs/standard_fonts/LICENSE_FOXIT`](www/pdfjs/standard_fonts/LICENSE_FOXIT) |
| Liberation Sans 1.07.4 | [PDF.js standard fonts, original version documented](https://github.com/mozilla/pdf.js/blob/v6.5.438/external/standard_fonts/README.md) | GPL v2 with font exception, [`www/pdfjs/standard_fonts/LICENSE_LIBERATION`](www/pdfjs/standard_fonts/LICENSE_LIBERATION); complete corresponding source below |
| WASM image decoders and color management bundled with PDF.js | PDF.js 6.5.438 | original licenses: [JBIG2](www/pdfjs/wasm/LICENSE_JBIG2), [OpenJPEG](www/pdfjs/wasm/LICENSE_OPENJPEG), [QCMS](www/pdfjs/wasm/LICENSE_QCMS), [PDF.js JBIG2](www/pdfjs/wasm/LICENSE_PDFJS_JBIG2), [PDF.js OpenJPEG](www/pdfjs/wasm/LICENSE_PDFJS_OPENJPEG), [PDF.js QCMS](www/pdfjs/wasm/LICENSE_PDFJS_QCMS) |

## Liberation Sans 1.07.4 — corresponding source code

The four Liberation Sans TTFs supplied by PDF.js 6.5.438 are byte-identical to the files at its published tag and are documented upstream as the unmodified original Liberation 1.07.4 fonts. The GNU GPL v2 and the font exception apply to the font component independently, including its corresponding source and any subsequent redistribution/modification under the font license.

The complete original source distribution, including copyright/terms, SFD font sources, build scripts and Makefile, is included alongside this integration: [liberation-fonts-1.07.4.orig.tar.gz](third_party_sources/liberation-fonts-1.07.4.orig.tar.gz), 2,937,949 bytes; SHA-256 `ad98b7498dc2992f7f0868f79b65ce4a720a3acdb63ab3f1f1cb6881117a5406`.

Original download: [Debian archive](https://archive.debian.org/debian/pool/main/f/fonts-liberation/fonts-liberation_1.07.4.orig.tar.gz); matching checksum in [Debian source metadata](https://archive.debian.org/debian/pool/main/f/fonts-liberation/fonts-liberation_1.07.4-11.dsc). No modification to these font sources or the bundled TTFs was performed. To build the original fonts, extract the archive and run `make build` in the extracted directory with FontForge installed (see the included Makefile and font export scripts). The source archive is not used by ThermoBuilder at runtime.

Herstellerangaben und Normverweise in ThermoBuilder sind keine eigene Lizenz an fremden Daten, Marken, Dokumentationen oder Normtexten. Eigenständige Rechte Dritter bleiben unberührt.
