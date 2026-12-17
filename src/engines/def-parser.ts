/**
 * Parsers for real OpenROAD DEF layout files and OpenSTA timing reports.
 */

export interface ParsedDefComponent {
  name: string;
  macro: string;
  xUm: number;
  yUm: number;
  orient: string;
}

export interface ParsedDefResult {
  designName: string;
  dbuPerMicron: number;
  dieWidthUm: number;
  dieHeightUm: number;
  components: ParsedDefComponent[];
}

export function parseDef(defText: string): ParsedDefResult {
  const designM = defText.match(/DESIGN\s+([a-zA-Z0-9_]+)\s*;/);
  const dbuM = defText.match(/UNITS\s+DISTANCE\s+MICRONS\s+(\d+)\s*;/);
  const dbu = dbuM ? parseInt(dbuM[1], 10) : 1000;

  let dieWidthUm = 50;
  let dieHeightUm = 50;
  const dieM = defText.match(/DIEAREA\s*\(\s*(-?\d+)\s+(-?\d+)\s*\)\s*\(\s*(-?\d+)\s+(-?\d+)\s*\)/);
  if (dieM) {
    dieWidthUm = (parseInt(dieM[3], 10) - parseInt(dieM[1], 10)) / dbu;
    dieHeightUm = (parseInt(dieM[4], 10) - parseInt(dieM[2], 10)) / dbu;
  }

  const components: ParsedDefComponent[] = [];
  const compSection = defText.match(/COMPONENTS\s+\d+\s*;([\s\S]*?)END\s+COMPONENTS/);
  if (compSection) {
    const compRe = /-\s+(\S+)\s+(\S+)[\s\S]*?(?:PLACED|FIXED)\s*\(\s*(-?\d+)\s+(-?\d+)\s*\)\s*(\S+)\s*;/g;
    let cm: RegExpExecArray | null;
    while ((cm = compRe.exec(compSection[1])) !== null) {
      components.push({
        name: cm[1],
        macro: cm[2],
        xUm: parseInt(cm[3], 10) / dbu,
        yUm: parseInt(cm[4], 10) / dbu,
        orient: cm[5],
      });
    }
  }

  return {
    designName: designM ? designM[1] : "top",
    dbuPerMicron: dbu,
    dieWidthUm,
    dieHeightUm,
    components,
  };
}

export interface ParsedTimingPath {
  startpoint: string;
  endpoint: string;
  pathGroup: string;
  pathType: "min" | "max";
  arrivalNs: number | null;
  requiredNs: number | null;
  slackNs: number | null;
  met: boolean;
}

export interface ParsedOpenStaSummary {
  wnsNs: number | null;
  tnsNs: number | null;
  pathCount: number;
  paths: ParsedTimingPath[];
  rawSummaryLines: string[];
}

export function parseOpenStaReport(reportText: string): ParsedOpenStaSummary {
  const wnsM = reportText.match(/wns\s+(?:max\s+)?(-?\d+(?:\.\d+)?)/i);
  const tnsM = reportText.match(/tns\s+(?:max\s+)?(-?\d+(?:\.\d+)?)/i);

  const paths: ParsedTimingPath[] = [];
  const blocks = reportText.split(/(?=Startpoint:)/);
  for (const block of blocks) {
    if (!block.startsWith("Startpoint:")) continue;
    const spM = block.match(/Startpoint:\s+([^\n\r]+)/);
    const epM = block.match(/Endpoint:\s+([^\n\r]+)/);
    const pgM = block.match(/Path Group:\s+(\S+)/);
    const ptM = block.match(/Path Type:\s+(min|max)/i);
    const arrM = block.match(/(-?\d+(?:\.\d+)?)\s+data arrival time/);
    const reqM = block.match(/(-?\d+(?:\.\d+)?)\s+data required time/);
    const slkM = block.match(/(-?\d+(?:\.\d+)?)\s+slack\s*\((MET|VIOLATED)\)/i);
    paths.push({
      startpoint: spM ? spM[1].trim() : "unknown",
      endpoint: epM ? epM[1].trim() : "unknown",
      pathGroup: pgM ? pgM[1].trim() : "default",
      pathType: (ptM?.[1]?.toLowerCase() === "min" ? "min" : "max"),
      arrivalNs: arrM ? parseFloat(arrM[1]) : null,
      requiredNs: reqM ? parseFloat(reqM[1]) : null,
      slackNs: slkM ? parseFloat(slkM[1]) : null,
      met: slkM ? slkM[2].toUpperCase() === "MET" : true,
    });
  }

  return {
    wnsNs: wnsM ? parseFloat(wnsM[1]) : null,
    tnsNs: tnsM ? parseFloat(tnsM[1]) : null,
    pathCount: paths.length,
    paths,
    rawSummaryLines: reportText.split(/\r?\n/).slice(0, 80),
  };
}
