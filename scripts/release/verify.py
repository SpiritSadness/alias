"""Android release gate r2. Verification and staging only. No signing secret or store API."""
from __future__ import annotations

import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import xml.etree.ElementTree as ET
import zipfile

APK = Path("android/app/build/outputs/apk/release/app-release.apk")
AAB = Path("android/app/build/outputs/bundle/release/app-release.aab")
PACKAGE = "app.unify.party"
CERT = "98bfc100bf440b8afec8f7071d6890fee5ea3af606fbbd5251894045686a74e1"
BUNDLETOOL = "378b5434cd1378bef6b2bc527b8c7f0ff2584b273830335bce54d6d0813c8584"
ANDROID = "{http://schemas.android.com/apk/res/android}"

class Rejected(Exception):
    """Fixed diagnostic codes only."""

def require(condition, code):
    if not condition:
        raise Rejected(code)

def command(argv, code):
    try:
        p = subprocess.run([str(x) for x in argv], stdout=subprocess.PIPE,
                           stderr=subprocess.DEVNULL, text=True, timeout=180, check=False)
    except (OSError, UnicodeError, subprocess.TimeoutExpired):
        raise Rejected(code) from None
    require(p.returncode == 0, code)
    return p.stdout

def digest(f):
    with f.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()

def version(s, minimum):
    require(re.fullmatch(r"0|[1-9][0-9]{0,9}",s) is not None, "VERSION_CODE_INVALID")
    n = int(s)
    require(minimum <= n <= 2100000000, "VERSION_CODE_INVALID")
    return n

def request(env, head):
    require(env.get("GITHUB_REF") == "refs/heads/main" and
            env.get("GITHUB_EVENT_NAME") == "workflow_dispatch", "WRONG_RELEASE_REF")
    candidate = env.get("EXPECTED_SHA","")
    require(re.fullmatch(r"[a-f0-9]{40}", candidate) and
            candidate == head == env.get("GITHUB_SHA"), "CANDIDATE_SHA_MISMATCH")
    return candidate, version(env.get("LAST_PUBLISHED_VERSION_CODE",""),0)

def apk_identity(s):
    line = next((x for x in s.splitlines() if x.startswith("package:")), "")
    fields = dict(re.findall(r"([A-Za-z]+)='([^']*)'",line))
    return tuple(fields.get(k,"") for k in ("name","versionCode","versionName"))

def aab_identity(s):
    try:
        doc = ET.fromstring(s)
    except ET.ParseError:
        raise Rejected("AAB_MANIFEST_INVALID") from None
    require(doc.tag=="manifest", "AAB_MANIFEST_INVALID")
    return tuple(doc.get(k,"") for k in ("package",ANDROID+"versionCode",ANDROID+"versionName"))

def apk_signer(text):
    # apksigner must already have exited successfully. Trust only an unambiguous
    # single signer and its certificate, never the nearby public-key digest.
    lines = [line.strip() for line in text.splitlines()]
    counts = [line for line in lines if line.lower().startswith("number of signers")]
    require(counts == ["Number of signers: 1"], "APK_CERTIFICATE_MISMATCH")
    labels = set()
    for line in lines:
        if "certificate sha-256 digest" not in line.lower():
            continue
        item = re.fullmatch(r"(Signer #1|V(?:1|2|3(?:\.[12])?|4) Signer:) "
                            r"certificate SHA-256 digest: ([0-9A-Fa-f]{64})", line)
        require(item and item.group(1) not in labels and item.group(2).lower() == CERT,
                "APK_CERTIFICATE_MISMATCH")
        labels.add(item.group(1))
    require(bool(labels), "APK_CERTIFICATE_MISMATCH")

