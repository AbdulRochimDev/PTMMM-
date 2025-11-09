// k6 load test for telemetry endpoint
import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  vus: 5,
  duration: '30s',
};

export default function () {
  const url = __ENV.BASE_URL + '/api/iot/telemetry';
  const headers = { 'Content-Type': 'application/json', 'x-ingest-token': __ENV.IOT_INGEST_TOKEN || '' };
  const payload = JSON.stringify({ lat: -7.25, lon: 112.75, speed: 30, battery: 90 });
  const res = http.post(url, payload, { headers });
  check(res, { 'status is 200/401/400': (r) => [200,401,400].includes(r.status) });
  sleep(1);
}
