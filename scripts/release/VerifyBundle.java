import java.io.*;
import java.util.*;
import java.util.jar.*;
import java.security.*;
import java.security.cert.X509Certificate;

/**
 * Verify the signed content, not merely a certificate stored in META-INF.
 * Uses the JDK's normal JAR signature verifier; it authenticates each entry at EOF.
 */
class VerifyBundle {
    static boolean signingMetadata(String name) {
        return name.toUpperCase(Locale.ROOT).matches("META-INF/(MANIFEST\\.MF|[A-Z0-9_-]{1,8}\\.(SF|RSA|DSA|EC))");
    }
    static void verify(String name, String expected) throws Exception {
        if (!expected.matches("[0-9a-f]{64}")) throw new IOException();
        boolean manifest = false;
        var seen = new HashSet<String>();
        try (var jar = new JarFile(new File(name), true)) {
            var entries = jar.entries();
            while (entries.hasMoreElements()) {
                var e = entries.nextElement();
                if (!seen.add(e.getName())) throw new IOException();
                if (e.isDirectory() || signingMetadata(e.getName())) continue;
                try (var stream = jar.getInputStream(e)) {
                    stream.transferTo(OutputStream.nullOutputStream());
                }
                var signers = e.getCodeSigners();
                if (signers == null || signers.length != 1) throw new IOException();
                var cert = (X509Certificate)signers[0].getSignerCertPath().getCertificates().get(0);
                cert.checkValidity();
                var actual = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(cert.getEncoded()));
                if (!expected.equals(actual)) throw new IOException();
                if (e.getName().equals("base/manifest/AndroidManifest.xml")) manifest = true;
            }
        }
        if (!manifest) throw new IOException();
    }
    public static void main(String[] args) {
        try {
            if (args.length != 2) throw new IOException();
            verify(args[0], args[1]);
        } catch (Exception ex) {
            System.err.println("AAB_SIGNATURE_OR_LAYOUT_INVALID");
            System.exit(1);
        }
    }
}
