import { expect, it } from "vitest";
import { deviceName } from "./device";

const KIT = "AppleWebKit/537.36 (KHTML, like Gecko)";

it("names the browser and device a seller signed in with", () => {
  const says: [string, string][] = [
    [`Mozilla/5.0 (Linux; Android 10; K) ${KIT} Chrome/143.0.0.0 Mobile Safari/537.36`, "Chrome on Android"],
    [`Mozilla/5.0 (Linux; Android 14; SM-A155F) ${KIT} SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36`, "Samsung Internet on Android"],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1", "Safari on iPhone"],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143.0.0.0 Mobile/15E148 Safari/604.1", "Chrome on iPhone"],
    // inside another app on an iPhone: no browser of its own to name
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148", "iPhone"],
    [`Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${KIT} Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0`, "Edge on Windows"],
    ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15", "Safari on Mac"],
  ];
  for (const [agent, name] of says) expect(deviceName(agent)).toBe(name);
});

it("never repeats what the browser sent", () => {
  for (const agent of [null, "", `<b>Call 0803</b>`]) expect(deviceName(agent)).toBe("Unknown device");
  expect(deviceName("Windows <script> visit evil.example")).toBe("Windows");
});
