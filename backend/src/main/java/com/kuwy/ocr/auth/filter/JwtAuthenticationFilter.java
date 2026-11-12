package com.kuwy.ocr.auth.filter;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.kuwy.ocr.auth.service.JwtTokenService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(JwtAuthenticationFilter.class);

    private final JwtTokenService jwtTokenService;
    private final ObjectMapper objectMapper;

    public JwtAuthenticationFilter(JwtTokenService jwtTokenService, ObjectMapper objectMapper) {
        this.jwtTokenService = jwtTokenService;
        this.objectMapper = objectMapper;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getRequestURI();
        String method = request.getMethod();

        // Allow CORS pre-flight OPTIONS requests
        if ("OPTIONS".equalsIgnoreCase(method)) {
            return true;
        }

        // Whitelist public auth endpoints and API documentation
        return path.startsWith("/api/v1/auth/") ||
               path.startsWith("/v3/api-docs") ||
               path.startsWith("/swagger-ui") ||
               path.equals("/swagger-ui.html") ||
               path.startsWith("/error") ||
               path.startsWith("/favicon") ||
               !path.startsWith("/api"); // non-API static files
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        String authHeader = request.getHeader("Authorization");
        String apiKey = request.getHeader("X-API-KEY");

        // Mobile & SDK API Key authentication
        if (apiKey != null && ("kuwy_mobile_live_key_2026".equals(apiKey.trim()) || "kuwy_api_key_default".equals(apiKey.trim()))) {
            request.setAttribute("AUTHENTICATED_USER_EMAIL", "mobile-app@kuwy.com");
            filterChain.doFilter(request, response);
            return;
        }

        // Bearer JWT Token authentication
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            String token = authHeader.substring(7).trim();
            if (jwtTokenService.validateToken(token)) {
                String email = jwtTokenService.extractEmail(token);
                request.setAttribute("AUTHENTICATED_USER_EMAIL", email);
                filterChain.doFilter(request, response);
                return;
            }
        }

        // Authentication failure for protected API routes
        log.warn("Blocked unauthorized access attempt to: {} [{}]", request.getRequestURI(), request.getMethod());
        response.setStatus(HttpStatus.UNAUTHORIZED.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);

        Map<String, Object> errorBody = new HashMap<>();
        errorBody.put("status", 401);
        errorBody.put("error", "Unauthorized");
        errorBody.put("message", "Full authentication is required. Please obtain a Bearer token from POST /api/v1/auth/login or use demo credentials (demo@kuwy.com / Password@123).");
        errorBody.put("path", request.getRequestURI());
        errorBody.put("timestamp", LocalDateTime.now().toString());

        response.getWriter().write(objectMapper.writeValueAsString(errorBody));
    }
}

