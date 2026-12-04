package com.tum.auth;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Locale;

public final class Totp {

    private static final String ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    private static final SecureRandom RANDOM = new SecureRandom();

    private Totp() {
    }

    public static String generateSecret() {
        byte[] bytes = new byte[20];
        RANDOM.nextBytes(bytes);
        return base32(bytes);
    }

    public static String uri(String email, String secret) {
        String label = URLEncoder.encode("Tum:" + email, StandardCharsets.UTF_8);
        return "otpauth://totp/" + label + "?secret=" + secret
                + "&issuer=Tum&algorithm=SHA1&digits=6&period=30";
    }

    public static boolean verify(String secret, String code) {
        if (secret == null || code == null) return false;
        String normalized = code.replaceAll("\\s", "");
        if (!normalized.matches("\\d{6}")) return false;
        long counter = Instant.now().getEpochSecond() / 30;
        for (long offset = -1; offset <= 1; offset++) {
            if (hotp(secret, counter + offset).equals(normalized)) return true;
        }
        return false;
    }

    public static String recoveryCode() {
        byte[] bytes = new byte[5];
        RANDOM.nextBytes(bytes);
        String raw = base32(bytes).replace("=", "");
        return raw.substring(0, 4) + "-" + raw.substring(4, 8);
    }

    private static String hotp(String secret, long counter) {
        try {
            byte[] key = decode(secret);
            byte[] data = new byte[8];
            for (int index = 7; index >= 0; index--) {
                data[index] = (byte) (counter & 0xff);
                counter >>>= 8;
            }
            Mac mac = Mac.getInstance("HmacSHA1");
            mac.init(new SecretKeySpec(key, "HmacSHA1"));
            byte[] hash = mac.doFinal(data);
            int offset = hash[hash.length - 1] & 0x0f;
            int binary = ((hash[offset] & 0x7f) << 24)
                    | ((hash[offset + 1] & 0xff) << 16)
                    | ((hash[offset + 2] & 0xff) << 8)
                    | (hash[offset + 3] & 0xff);
            return String.format(Locale.ROOT, "%06d", binary % 1_000_000);
        } catch (Exception error) {
            throw new IllegalStateException("No se pudo calcular TOTP", error);
        }
    }

    private static String base32(byte[] bytes) {
        StringBuilder result = new StringBuilder();
        int buffer = 0;
        int bits = 0;
        for (byte value : bytes) {
            buffer = (buffer << 8) | (value & 0xff);
            bits += 8;
            while (bits >= 5) {
                result.append(ALPHABET.charAt((buffer >> (bits - 5)) & 31));
                bits -= 5;
            }
        }
        if (bits > 0) result.append(ALPHABET.charAt((buffer << (5 - bits)) & 31));
        return result.toString();
    }

    private static byte[] decode(String value) {
        String normalized = value.toUpperCase(Locale.ROOT).replace("=", "");
        int buffer = 0;
        int bits = 0;
        java.io.ByteArrayOutputStream output = new java.io.ByteArrayOutputStream();
        for (char character : normalized.toCharArray()) {
            int index = ALPHABET.indexOf(character);
            if (index < 0) throw new IllegalArgumentException("Secreto TOTP no válido");
            buffer = (buffer << 5) | index;
            bits += 5;
            if (bits >= 8) {
                output.write((buffer >> (bits - 8)) & 0xff);
                bits -= 8;
            }
        }
        return output.toByteArray();
    }

    public static String codeForTest(String secret) {
        return hotp(secret, Instant.now().getEpochSecond() / 30);
    }
}