def web_assets(dist, pairs):
    expected = {}
    for p in sorted(dist.rglob("*")):
        require(not p.is_symlink(),"WEB_SYMLINK")
        if p.is_file():
            expected[p.relative_to(dist).as_posix()] = digest(p)
    require({"index.html","sw.js"} <= expected.keys(),"DIST_INCOMPLETE")
    for package, prefix in pairs:
        try:
            with zipfile.ZipFile(package) as z:
                names = z.namelist()
                require(len(names)==len(set(names)), "DUPLICATE_PACKAGE_ENTRY")
                for name, value in expected.items():
                    with z.open(prefix+name) as stream:
                        require(hashlib.file_digest(stream,"sha256").hexdigest()==value,"WEB_ASSET_MISMATCH")
        except (KeyError,zipfile.BadZipFile):
            raise Rejected("PACKAGED_WEB_ASSET_INVALID") from None
    # Stable identity of the complete verified web set (packager's own extras are not included).
    canonical = json.dumps(expected,ensure_ascii=True,sort_keys=True,separators=(",",":")).encode()
    return len(expected), hashlib.sha256(canonical).hexdigest()

def verify(root, env, dest, run=command):
    sha, floor = request(env,run(["git","-C",root,"rev-parse","HEAD"],"GIT_UNAVAILABLE").strip())
    require(not dest.exists() and not dest.is_symlink(),"STAGING_EXISTS")
    src_apk, src_aab = root/APK, root/AAB
    for p in (src_apk,src_aab):
        require(p.is_file() and not p.is_symlink() and p.stat().st_size>0,"SIGNED_ARTIFACT_MISSING")
    require(env.get("ANDROID_HOME") and env.get("RUNNER_TEMP"),"TOOL_PATH_MISSING")
    sdk = Path(env["ANDROID_HOME"])/"build-tools/37.0.0"
    jar = Path(env["RUNNER_TEMP"])/"bundletool-1.18.2.jar"
    require(jar.is_file() and digest(jar)==BUNDLETOOL,"BUNDLETOOL_PIN_MISMATCH")
    # Verify the private staging bytes and publish only that exact pair, atomically.
    stage = Path(tempfile.mkdtemp(prefix=".verify-release-",dir=dest.parent))
    try:
        apk,aab = stage/src_apk.name,stage/src_aab.name
        shutil.copyfile(src_apk,apk); shutil.copyfile(src_aab,aab)
        apk_signer(run([sdk/"apksigner","verify","--verbose","--print-certs",apk],"APK_SIGNATURE_INVALID"))
        run(["java",root/"scripts/release/VerifyBundle.java",aab,CERT],"AAB_SIGNATURE_INVALID")
        a = apk_identity(run([sdk/"aapt2","dump","badging",apk],"APK_MANIFEST_INVALID"))
        b = aab_identity(run(["java","-jar",jar,"dump","manifest","--module=base","--bundle="+str(aab)],"AAB_MANIFEST_INVALID"))
        require(a==b and a[0]==PACKAGE and bool(a[2]),"PACKAGE_OR_VERSION_MISMATCH")
        vc=version(a[1],1)
        require(vc>floor,"VERSION_CODE_NOT_NEWER")
        count,web_sha=web_assets(root/"dist",[(apk,"assets/public/"),(aab,"base/assets/public/")])
        files={p.name:{"sha256":digest(p),"bytes":p.stat().st_size} for p in (apk,aab)}
        result={"schema":2,"commit":sha,"package":PACKAGE,"versionCode":vc,"versionName":a[2],
                "declaredPreviousVersionCode":floor,"certificateSha256":CERT,"webFileCount":count,
                "webManifestSha256":web_sha,"files":files}
        (stage/"manifest.json").write_text(json.dumps(result,sort_keys=True,indent=2)+"\n",encoding="utf-8")
        stage.rename(dest)
        return result
    finally:
        if stage.exists():
            shutil.rmtree(stage)

def main():
    root=Path(__file__).resolve().parents[2]
    if sys.argv[1:]==["preflight"]:
        request(os.environ,command(["git","-C",root,"rev-parse","HEAD"],"GIT_UNAVAILABLE").strip())
    elif sys.argv[1:]==["stage"]:
        verify(root,os.environ,root/"verified-release")
    else:
        raise Rejected("INVALID_COMMAND")

if __name__=="__main__":
    try:
        main()
    except Rejected as e:
        sys.exit(str(e))
    except OSError:
        sys.exit("LOCAL_IO_FAILED")
