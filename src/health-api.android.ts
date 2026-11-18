import * as HealthConnect from "react-native-health-connect";
import { createHealthAdapter } from "./health-reader";

export const healthSupported = true;
export const healthAdapter = createHealthAdapter(HealthConnect);
