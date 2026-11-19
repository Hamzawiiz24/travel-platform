export const COOKIE_NAME = 'access_token';
export const BCRYPT_ROUNDS = 10;

// Password rules - TODO: confirm with Excel ACC-01
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d).+$/; // ACC-01: 8+ chars, a letter and a digit
export const PASSWORD_RULE_MESSAGE =
  'password must contain at least one letter and one digit';

// Failed-login lockout - TODO: confirm with Excel ACC-05
export const MAX_FAILED_LOGINS = 5;
export const LOCK_MINUTES = 15;
