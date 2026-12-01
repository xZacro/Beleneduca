import { useState } from "react";

import foundationLogo from "../../assets/belen-logo.png";
import cace from "../../assets/schools/cace.png";
import camv from "../../assets/schools/camv.png";
import ccoc from "../../assets/schools/ccoc.png";
import cjff from "../../assets/schools/cjff.png";
import cjlu from "../../assets/schools/cjlu.png";
import cjmc from "../../assets/schools/cjmc.png";
import cls from "../../assets/schools/cls.png";
import cpd from "../../assets/schools/cpd.png";
import crsh from "../../assets/schools/crsh.png";
import csah from "../../assets/schools/csah.png";
import csdm from "../../assets/schools/csdm.png";
import csfa from "../../assets/schools/csfa.png";
import { normalizeSchoolCode } from "./schools";

type LogoSource = { src: string; width: number; height: number; viewBox: string };

// The official PNGs combine the Foundation and school marks. Show the school
// viewport without changing the image bytes. Sources: docs/school-logo-sources.json.
const logos: Record<string, LogoSource> = {
  CC: { src: foundationLogo, width: 218, height: 112, viewBox: "0 0 218 112" },
  CACE: { src: cace, width: 650, height: 324, viewBox: "381 28 268 268" },
  CAMV: { src: camv, width: 300, height: 150, viewBox: "176 22 124 111" },
  CCOC: { src: ccoc, width: 650, height: 324, viewBox: "383 29 266 267" },
  CJFF: { src: cjff, width: 650, height: 324, viewBox: "381 28 268 268" },
  CJLU: { src: cjlu, width: 650, height: 324, viewBox: "397 15 251 298" },
  CJMC: { src: cjmc, width: 300, height: 150, viewBox: "177 13 122 122" },
  CLS: { src: cls, width: 300, height: 150, viewBox: "177 13 122 122" },
  CPD: { src: cpd, width: 300, height: 150, viewBox: "179 14 120 120" },
  CRSH: { src: crsh, width: 650, height: 324, viewBox: "383 29 266 266" },
  CSAH: { src: csah, width: 650, height: 324, viewBox: "404 9 241 306" },
  CSDM: { src: csdm, width: 650, height: 324, viewBox: "382 28 266 268" },
  CSFA: { src: csfa, width: 650, height: 324, viewBox: "381 28 268 269" },
};

export default function SchoolLogo({ code, className = "" }: { code: string; className?: string }) {
  const normalizedCode = normalizeSchoolCode(code);
  const logo = logos[normalizedCode];
  const [failedSource, setFailedSource] = useState<string | null>(null);

  return (
    <span aria-hidden="true" data-school-logo={normalizedCode} className={`flex h-14 w-14 shrink-0 items-center justify-center ${className}`}>
      {logo && failedSource !== logo.src ? (
        <svg viewBox={logo.viewBox} preserveAspectRatio="xMidYMid meet" focusable="false" className="block h-full w-full overflow-hidden">
          <image href={logo.src} width={logo.width} height={logo.height} onError={() => setFailedSource(logo.src)} />
        </svg>
      ) : (
        <span className="flex h-full w-full items-center justify-center rounded-xl bg-slate-100 text-xs font-semibold text-slate-600">{normalizedCode.slice(0, 4) || "?"}</span>
      )}
    </span>
  );
}
