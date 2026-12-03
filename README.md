# GitHub 部署流水线 · hello world 示例

一个可以直接推到 GitHub 上跑的最小部署流水线，用来演示课件里 G21 那张图的机制：
**变更触发 → 构建并产出一份唯一制品 → 同一份制品部署到测试环境 → 人工确认后部署到生产环境 → 回滚即重放旧制品**。

应用本身只有几十行（一个零依赖的 Node HTTP 服务），重点在流水线对交付过程的建模。

```
github-pipeline-demo/
├── app/server.js                  # hello world 服务：行为全部来自环境变量
├── test/server.test.js            # 单元测试（node:test，无第三方依赖）
├── scripts/deploy.sh              # 部署脚本：环境名是参数，脚本本身不分环境
├── scripts/smoke.sh               # 部署后的冒烟测试
├── package.json
└── .github/workflows/
    ├── pipeline.yml               # 提交阶段 → 验收测试 → 生产发布
    └── rollback.yml               # 手工触发：重放某个历史运行的制品
```

## 本地先跑通

```bash
npm test                              # 单元测试

APP_VERSION=dev bash scripts/deploy.sh test && \
  bash scripts/smoke.sh http://127.0.0.1:8080 "Hello, World"
# 用不同配置跑同一个脚本，页面上的问候语随之改变
APP_GREETING="Hello, 生产" APP_VERSION=abc1234 \
  PORT=8081 bash scripts/deploy.sh production && \
  bash scripts/smoke.sh http://127.0.0.1:8081 "Hello, 生产"

curl http://127.0.0.1:8080/           # 看一眼页面
kill "$(cat test.deploy.pid)"         # 停掉后台服务（日志在同名 .log 里）
```

8080 被本机其他服务占用时，用 `PORT=8099` 覆盖端口，后面的地址跟着改。

## 推到 GitHub

这个目录是独立项目，不要放进课程仓库的提交里（否则会变成嵌套仓库）：

```bash
cd github-pipeline-demo
git init -b main
git add .
git commit -m "初始化：hello world 部署流水线示例"
git remote add origin git@github.com:<你的账号>/github-pipeline-demo.git
git push -u origin main
```

## 仓库里还要配置两处

1. **环境（Settings → Environments）**
   - `test`：不设保护规则，push 到 main 后自动进入。
   - `production`：勾选 **Required reviewers**（填自己）——这是"生产发布前人工确认"的落点。不加这一步，生产阶段会直接自动跑。
2. **变量（Settings → Secrets and variables → Actions → Variables）**
   - `TEST_GREETING` = `Hello, 测试环境`
   - `PROD_GREETING` = `Hello, 生产环境`

   变量留空也能跑（脚本会退回 `Hello, World`），但填上之后能直观看到"代码不变、配置不同"。

## 一次提交流经流水线时发生了什么

| 阶段 | GitHub 机制 | 在这个示例里 |
| --- | --- | --- |
| 提交阶段 | `on: push / pull_request` | `npm test`，把 `app scripts package.json` 打成 `hello-app-<提交号>.tar.gz` 并上传制品 |
| 验收测试 | `needs: build` + `download-artifact` | 解包**同一份**制品，`deploy.sh test` 部署，`smoke.sh` 冒烟验证 |
| 生产发布 | `environment: production` 的保护规则 | 等待审批 → 解包同一份制品 → `deploy.sh production`（脚本相同，仅配置不同）→ 冒烟验证 |
| 回滚 | `rollback.yml` 跨运行下载旧制品 | 输入旧的 `run_id` 和提交号，走同一个部署脚本重放 |

几个可以让学生观察的点：

- **失败会阻断后续**：让 `npm test` 故意失败，`deploy-test`、`deploy-prod` 都不会启动。
- **制品只构建一次**：在 Actions 页面能看到 `hello-app-<sha>` 只出现一次，被后两个 job 各自下载。
- **同一脚本部署多环境**：`deploy.sh` 里没有任何 `if env == "prod"` 分支，差异全部来自环境变量。
- **PR 只走到构建**：PR 里的变更不会部署，合入 main 才进入部署阶段。
- **回滚不需要新代码**：打开历史成功运行，取出地址栏里的 run id，用 `Run workflow` 触发回滚工作流即可。

## 说明与边界

- GitHub 托管的 runner 是一次性的，"部署"在这里退化为 *在 runner 上启动制品并做冒烟验证*，作业结束服务即消失。要接真实环境，只改 `scripts/deploy.sh` 里启动服务的那一行（换成 `scp` + `ssh`、`kubectl apply`、发布到 GitHub Pages 或云主机），等待就绪、失败退出、冒烟验证都不用动。
- 制品名按 `github.sha` 命名，所以回滚时要填**产出该制品的那次运行的提交号**，填错会下载不到制品而失败——这本身也是一次"部署失败要能看见"的演示。
- 没有引入任何第三方 action，只用了 `actions/checkout`、`actions/setup-node`、`actions/upload-artifact`、`actions/download-artifact`，三分钟能讲完。
- 课堂演示时可用 `gh run rerun <run-id> --job <job-id>` 单独重跑某个阶段，验证“下游从制品库取同一份包”而不重新构建。
