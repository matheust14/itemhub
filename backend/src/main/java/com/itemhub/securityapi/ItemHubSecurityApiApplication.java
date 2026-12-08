package com.itemhub.securityapi;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.jackson.Jackson2ObjectMapperBuilderCustomizer;
import org.springframework.context.annotation.Bean;

@SpringBootApplication
public class ItemHubSecurityApiApplication {
    public static void main(String[] args) {
        SpringApplication.run(ItemHubSecurityApiApplication.class, args);
    }

    @Bean
    Jackson2ObjectMapperBuilderCustomizer rejectUnknownJsonFields() {
        return builder -> builder.featuresToEnable(
                com.fasterxml.jackson.databind.DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES);
    }
}
