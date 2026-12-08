package com.itemhub.securityapi.repository;

import com.google.cloud.firestore.DocumentReference;
import com.google.cloud.firestore.Firestore;
import com.google.cloud.firestore.Transaction;
import com.itemhub.securityapi.config.FirebaseClientProvider;
import org.springframework.stereotype.Repository;

import java.util.Map;
import java.util.concurrent.TimeUnit;

@Repository
public class AuditRepository {
    private final FirebaseClientProvider firebase;

    public AuditRepository(FirebaseClientProvider firebase) {
        this.firebase = firebase;
    }

    public DocumentReference newDocument() {
        return firebase.firestore().collection("auditLogs").document();
    }

    public void addToTransaction(Transaction transaction, DocumentReference reference, Map<String, Object> event) {
        transaction.set(reference, event);
    }

    public void append(Map<String, Object> event) throws Exception {
        Firestore firestore = firebase.firestore();
        firestore.collection("auditLogs").add(event).get(5, TimeUnit.SECONDS);
    }
}
