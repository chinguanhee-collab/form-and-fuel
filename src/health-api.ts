import type { HealthAdapter } from "./health-types";

export const healthSupported = false;
export const healthAdapter: HealthAdapter = {
  async status() {
    return "unavailable";
  },
  async permissions() {
    return [];
  },
  async sources() {
    return [];
  },
  async read() {
    throw Error("Health Connect is available in the Android app.");
  },
  settings() {},
};
