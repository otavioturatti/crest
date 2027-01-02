// Which camera the tool opens and names, apart from the view so the rules are tested alone.

import { cameraProblem } from "./problem.ts";

/**
 * The chosen camera, or any while none is chosen or the chosen one is unplugged. By `exact`: Chromium ignores a camera only preferred
 * (`ideal`) and opens the first one (#336).
 */
export async function openCamera(get: (c: MediaStreamConstraints) => Promise<MediaStream>, deviceId: string): Promise<MediaStream> {
  if (deviceId)
    try {
      return await get({ video: { deviceId: { exact: deviceId } }, audio: false });
    } catch (e) {
      if (cameraProblem(e) !== "none") throw e;
    }
  return get({ video: true, audio: false });
}

/**
 * A camera made by software, such as OBS's or a phone through Phone Link, told by its name: Windows ends theirs with "Windows Virtual
 * Camera" in its own language, here in Crest's thirteen.
 */
const VIRTUAL = /virtu|виртуал|віртуал|仮想|虚拟|虛擬|वर्चुअल|افتراضي|ظاهري/i;

/**
 * Nobody has chosen yet and the browser engine took `running`: the first real camera to take instead when that one is virtual (#336),
 * null to keep it.
 */
export function realCamera(cams: readonly { deviceId: string; label: string }[], running: string | undefined): string | null {
  const now = cams.find((c) => c.deviceId === running);
  if (!now || !VIRTUAL.test(now.label)) return null;
  return cams.find((c) => c.label && !VIRTUAL.test(c.label))?.deviceId ?? null;
}

/** The camera the list names: the one the picture comes from (`live`, opened for the choice `asked`), or a new choice until it runs. */
export const listedCamera = (live: { asked: string; id: string } | null, chosen: string): string => (live?.asked === chosen ? live.id : chosen);
