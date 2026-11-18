import { ExpoConfig, ConfigContext } from "expo/config";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

export default ({ config }: ConfigContext): ExpoConfig => {
  const file = resolve(__dirname, "google-services.json");
  if (!existsSync(file)) return config as ExpoConfig;
  const services = JSON.parse(readFileSync(file, "utf8"));
  const client = services.client?.find(
    (item: {
      client_info?: { android_client_info?: { package_name?: string } };
    }) =>
      item.client_info?.android_client_info?.package_name ===
      config.android?.package,
  );
  if (!client)
    throw Error("google-services.json must belong to this Android package.");
  const webClient = client.oauth_client?.find(
    (item: { client_type?: number }) => item.client_type === 3,
  )?.client_id;
  if (!webClient)
    throw Error(
      "Enable Google sign-in in Firebase and download an updated google-services.json.",
    );
  return {
    ...config,
    android: {
      ...config.android,
      googleServicesFile: "./google-services.json",
    },
    extra: { ...config.extra, googleWebClientId: webClient },
    plugins: [...(config.plugins ?? []), "react-native-nitro-google-signin"],
  } as ExpoConfig;
};
