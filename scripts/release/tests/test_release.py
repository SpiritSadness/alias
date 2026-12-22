"""Policy, staging and secret-handling tests on local fixtures; no production credentials."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
import zipfile

HERE = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(HERE))
import verify as v

SHA="1"*40
APK="package: name='app.unify.party' versionCode='7' versionName='1.3'"
XML='<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="app.unify.party" android:versionCode="7" android:versionName="1.3"/>'

class Policy(unittest.TestCase):
    def setUp(self):
        temp=tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.r=Path(temp.name); self.dest=self.r/"verified-release"
        self.env=dict(GITHUB_EVENT_NAME="workflow_dispatch",GITHUB_REF="refs/heads/main",EXPECTED_SHA=SHA,
                      GITHUB_SHA=SHA,LAST_PUBLISHED_VERSION_CODE="6",RUNNER_TEMP=temp.name,ANDROID_HOME=temp.name)
        self.jar=self.r/"bundletool-1.18.2.jar"; self.jar.write_bytes(b"synthetic tool; not executed")
        p=patch.object(v,"BUNDLETOOL",v.digest(self.jar));p.start();self.addCleanup(p.stop)
        self.results={"GIT_UNAVAILABLE":SHA,"APK_SIGNATURE_INVALID":"Number of signers: 1\nSigner #1 certificate SHA-256 digest: "+v.CERT,
                      "AAB_SIGNATURE_INVALID":"","APK_MANIFEST_INVALID":APK,"AAB_MANIFEST_INVALID":XML}
        (self.r/"dist").mkdir()
        for path,prefix in ((v.APK,"assets/public/"),(v.AAB,"base/assets/public/")):
            path=self.r/path;path.parent.mkdir(parents=True)
            with zipfile.ZipFile(path,"w") as archive:
                for n in ("index.html","sw.js"):
                    data=("fixture-"+n).encode();(self.r/"dist"/n).write_bytes(data);archive.writestr(prefix+n,data)
    def run_gate(self):
        def run(argv,code):
            result=self.results[code]
            if isinstance(result,Exception):raise result
            return result
        return v.verify(self.r,self.env,self.dest,run=run)
    def blocked(self,code):
        with self.assertRaisesRegex(v.Rejected,code):self.run_gate()
        self.assertFalse(self.dest.exists());self.assertEqual(list(self.r.glob(".verify-release-*")),[])
    def test_exact_identity_and_real_bytes(self):
        report=self.run_gate()
        self.assertEqual(report,json.loads((self.dest/"manifest.json").read_text()))
        self.assertEqual((report["commit"],report["package"],report["versionCode"],report["webFileCount"]),(SHA,v.PACKAGE,7,2))
        self.assertEqual(report["certificateSha256"],v.CERT)
        self.assertEqual(set(x.name for x in self.dest.iterdir()),{"app-release.apk","app-release.aab","manifest.json"})
        for n in ("app-release.apk","app-release.aab"):
            b=(self.dest/n).read_bytes()
            self.assertEqual(report["files"][n],{"bytes":len(b),"sha256":hashlib.sha256(b).hexdigest()})
    def test_wrong_ref(self):
        self.env["GITHUB_REF"]="refs/heads/feature";self.blocked("WRONG_RELEASE_REF")
    def test_pr(self):
        self.env["GITHUB_EVENT_NAME"]="pull_request";self.blocked("WRONG_RELEASE_REF")
    def test_push(self):
        self.env["GITHUB_EVENT_NAME"]="push";self.blocked("WRONG_RELEASE_REF")
    def test_short_sha(self):
        self.env["EXPECTED_SHA"]=SHA[:8];self.blocked("CANDIDATE_SHA_MISMATCH")
    def test_wrong_sha(self):
        self.results["GIT_UNAVAILABLE"]="2"*40;self.blocked("CANDIDATE_SHA_MISMATCH")
    def test_missing_aab(self):
        (self.r/v.AAB).unlink();self.blocked("SIGNED_ARTIFACT_MISSING")
    def test_unsigned_fallback_name(self):
        p=self.r/v.APK;p.rename(p.with_name("app-release-unsigned.apk"));self.blocked("SIGNED_ARTIFACT_MISSING")
    def test_nonempty_artifacts(self):
        (self.r/v.AAB).write_bytes(b"");self.blocked("SIGNED_ARTIFACT_MISSING")
    def test_missing_tool(self):
        self.jar.unlink();self.blocked("BUNDLETOOL_PIN_MISMATCH")
    def test_modified_tool(self):
        self.jar.write_bytes(b"wrong");self.blocked("BUNDLETOOL_PIN_MISMATCH")
    def test_signature_rejected(self):
        self.results["APK_SIGNATURE_INVALID"]=v.Rejected("APK_SIGNATURE_INVALID");self.blocked("APK_SIGNATURE_INVALID")
    def test_unsigned_bundle(self):
        self.results["AAB_SIGNATURE_INVALID"]=v.Rejected("AAB_SIGNATURE_INVALID");self.blocked("AAB_SIGNATURE_INVALID")
    def test_certificate_mismatch(self):
        self.results["APK_SIGNATURE_INVALID"]="Number of signers: 1\nSigner #1 certificate SHA-256 digest: "+"a"*64;self.blocked("APK_CERTIFICATE_MISMATCH")
    def test_additional_signer(self):
        self.results["APK_SIGNATURE_INVALID"]+="\nSigner #2 certificate SHA-256 digest: "+"b"*64;self.blocked("APK_CERTIFICATE_MISMATCH")
    def test_wrong_bundle_code(self):
        self.results["AAB_MANIFEST_INVALID"]=XML.replace('"7"','"8"');self.blocked("PACKAGE_OR_VERSION_MISMATCH")
    def test_unrelated_package(self):
        self.results["APK_MANIFEST_INVALID"]=APK.replace(v.PACKAGE,"wrong")
        self.results["AAB_MANIFEST_INVALID"]=XML.replace(v.PACKAGE,"wrong");self.blocked("PACKAGE_OR_VERSION_MISMATCH")
    def test_no_operator_floor(self):
        self.env.pop("LAST_PUBLISHED_VERSION_CODE");self.blocked("VERSION_CODE_INVALID")
    def test_invalid_floor(self):
        self.env["LAST_PUBLISHED_VERSION_CODE"]="-1";self.blocked("VERSION_CODE_INVALID")
    def test_no_downgrade(self):
        self.env["LAST_PUBLISHED_VERSION_CODE"]="8";self.blocked("VERSION_CODE_NOT_NEWER")
    def test_no_reuse_of_published_code(self):
        self.env["LAST_PUBLISHED_VERSION_CODE"]="7";self.blocked("VERSION_CODE_NOT_NEWER")
    def test_web_mismatch(self):
        (self.r/"dist/sw.js").write_bytes(b"not shipment");self.blocked("WEB_ASSET_MISMATCH")
    def test_web_asset_absent(self):
        (self.r/"dist/new.js").write_bytes(b"x");self.blocked("PACKAGED_WEB_ASSET_INVALID")
    def test_existing_stage_never_reused(self):
        self.dest.mkdir()
        with self.assertRaisesRegex(v.Rejected,"STAGING_EXISTS"):self.run_gate()

class KeyInput(unittest.TestCase):
    def build(self,creds,gradle="exit 0"):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);(root/"tmp").mkdir();(root/"android").mkdir()
            (root/"android/gradlew").write_text(gradle+"\n")
            env={"PATH":os.environ["PATH"],"RUNNER_TEMP":str(root/"tmp"),**creds}
            proc=subprocess.run(["bash",str(HERE/"build-signed.sh")],cwd=root,env=env,capture_output=True,text=True)
            self.assertEqual(list((root/"tmp").iterdir()),[])
            self.assertNotIn("fixture-secret",proc.stdout+proc.stderr)
            return proc
    def creds(self,b64="Zml4dHVyZQ=="):
        return dict(ANDROID_KEYSTORE_BASE64=b64,ANDROID_KEYSTORE_PASSWORD="fixture-secret",ANDROID_KEY_ALIAS="fixture")
    def test_no_keys(self):self.assertIn("RELEASE_SIGNING_INPUT_MISSING",self.build({}).stderr)
    def test_partial_keys(self):self.assertIn("RELEASE_SIGNING_INPUT_MISSING",self.build({"ANDROID_KEYSTORE_PASSWORD":"fixture-secret"}).stderr)
    def test_invalid_keys(self):self.assertIn("KEYSTORE_INPUT_INVALID",self.build(self.creds("!!!")).stderr)
    def test_failed_build(self):self.assertIn("SIGNED_BUILD_FAILED",self.build(self.creds(),"exit 1").stderr)
    def test_positive_without_leaking_secret(self):
        self.assertEqual(self.build(self.creds(),'test -s "$ANDROID_KEYSTORE_PATH" && test -z "${ANDROID_KEYSTORE_BASE64:-}"').returncode,0)
