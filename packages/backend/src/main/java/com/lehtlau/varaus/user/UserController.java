package com.lehtlau.varaus.user;

import java.util.Map;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.GrantedAuthority;

import com.lehtlau.varaus.jwt.JwtService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api")
public class UserController {

    @Autowired
    private UserService service;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private AuthenticationManager authenticationManager;

    @PostMapping("/auth/reg")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<?> addNewUser(@Valid @RequestBody UserRegistrationRequest request) {

        try {
            service.registerUser(request);
            return new ResponseEntity<>(Map.of("message", "User added"), HttpStatus.OK);

        } catch (Exception e) {
            return new ResponseEntity<>(Map.of("illegalAction", e.getMessage()), HttpStatus.FORBIDDEN);
        }
    }

    @PostMapping(value = "/login")
    public ResponseEntity<?> authenticateAndGetToken(@Valid @RequestBody UserAuthRequest authRequest) {
        try {
            // authenticate throws an exception if it fails to authenticate user
            Authentication authentication = authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(authRequest.getUsername(), authRequest.getPassword()));
            User user = (User) authentication.getPrincipal();

            String token = jwtService.generateToken(user.getUsername(), user.getId());

            Map<String, Object> userJson = Map.of(
                    "username", user.getUsername(),
                    "name", user.getName(),
                    "email", user.getEmail(),
                    "userId", user.getId(),
                    "roles", user.getAuthorities().stream().map(GrantedAuthority::getAuthority).toList());

            return new ResponseEntity<>(Map.of("user", userJson, "token", token), HttpStatus.OK);

        } catch (AuthenticationException e) {
            return new ResponseEntity<>(Map.of("message", e.getMessage()), HttpStatus.FORBIDDEN);
        }
    }
}
