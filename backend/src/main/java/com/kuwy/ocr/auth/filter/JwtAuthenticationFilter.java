package com.kuwy.ocr.auth.filter;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.kuwy.ocr.auth.model.User;
import com.kuwy.ocr.auth.repository.UserRepository;
import com.kuwy.ocr.auth.repository.UserTokenRepository;
import com.kuwy.ocr.auth.service.AuthService;
import com.kuwy.ocr.auth.service.JwtTokenService;
import com.kuwy.ocr.security.SecuritySanitizer;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(JwtAuthenticationFilter.class);

    private final JwtTokenService jwtTokenService;
    private final ObjectMapper objectMapper;
    private final UserTokenRepository userTokenRepository;
    private final UserRepository userRepository;
    private final List<String> allowedOrigins;

    @Autowired
    public JwtAuthenticationFilter(
            JwtTokenService jwtTokenService,
            ObjectMapper objectMapper,
            UserTokenRepository userTokenRepository,
            UserRepository userRepository,
            @Value("${app.cors.allowed-origins:http://localhost:*,http://127.0.0.1:*}") String allowedOriginsRaw) {
        this.jwtTokenService = jwtTokenService;
        this.objectMapper = objectMapper;
        this.userTokenRepository = userTokenRepository;
        this.userRepository = userRepository;
        this.allowedOrigins = Arrays.stream(allowedOriginsRaw.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList();
    }

    public JwtAuthenticationFilter(JwtTokenService jwtTokenService, ObjectMapper objectMapper) {
        this(jwtTokenService, objectMapper, null, null, "http://localhost:*,http://127.0.0.1:*");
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
        return path.equals("/api/v1/auth/signup") ||
               path.equals("/api/v1/auth/login") ||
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
        // Bearer JWT Token authentication
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            String token = authHeader.substring(7).trim();
            if (jwtTokenService.validateToken(token)
                    && (userTokenRepository == null || !userTokenRepository.isTokenRevoked(token))) {
                String email = jwtTokenService.extractEmail(token);
                Object roleClaim = null;
                boolean userAllowed = AuthService.isAllowedKuwyInEmail(email);
                if (userAllowed && userRepository != null && email != null) {
                    Optional<User> dbUser = userRepository.findByEmail(email.trim().toLowerCase());
                    if (dbUser.isEmpty() || Boolean.FALSE.equals(dbUser.get().getIsActive())) {
                        userAllowed = false;
                    } else {
                        roleClaim = dbUser.get().getRole();
                    }
                } else {
                    Map<String, Object> claims = jwtTokenService.extractClaims(token);
                    if (claims != null) {
                        roleClaim = claims.get("role");
                    }
                }
                if (userAllowed && email != null) {
                    request.setAttribute("AUTHENTICATED_USER_EMAIL", email);
                    if (roleClaim != null) {
                        request.setAttribute("AUTHENTICATED_USER_ROLE", roleClaim);
                    }
                    filterChain.doFilter(request, response);
                    return;
                }
            }
        }

        // Authentication failure for protected API routes — only emit CORS headers for trusted origins
        String origin = request.getHeader("Origin");
        if (SecuritySanitizer.isAllowedCorsOrigin(origin, allowedOrigins)) {
            response.setHeader("Access-Control-Allow-Origin", origin.trim());
            response.setHeader("Access-Control-Allow-Credentials", "true");
            response.setHeader("Vary", "Origin");
            response.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS, PATCH");
            response.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type, X-Client-Source, Accept, Origin, X-Requested-With");
            response.setHeader("Access-Control-Max-Age", "3600");
        }

        log.warn("Blocked unauthorized access attempt to: {} [{}]", request.getRequestURI(), request.getMethod());
        response.setStatus(HttpStatus.UNAUTHORIZED.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);

        Map<String, Object> errorBody = new HashMap<>();
        errorBody.put("status", 401);
        errorBody.put("error", "Unauthorized");
        errorBody.put("message", "Full authentication is required. Please obtain a Bearer token from POST /api/v1/auth/login.");
        errorBody.put("path", request.getRequestURI());
        errorBody.put("timestamp", LocalDateTime.now().toString());

        response.getWriter().write(objectMapper.writeValueAsString(errorBody));
    }
}

