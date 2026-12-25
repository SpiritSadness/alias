import contextlib
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest import mock
import zipfile
import source_checkpoint as c

class Checkpoints(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.repo = self.root / "source"; self.repo.mkdir()
        c.git(self.repo, "init", "--quiet", "--object-format=sha1")
        c.git(self.repo, "config", "user.name", "Synthetic QA")
        c.git(self.repo, "config", "user.email", "test@example.invalid")
        (self.repo / "readme.md").write_text("Первый снимок\n", encoding="utf-8")
        c.git(self.repo, "add", "."); c.git(self.repo, "commit", "-qm", "base")
        p = self.repo / "run.sh"; p.write_text("#!/bin/sh\necho ok\n"); p.chmod(0o755)
        (self.repo / "данные.dat").write_bytes(b"\x00\xff\x01")
        c.git(self.repo, "add", "."); c.git(self.repo, "commit", "-qm", "next")
        # These deliberately remain untracked and must be omitted.
        (self.repo / ".env").write_text("synthetic secret")
        (self.repo / "dist").mkdir(); (self.repo / "dist" / "temporary").write_text("no")
    def tearDown(self):
        self.temp.cleanup()
    def create(self):
        with contextlib.redirect_stdout(io.StringIO()) as out:
            c.create(self.repo, self.root / "checkpoints")
        return json.loads(out.getvalue())
    def restore(self, receipt, dest):
        with contextlib.redirect_stdout(io.StringIO()):
            c.restore(receipt["archive"], dest, receipt["archive_sha256"], receipt["commit"], receipt["tree"])
    def test_roundtrip_exact_commit_tree_modes_and_idempotent(self):
        first = self.create(); second = self.create()
        self.assertEqual(first["archive_sha256"], second["archive_sha256"])
        self.assertEqual(first["archive"], second["archive"]); self.assertTrue(second["reused"])
        self.assertEqual(len(list((self.root / "checkpoints").glob("*.zip"))), 1)
        dest = self.root / "fresh"; self.restore(first, dest)
        self.assertEqual(c.git(dest, "rev-parse", "HEAD").decode().strip(), first["commit"])
        self.assertEqual(c.git(dest, "rev-parse", "HEAD^{tree}").decode().strip(), first["tree"])
        self.assertFalse(c.git(dest,"status","--porcelain"))
        self.assertFalse(c.git(dest,"remote"))
        self.assertFalse((dest / ".env").exists())
        self.assertFalse((dest / "dist").exists())
        self.assertEqual((dest / "данные.dat").read_bytes(), b"\x00\xff\x01")
        self.assertTrue((dest / "run.sh").stat().st_mode & 0o100)
        self.assertTrue((dest / ".git/shallow").is_file())
    def test_wrong_digest_blocks_no_destination(self):
        receipt = self.create(); receipt["archive_sha256"] = "0"*64
        dest = self.root / "never"
        with self.assertRaisesRegex(ValueError, "SHA256 mismatch"):
            self.restore(receipt, dest)
        self.assertFalse(dest.exists())
        self.assertEqual(list(self.root.glob(".restore-*")), [])
    def test_existing_destination_blocked(self):
        receipt = self.create(); dest = self.root / "existing"; dest.mkdir()
        (dest / "keep").write_text("keep")
        with self.assertRaisesRegex(ValueError, "new directory"):
            self.restore(receipt, dest)
        self.assertEqual((dest / "keep").read_text(), "keep")
    def test_dirty_tracked_blocks(self):
        (self.repo / "readme.md").write_text("not committed")
        with self.assertRaisesRegex(ValueError, "commit the tracked source"):
            self.create()
    def test_tracked_secret_path_blocks(self):
        c.git(self.repo, "add", "-f", ".env"); c.git(self.repo, "commit", "-qm", "bad")
        with self.assertRaisesRegex(ValueError, "excluded secret/build path"):
            self.create()
        self.assertEqual(list((self.root / "checkpoints").glob("*.zip")), [])
    def test_credential_marker_blocks(self):
        (self.repo / "danger.txt").write_text("-----BEGIN " + "PRIVATE KEY-----\n(synthetic only)")
        c.git(self.repo, "add", "danger.txt"); c.git(self.repo, "commit", "-qm", "bad")
        with self.assertRaisesRegex(ValueError, "possible private credential"):
            self.create()
    def test_foreign_zip_member_blocks_even_with_new_digest(self):
        receipt = self.create()
        with zipfile.ZipFile(receipt["archive"], "a") as out:
            out.writestr("source/foreign", b"unexpected")
        receipt["archive_sha256"] = c.file_sha(receipt["archive"])
        dest = self.root / "never"
        with self.assertRaisesRegex(ValueError, "foreign archive members"):
            self.restore(receipt, dest)
        self.assertFalse(dest.exists())
    def test_symlink_restore_target_blocked(self):
        receipt = self.create()
        dest = self.root / "link"; dest.symlink_to(self.root / "target", target_is_directory=True)
        with self.assertRaisesRegex(ValueError, "new directory"):
            self.restore(receipt,dest)
        self.assertTrue(dest.is_symlink())
        self.assertFalse((self.root / "target").exists())
    def test_low_disk_blocks_create_and_restore_before_write(self):
        with mock.patch.object(c.shutil,"disk_usage",return_value=mock.Mock(free=0)):
            with self.assertRaisesRegex(ValueError,"insufficient disk space"):
                self.create()
        self.assertEqual(list((self.root / "checkpoints").glob("*.zip")), [])
        receipt = self.create(); dest = self.root / "never"
        with mock.patch.object(c.shutil,"disk_usage",return_value=mock.Mock(free=0)):
            with self.assertRaisesRegex(ValueError,"insufficient disk space"):
                self.restore(receipt,dest)
        self.assertFalse(dest.exists())
    def test_helper_sources_can_be_checkpointed(self):
        for p in (Path(c.__file__), Path(__file__)):
            c.check_blob(p.read_bytes(), p.name)
    def test_unsafe_path_rejected(self):
        for path in ["../../bad", "/absolute", "foo/.git/x", "foo//bar", "build/runtime", "igrolampa-source-123.zip"]:
            with self.subTest(path=path), self.assertRaises(ValueError):
                c.check_path(path)

if __name__ == "__main__":
    unittest.main()
