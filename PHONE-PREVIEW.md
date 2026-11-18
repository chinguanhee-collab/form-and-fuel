# Temporary mobile browser preview

URL: https://romance-miss-kent-pen.trycloudflare.com

Static export: .qa/phone-preview
Local server: 127.0.0.1:4196
Processes: .artifacts/phone-preview-processes.json
Checks: .artifacts/phone-preview-verification.json

This separate browser preview uses labelled sample records and disables Google account login. It does not read/write the existing website account. All five tabs passed a390x844 browser check; no overflow, runtime errors or Firebase account network requests were observed. It is not native-device verification.

Cloudflare Quick Tunnel stops when this laptop disconnects or its preview processes stop. The address may change when restarted. No main website deployment was performed.

APK update status and eventual download: https://romance-miss-kent-pen.trycloudflare.com/install.html
The link becomes available only after the artifact download, APK archive and original signing-certificate checks pass. Background process details: .artifacts/apk-monitor.json.
