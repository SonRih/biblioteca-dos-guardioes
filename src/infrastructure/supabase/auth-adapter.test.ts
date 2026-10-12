import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';

import { toAuthFailure } from './auth-adapter';

describe('toAuthFailure', () => {
  it.each([
    ['invalid_credentials', 400, 'invalid_credentials'],
    ['email_not_confirmed', 400, 'email_not_confirmed'],
    ['weak_password', 422, 'weak_password'],
    ['over_request_rate_limit', 429, 'rate_limited'],
    ['reauthentication_needed', 400, 'reauthentication_needed'],
  ])('traduz %s', (code, status, expected) => {
    expect(toAuthFailure(new AuthApiError('detalhe interno', status, code)).code).toBe(expected);
  });

  it('trata 429 sem código como limite de requisições', () => {
    expect(toAuthFailure(new AuthApiError('x', 429, undefined)).code).toBe('rate_limited');
  });

  it('trata falha de rede', () => {
    expect(toAuthFailure(new AuthRetryableFetchError('fetch failed', 0)).code).toBe('network');
    expect(toAuthFailure(new TypeError('Failed to fetch')).code).toBe('network');
  });

  it('não vaza a mensagem do provedor', () => {
    const failure = toAuthFailure(
      new AuthApiError('User already registered', 422, 'user_already_exists'),
    );
    expect(failure.code).toBe('unknown');
    expect(failure.message).not.toContain('registered');
  });
});
