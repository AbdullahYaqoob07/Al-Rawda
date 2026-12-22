export const PASSWORD_HINT = "Use at least 8 characters, one uppercase letter and one special character.";

export function validPassword(value: string) {
  return Array.from(value).length >= 8 && value.length <= 256 && /\p{Lu}/u.test(value) && /[\p{P}\p{S}]/u.test(value);
}
