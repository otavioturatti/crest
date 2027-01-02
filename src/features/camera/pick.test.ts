import { test } from "node:test";
import assert from "node:assert/strict";
import { listedCamera, openCamera, realCamera } from "./pick.ts";

const laptop = { deviceId: "laptop", label: "ACER HD User Facing (0408:4035)" };
const phone = { deviceId: "phone", label: "Pixel 8 (Windows Virtual Camera)" };
const obs = { deviceId: "obs", label: "OBS Virtual Camera" };

test("a virtual camera the engine picked by itself gives way to the first real one (#336)", () => {
  assert.equal(realCamera([laptop, phone], "phone"), "laptop");
  assert.equal(realCamera([phone, obs, laptop], "phone"), "laptop");
});

test("the camera running stays when it is real, the only kind there is, or unknown", () => {
  assert.equal(realCamera([laptop, phone], "laptop"), null);
  assert.equal(realCamera([phone, obs], "phone"), null);
  assert.equal(realCamera([laptop, phone], undefined), null);
  // No name, so nothing says it is a real one.
  assert.equal(realCamera([phone, { deviceId: "x", label: "" }], "phone"), null);
});

test("Windows names its virtual cameras in its own language", () => {
  for (const name of ["Virtuelle Windows-Kamera", "Fotocamera virtuale Windows", "Виртуальная камера Windows", "Віртуальна камера Windows", "Windows 仮想カメラ", "Windows 虚拟相机", "Windows 虛擬相機"])
    assert.equal(realCamera([{ deviceId: "v", label: `Pixel 8 (${name})` }, laptop], "v"), "laptop", name);
});

test("the list names the camera the picture comes from, and a new choice until it runs", () => {
  // Nothing chosen: the engine took the phone, not the first of the list.
  assert.equal(listedCamera({ asked: "", id: "phone" }, ""), "phone");
  // A remembered camera that is unplugged: another one runs.
  assert.equal(listedCamera({ asked: "webcam", id: "laptop" }, "webcam"), "laptop");
  // Just chosen: the picture still comes from the one before.
  assert.equal(listedCamera({ asked: "", id: "phone" }, "laptop"), "laptop");
  assert.equal(listedCamera(null, "laptop"), "laptop");
});

/** Chromium as measured in WebView2 159: a camera only preferred (`ideal`) is ignored and the first one opens, `exact` opens that one or fails. */
const engine = (...ids: string[]) => {
  const asked: string[] = [];
  const get = async (c: MediaStreamConstraints) => {
    const exact = typeof c.video === "object" ? ((c.video.deviceId as ConstrainDOMStringParameters | undefined)?.exact as string | undefined) : undefined;
    asked.push(exact ?? "any");
    if (exact !== undefined && !ids.includes(exact)) throw Object.assign(new Error("no such camera"), { name: "OverconstrainedError" });
    if (exact === "busy") throw Object.assign(new Error("in use"), { name: "NotReadableError" });
    assert.equal(c.audio, false);
    return (exact ?? ids[0]) as unknown as MediaStream;
  };
  return { get, asked };
};

test("the chosen camera opens, not the first one (#336)", async () => {
  assert.equal(await openCamera(engine("phone", "laptop").get, "laptop"), "laptop");
});

test("nothing chosen, or the chosen camera unplugged, takes any", async () => {
  assert.equal(await openCamera(engine("phone", "laptop").get, ""), "phone");
  const gone = engine("laptop");
  assert.equal(await openCamera(gone.get, "webcam"), "laptop");
  assert.deepEqual(gone.asked, ["webcam", "any"]);
});

test("a chosen camera another app holds says so, and no other one is switched on", async () => {
  const held = engine("laptop", "busy");
  await assert.rejects(openCamera(held.get, "busy"), { name: "NotReadableError" });
  assert.deepEqual(held.asked, ["busy"]);
});
