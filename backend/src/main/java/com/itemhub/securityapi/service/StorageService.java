package com.itemhub.securityapi.service;

import com.itemhub.securityapi.config.FirebaseClientProvider;
import com.itemhub.securityapi.exception.ApiException;
import com.itemhub.securityapi.security.FirebasePrincipal;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.UUID;

@Service
public class StorageService {
    private static final long MAX_BYTES = 5L * 1024 * 1024;
    private final FirebaseClientProvider firebase;

    public StorageService(FirebaseClientProvider firebase) {
        this.firebase = firebase;
    }

    public String uploadItemImage(FirebasePrincipal actor, String itemId, MultipartFile file) throws IOException {
        if (itemId == null || !itemId.matches("[A-Za-z0-9_-]{1,128}")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "invalid_item_id", "Identificador do item inválido.");
        }
        if (file == null || file.isEmpty() || file.getSize() > MAX_BYTES) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "invalid_file", "A imagem deve ter até 5 MB.");
        }
        byte[] bytes = file.getBytes();
        String contentType = detectType(bytes);
        if (contentType == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "invalid_file_type",
                    "Envie uma imagem JPEG, PNG, WebP ou GIF válida.");
        }
        String token = UUID.randomUUID().toString();
        String safeName = file.getOriginalFilename() == null ? "image" :
                file.getOriginalFilename().replaceAll("[^A-Za-z0-9._-]", "_");
        String objectName = "item-images/" + actor.uid() + "/" + itemId + "/"
                + UUID.randomUUID() + "-" + safeName;
        var bucket = firebase.bucket();
        String bucketName = bucket.getName();
        var uploaded = bucket.create(objectName, bytes, contentType);
        uploaded.toBuilder().setMetadata(Map.of("firebaseStorageDownloadTokens", token)).build().update();
        String encodedObject = URLEncoder.encode(objectName, StandardCharsets.UTF_8).replace("+", "%20");
        return "https://firebasestorage.googleapis.com/v0/b/" + bucketName + "/o/" + encodedObject
                + "?alt=media&token=" + token;
    }

    private String detectType(byte[] bytes) {
        if (bytes.length >= 3 && (bytes[0] & 0xFF) == 0xFF && (bytes[1] & 0xFF) == 0xD8
                && (bytes[2] & 0xFF) == 0xFF) {
            return "image/jpeg";
        }
        if (bytes.length >= 8 && (bytes[0] & 0xFF) == 0x89 && bytes[1] == 'P' && bytes[2] == 'N'
                && bytes[3] == 'G' && (bytes[4] & 0xFF) == 0x0D && (bytes[5] & 0xFF) == 0x0A
                && (bytes[6] & 0xFF) == 0x1A && (bytes[7] & 0xFF) == 0x0A) {
            return "image/png";
        }
        if (bytes.length >= 6 && (new String(bytes, 0, 6, StandardCharsets.US_ASCII).equals("GIF87a")
                || new String(bytes, 0, 6, StandardCharsets.US_ASCII).equals("GIF89a"))) {
            return "image/gif";
        }
        if (bytes.length >= 12 && new String(bytes, 0, 4, StandardCharsets.US_ASCII).equals("RIFF")
                && new String(bytes, 8, 4, StandardCharsets.US_ASCII).equals("WEBP")) {
            return "image/webp";
        }
        return null;
    }
}
