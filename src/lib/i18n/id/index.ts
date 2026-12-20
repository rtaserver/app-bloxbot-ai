import { chat } from "./chat";
import { chunk1 } from "./chunk1";
import { chunk2 } from "./chunk2";
import { chunk3 } from "./chunk3";
import { chunk4 } from "./chunk4";
import { chunk5 } from "./chunk5";
import { common } from "./common";
import { electron } from "./electron";
import { electronBinary } from "./electronBinary";
import { electronServices } from "./electronServices";
import { explorer } from "./explorer";
import { misc } from "./misc";
import { settings } from "./settings";

export const id = {
  ...chunk1,
  ...chunk2,
  ...chunk3,
  ...chunk4,
  ...chunk5,
  ...chat,
  ...settings,
  ...explorer,
  ...misc,
  ...electron,
  ...electronServices,
  ...electronBinary,
  ...common,
};
