package com.itemhub.securityapi.dto;

import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.exc.UnrecognizedPropertyException;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;

class ItemRequestTests {
    private final ObjectMapper objectMapper = new ObjectMapper()
            .enable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES);

    @Test
    void ignoresLegacyPriceAndImageFields() throws Exception {
        ItemRequest request = objectMapper.readValue("""
                {
                  "name": "Publicação",
                  "code": "PUB-1",
                  "categoryId": "category-1",
                  "locationId": "location-1",
                  "quantity": 3,
                  "minQuantity": 1,
                  "unit": "exemplares",
                  "price": "not-a-price",
                  "imageUrl": "not-a-url",
                  "preco": {"legacy": true},
                  "imagemUrl": 42
                }
                """, ItemRequest.class);

        assertEquals("Publicação", request.name());
        assertEquals(3L, request.quantity());
        String serialized = objectMapper.writeValueAsString(request);
        assertFalse(serialized.contains("price"));
        assertFalse(serialized.contains("imageUrl"));
    }

    @Test
    void stillRejectsUnrelatedUnknownFields() {
        assertThrows(UnrecognizedPropertyException.class, () -> objectMapper.readValue("""
                {
                  "name": "Publicação",
                  "unexpected": true
                }
                """, ItemRequest.class));
    }

    @Test
    void rejectsNegativeAndOversizedQuantities() throws Exception {
        Validator validator = Validation.buildDefaultValidatorFactory().getValidator();
        ItemRequest request = objectMapper.readValue("""
                {
                  "name": "Publicação",
                  "code": "PUB-1",
                  "categoryId": "category-1",
                  "locationId": "location-1",
                  "quantity": -1,
                  "minQuantity": 1000000001,
                  "unit": "exemplares"
                }
                """, ItemRequest.class);

        assertFalse(validator.validate(request).isEmpty());
    }
}
