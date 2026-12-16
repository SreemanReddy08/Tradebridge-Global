// k6 reference load test for read endpoints.
// Reference load (documented objective): 50 virtual users, 5 minutes, against a production-like
// environment (staging sized like prod). Objective: p95 < 300 ms, error rate < 1%.
//   k6 run -e BASE_URL=https://staging.tradebridge.example tests/load/api-read.js
// Never run against production without authorisation.
import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE = __ENV.BASE_URL || 'http://localhost:4000';
const TERMS = ['cotton', 'towels', 'bed sheets', 'cotten towl', '6302', 'jacquard', 'organic'];

export const options = {
  scenarios: {
    reads: {
      executor: 'ramping-vus',
      stages: [
        { duration: __ENV.RAMP || '30s', target: Number(__ENV.VUS || 50) },
        { duration: __ENV.HOLD || '4m', target: Number(__ENV.VUS || 50) },
        { duration: '15s', target: 0 },
      ],
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    'http_req_duration{endpoint:search}': ['p(95)<300'],
    'http_req_duration{endpoint:categories}': ['p(95)<300'],
  },
};

export default function () {
  const q = TERMS[Math.floor(Math.random() * TERMS.length)];
  const s = http.get(`${BASE}/api/v1/catalog/search?q=${encodeURIComponent(q)}`, { tags: { endpoint: 'search' } });
  check(s, { 'search 200': (r) => r.status === 200 });
  const c = http.get(`${BASE}/api/v1/catalog/categories`, { tags: { endpoint: 'categories' } });
  check(c, { 'categories 200': (r) => r.status === 200 });
  sleep(Math.random() * 0.5 + 0.25);
}
