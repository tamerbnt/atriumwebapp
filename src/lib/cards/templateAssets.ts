// Auto-generated from Atrium QRCards design reference boards (Series 1 & Series 2)
// Pure SVG ornament markup + per-template <defs> dependencies (no sample QR, no sample names).

export interface CardTemplateAsset {
  key: string;
  cssClass: string;
  series: 1 | 2;
  ornInner: string;
  defIds: string[];
  defsXml: string;
}

export const ATRIUM_MARK_SYMBOL_SVG =
  '<symbol id="atrium-mk" viewBox="0 0 44 44"><rect x="0" y="0" width="10" height="10" rx="1.5" /><rect x="34" y="0" width="10" height="10" rx="1.5" /><rect x="0" y="34" width="10" height="10" rx="1.5" /><rect x="34" y="34" width="10" height="10" rx="1.5" /><path d="M10 12.5a2.5 2.5 0 012.5-2.5h19a2.5 2.5 0 012.5 2.5v19a2.5 2.5 0 01-2.5 2.5h-19A2.5 2.5 0 0110 31.5zM14 14v16h16V14z" fill-rule="evenodd" /></symbol>';

export const CARD_TEMPLATE_ASSETS: Record<string, CardTemplateAsset> = {
  "s1-roman": {
    "key": "s1-roman",
    "cssClass": "k-roman",
    "series": 1,
    "ornInner": "<rect x=\"0\" y=\"0\" width=\"296\" height=\"9\" fill=\"url(#mea)\"></rect><rect x=\"0\" y=\"178\" width=\"296\" height=\"9\" fill=\"url(#mea)\"></rect><g fill=\"none\" stroke=\"var(--bd)\" stroke-width=\"1.2\" opacity=\".22\"><path d=\"M16 150v-22a11 11 0 0 1 22 0v22M38 150v-22a11 11 0 0 1 22 0v22M60 150v-22a11 11 0 0 1 22 0v22\"></path><path d=\"M12 150h74\"></path></g><text x=\"148\" y=\"171\" text-anchor=\"middle\" font-family=\"Cinzel\" font-size=\"7\" letter-spacing=\"2\" fill=\"var(--bd)\" opacity=\".7\">MMXXVI</text>",
    "defIds": [
      "mea"
    ],
    "defsXml": "<pattern id=\"mea\" width=\"12\" height=\"9\" patternUnits=\"userSpaceOnUse\"><path d=\"M1 8V1H10V7H4V4H7\" fill=\"none\" stroke=\"var(--bd)\" stroke-width=\"1.2\"></path></pattern>"
  },
  "s1-byz": {
    "key": "s1-byz",
    "cssClass": "k-byz",
    "series": 1,
    "ornInner": "<g fill=\"none\" stroke=\"#D4AF37\"><circle cx=\"234\" cy=\"78\" r=\"64\" stroke-width=\"1.6\"></circle><circle cx=\"234\" cy=\"78\" r=\"58\" stroke-width=\"3\" stroke-dasharray=\"2.2 3\"></circle><circle cx=\"234\" cy=\"78\" r=\"68\" stroke-width=\".8\" opacity=\".6\"></circle></g><rect x=\"7\" y=\"7\" width=\"282\" height=\"173\" rx=\"6\" fill=\"none\" stroke=\"#D4AF37\" stroke-width=\"1\" opacity=\".8\"></rect><rect x=\"11\" y=\"11\" width=\"274\" height=\"165\" rx=\"4\" fill=\"none\" stroke=\"#D4AF37\" stroke-width=\".6\" stroke-dasharray=\"1.5 2.5\" opacity=\".7\"></rect>",
    "defIds": [],
    "defsXml": ""
  },
  "s1-goth": {
    "key": "s1-goth",
    "cssClass": "k-goth",
    "series": 1,
    "ornInner": "<g fill=\"none\" stroke=\"#C9A24B\" stroke-width=\".9\" opacity=\".3\"><path d=\"M10 187V96a40 40 0 0 1 80 0v91\"></path><path d=\"M20 187V98a30 30 0 0 1 60 0v89\"></path><path d=\"M50 56v131\"></path></g><g fill=\"none\" stroke=\"#C9A24B\" stroke-width=\".9\" opacity=\".7\"><circle cx=\"234\" cy=\"78\" r=\"66\"></circle><circle cx=\"234\" cy=\"78\" r=\"60\"></circle><circle cx=\"234\" cy=\"78\" r=\"22\"></circle><circle cx=\"278.0\" cy=\"78.0\" r=\"9\"></circle><circle cx=\"272.1\" cy=\"100.0\" r=\"9\"></circle><circle cx=\"256.0\" cy=\"116.1\" r=\"9\"></circle><circle cx=\"234.0\" cy=\"122.0\" r=\"9\"></circle><circle cx=\"212.0\" cy=\"116.1\" r=\"9\"></circle><circle cx=\"195.9\" cy=\"100.0\" r=\"9\"></circle><circle cx=\"190.0\" cy=\"78.0\" r=\"9\"></circle><circle cx=\"195.9\" cy=\"56.0\" r=\"9\"></circle><circle cx=\"212.0\" cy=\"39.9\" r=\"9\"></circle><circle cx=\"234.0\" cy=\"34.0\" r=\"9\"></circle><circle cx=\"256.0\" cy=\"39.9\" r=\"9\"></circle><circle cx=\"272.1\" cy=\"56.0\" r=\"9\"></circle><path d=\"M258.0 78.0L269.0 78.0\"></path><path d=\"M254.8 90.0L264.3 95.5\"></path><path d=\"M246.0 98.8L251.5 108.3\"></path><path d=\"M234.0 102.0L234.0 113.0\"></path><path d=\"M222.0 98.8L216.5 108.3\"></path><path d=\"M213.2 90.0L203.7 95.5\"></path><path d=\"M210.0 78.0L199.0 78.0\"></path><path d=\"M213.2 66.0L203.7 60.5\"></path><path d=\"M222.0 57.2L216.5 47.7\"></path><path d=\"M234.0 54.0L234.0 43.0\"></path><path d=\"M246.0 57.2L251.5 47.7\"></path><path d=\"M254.8 66.0L264.3 60.5\"></path></g><g fill=\"var(--brand)\" opacity=\".32\"><circle cx=\"278.0\" cy=\"78.0\" r=\"8\"></circle><circle cx=\"256.0\" cy=\"116.1\" r=\"8\"></circle><circle cx=\"212.0\" cy=\"116.1\" r=\"8\"></circle><circle cx=\"190.0\" cy=\"78.0\" r=\"8\"></circle><circle cx=\"212.0\" cy=\"39.9\" r=\"8\"></circle><circle cx=\"256.0\" cy=\"39.9\" r=\"8\"></circle></g>",
    "defIds": [],
    "defsXml": ""
  },
  "s1-ren": {
    "key": "s1-ren",
    "cssClass": "k-ren",
    "series": 1,
    "ornInner": "<rect x=\"8\" y=\"8\" width=\"280\" height=\"171\" rx=\"5\" fill=\"none\" stroke=\"#6E5530\" stroke-width=\"1.1\" opacity=\".7\"></rect><rect x=\"12\" y=\"12\" width=\"272\" height=\"163\" rx=\"3\" fill=\"none\" stroke=\"#6E5530\" stroke-width=\".6\" opacity=\".6\"></rect><circle cx=\"8\" cy=\"8\" r=\"3.2\" fill=\"#6E5530\" opacity=\".75\"></circle><circle cx=\"288\" cy=\"8\" r=\"3.2\" fill=\"#6E5530\" opacity=\".75\"></circle><circle cx=\"8\" cy=\"179\" r=\"3.2\" fill=\"#6E5530\" opacity=\".75\"></circle><circle cx=\"288\" cy=\"179\" r=\"3.2\" fill=\"#6E5530\" opacity=\".75\"></circle><g fill=\"none\" stroke=\"#6E5530\" stroke-width=\".7\" opacity=\".22\"><rect x=\"14\" y=\"100\" width=\"122\" height=\"75\"></rect><path d=\"M76 100v75M76 146h60M105 146v29\"></path><path d=\"M76 100A75 75 0 0 1 14 175\"></path><path d=\"M136 175A46 46 0 0 1 90 146\"></path></g><g><circle cx=\"168\" cy=\"156\" r=\"12\" fill=\"var(--brand)\"></circle><circle cx=\"168\" cy=\"156\" r=\"12\" fill=\"none\" stroke=\"#000\" stroke-opacity=\".25\" stroke-width=\"1\"></circle><circle cx=\"168\" cy=\"156\" r=\"7.5\" fill=\"none\" stroke=\"var(--bi)\" stroke-opacity=\".5\" stroke-width=\".8\"></circle></g>",
    "defIds": [],
    "defsXml": ""
  },
  "s1-bar": {
    "key": "s1-bar",
    "cssClass": "k-bar",
    "series": 1,
    "ornInner": "<g fill=\"none\" stroke=\"#E2C275\" stroke-width=\"1.3\"><g><path d=\"M6 6C6 26 26 28 28 14C29 7 20 6 19 12C18 17 24 18 25 14\"></path><path d=\"M30 6H80M6 30V70\"></path><path d=\"M12 12C20 12 30 8 44 8\" opacity=\".6\"></path></g><g transform=\"translate(296 0) scale(-1 1)\"><path d=\"M6 6C6 26 26 28 28 14C29 7 20 6 19 12C18 17 24 18 25 14\"></path><path d=\"M30 6H80M6 30V70\"></path><path d=\"M12 12C20 12 30 8 44 8\" opacity=\".6\"></path></g><g transform=\"translate(0 187) scale(1 -1)\"><path d=\"M6 6C6 26 26 28 28 14C29 7 20 6 19 12C18 17 24 18 25 14\"></path><path d=\"M30 6H80M6 30V70\"></path><path d=\"M12 12C20 12 30 8 44 8\" opacity=\".6\"></path></g><g transform=\"translate(296 187) scale(-1 -1)\"><path d=\"M6 6C6 26 26 28 28 14C29 7 20 6 19 12C18 17 24 18 25 14\"></path><path d=\"M30 6H80M6 30V70\"></path><path d=\"M12 12C20 12 30 8 44 8\" opacity=\".6\"></path></g><rect x=\"9\" y=\"9\" width=\"278\" height=\"169\" rx=\"9\" stroke-width=\".7\" opacity=\".6\"></rect></g>",
    "defIds": [],
    "defsXml": ""
  },
  "s1-neo": {
    "key": "s1-neo",
    "cssClass": "k-neo",
    "series": 1,
    "ornInner": "<g fill=\"none\" stroke=\"var(--bd)\" stroke-width=\".9\" opacity=\".7\"><rect x=\"7\" y=\"7\" width=\"282\" height=\"173\" rx=\"7\"></rect><rect x=\"11\" y=\"11\" width=\"274\" height=\"165\" rx=\"4\" stroke-width=\".5\"></rect></g><g fill=\"none\" stroke=\"var(--bd)\" stroke-width=\"1\" opacity=\".75\"><path d=\"M174 168l22-12 22 12z\"></path><path d=\"M178 168v11M186 168v11M194 168v11M202 168v11M210 168v11M172 180h48\"></path></g>",
    "defIds": [],
    "defsXml": ""
  },
  "s1-ind": {
    "key": "s1-ind",
    "cssClass": "k-ind",
    "series": 1,
    "ornInner": "<rect x=\"0\" y=\"0\" width=\"296\" height=\"10\" fill=\"url(#haz)\"></rect><circle cx=\"10\" cy=\"22\" r=\"3\" fill=\"url(#rv)\"></circle><circle cx=\"286\" cy=\"22\" r=\"3\" fill=\"url(#rv)\"></circle><circle cx=\"10\" cy=\"177\" r=\"3\" fill=\"url(#rv)\"></circle><circle cx=\"286\" cy=\"177\" r=\"3\" fill=\"url(#rv)\"></circle><circle cx=\"148\" cy=\"22\" r=\"3\" fill=\"url(#rv)\"></circle><g fill=\"none\" stroke=\"#9AA0A6\" stroke-width=\"1.2\" opacity=\".35\"><circle cx=\"200\" cy=\"156\" r=\"14\"></circle><circle cx=\"200\" cy=\"156\" r=\"6\"></circle><path d=\"M214.0 156.0L219.0 156.0\" stroke-width=\"4\"></path><path d=\"M209.9 165.9L213.4 169.4\" stroke-width=\"4\"></path><path d=\"M200.0 170.0L200.0 175.0\" stroke-width=\"4\"></path><path d=\"M190.1 165.9L186.6 169.4\" stroke-width=\"4\"></path><path d=\"M186.0 156.0L181.0 156.0\" stroke-width=\"4\"></path><path d=\"M190.1 146.1L186.6 142.6\" stroke-width=\"4\"></path><path d=\"M200.0 142.0L200.0 137.0\" stroke-width=\"4\"></path><path d=\"M209.9 146.1L213.4 142.6\" stroke-width=\"4\"></path></g>",
    "defIds": [
      "haz",
      "rv"
    ],
    "defsXml": "<pattern id=\"haz\" width=\"16\" height=\"10\" patternUnits=\"userSpaceOnUse\" patternTransform=\"rotate(-45)\"><rect width=\"8\" height=\"10\" fill=\"var(--brand)\"></rect><rect x=\"8\" width=\"8\" height=\"10\" fill=\"#111\"></rect></pattern><radialGradient id=\"rv\" cx=\".35\" cy=\".35\" r=\".7\"><stop offset=\"0\" stop-color=\"#E6E8EA\"></stop><stop offset=\"1\" stop-color=\"#5B6167\"></stop></radialGradient>"
  },
  "s1-bp": {
    "key": "s1-bp",
    "cssClass": "k-bp",
    "series": 1,
    "ornInner": "<g fill=\"none\" stroke=\"#EAF2FF\" stroke-width=\".8\"><path d=\"M186 22h96M186 18v8M282 18v8\"></path><path d=\"M190 22l5-2.5v5zM278 22l-5-2.5v5z\" fill=\"#EAF2FF\"></path><path d=\"M296 34v0\"></path></g><text x=\"234\" y=\"17\" text-anchor=\"middle\" font-family=\"JetBrains Mono\" font-size=\"6\" fill=\"#EAF2FF\">96,0</text><g stroke=\"#EAF2FF\" stroke-width=\".6\" stroke-dasharray=\"8 2 1.5 2\" opacity=\".6\"><path d=\"M166 78h136M234 24v110\"></path></g><g fill=\"none\" stroke=\"#EAF2FF\" stroke-width=\".9\"><rect x=\"14\" y=\"146\" width=\"150\" height=\"28\"></rect><path d=\"M14 160h150M64 146v28M120 146v28\"></path></g><rect x=\"14\" y=\"146\" width=\"50\" height=\"14\" fill=\"var(--brand)\"></rect><text x=\"39\" y=\"156\" text-anchor=\"middle\" font-family=\"JetBrains Mono\" font-size=\"6\" fill=\"var(--bi)\">PL. 01</text><text x=\"92\" y=\"170\" text-anchor=\"middle\" font-family=\"JetBrains Mono\" font-size=\"5.5\" fill=\"#EAF2FF\">ÉCH 1:1</text><text x=\"142\" y=\"170\" text-anchor=\"middle\" font-family=\"JetBrains Mono\" font-size=\"5.5\" fill=\"#EAF2FF\">REV A</text>",
    "defIds": [],
    "defsXml": ""
  },
  "s1-nou": {
    "key": "s1-nou",
    "cssClass": "k-nou",
    "series": 1,
    "ornInner": "<g fill=\"none\" stroke=\"var(--bd)\" stroke-width=\"1.4\" stroke-linecap=\"round\"><circle cx=\"234\" cy=\"78\" r=\"64\" stroke-width=\"2.4\"></circle><circle cx=\"234\" cy=\"78\" r=\"58\" stroke-width=\"3\" stroke-dasharray=\"0.1 5.2\"></circle><path d=\"M-4 140C30 128 22 98 54 94C86 90 72 128 104 120\"></path><path d=\"M-4 164C40 156 50 138 74 142C94 146 96 160 120 156\"></path><path d=\"M104 120C112 116 118 108 116 100\"></path></g><g fill=\"var(--brand)\" opacity=\".85\"><ellipse cx=\"38\" cy=\"116\" rx=\"9\" ry=\"4.5\" transform=\"rotate(-50 38 116)\"></ellipse><ellipse cx=\"62\" cy=\"130\" rx=\"9\" ry=\"4.5\" transform=\"rotate(20 62 130)\"></ellipse><ellipse cx=\"86\" cy=\"104\" rx=\"9\" ry=\"4.5\" transform=\"rotate(-70 86 104)\"></ellipse><ellipse cx=\"94\" cy=\"150\" rx=\"8\" ry=\"4\" transform=\"rotate(10 94 150)\"></ellipse><ellipse cx=\"116\" cy=\"98\" rx=\"7\" ry=\"3.5\" transform=\"rotate(-60 116 98)\"></ellipse></g>",
    "defIds": [],
    "defsXml": ""
  },
  "s1-bau": {
    "key": "s1-bau",
    "cssClass": "k-bau",
    "series": 1,
    "ornInner": "<circle cx=\"176\" cy=\"150\" r=\"50\" fill=\"var(--brand)\"></circle><rect x=\"0\" y=\"0\" width=\"9\" height=\"187\" fill=\"#111\"></rect><polygon points=\"296,187 296,128 244,187\" fill=\"#111\"></polygon><polygon points=\"116,0 150,0 116,34\" fill=\"var(--bl)\"></polygon><g stroke=\"#111\" stroke-width=\"1.4\"><path d=\"M9 62H118M150 0L9 141\"></path></g>",
    "defIds": [],
    "defsXml": ""
  },
  "s1-dec": {
    "key": "s1-dec",
    "cssClass": "k-dec",
    "series": 1,
    "ornInner": "<g stroke=\"url(#gold)\" stroke-width=\"1\" opacity=\".5\"><path d=\"M148 187L8.0 65.0\"></path><path d=\"M148 187L28.0 65.0\"></path><path d=\"M148 187L48.0 65.0\"></path><path d=\"M148 187L68.0 65.0\"></path><path d=\"M148 187L88.0 65.0\"></path><path d=\"M148 187L108.0 65.0\"></path><path d=\"M148 187L128.0 65.0\"></path><path d=\"M148 187L148.0 65.0\"></path><path d=\"M148 187L168.0 65.0\"></path><path d=\"M148 187L188.0 65.0\"></path><path d=\"M148 187L208.0 65.0\"></path><path d=\"M148 187L228.0 65.0\"></path><path d=\"M148 187L248.0 65.0\"></path><path d=\"M148 187L268.0 65.0\"></path><path d=\"M148 187L288.0 65.0\"></path></g><g fill=\"none\" stroke=\"url(#gold)\" stroke-width=\"1.4\"><path d=\"M8 24V8h16M272 8h16v16M8 163v16h16M272 179h16v-16\"></path><path d=\"M13 29V13h16M267 13h16v16M13 158v16h16M267 174h16v-16\" stroke-width=\".8\"></path></g><rect x=\"0\" y=\"0\" width=\"8\" height=\"187\" fill=\"var(--brand)\" opacity=\".85\"></rect>",
    "defIds": [
      "gold"
    ],
    "defsXml": "<linearGradient id=\"gold\" gradientUnits=\"userSpaceOnUse\" x1=\"0\" y1=\"0\" x2=\"296\" y2=\"187\"><stop offset=\"0\" stop-color=\"#F4E3A1\"></stop><stop offset=\".5\" stop-color=\"#C8A24A\"></stop><stop offset=\"1\" stop-color=\"#8F6E22\"></stop></linearGradient>"
  },
  "s1-sw": {
    "key": "s1-sw",
    "cssClass": "k-sw",
    "series": 1,
    "ornInner": "<rect x=\"0\" y=\"0\" width=\"112\" height=\"187\" fill=\"var(--brand)\"></rect><g fill=\"var(--bi)\" opacity=\".95\"><rect x=\"47.5\" y=\"80\" width=\"9\" height=\"28\" rx=\"1.5\"></rect><rect x=\"38\" y=\"89.5\" width=\"28\" height=\"9\" rx=\"1.5\"></rect></g><g stroke=\"#0A0A0A\" stroke-width=\".6\" opacity=\".3\"><path d=\"M112 0V187M112 30H296M112 160H296\"></path></g>",
    "defIds": [],
    "defsXml": ""
  },
  "s1-bru": {
    "key": "s1-bru",
    "cssClass": "k-bru",
    "series": 1,
    "ornInner": "<g fill=\"#000\" opacity=\".2\"><circle cx=\"24\" cy=\"30\" r=\"2.4\"></circle><circle cx=\"24\" cy=\"76\" r=\"2.4\"></circle><circle cx=\"24\" cy=\"122\" r=\"2.4\"></circle><circle cx=\"24\" cy=\"168\" r=\"2.4\"></circle><circle cx=\"72\" cy=\"30\" r=\"2.4\"></circle><circle cx=\"72\" cy=\"76\" r=\"2.4\"></circle><circle cx=\"72\" cy=\"122\" r=\"2.4\"></circle><circle cx=\"72\" cy=\"168\" r=\"2.4\"></circle><circle cx=\"120\" cy=\"30\" r=\"2.4\"></circle><circle cx=\"120\" cy=\"76\" r=\"2.4\"></circle><circle cx=\"120\" cy=\"122\" r=\"2.4\"></circle><circle cx=\"120\" cy=\"168\" r=\"2.4\"></circle><circle cx=\"168\" cy=\"30\" r=\"2.4\"></circle><circle cx=\"168\" cy=\"76\" r=\"2.4\"></circle><circle cx=\"168\" cy=\"122\" r=\"2.4\"></circle><circle cx=\"168\" cy=\"168\" r=\"2.4\"></circle><circle cx=\"216\" cy=\"30\" r=\"2.4\"></circle><circle cx=\"216\" cy=\"76\" r=\"2.4\"></circle><circle cx=\"216\" cy=\"122\" r=\"2.4\"></circle><circle cx=\"216\" cy=\"168\" r=\"2.4\"></circle><circle cx=\"264\" cy=\"30\" r=\"2.4\"></circle><circle cx=\"264\" cy=\"76\" r=\"2.4\"></circle><circle cx=\"264\" cy=\"122\" r=\"2.4\"></circle><circle cx=\"264\" cy=\"168\" r=\"2.4\"></circle></g><g fill=\"none\" stroke=\"#000\" stroke-width=\"3\"><rect x=\"1.5\" y=\"1.5\" width=\"293\" height=\"184\"></rect></g><rect x=\"136\" y=\"38\" width=\"100\" height=\"100\" fill=\"var(--brand)\" stroke=\"#000\" stroke-width=\"3\"></rect><rect x=\"0\" y=\"0\" width=\"296\" height=\"187\" fill=\"none\"></rect>",
    "defIds": [],
    "defsXml": ""
  },
  "s1-met": {
    "key": "s1-met",
    "cssClass": "k-met",
    "series": 1,
    "ornInner": "<circle cx=\"14\" cy=\"14\" r=\"4.4\" fill=\"url(#scr)\" stroke=\"#5A6168\" stroke-width=\".6\"></circle><path d=\"M11 16L16 11\" stroke=\"#3C4248\" stroke-width=\"1.1\"></path><circle cx=\"282\" cy=\"14\" r=\"4.4\" fill=\"url(#scr)\" stroke=\"#5A6168\" stroke-width=\".6\"></circle><path d=\"M279 16L284 11\" stroke=\"#3C4248\" stroke-width=\"1.1\"></path><circle cx=\"14\" cy=\"173\" r=\"4.4\" fill=\"url(#scr)\" stroke=\"#5A6168\" stroke-width=\".6\"></circle><path d=\"M11 175L16 170\" stroke=\"#3C4248\" stroke-width=\"1.1\"></path><circle cx=\"282\" cy=\"173\" r=\"4.4\" fill=\"url(#scr)\" stroke=\"#5A6168\" stroke-width=\".6\"></circle><path d=\"M279 175L284 170\" stroke=\"#3C4248\" stroke-width=\"1.1\"></path><rect x=\"26\" y=\"0\" width=\"244\" height=\"5\" fill=\"url(#anod)\"></rect>",
    "defIds": [
      "scr",
      "anod"
    ],
    "defsXml": "<radialGradient id=\"scr\" cx=\".35\" cy=\".35\" r=\".8\"><stop offset=\"0\" stop-color=\"#F2F4F5\"></stop><stop offset=\"1\" stop-color=\"#8B9298\"></stop></radialGradient><linearGradient id=\"anod\" gradientUnits=\"userSpaceOnUse\" x1=\"26\" y1=\"0\" x2=\"270\" y2=\"0\"><stop offset=\"0\" stop-color=\"var(--bd)\"></stop><stop offset=\".35\" stop-color=\"var(--bl)\"></stop><stop offset=\".6\" stop-color=\"var(--brand)\"></stop><stop offset=\"1\" stop-color=\"var(--bd)\"></stop></linearGradient>"
  },
  "s1-dc": {
    "key": "s1-dc",
    "cssClass": "k-dc",
    "series": 1,
    "ornInner": "<polygon points=\"0,0 150,0 92,70 0,46\" fill=\"#0A0A0A\"></polygon><polygon points=\"120,0 296,0 296,38 150,24\" fill=\"var(--brand)\"></polygon><polygon points=\"0,187 90,150 118,187\" fill=\"var(--brand)\"></polygon><polygon points=\"296,187 296,150 250,187\" fill=\"#0A0A0A\"></polygon><g fill=\"none\" stroke=\"#0A0A0A\" stroke-width=\"1.2\"><polygon points=\"6,6 126,6 76,68 6,46\" transform=\"translate(5 5)\" opacity=\".5\"></polygon><path d=\"M0 100L296 78M40 187L240 0\" opacity=\".45\"></path></g><polygon points=\"146,50 244,36 252,134 150,148\" fill=\"#0A0A0A\" opacity=\".9\"></polygon>",
    "defIds": [],
    "defsXml": ""
  },
  "s1-fut": {
    "key": "s1-fut",
    "cssClass": "k-fut",
    "series": 1,
    "ornInner": "<g stroke=\"var(--brand)\" stroke-width=\".8\" fill=\"none\" opacity=\".55\"><path d=\"M0 101.7H296\"></path><path d=\"M0 106.8H296\"></path><path d=\"M0 115.3H296\"></path><path d=\"M0 127.2H296\"></path><path d=\"M0 142.5H296\"></path><path d=\"M0 161.2H296\"></path><path d=\"M0 183.3H296\"></path><path d=\"M148 100L-158.0 187\"></path><path d=\"M148 100L-124.0 187\"></path><path d=\"M148 100L-90.0 187\"></path><path d=\"M148 100L-56.0 187\"></path><path d=\"M148 100L-22.0 187\"></path><path d=\"M148 100L12.0 187\"></path><path d=\"M148 100L46.0 187\"></path><path d=\"M148 100L80.0 187\"></path><path d=\"M148 100L114.0 187\"></path><path d=\"M148 100L148.0 187\"></path><path d=\"M148 100L182.0 187\"></path><path d=\"M148 100L216.0 187\"></path><path d=\"M148 100L250.0 187\"></path><path d=\"M148 100L284.0 187\"></path><path d=\"M148 100L318.0 187\"></path><path d=\"M148 100L352.0 187\"></path><path d=\"M148 100L386.0 187\"></path><path d=\"M148 100L420.0 187\"></path><path d=\"M148 100L454.0 187\"></path></g><g fill=\"none\" stroke=\"var(--bl)\" stroke-width=\"1.6\"><path d=\"M8 26V8h18M270 8h18v18M8 161v18h18M270 179h18v-18\"></path></g><path d=\"M30 8H266\" stroke=\"var(--brand)\" stroke-width=\"1\" opacity=\".7\"></path>",
    "defIds": [],
    "defsXml": ""
  },
  "s2-egy": {
    "key": "s2-egy",
    "cssClass": "k-egy",
    "series": 2,
    "ornInner": "<rect x=\"0\" y=\"0\" width=\"296\" height=\"14\" fill=\"var(--bd)\"></rect><rect x=\"0\" y=\"0\" width=\"296\" height=\"14\" fill=\"url(#egy)\"></rect><rect x=\"0\" y=\"173\" width=\"296\" height=\"14\" fill=\"var(--bd)\"></rect><rect x=\"0\" y=\"173\" width=\"296\" height=\"14\" fill=\"url(#egy)\"></rect><g stroke=\"#C79A2E\" stroke-width=\"1\"><path d=\"M0 16.5H296M0 170.5H296\"></path></g><g fill=\"none\" stroke=\"var(--bd)\" stroke-width=\".9\" opacity=\".7\"><circle cx=\"234\" cy=\"78\" r=\"64\"></circle><circle cx=\"234\" cy=\"78\" r=\"58\" stroke-dasharray=\"1 3\"></circle></g><g stroke=\"var(--bd)\" stroke-width=\".9\" opacity=\".6\"><path d=\"M300.0 78.0L308.0 78.0\"></path><path d=\"M297.8 95.1L305.5 97.2\"></path><path d=\"M291.2 111.0L298.1 115.0\"></path><path d=\"M280.7 124.7L286.3 130.3\"></path><path d=\"M267.0 135.2L271.0 142.1\"></path><path d=\"M251.1 141.8L253.2 149.5\"></path><path d=\"M234.0 144.0L234.0 152.0\"></path><path d=\"M216.9 141.8L214.8 149.5\"></path><path d=\"M201.0 135.2L197.0 142.1\"></path><path d=\"M187.3 124.7L181.7 130.3\"></path><path d=\"M176.8 111.0L169.9 115.0\"></path><path d=\"M170.2 95.1L162.5 97.2\"></path><path d=\"M168.0 78.0L160.0 78.0\"></path><path d=\"M170.2 60.9L162.5 58.8\"></path><path d=\"M176.8 45.0L169.9 41.0\"></path><path d=\"M187.3 31.3L181.7 25.7\"></path><path d=\"M201.0 20.8L197.0 13.9\"></path><path d=\"M216.9 14.2L214.8 6.5\"></path><path d=\"M234.0 12.0L234.0 4.0\"></path><path d=\"M251.1 14.2L253.2 6.5\"></path><path d=\"M267.0 20.8L271.0 13.9\"></path><path d=\"M280.7 31.3L286.3 25.7\"></path><path d=\"M291.2 45.0L298.1 41.0\"></path><path d=\"M297.8 60.9L305.5 58.8\"></path></g>",
    "defIds": [
      "egy"
    ],
    "defsXml": "<pattern id=\"egy\" width=\"24\" height=\"14\" patternUnits=\"userSpaceOnUse\"><circle cx=\"5\" cy=\"7\" r=\"2.4\" fill=\"#E2B84A\"></circle><path d=\"M10 10l2-6 2 6 2-6 2 6\" fill=\"none\" stroke=\"#E2B84A\" stroke-width=\"1.2\"></path><rect x=\"21\" y=\"3\" width=\"1.8\" height=\"8\" fill=\"#E2B84A\"></rect></pattern>"
  },
  "s2-isl": {
    "key": "s2-isl",
    "cssClass": "k-isl",
    "series": 2,
    "ornInner": "<rect width=\"296\" height=\"187\" fill=\"url(#isl)\" opacity=\".5\"></rect><polygon points=\"234.0,-2.0 257.0,22.6 290.6,21.4 289.4,55.0 314.0,78.0 289.4,101.0 290.6,134.6 257.0,133.4 234.0,158.0 211.0,133.4 177.4,134.6 178.6,101.0 154.0,78.0 178.6,55.0 177.4,21.4 211.0,22.6\" fill=\"var(--bd)\" stroke=\"#E9C874\" stroke-width=\"1.3\" opacity=\".95\"></polygon><polygon points=\"260.8,13.3 280.7,31.3 298.7,51.2 300.0,78.0 298.7,104.8 280.7,124.7 260.8,142.7 234.0,144.0 207.2,142.7 187.3,124.7 169.3,104.8 168.0,78.0 169.3,51.2 187.3,31.3 207.2,13.3 234.0,12.0\" fill=\"none\" stroke=\"#E9C874\" stroke-width=\".8\" opacity=\".8\"></polygon><rect x=\"6\" y=\"6\" width=\"284\" height=\"175\" rx=\"6\" fill=\"none\" stroke=\"#E9C874\" stroke-width=\"1\" opacity=\".85\"></rect><rect x=\"10\" y=\"10\" width=\"276\" height=\"167\" rx=\"4\" fill=\"none\" stroke=\"#E9C874\" stroke-width=\".5\" opacity=\".7\"></rect>",
    "defIds": [
      "isl"
    ],
    "defsXml": "<pattern id=\"isl\" width=\"28\" height=\"28\" patternUnits=\"userSpaceOnUse\"><path d=\"M14 3l3.2 7.8L25 14l-7.8 3.2L14 25l-3.2-7.8L3 14l7.8-3.2z\" fill=\"none\" stroke=\"#E9C874\" stroke-width=\".8\"></path><path d=\"M0 0l3 3-3 3-3-3zM28 0l3 3-3 3-3-3zM0 28l3 3-3 3-3-3zM28 28l3 3-3 3-3-3z\" fill=\"#E9C874\" opacity=\".6\"></path></pattern>"
  },
  "s2-jp": {
    "key": "s2-jp",
    "cssClass": "k-jp",
    "series": 2,
    "ornInner": "<rect x=\"168\" y=\"134\" width=\"128\" height=\"53\" fill=\"url(#sei)\" opacity=\".5\"></rect><rect x=\"8\" y=\"0\" width=\"2.5\" height=\"187\" fill=\"var(--brand)\"></rect><g><rect x=\"150\" y=\"146\" width=\"22\" height=\"22\" rx=\"3\" fill=\"var(--brand)\"></rect><circle cx=\"161\" cy=\"157\" r=\"6\" fill=\"none\" stroke=\"var(--bi)\" stroke-width=\"1.6\"></circle><circle cx=\"161\" cy=\"157\" r=\"1.8\" fill=\"var(--bi)\"></circle></g>",
    "defIds": [
      "sei"
    ],
    "defsXml": "<pattern id=\"sei\" width=\"20\" height=\"10\" patternUnits=\"userSpaceOnUse\"><g fill=\"none\" stroke=\"var(--bd)\" stroke-width=\".7\"><circle cx=\"0\" cy=\"10\" r=\"10\"></circle><circle cx=\"0\" cy=\"10\" r=\"7\"></circle><circle cx=\"0\" cy=\"10\" r=\"4\"></circle><circle cx=\"20\" cy=\"10\" r=\"10\"></circle><circle cx=\"20\" cy=\"10\" r=\"7\"></circle><circle cx=\"20\" cy=\"10\" r=\"4\"></circle><circle cx=\"10\" cy=\"5\" r=\"10\"></circle><circle cx=\"10\" cy=\"5\" r=\"7\"></circle><circle cx=\"10\" cy=\"5\" r=\"4\"></circle></g></pattern>"
  },
  "s2-roc": {
    "key": "s2-roc",
    "cssClass": "k-roc",
    "series": 2,
    "ornInner": "<g fill=\"none\" stroke=\"#B98368\" stroke-width=\"1.4\" stroke-linecap=\"round\"><path d=\"M8 46C6 22 26 8 50 10C38 14 32 24 36 34C26 28 14 34 8 46Z\"></path><path d=\"M12 14C22 10 34 8 44 10\"></path><path d=\"M288 150C290 168 270 180 248 178C262 172 268 164 264 154C276 160 284 156 288 150Z\"></path><path d=\"M120 187a28 28 0 0 1 56 0Z\"></path><path d=\"M148 187L123.8 173.0\"></path><path d=\"M148 187L134.0 162.8\"></path><path d=\"M148 187L148.0 159.0\"></path><path d=\"M148 187L162.0 162.8\"></path><path d=\"M148 187L172.2 173.0\"></path><path d=\"M148 187L176.0 187.0\"></path></g><g fill=\"var(--bl)\" opacity=\".8\"><ellipse cx=\"60\" cy=\"24\" rx=\"10\" ry=\"4\" transform=\"rotate(-25 60 24)\"></ellipse><ellipse cx=\"270\" cy=\"168\" rx=\"9\" ry=\"4\" transform=\"rotate(30 270 168)\"></ellipse></g>",
    "defIds": [],
    "defsXml": ""
  },
  "s2-acr": {
    "key": "s2-acr",
    "cssClass": "k-acr",
    "series": 2,
    "ornInner": "<rect width=\"296\" height=\"187\" fill=\"url(#acr)\"></rect><rect x=\"3\" y=\"3\" width=\"290\" height=\"181\" rx=\"8\" fill=\"none\" stroke=\"var(--bd)\" stroke-width=\"5\"></rect><rect x=\"9\" y=\"9\" width=\"278\" height=\"169\" rx=\"4\" fill=\"none\" stroke=\"var(--bd)\" stroke-width=\".8\" opacity=\".7\"></rect>",
    "defIds": [
      "acr"
    ],
    "defsXml": "<pattern id=\"acr\" width=\"56\" height=\"56\" patternUnits=\"userSpaceOnUse\"><g fill=\"none\" stroke=\"var(--bd)\" stroke-width=\"1\" opacity=\".5\"><path d=\"M28 56C28 42 16 36 16 22C16 12 22 6 28 0M28 56C28 42 40 36 40 22C40 12 34 6 28 0\"></path></g><g fill=\"var(--bd)\" opacity=\".28\"><ellipse cx=\"18\" cy=\"40\" rx=\"9\" ry=\"4\" transform=\"rotate(-35 18 40)\"></ellipse><ellipse cx=\"38\" cy=\"40\" rx=\"9\" ry=\"4\" transform=\"rotate(35 38 40)\"></ellipse><ellipse cx=\"16\" cy=\"22\" rx=\"8\" ry=\"3.6\" transform=\"rotate(-60 16 22)\"></ellipse><ellipse cx=\"40\" cy=\"22\" rx=\"8\" ry=\"3.6\" transform=\"rotate(60 40 22)\"></ellipse></g><circle cx=\"28\" cy=\"6\" r=\"2.4\" fill=\"var(--brand)\"></circle></pattern>"
  },
  "s2-pt": {
    "key": "s2-pt",
    "cssClass": "k-pt",
    "series": 2,
    "ornInner": "<rect x=\"2.5\" y=\"2.5\" width=\"291\" height=\"182\" rx=\"9\" fill=\"none\" stroke=\"#fff\" stroke-width=\"5\" opacity=\".9\"></rect><circle cx=\"150\" cy=\"150\" r=\"13\" fill=\"var(--brand)\" opacity=\".9\"></circle>",
    "defIds": [],
    "defsXml": ""
  },
  "s2-cub": {
    "key": "s2-cub",
    "cssClass": "k-cub",
    "series": 2,
    "ornInner": "<polygon points=\"0,0 120,0 80,70 0,50\" fill=\"#B59E6B\" stroke=\"#1A1510\" stroke-width=\"1.2\"></polygon><polygon points=\"120,0 296,0 296,60 170,40\" fill=\"#8B7A5A\" stroke=\"#1A1510\" stroke-width=\"1.2\"></polygon><polygon points=\"0,50 80,70 60,187 0,187\" fill=\"#5F5442\" stroke=\"#1A1510\" stroke-width=\"1.2\"></polygon><polygon points=\"80,70 170,40 150,130 100,150\" fill=\"#E6D9B6\" stroke=\"#1A1510\" stroke-width=\"1.2\"></polygon><polygon points=\"170,40 296,60 296,187 230,187 150,130\" fill=\"var(--brand)\" stroke=\"#1A1510\" stroke-width=\"1.2\" opacity=\".88\"></polygon><polygon points=\"60,187 100,150 150,130 230,187\" fill=\"#A38B5A\" stroke=\"#1A1510\" stroke-width=\"1.2\"></polygon><g fill=\"none\" stroke=\"#1A1510\" stroke-width=\"1\"><path d=\"M100 150A64 64 0 0 1 170 40\"></path><path d=\"M20 60L40 100M30 62L50 104M40 64L60 108\" opacity=\".5\"></path><path d=\"M200 150l20-40M210 154l20-40\" opacity=\".5\"></path></g>",
    "defIds": [],
    "defsXml": ""
  },
  "s2-con": {
    "key": "s2-con",
    "cssClass": "k-con",
    "series": 2,
    "ornInner": "<polygon points=\"0,187 0,92 118,187\" fill=\"var(--brand)\"></polygon><rect x=\"-30\" y=\"150\" width=\"360\" height=\"13\" fill=\"#111\" transform=\"rotate(-18 148 93)\"></rect><circle cx=\"258\" cy=\"158\" r=\"18\" fill=\"none\" stroke=\"#111\" stroke-width=\"3\"></circle><path d=\"M0 40L186 0\" stroke=\"#111\" stroke-width=\"1.2\"></path><path d=\"M0 46L186 6\" stroke=\"#111\" stroke-width=\".6\"></path>",
    "defIds": [],
    "defsXml": ""
  },
  "s2-ds": {
    "key": "s2-ds",
    "cssClass": "k-ds",
    "series": 2,
    "ornInner": "<rect x=\"0\" y=\"0\" width=\"182\" height=\"46\" fill=\"var(--brand)\"></rect><rect x=\"0\" y=\"164\" width=\"112\" height=\"23\" fill=\"#1E4DB7\"></rect><rect x=\"112\" y=\"164\" width=\"70\" height=\"23\" fill=\"#F2D200\"></rect><rect x=\"182\" y=\"164\" width=\"114\" height=\"23\" fill=\"#D62718\"></rect><rect x=\"180\" y=\"0\" width=\"5\" height=\"164\" fill=\"#0A0A0A\"></rect><rect x=\"0\" y=\"44\" width=\"182\" height=\"5\" fill=\"#0A0A0A\"></rect><rect x=\"0\" y=\"162\" width=\"296\" height=\"5\" fill=\"#0A0A0A\"></rect><rect x=\"110\" y=\"164\" width=\"4\" height=\"23\" fill=\"#0A0A0A\"></rect>",
    "defIds": [],
    "defsXml": ""
  },
  "s2-mcm": {
    "key": "s2-mcm",
    "cssClass": "k-mcm",
    "series": 2,
    "ornInner": "<circle cx=\"296\" cy=\"0\" r=\"54\" fill=\"var(--brand)\"></circle><g stroke=\"#D9A21B\" stroke-width=\"2.4\" stroke-linecap=\"round\" fill=\"#D9A21B\"><path d=\"M262 158L284.0 158.0\"></path><circle cx=\"284.0\" cy=\"158.0\" r=\"3\" stroke=\"none\"></circle><path d=\"M262 158L277.6 173.6\"></path><circle cx=\"277.6\" cy=\"173.6\" r=\"3\" stroke=\"none\"></circle><path d=\"M262 158L262.0 180.0\"></path><circle cx=\"262.0\" cy=\"180.0\" r=\"3\" stroke=\"none\"></circle><path d=\"M262 158L246.4 173.6\"></path><circle cx=\"246.4\" cy=\"173.6\" r=\"3\" stroke=\"none\"></circle><path d=\"M262 158L240.0 158.0\"></path><circle cx=\"240.0\" cy=\"158.0\" r=\"3\" stroke=\"none\"></circle><path d=\"M262 158L246.4 142.4\"></path><circle cx=\"246.4\" cy=\"142.4\" r=\"3\" stroke=\"none\"></circle><path d=\"M262 158L262.0 136.0\"></path><circle cx=\"262.0\" cy=\"136.0\" r=\"3\" stroke=\"none\"></circle><path d=\"M262 158L277.6 142.4\"></path><circle cx=\"277.6\" cy=\"142.4\" r=\"3\" stroke=\"none\"></circle></g><circle cx=\"262\" cy=\"158\" r=\"5\" fill=\"#D9A21B\"></circle><path d=\"M170 178C178 162 202 160 212 170C196 168 184 172 170 178Z\" fill=\"#2F7F7A\"></path><g stroke=\"#2F7F7A\" stroke-width=\"1.2\" opacity=\".6\"><path d=\"M140 140l30-14M144 148l30-14\"></path></g>",
    "defIds": [],
    "defsXml": ""
  },
  "s2-pop": {
    "key": "s2-pop",
    "cssClass": "k-pop",
    "series": 2,
    "ornInner": "<rect x=\"1.5\" y=\"1.5\" width=\"293\" height=\"184\" rx=\"10\" fill=\"none\" stroke=\"#000\" stroke-width=\"3\"></rect><polygon points=\"262.0,-14.0 266.5,0.5 276.8,-10.6 274.5,4.4 288.6,-1.2 280.0,11.3 295.1,12.4 282.0,20.0 295.1,27.6 280.0,28.7 288.6,41.2 274.5,35.6 276.8,50.6 266.5,39.5 262.0,54.0 257.5,39.5 247.2,50.6 249.5,35.6 235.4,41.2 244.0,28.7 228.9,27.6 242.0,20.0 228.9,12.4 244.0,11.3 235.4,-1.2 249.5,4.4 247.2,-10.6 257.5,0.5\" fill=\"#FFD92E\" stroke=\"#000\" stroke-width=\"2.5\"></polygon>",
    "defIds": [],
    "defsXml": ""
  },
  "s2-op": {
    "key": "s2-op",
    "cssClass": "k-op",
    "series": 2,
    "ornInner": "<circle cx=\"234\" cy=\"78\" r=\"70\" fill=\"none\" stroke=\"var(--brand)\" stroke-width=\"7\"></circle><rect x=\"1.5\" y=\"1.5\" width=\"293\" height=\"184\" rx=\"10\" fill=\"none\" stroke=\"#000\" stroke-width=\"3\"></rect>",
    "defIds": [],
    "defsXml": ""
  },
  "s2-mem": {
    "key": "s2-mem",
    "cssClass": "k-mem",
    "series": 2,
    "ornInner": "<path d=\"M18 112q6 -12 12 0t12 0t12 0t12 0t12 0\" fill=\"none\" stroke=\"#000\" stroke-width=\"2.6\" stroke-linecap=\"round\"></path><polygon points=\"150,176 172,176 161,154\" fill=\"var(--brand)\" stroke=\"#000\" stroke-width=\"2\"></polygon><polygon points=\"198,124 220,124 209,146\" fill=\"#2BB3A3\" stroke=\"#000\" stroke-width=\"2\"></polygon><circle cx=\"206\" cy=\"166\" r=\"9\" fill=\"#FFD23F\" stroke=\"#000\" stroke-width=\"2\"></circle><circle cx=\"140\" cy=\"130\" r=\"6\" fill=\"#F28AB2\" stroke=\"#000\" stroke-width=\"2\"></circle><g fill=\"#000\"><circle cx=\"196\" cy=\"10\" r=\"1.8\"></circle><circle cx=\"206\" cy=\"10\" r=\"1.8\"></circle><circle cx=\"216\" cy=\"10\" r=\"1.8\"></circle><circle cx=\"226\" cy=\"10\" r=\"1.8\"></circle><circle cx=\"236\" cy=\"10\" r=\"1.8\"></circle><circle cx=\"196\" cy=\"20\" r=\"1.8\"></circle><circle cx=\"206\" cy=\"20\" r=\"1.8\"></circle><circle cx=\"216\" cy=\"20\" r=\"1.8\"></circle></g><rect x=\"262\" y=\"132\" width=\"16\" height=\"16\" fill=\"#F28AB2\" stroke=\"#000\" stroke-width=\"2\" transform=\"rotate(18 270 140)\"></rect><path d=\"M150 112l8 -8 8 8 8 -8 8 8\" fill=\"none\" stroke=\"var(--brand)\" stroke-width=\"3\" stroke-linecap=\"round\"></path>",
    "defIds": [],
    "defsXml": ""
  },
  "s2-syn": {
    "key": "s2-syn",
    "cssClass": "k-syn",
    "series": 2,
    "ornInner": "<g fill=\"#fff\" opacity=\".8\"><circle cx=\"30\" cy=\"30\" r=\"1\"></circle><circle cx=\"90\" cy=\"18\" r=\"1.2\"></circle><circle cx=\"140\" cy=\"40\" r=\".8\"></circle><circle cx=\"270\" cy=\"14\" r=\"1\"></circle><circle cx=\"60\" cy=\"70\" r=\".9\"></circle></g><circle cx=\"148\" cy=\"118\" r=\"46\" fill=\"url(#sun)\" mask=\"url(#slit)\"></circle><path d=\"M0 126L28 106L52 122L88 98L118 124L148 112L178 126L214 100L246 124L270 108L296 124V187H0Z\" fill=\"#150826\"></path><g stroke=\"#FF4FD8\" stroke-width=\".8\" opacity=\".75\" fill=\"none\"><path d=\"M0 126H296\"></path><path d=\"M0 128.6H296\"></path><path d=\"M0 136.4H296\"></path><path d=\"M0 149.4H296\"></path><path d=\"M0 167.6H296\"></path><path d=\"M0 191.0H296\"></path><path d=\"M148 126L-192.0 187\"></path><path d=\"M148 126L-158.0 187\"></path><path d=\"M148 126L-124.0 187\"></path><path d=\"M148 126L-90.0 187\"></path><path d=\"M148 126L-56.0 187\"></path><path d=\"M148 126L-22.0 187\"></path><path d=\"M148 126L12.0 187\"></path><path d=\"M148 126L46.0 187\"></path><path d=\"M148 126L80.0 187\"></path><path d=\"M148 126L114.0 187\"></path><path d=\"M148 126L148.0 187\"></path><path d=\"M148 126L182.0 187\"></path><path d=\"M148 126L216.0 187\"></path><path d=\"M148 126L250.0 187\"></path><path d=\"M148 126L284.0 187\"></path><path d=\"M148 126L318.0 187\"></path><path d=\"M148 126L352.0 187\"></path><path d=\"M148 126L386.0 187\"></path><path d=\"M148 126L420.0 187\"></path><path d=\"M148 126L454.0 187\"></path><path d=\"M148 126L488.0 187\"></path></g>",
    "defIds": [
      "sun",
      "slit"
    ],
    "defsXml": "<linearGradient id=\"sun\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#FFE45C\"></stop><stop offset=\".55\" stop-color=\"#FF7A59\"></stop><stop offset=\"1\" stop-color=\"#FF3CAC\"></stop></linearGradient><mask id=\"slit\" maskUnits=\"userSpaceOnUse\" x=\"0\" y=\"0\" width=\"296\" height=\"187\"><rect width=\"296\" height=\"187\" fill=\"#fff\"></rect><rect y=\"112\" width=\"296\" height=\"2\" fill=\"#000\"></rect><rect y=\"119\" width=\"296\" height=\"3\" fill=\"#000\"></rect><rect y=\"127\" width=\"296\" height=\"4\" fill=\"#000\"></rect></mask>"
  },
  "s2-car": {
    "key": "s2-car",
    "cssClass": "k-car",
    "series": 2,
    "ornInner": "<rect x=\"0\" y=\"176\" width=\"296\" height=\"3\" fill=\"var(--brand)\"></rect><rect x=\"0\" y=\"181\" width=\"296\" height=\"1.5\" fill=\"var(--bl)\"></rect><g fill=\"none\" stroke=\"var(--bl)\" stroke-width=\"1.4\"><path d=\"M8 24V8h16M272 8h16v16\"></path></g>",
    "defIds": [],
    "defsXml": ""
  },
  "s2-aur": {
    "key": "s2-aur",
    "cssClass": "k-aur",
    "series": 2,
    "ornInner": "<rect x=\"8\" y=\"8\" width=\"170\" height=\"171\" rx=\"10\" fill=\"rgba(255,255,255,.10)\" stroke=\"rgba(255,255,255,.28)\" stroke-width=\"1\"></rect>",
    "defIds": [],
    "defsXml": ""
  }
};
