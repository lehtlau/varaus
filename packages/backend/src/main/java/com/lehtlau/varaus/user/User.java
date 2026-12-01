package com.lehtlau.varaus.user;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.Collection;
import java.util.List;

import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import com.fasterxml.jackson.annotation.JsonIgnore;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Data
@NoArgsConstructor
@Table(name = "users")
public class User implements UserDetails {

	@Override
	@JsonIgnore
	public Collection<? extends GrantedAuthority> getAuthorities() {
		return List.of(new SimpleGrantedAuthority("ROLE_" + role));
	}

	public User updateLastLogin() {
		lastLogin = new Timestamp(Instant.now().toEpochMilli());
		return this;
	}

	public User(String username, String name, String email, String password, Role role) {
		this.username = username;
		this.name = name;
		this.email = email;
		this.password = password;
		this.userCreated = new Timestamp(Instant.now().toEpochMilli());
		this.lastLogin = new Timestamp(Instant.now().toEpochMilli());
		this.role = role;	
	}

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private long id;
	/** Login name, unique across all users. */
	@Column(unique = true, nullable = false)
	private String username;
	/** Display name, does not have to be unique. */
	private String name;
	@Column(unique = true)
	private String email;
	@JsonIgnore
	private String password;
	@Enumerated(EnumType.STRING)
	private Role role;
	@Column(updatable = false)
	private Timestamp userCreated;
	private Timestamp lastLogin;

}
