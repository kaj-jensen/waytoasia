export function isCaptchaSolverAd(message: string): boolean {
  const text = message.normalize("NFKC");
  return /\bxevil\b/i.test(text) &&
    /\b(?:2captcha|deathbycaptcha|rucaptcha|home of xevil|captcha[- ]solver|quebrador de captcha)\b/i.test(text);
}
