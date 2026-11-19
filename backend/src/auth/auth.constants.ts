export const COOKIE_NAME = 'access_token';
export const BCRYPT_ROUNDS = 10;

// Password rules - TODO: confirm with Excel ACC-01
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/;
export const PASSWORD_RULE_MESSAGE =
  'password must contain at least one uppercase letter, one lowercase letter and one number';

// Failed-login lockout - TODO: confirm with Excel ACC-05
export const MAX_FAILED_LOGINS = 5;
export const LOCK_MINUTES = 15;
