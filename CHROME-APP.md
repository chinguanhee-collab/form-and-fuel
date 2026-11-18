# Chrome app / PWA

The Chrome app uses the same Expo Router screens, shared components, model, Google account workspace and cloud document as the Android app. This preserves the mobile layout, muscle explorer, exercise demonstrations, workout logging, meals, profile and metric bars.

## Current status

- Production web export is prepared in `dist` with account sign-in enabled.
- Preview export is `.qa/pwa-test`; account access is deliberately disabled there. It is a temporary layout/interaction preview, not the user's cloud workspace.
- Main website hosting has not been changed.
- Firebase CLI login completed. Production deployed to https://form-and-fuel-mobile.web.app on 15 November 2026 (Singapore date).
- Separate Firebase Hosting target `mobile-app` is bound to the new `form-and-fuel-mobile` site. The pre-existing default hosting site was not overwritten. Release version: cde081778ee43ee1. Both new Firebase domains were added to the authorized-domain list; all previous domains were preserved.
- Android APK build remains blocked by Expo quota; web export does not use that quota.

## Future deployments

From this folder run `npx firebase-tools@latest login` using the project owner's Google account. Then inspect:

```
npx firebase-tools@latest hosting:sites:list --project form-and-fuel
```

Create or choose a separate mobile-app site only after confirming the existing website is not replaced. Bind it:

```
npx firebase-tools@latest target:apply hosting mobile-app SITE_ID --project form-and-fuel
```

Rebuild with EXPO_PUBLIC_PREVIEW_ONLY=0, then deploy only `hosting:mobile-app` using `--project form-and-fuel`.

The chosen HTTPS domain must be authorized in Firebase Authentication. Verify Google sign-in and Google Health consent on the deployed domain. Google restricted-scope approval may still block consent; adding scopes is not proof of approved access.

## Install and update

Chrome menu > Add to Home screen > Install. Profile also shows an Install app button when Chrome supplies an installation prompt. Existing installed windows are detected through standalone display mode.

App files and fonts are cached for offline routes; device records remain in the existing app storage. Sign-in, account synchronization and Google Health need internet. API responses, OAuth handlers and external requests are never added to the service worker cache. Video range requests pass to the network; offline video playback is not guaranteed.

New service workers wait for an explicit Apply app update action in Profile, which is disabled while profile edits are unsaved. No forced update reload interrupts a form.

## Verification

100 domain tests passed before the PWA wrapper. PWA typecheck and lint passed. Browser flow suite passed workout creation/resume/completion, meals, target calculation, recovery, profile and four responsive widths. PWA-specific checks passed manifest/icons, service worker caching, all five routes offline, offline messaging and layout at 390/768/1440px. Test records were synthetic and isolated in fresh browser contexts. Hosted PWA checks also passed at all three sizes, with all five routes and offline mode. Published app opens the Google OAuth account page. Actual user sign-in, native phone installation, Google Health restricted-scope consent and live imports still require the user to test.
