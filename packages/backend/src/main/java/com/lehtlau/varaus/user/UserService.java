package com.lehtlau.varaus.user;

import java.sql.Timestamp;
import java.util.List;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
public class UserService implements UserDetailsService {
    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder encoder;

    public void updatePassword(User user, String newPassword) {
        user.setPassword(encoder.encode(newPassword));
        userRepository.save(user);
    }

    public Optional<User> getUserByUsername(String username) {
        return userRepository.findByUsername(username);
    }

    /** All workers (role USER), sorted by name. */
    public List<User> getWorkers() {
        return userRepository.findByRoleOrderByNameAsc(Role.USER);
    }

    /** All clients, sorted by name. */
    public List<User> getClients() {
        return userRepository.findByRoleOrderByNameAsc(Role.CLIENT);
    }

    /** The user with this id, if they exist and are a worker (role USER). */
    public Optional<User> getWorker(long id) {
        return userRepository.findById(id).filter(u -> u.getRole() == Role.USER);
    }

    /** Workers with no taken job overlapping [from, to), sorted by name. */
    public List<User> getAvailableWorkers(Timestamp from, Timestamp to) {
        return userRepository.findFreeBetween(Role.USER, from, to);
    }

    public void registerUser(UserRegistrationRequest request) throws Exception {

        Role role = request.getRole() != null ? request.getRole() : Role.USER;
        User user = new User(request.getUsername(), request.getName(), request.getEmail(),
                request.getPassword(), role);

        if (userRepository.existsByUsername(user.getUsername())) {
            throw new Exception("The provided username is already in use.");
        }

        user.setPassword(encoder.encode(user.getPassword()));
        try {
            userRepository.save(user);
        } catch (DataIntegrityViolationException e) {
            // Username was checked above, but a concurrent registration can still hit its constraint
            throw new Exception("The provided username or email is already in use.");
        }

    }

    /**
     * Loads a user by their username and updates their last login information to the current date and time.
     */
    @Override
    public UserDetails loadUserByUsername(String username) throws UsernameNotFoundException {

        Optional<User> user = userRepository.findByUsername(username);

        if (user.isPresent()) {
            User foundUser = user.get();
        
            foundUser = userRepository.save(foundUser.updateLastLogin());
            return foundUser;
        }
        throw new UsernameNotFoundException("User not found: " + username);
    }
}
