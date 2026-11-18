"""Check that the installable artifact actually includes the offline movement/player."""
import hashlib
import json
import pathlib
import subprocess
import sys
import zipfile

version = sys.argv[1] if len(sys.argv) > 1 else '0.1.9'
root = pathlib.Path(__file__).resolve().parent.parent
apk = root / '.artifacts' / f'Form-Fuel-Preview-{version}.apk'
clip = root / 'assets/exercises/pushup-illustrated.mp4'
clip_digest = hashlib.sha256(clip.read_bytes()).hexdigest()
cert = subprocess.check_output(
    [sys.executable, str(root / 'scripts/apk-certificate.py'), str(apk)], text=True
)
expected = 'SHA-1: 54:43:27:6E:C9:F8:93:A4:4B:9C:58:11:68:67:9E:08:87:7F:8D:3F'
assert expected in cert, 'APK certificate must match the installed app'
with zipfile.ZipFile(apk) as archive:
    assert archive.testzip() is None, 'APK CRC validation failed'
    names = archive.namelist()
    assert 'AndroidManifest.xml' in names
    assert 'assets/index.android.bundle' in names
    assert 'lib/arm64-v8a/libNitroGoogleSignin.so' in names
    clips = [n for n in names if n.endswith('.mp4') or '7254747661af640351dba985e055836d' in n]
    matches = [n for n in clips if hashlib.sha256(archive.read(n)).hexdigest() == clip_digest]
    assert len(matches) == 1, f'Expected one exact copy of the approved clip: {clips}'
    dex = b''.join(archive.read(n) for n in names if n.endswith('.dex'))
    # R8 renames Kotlin classes in release builds. The module's registered name
    # and native event names remain stable and are absent from the previous APK.
    for marker in [b'ExpoVideo', b'playingChange', b'onFirstFrameRender']:
        assert marker in dex, f'Native video registration/event missing: {marker}'
    bundle = archive.read('assets/index.android.bundle')
    assert b'Push-up illustrated demonstration' in bundle, 'New player UI missing'
    if version in ['0.2.0', '0.2.1', '0.2.2', '0.2.3', '0.2.4']:
        for label in [b'Target muscle', b'Update body weight', b'Consistency', b'View training activity']:
            assert label in bundle, f'Refreshed UI not packaged: {label}'
    if version in ['0.2.1', '0.2.2', '0.2.3', '0.2.4']:
        # Hermes stores strings containing non-ASCII separators as UTF-16.
        for label in ['From your watch', 'Resting heart rate', 'HR samples']:
            assert any(label.encode(encoding) in bundle for encoding in ['utf-8', 'utf-16le']), label
    if version in ['0.2.2', '0.2.3', '0.2.4']:
        assert b'M156 66L152 83Q142 89 122 92' in bundle, 'New whole-body silhouette missing'
        assert b'M132 239Q143 245 151 259' in bundle, 'New thigh compartments missing'
    if version in ['0.2.3', '0.2.4']:
        for label in ['Edit recovery targets', 'Workout burn target (kcal, optional)', 'Total daily burn target (kcal, optional)', '#b7a0df', '#76c6cb']:
            assert any(label.encode(e) in bundle for e in ['utf-8', 'utf-16le']), label
    if version == '0.2.4':
        for label in ['Google Health directly', 'Connect / sync Google Health', 'dailyRestingHeartRate', 'googlehealth.health_metrics_and_measurements.readonly']:
            assert any(label.encode(e) in bundle for e in ['utf-8', 'utf-16le']), label
    assert b'0.5' in bundle
    manifest = archive.read('AndroidManifest.xml')
    permissions = ['READ_SLEEP', 'READ_TOTAL_CALORIES_BURNED', 'READ_ACTIVE_CALORIES_BURNED']
    if version in ['0.2.1', '0.2.2', '0.2.3', '0.2.4']:
        permissions += ['READ_RESTING_HEART_RATE', 'READ_HEART_RATE', 'READ_EXERCISE']
    for permission in permissions:
        assert any(permission.encode(encoding) in manifest for encoding in ['utf-8', 'utf-16le']), permission
result = {
    'version': version,
    'certificateMatchesInstalledApp': True,
    'archiveCrc': 'pass',
    'arm64GoogleSignIn': True,
    'nativeVideoModule': True,
    'newPlayerUi': True,
    'healthPermissionsPreserved': True,
    'bundledClip': matches[0],
    'clipSha256': clip_digest,
    'clipCopies': len(matches),
    'physicalDevicePlayback': 'not tested',
}
(root / '.artifacts' / f'apk-certificate-{version}.txt').write_text(cert, encoding='utf-8')
(root / '.artifacts' / f'illustrated-apk-verification-{version}.json').write_text(json.dumps(result, indent=2), encoding='utf-8')
print(json.dumps(result, indent=2))
