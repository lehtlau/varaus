package com.lehtlau.varaus.config;

import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import com.lehtlau.varaus.jwt.JwtService;
import com.lehtlau.varaus.user.User;
import com.lehtlau.varaus.user.UserService;

import java.io.IOException;
import java.util.Optional;

@Component
public class JwtAuthFilter extends OncePerRequestFilter {

	@Autowired
	private JwtService jwtService;

	@Autowired
	private UserService userService;

	@Override
	protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
			throws ServletException, IOException {

		String authHeader = request.getHeader("Authorization");

		String token = null;
		String username = null;

		if (authHeader != null && authHeader.startsWith("Bearer ")) {
			token = authHeader.substring(7);
			try {
				username = jwtService.extractUsername(token);
			} catch (JwtException | IllegalArgumentException e) {
				// Malformed, expired or tampered token: continue unauthenticated
				filterChain.doFilter(request, response);
				return;
			}
		}

		if (username != null && SecurityContextHolder.getContext().getAuthentication() == null) {

			Optional<User> userPromise = userService.getUserByUsername(username);
			User user = null;
			if (userPromise.isEmpty()) {
				filterChain.doFilter(request, response);
				return;
			} else {
				user = userPromise.get();
			}

			if (jwtService.validateToken(token, user)) {
				// The 3-arg constructor marks the token as authenticated; the 2-arg one does not
				UsernamePasswordAuthenticationToken authToken = new UsernamePasswordAuthenticationToken(user,
						null, user.getAuthorities());
				authToken.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
				SecurityContextHolder.getContext().setAuthentication(authToken);
			}
		}

		filterChain.doFilter(request, response);
	}
}
