// loginSystem.js
// Implements smart login lockout and temporary recovery system

const users = {};

function getCurrentTimestamp() {
    return Date.now();
}


function resetUserState(username) {
    users[username] = {
        failedAttempts: [],
        isLocked: false,
        lockoutUntil: null,
        recoveryCode: null,
        mustResetPassword: false,
        password: null, // Set this when creating user
        email: null // Set this when creating user
    };
}

function createUser(username, password, email) {
    resetUserState(username);
    users[username].password = password;
    if (email) users[username].email = email;
}


function sendRecoveryCode(username, code) {
    const user = users[username];
    if (user && user.email && window.emailjs) {
        // EmailJS integration
        window.emailjs.send('service_1xy95cc', 'template_7s9mi55', {
            to_email: user.email,
            to_name: username,
            recovery_code: code
        })
        .then(function(response) {
            console.log('Recovery code sent via EmailJS:', response.status, response.text);
        }, function(error) {
            console.error('EmailJS error:', error);
            alert('Failed to send email. Recovery code: ' + code);
        });
    } else {
        // Fallback: show in console
        console.log(`Recovery code for ${username}: ${code}`);
        alert('Recovery code: ' + code);
    }
}

function generateRecoveryCode() {
    return Math.random().toString(36).slice(-8).toUpperCase();
}

function login(username, passwordOrRecoveryCode) {
    if (!users[username]) {
        return { success: false, message: 'User not found.' };
    }
    const user = users[username];
    const now = getCurrentTimestamp();

    // Scenario 3: Recovery via Temporary Password
    if (user.isLocked && user.recoveryCode && passwordOrRecoveryCode === user.recoveryCode) {
        user.isLocked = false;
        user.lockoutUntil = null;
        user.recoveryCode = null;
        user.mustResetPassword = true;
        return { success: true, message: 'Recovery code accepted. Please reset your password.', mustResetPassword: true };
    }

    // If locked and not using recovery code
    if (user.isLocked) {
        if (user.lockoutUntil && now < user.lockoutUntil) {
            return { success: false, message: 'Account is locked. Use recovery code or wait.' };
        } else {
            // Lockout expired
            user.isLocked = false;
            user.lockoutUntil = null;
            user.failedAttempts = [];
        }
    }

    // If must reset password
    if (user.mustResetPassword) {
        return { success: false, message: 'Password reset required.', mustResetPassword: true };
    }

    // Check password
    if (passwordOrRecoveryCode === user.password) {
        user.failedAttempts = [];
        return { success: true, message: 'Login successful.' };
    } else {
        // Record failed attempt
        user.failedAttempts.push(now);
        // Keep only last 3 attempts
        if (user.failedAttempts.length > 3) {
            user.failedAttempts.shift();
        }
        // Check for lockout
        if (user.failedAttempts.length === 3) {
            const first = user.failedAttempts[0];
            const last = user.failedAttempts[2];
            if (last - first <= 5 * 60 * 1000) { // 5 minutes
                user.isLocked = true;
                user.lockoutUntil = now + 24 * 60 * 60 * 1000; // 24 hours
                user.recoveryCode = generateRecoveryCode();
                sendRecoveryCode(username, user.recoveryCode);
                return { success: false, message: 'Account locked for 24 hours. Recovery code sent.' };
            }
        }
        return { success: false, message: 'Incorrect password.' };
    }
}

function resetPassword(username, newPassword) {
    if (!users[username]) return { success: false, message: 'User not found.' };
    const user = users[username];
    if (!user.mustResetPassword) return { success: false, message: 'Password reset not required.' };
    user.password = newPassword;
    user.mustResetPassword = false;
    user.failedAttempts = [];
    return { success: true, message: 'Password reset successful. Account active.' };
}

// Export for HTML usage
window.loginSystem = {
    createUser,
    login,
    resetPassword
};
