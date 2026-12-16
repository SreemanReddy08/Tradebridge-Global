import { describe, expect, it } from 'vitest';
import { render } from './templates.js';

describe('email templates', () => {
  it('escapes HTML in interpolated values', () => {
    const r = render('invitation', { organization: '<script>x</script>', role: 'Viewer', acceptUrl: 'https://app.example/invitations/accept#token=abc' });
    expect(r.html).not.toContain('<script>');
    expect(r.html).toContain('&lt;script&gt;');
  });
  it('rejects non-http(s) links (no javascript: URLs)', () => {
    expect(() => render('invitation', { acceptUrl: 'javascript:alert(1)' })).toThrow();
  });
  it('rejects unknown templates', () => {
    expect(() => render('nope', {})).toThrow();
  });
});
