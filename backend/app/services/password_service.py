"""Password service for password validation and security."""

import re
import logging
from typing import Dict, List

logger = logging.getLogger(__name__)


class PasswordService:
    """Service for password validation and security."""

    # Common weak passwords to check against
    COMMON_PASSWORDS = [
        "password", "123456", "123456789", "qwerty", "abc123",
        "password123", "admin", "letmein", "welcome", "monkey",
        "1234567890", "password1", "qwerty123", "dragon", "master",
        "hello", "freedom", "whatever", "qazwsx", "trustno1"
    ]

    @staticmethod
    def validate_password(password: str) -> Dict[str, any]:
        """Validate password strength and return validation result."""
        errors = []
        warnings = []
        
        # Check minimum length
        if len(password) < 8:
            errors.append("Password must be at least 8 characters long")
        
        # Check maximum length
        if len(password) > 100:
            errors.append("Password must be no more than 100 characters long")
        
        # Check for common passwords
        if password.lower() in PasswordService.COMMON_PASSWORDS:
            errors.append("Password is too common, please choose a more unique password")
        
        # Check for at least one uppercase letter
        if not re.search(r'[A-Z]', password):
            warnings.append("Consider adding uppercase letters for better security")
        
        # Check for at least one lowercase letter
        if not re.search(r'[a-z]', password):
            warnings.append("Consider adding lowercase letters for better security")
        
        # Check for at least one digit
        if not re.search(r'\d', password):
            warnings.append("Consider adding numbers for better security")
        
        # Check for at least one special character
        if not re.search(r'[!@#$%^&*(),.?":{}|<>]', password):
            warnings.append("Consider adding special characters for better security")
        
        # Check for repeated characters (more than 3 in a row)
        if re.search(r'(.)\1{3,}', password):
            warnings.append("Avoid repeating the same character more than 3 times")
        
        # Check for sequential characters
        if PasswordService._has_sequential_chars(password):
            warnings.append("Avoid sequential characters (e.g., 123, abc)")
        
        # Check for keyboard patterns
        if PasswordService._has_keyboard_pattern(password):
            warnings.append("Avoid keyboard patterns (e.g., qwerty, asdf)")
        
        # Calculate strength score
        strength_score = PasswordService._calculate_strength_score(password, errors, warnings)
        
        return {
            "is_valid": len(errors) == 0,
            "errors": errors,
            "warnings": warnings,
            "strength_score": strength_score,
            "message": "; ".join(errors) if errors else "Password is valid"
        }

    @staticmethod
    def _has_sequential_chars(password: str) -> bool:
        """Check if password contains sequential characters."""
        password_lower = password.lower()
        
        # Check for numeric sequences
        for i in range(len(password_lower) - 2):
            if (password_lower[i:i+3].isdigit() and 
                ord(password_lower[i+1]) == ord(password_lower[i]) + 1 and
                ord(password_lower[i+2]) == ord(password_lower[i]) + 2):
                return True
        
        # Check for alphabetic sequences
        for i in range(len(password_lower) - 2):
            if (password_lower[i:i+3].isalpha() and 
                ord(password_lower[i+1]) == ord(password_lower[i]) + 1 and
                ord(password_lower[i+2]) == ord(password_lower[i]) + 2):
                return True
        
        return False

    @staticmethod
    def _has_keyboard_pattern(password: str) -> bool:
        """Check if password contains keyboard patterns."""
        password_lower = password.lower()
        
        # Common keyboard patterns
        patterns = [
            "qwerty", "asdf", "zxcv", "qwertyuiop", "asdfghjkl",
            "zxcvbnm", "123456789", "abcdefgh", "qwerty123"
        ]
        
        for pattern in patterns:
            if pattern in password_lower:
                return True
        
        return False

    @staticmethod
    def _calculate_strength_score(password: str, errors: List[str], warnings: List[str]) -> int:
        """Calculate password strength score (0-100)."""
        score = 0
        
        # Base score for length
        if len(password) >= 8:
            score += 20
        if len(password) >= 12:
            score += 10
        if len(password) >= 16:
            score += 10
        
        # Character variety
        if re.search(r'[A-Z]', password):
            score += 10
        if re.search(r'[a-z]', password):
            score += 10
        if re.search(r'\d', password):
            score += 10
        if re.search(r'[!@#$%^&*(),.?":{}|<>]', password):
            score += 10
        
        # Penalties
        if len(errors) > 0:
            score = max(0, score - 50)  # Major penalty for errors
        
        if len(warnings) > 0:
            score = max(0, score - len(warnings) * 5)  # Minor penalty for warnings
        
        # Bonus for very long passwords
        if len(password) >= 20:
            score += 10
        
        return min(100, max(0, score))

    @staticmethod
    def get_strength_level(score: int) -> str:
        """Get password strength level based on score."""
        if score >= 80:
            return "Very Strong"
        elif score >= 60:
            return "Strong"
        elif score >= 40:
            return "Medium"
        elif score >= 20:
            return "Weak"
        else:
            return "Very Weak"

    @staticmethod
    def generate_secure_password(length: int = 16) -> str:
        """Generate a secure random password."""
        import secrets
        import string
        
        # Ensure minimum length
        length = max(8, length)
        
        # Character sets
        lowercase = string.ascii_lowercase
        uppercase = string.ascii_uppercase
        digits = string.digits
        special = "!@#$%^&*(),.?\":{}|<>"
        
        # Ensure at least one character from each set
        password = [
            secrets.choice(lowercase),
            secrets.choice(uppercase),
            secrets.choice(digits),
            secrets.choice(special)
        ]
        
        # Fill the rest with random characters
        all_chars = lowercase + uppercase + digits + special
        for _ in range(length - 4):
            password.append(secrets.choice(all_chars))
        
        # Shuffle the password
        secrets.SystemRandom().shuffle(password)
        
        return ''.join(password)
