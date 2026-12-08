package com.itemhub.securityapi.config;

import com.itemhub.securityapi.security.CorrelationIdFilter;
import com.itemhub.securityapi.security.AppCheckFilter;
import com.itemhub.securityapi.security.FirebaseAuthenticationFilter;
import com.itemhub.securityapi.security.HttpsEnforcementFilter;
import com.itemhub.securityapi.security.RecentAuthenticationFilter;
import com.itemhub.securityapi.security.RateLimitFilter;
import com.itemhub.securityapi.security.RequestSizeLimitFilter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.Arrays;
import java.util.List;

@Configuration
@EnableMethodSecurity
public class SecurityConfiguration {
    @Bean
    SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            HttpsEnforcementFilter httpsEnforcementFilter,
            CorrelationIdFilter correlationIdFilter,
            AppCheckFilter appCheckFilter,
            FirebaseAuthenticationFilter firebaseAuthenticationFilter,
            RateLimitFilter rateLimitFilter,
            RecentAuthenticationFilter recentAuthenticationFilter,
            RequestSizeLimitFilter requestSizeLimitFilter) throws Exception {
        http
                .csrf(csrf -> csrf.disable())
                .cors(Customizer.withDefaults())
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(authorize -> authorize
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                        .requestMatchers("/actuator/health", "/actuator/health/**").permitAll()
                        .anyRequest().authenticated())
                .headers(headers -> headers
                        .contentTypeOptions(Customizer.withDefaults())
                        .frameOptions(frame -> frame.deny())
                        .contentSecurityPolicy(csp -> csp.policyDirectives(
                                "default-src 'none'; frame-ancestors 'none'; base-uri 'none'"))
                        .referrerPolicy(referrer -> referrer
                                .policy(org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter.ReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN))
                        .httpStrictTransportSecurity(hsts -> hsts
                                .includeSubDomains(true).maxAgeInSeconds(31_536_000)))
                .addFilterBefore(httpsEnforcementFilter, UsernamePasswordAuthenticationFilter.class)
                .addFilterBefore(firebaseAuthenticationFilter, UsernamePasswordAuthenticationFilter.class)
                .addFilterBefore(correlationIdFilter, FirebaseAuthenticationFilter.class)
                .addFilterAfter(appCheckFilter, RateLimitFilter.class)
                .addFilterAfter(recentAuthenticationFilter, FirebaseAuthenticationFilter.class)
                .addFilterAfter(requestSizeLimitFilter, CorrelationIdFilter.class)
                .addFilterAfter(rateLimitFilter, FirebaseAuthenticationFilter.class);
        return http.build();
    }

    @Bean
    FilterRegistrationBean<HttpsEnforcementFilter> disableHttpsFilterRegistration(HttpsEnforcementFilter filter) {
        return disabled(filter);
    }

    @Bean
    FilterRegistrationBean<CorrelationIdFilter> disableCorrelationFilterRegistration(CorrelationIdFilter filter) {
        return disabled(filter);
    }

    @Bean
    FilterRegistrationBean<FirebaseAuthenticationFilter> disableFirebaseFilterRegistration(
            FirebaseAuthenticationFilter filter) {
        return disabled(filter);
    }

    @Bean
    FilterRegistrationBean<AppCheckFilter> disableAppCheckFilterRegistration(AppCheckFilter filter) {
        return disabled(filter);
    }

    @Bean
    FilterRegistrationBean<RecentAuthenticationFilter> disableRecentAuthenticationFilterRegistration(
            RecentAuthenticationFilter filter) {
        return disabled(filter);
    }

    @Bean
    FilterRegistrationBean<RateLimitFilter> disableRateLimitFilterRegistration(RateLimitFilter filter) {
        return disabled(filter);
    }

    @Bean
    FilterRegistrationBean<RequestSizeLimitFilter> disableRequestSizeLimitFilterRegistration(
            RequestSizeLimitFilter filter) {
        return disabled(filter);
    }

    private <T extends jakarta.servlet.Filter> FilterRegistrationBean<T> disabled(T filter) {
        FilterRegistrationBean<T> registration = new FilterRegistrationBean<>(filter);
        registration.setEnabled(false);
        return registration;
    }

    @Bean
    CorsConfigurationSource corsConfigurationSource(
            @Value("${app.cors.allowed-origins:http://localhost:5173,http://127.0.0.1:5173}") String origins) {
        List<String> allowedOrigins = Arrays.stream(origins.split(","))
                .map(String::trim).filter(value -> !value.isBlank()).toList();
        if (allowedOrigins.isEmpty() || allowedOrigins.contains("*")) {
            throw new IllegalStateException("Configure explicit frontend origins; wildcard CORS is not allowed.");
        }
        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOrigins(allowedOrigins);
        configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        configuration.setAllowedHeaders(List.of("Authorization", "Content-Type", "X-Correlation-Id", "X-Firebase-AppCheck"));
        configuration.setExposedHeaders(List.of("X-Correlation-Id", "Retry-After"));
        configuration.setAllowCredentials(false);
        configuration.setMaxAge(600L);
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }
}
