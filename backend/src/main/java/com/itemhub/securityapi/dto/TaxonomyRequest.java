package com.itemhub.securityapi.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record TaxonomyRequest(@NotBlank @Size(max = 100) String name) {
}
