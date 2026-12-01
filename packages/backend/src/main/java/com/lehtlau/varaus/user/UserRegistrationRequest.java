package com.lehtlau.varaus.user;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@AllArgsConstructor
@NoArgsConstructor

public class UserRegistrationRequest {

    @NotEmpty(message = "Username cannot be empty")
    @Size(max = 64, message = "Username cannot be larger than 64 characters")
    @Size(min = 3, message = "Username cannot be fewer than 3 characters")
    private String username;

    // Display name; unlike username it does not have to be unique
    @NotEmpty(message = "Name cannot be empty")
    @Size(max = 100, message = "Name cannot be larger than 100 characters")
    private String name;

    @NotEmpty(message = "Email cannot be empty")
    @Email(message = "Email should be in the correct format")
    private String email;

    @NotEmpty(message = "Password cannot be empty")
    @Size(max = 64, message = "Password cannot be larger than 64 characters")
    @Size(min = 6, message = "Password cannot be fewer than 6 characters")
    private String password;

    // null/omitted defaults to USER in UserService; unknown values are rejected with 400
    private Role role;

}
