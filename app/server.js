// 最小可运行的 hello world 服务：零第三方依赖，所有可变行为都来自环境变量。
// 同一个制品在任何环境都以同样方式启动，区别只在注入的配置。

import http from 'node:http';
import { fileURLToPath } from 'node:url';

export function readConfig(env = process.env) {
  return {
    port: Number(env.PORT ?? 8080),
    envName: env.APP_ENV ?? 'local',
    greeting: env.APP_GREETING ?? 'Hello, World',
    version: env.APP_VERSION ?? 'dev',
  };
}

function page({ greeting, envName, version }) {
  return `<!doctype html>
<html lang="zh-CN">
<head><meta charset="utf-8"><title>${greeting}</title></head>
<body>
  <h1>${greeting}</h1>
  <p>环境：<code>${envName}</code></p>
  <p>版本：<code>${version}</code></p>
</body>
</html>
`;
}

export function createServer(config = readConfig()) {
  return http.createServer((req, res) => {
    if (req.url === '/healthz') {
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ status: 'ok', env: config.envName }));
      return;
    }
    if (req.url === '/version') {
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ version: config.version, env: config.envName }));
      return;
    }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(page(config));
  });
}

// 直接运行 app/server.js 时启动服务；被测试 import 时不启动。
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const config = readConfig();
  createServer(config).listen(config.port, () => {
    console.log(`hello 服务已启动：port=${config.port} env=${config.envName} version=${config.version}`);
  });
}
