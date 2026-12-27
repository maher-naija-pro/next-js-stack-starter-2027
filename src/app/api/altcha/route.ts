import { apiOk, handleApiError } from '@/lib/api-error';
import { createCaptchaChallenge } from '@/lib/captcha';

export async function GET() {
  try {
    return apiOk(await createCaptchaChallenge(), { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return handleApiError(error, { path: '/api/altcha' });
  }
}
