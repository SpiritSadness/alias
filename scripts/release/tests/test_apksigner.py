"""Public verification output only; APK from GitHub Actions #17, artifact 17447248200."""
from pathlib import Path
import sys
import unittest

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent))
import verify as v

ONE="Number of signers: 1\n"
def cert(label="V2 Signer:", value=v.CERT):
    return f"{label} certificate SHA-256 digest: {value}"
KEY="V2 Signer: public key SHA-256 digest: "+v.CERT
class IdentityReport(unittest.TestCase):
    def reject(self,text):
        with self.assertRaisesRegex(v.Rejected,"APK_CERTIFICATE_MISMATCH"):
            v.apk_signer(text)
    def test_build_tools_37_real_run17_capture(self):
        v.apk_signer((HERE/"fixtures/build-tools-37-run17.public.txt").read_text())
    def test_old_format(self):
        v.apk_signer(ONE+cert("Signer #1"))
    def test_same_certificate_across_schemes(self):
        v.apk_signer(ONE+cert()+"\n"+cert("V3 Signer:", v.CERT.upper()))
    def test_no_signer_count(self):
        self.reject(cert())
    def test_two_signers_declared(self):
        self.reject("Number of signers: 2\n"+cert())
    def test_ambiguous_count(self):
        self.reject(ONE+"Number of signers: 2\n"+cert())
    def test_duplicate_scheme(self):
        self.reject(ONE+cert()+"\n"+cert())
    def test_conflicting_certificate(self):
        self.reject(ONE+cert()+"\n"+cert("V3 Signer:","0"*64))
    def test_other_legacy_signer(self):
        self.reject(ONE+cert()+"\n"+cert("Signer #2"))
    def test_unknown_scheme_label(self):
        self.reject(ONE+cert()+"\n"+cert("unrecognised:"))
    def test_truncated_digest(self):
        self.reject(ONE+cert(value=v.CERT[:-1]))
    def test_public_key_alone_never_accepted(self):
        self.reject(ONE+KEY)
    def test_right_public_key_cannot_override_wrong_cert(self):
        self.reject(ONE+KEY+"\n"+cert(value="0"*64))
