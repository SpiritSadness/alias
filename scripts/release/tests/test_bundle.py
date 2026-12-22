"""Exercise the actual JDK verifier with a throwaway certificate and signed synthetic AAB."""
from pathlib import Path
import hashlib
import shutil
import subprocess
import tempfile
import unittest
import zipfile

HERE=Path(__file__).resolve().parents[1]

class JDKFixture(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        temp=tempfile.TemporaryDirectory();cls.addClassCleanup(temp.cleanup)
        cls.root=Path(temp.name);cls.bundle=cls.root/"signed.aab"
        def run(argv):
            return subprocess.run(list(map(str,argv)),capture_output=True,check=True)
        args=["-keystore",cls.root/"fixture.p12","-storepass","local-test-fixture"]
        run(["keytool","-genkeypair","-noprompt","-alias","fixture","-keyalg","RSA","-keysize","2048","-validity","30","-dname","CN=Unify QA fixture",*args])
        cls.cert=hashlib.sha256(run(["keytool","-exportcert","-alias","fixture",*args]).stdout).hexdigest()
        with zipfile.ZipFile(cls.bundle,"w") as z:
            z.writestr("base/manifest/AndroidManifest.xml",b"fixture");z.writestr("base/assets/public/index.html",b"fixture page")
        js=([shutil.which("jarsigner")] if shutil.which("jarsigner") else ["java","-m","jdk.jartool/sun.security.tools.jarsigner.Main"])
        run([*js,*args,cls.bundle,"fixture"])
    def code(self,path,cert):
        return subprocess.run(["java",str(HERE/"VerifyBundle.java"),str(path),cert],capture_output=True,timeout=60).returncode
    def test_real_jdk_signature(self):self.assertEqual(self.code(self.bundle,self.cert),0)
    def test_wrong_cert(self):self.assertNotEqual(self.code(self.bundle,"a"*64),0)
    def test_unsigned_file(self):
        f=self.root/"unsigned.aab"
        with zipfile.ZipFile(f,"w") as z:z.writestr("base/manifest/AndroidManifest.xml",b"fixture")
        self.assertNotEqual(self.code(f,self.cert),0)
    def test_extra_unsigned_payload(self):
        f=self.root/"extra.aab";shutil.copyfile(self.bundle,f)
        with zipfile.ZipFile(f,"a") as z:z.writestr("META-INF/services/example","unsigned fixture")
        self.assertNotEqual(self.code(f,self.cert),0)
