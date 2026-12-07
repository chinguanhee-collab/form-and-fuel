let lastToken: string | null = null;

export function cachedHealthAccess() {
  return null;
}
export function forgetHealthAccess() {
  const token = lastToken;
  lastToken = null;
  if (!token) return;
  void import("react-native-nitro-google-signin")
    .then(({ GoogleOneTapSignIn }) =>
      GoogleOneTapSignIn.clearCachedAccessToken(token),
    )
    .catch(() => {});
}
export function rememberHealthAccess(authorization: {
  token: string;
  accountId: string;
  googleUserId: string;
}) {
  lastToken = authorization.token;
}
export function subscribeHealthAccess(_listener: () => void) {
  return () => {};
}
