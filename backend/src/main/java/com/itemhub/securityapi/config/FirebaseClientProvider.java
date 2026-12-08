package com.itemhub.securityapi.config;

import com.google.auth.oauth2.GoogleCredentials;
import com.google.cloud.storage.Bucket;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.appcheck.FirebaseAppCheck;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.cloud.FirestoreClient;
import com.google.firebase.cloud.StorageClient;
import com.google.cloud.firestore.Firestore;
import com.itemhub.securityapi.exception.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;

@Component
public class FirebaseClientProvider {
    private static final Logger LOGGER = LoggerFactory.getLogger(FirebaseClientProvider.class);
    private final String projectId;
    private final String storageBucket;
    private final String serviceAccountJson;
    private volatile FirebaseApp app;

    public FirebaseClientProvider(
            @org.springframework.beans.factory.annotation.Value("${firebase.project-id:}") String projectId,
            @org.springframework.beans.factory.annotation.Value("${firebase.storage-bucket:}") String storageBucket,
            @org.springframework.beans.factory.annotation.Value("${firebase.service-account-json:}") String serviceAccountJson) {
        this.projectId = projectId;
        this.storageBucket = storageBucket;
        this.serviceAccountJson = serviceAccountJson;
    }

    public FirebaseAuth auth() {
        return FirebaseAuth.getInstance(app());
    }

    public FirebaseAppCheck appCheck() {
        return FirebaseAppCheck.getInstance(app());
    }

    public Firestore firestore() {
        return FirestoreClient.getFirestore(app());
    }

    public Bucket bucket() {
        StorageClient storage = StorageClient.getInstance(app());
        return storageBucket.isBlank() ? storage.bucket() : storage.bucket(storageBucket);
    }

    private FirebaseApp app() {
        if (app != null) {
            return app;
        }
        synchronized (this) {
            if (app != null) {
                return app;
            }
            if (projectId.isBlank()) {
                throw unavailable();
            }
            try {
                GoogleCredentials credentials = serviceAccountJson.isBlank()
                        ? GoogleCredentials.getApplicationDefault()
                        : GoogleCredentials.fromStream(new ByteArrayInputStream(
                                serviceAccountJson.getBytes(StandardCharsets.UTF_8)));
                FirebaseOptions.Builder builder = FirebaseOptions.builder()
                        .setCredentials(credentials)
                        .setProjectId(projectId);
                if (!storageBucket.isBlank()) {
                    builder.setStorageBucket(storageBucket);
                }
                FirebaseOptions options = builder.build();
                app = FirebaseApp.initializeApp(options, "itemhub-security-api");
                return app;
            } catch (Exception exception) {
                LOGGER.error("Não foi possível inicializar o Firebase Admin. exceptionType={}",
                        exception.getClass().getSimpleName());
                throw unavailable();
            }
        }
    }

    private ApiException unavailable() {
        return new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "firebase_unavailable",
                "O serviço de dados está temporariamente indisponível.");
    }
}
