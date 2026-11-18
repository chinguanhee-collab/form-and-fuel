import { GoogleHealthPanel } from "./GoogleHealthPanel";
import { localDate } from "./model";
import { useStore } from "./store";
export function GoogleHealthAuto() {
  const { state } = useStore();
  return state.googleHealth ? (
    <GoogleHealthPanel date={localDate()} automatic />
  ) : null;
}
