# Web update delivery — 16 November 2026

The reported screenshot showed the older Progress cards without daily values. The source and prior published export already contained the revised charts, but a running home-screen app could keep its loaded JavaScript. Its update notice appeared only on Today, and the registration listener could miss the installed worker before registration.waiting was populated.

The runtime now watches the installing worker directly, checks for updates on focus, visibility, reconnection and a throttled timer, and bypasses the browser cache for worker checks. A waiting update appears in the shared shell on every tab. Applying it is blocked while an editor or active workout is open and waits for the local save flush. Updates never automatically reload an open form.

`/update.html` provides an explicit recovery route for older clients. The page is served with no-store and excluded from the app worker's asset cache handling. Its button checks and activates the latest worker, then opens Progress through a fresh navigation. It does not clear localStorage, IndexedDB, Firebase sign-in or imported records. Users should save an open form/workout before using the recovery page. An already-open old app window still needs reopening after using the recovery link in another window.

Validation: typecheck and lint passed. Browser regression verifies the update notice on Progress, editing protection, explicit activation, recovery from a real older local export, daily chart values and localStorage/IndexedDB preservation in isolated sample workspaces. PWA installation/offline routes passed at phone, tablet and desktop widths. No private account, real health import or installed Android upgrade was tested.

Published only Firebase mobile-app hosting: `51921484f25292d9`; app asset cache `form-fuel-shell-5d55b80899d8c22e`. No APK build or other website deployment.
