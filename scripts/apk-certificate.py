"""Read the public signing certificate from an APK v2/v3 signing block."""
import pathlib
import struct
import sys
from cryptography import x509
from cryptography.hazmat.primitives import hashes

data = pathlib.Path(sys.argv[1]).read_bytes()
end = data.rfind(b'PK\x05\x06')
central = struct.unpack_from('<I', data, end + 16)[0]
if data[central - 16:central] != b'APK Sig Block 42':
    raise SystemExit('APK signing block not found')
size = struct.unpack_from('<Q', data, central - 24)[0]
position = central - size

def part(source, offset=0):
    length = struct.unpack_from('<I', source, offset)[0]
    return source[offset + 4:offset + 4 + length], offset + 4 + length

while position < central - 24:
    length = struct.unpack_from('<Q', data, position)[0]
    identifier = struct.unpack_from('<I', data, position + 8)[0]
    value = data[position + 12:position + 8 + length]
    position += 8 + length
    if identifier not in (0x7109871a, 0xf05368c0):
        continue
    signers, _ = part(value)
    signer, _ = part(signers)
    signed, _ = part(signer)
    _, offset = part(signed)
    certificates, _ = part(signed, offset)
    certificate, _ = part(certificates)
    cert = x509.load_der_x509_certificate(certificate)
    for name, algorithm in [('SHA-1', hashes.SHA1()), ('SHA-256', hashes.SHA256())]:
        print(name + ': ' + ':'.join(f'{byte:02X}' for byte in cert.fingerprint(algorithm)))
    break
else:
    raise SystemExit('APK v2/v3 signer not found')
