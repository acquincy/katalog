/**
 * "Chrome on Android": what a browser says it is, in words a seller knows. Only the names
 * below ever come out, whatever the browser sent. GATE: IDEA-WP-22-23
 */
const BROWSERS: [RegExp, string][] = [
  [/\bEdg(e|A|iOS)?\//, "Edge"],
  [/\bOPR\/|\bOPT\/|\bOPiOS\/|Opera/, "Opera"],
  [/SamsungBrowser\//, "Samsung Internet"],
  [/Firefox\/|FxiOS\//, "Firefox"],
  [/Chrome\/|CriOS\//, "Chrome"],
  [/Version\/[\d.]+.*Safari\//, "Safari"],
];
// iPhones and iPads also say "Mac OS X", and Android phones also say "Linux"
const DEVICES: [RegExp, string][] = [
  [/iPhone/, "iPhone"],
  [/iPad/, "iPad"],
  [/Android/, "Android"],
  [/Windows/, "Windows"],
  [/Macintosh/, "Mac"],
  [/CrOS/, "Chromebook"],
  [/Linux/, "Linux"],
];

export function deviceName(userAgent: string | null | undefined): string {
  const find = (names: [RegExp, string][]) => names.find(([says]) => says.test(userAgent ?? ""))?.[1];
  const browser = find(BROWSERS);
  const device = find(DEVICES);
  if (browser && device) return `${browser} on ${device}`;
  return device ?? browser ?? "Unknown device";
}
