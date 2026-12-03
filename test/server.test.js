import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer, readConfig } from '../app/server.js';

// 每个用例起一个临时服务，随机端口，用完即关。
async function withServer(config, fn) {
  const server = createServer(config);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

const config = { port: 0, envName: 'unit', greeting: 'Hello, 单元测试', version: '0.1.0' };

test('配置缺省时给出可用默认值', () => {
  assert.deepEqual(readConfig({}), {
    port: 8080,
    envName: 'local',
    greeting: 'Hello, World',
    version: 'dev',
  });
});

test('配置优先取环境变量', () => {
  assert.deepEqual(
    readConfig({ PORT: '9000', APP_ENV: 'test', APP_GREETING: 'Hi', APP_VERSION: 'abc123' }),
    { port: 9000, envName: 'test', greeting: 'Hi', version: 'abc123' },
  );
});

test('首页按注入的配置渲染问候语、环境与版本', async () => {
  await withServer(config, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    const body = await res.text();
    assert.match(body, /Hello, 单元测试/);
    assert.match(body, /unit/);
    assert.match(body, /0\.1\.0/);
  });
});

test('健康检查返回 ok', async () => {
  await withServer(config, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/healthz`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { status: 'ok', env: 'prod' });
  });
});

test('版本接口返回版本号', async () => {
  await withServer(config, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/version`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { version: '0.1.0', env: 'unit' });
  });
});
