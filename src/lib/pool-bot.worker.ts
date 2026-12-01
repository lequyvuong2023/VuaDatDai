import { botShot } from "./pool-bot";
import type { PoolState } from "./pool";

self.onmessage = (event: MessageEvent<{ state: PoolState; seat: number }>) => {
  const { state, seat } = event.data;
  self.postMessage(botShot(state, seat));
};
