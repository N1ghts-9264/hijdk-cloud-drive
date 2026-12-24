# 屿盘 · HiJDK Cloud Drive

一个可以在本机启动的多账号文件管理应用。注册后，用户在自己的空间内上传和整理文件。误删时可以从回收站恢复，确认永久删除后才释放容量。

![文件管理界面，示例文件用于演示](docs/drive.png)

## 从源码启动

需要 JDK 11 和 Maven 3.9。前端使用 Thymeleaf、原生 JavaScript 和 CSS，无需 npm 或外部 CDN。

```sh
git clone https://github.com/N1ghts-9264/hijdk-cloud-drive.git
cd hijdk-cloud-drive
mvn clean package
java -jar target/clouddisk-0.0.1-SNAPSHOT.jar
```

访问 [注册页](http://127.0.0.1:8080/register)。用户名使用 3 至 32 位英文字母、数字、下划线或短横线。密码至少 8 个字符，最多 72 字节。登录页点击验证码可以换一张。端口冲突时在启动命令末尾添加 `--server.port=8090`。

## 试用流程

1. 注册两个测试账号。用第一个账号登录，选择或拖入多个文件。账户默认容量为 1 GiB，每个文件须大于零且不超过 32 MiB。
2. 收藏文件，按名称检索，切换大小或时间排序。重命名不会改变文件 ID，允许同名文件。
3. 移入回收站。文件暂时不可下载，容量仍计入已使用空间。恢复后可以继续下载。永久删除有单独确认步骤，操作不可撤销。
4. 退出后切换账号，确认文件列表独立。点击头像修改昵称或密码，修改密码后当前会话退出。

[登录页截图](docs/login.png) · [手机端截图](docs/mobile.png)。文件列表截图使用模拟数据，新账号的文件列表为空。

## 实现与接口

Spring Boot MVC 负责页面与 API，MyBatis-Plus 处理账号，JdbcTemplate 管理文件记录。登录使用验证码和会话，新建账号使用 BCrypt。文件使用 UUID 标识，数据库查询同时校验所属用户。容量与文件内容在同一事务中更新。

| HTTP 接口 | 行为 |
| --- | --- |
| GET /api/user/captcha | 获取当前会话的验证码图片 |
| POST /api/user/register、/api/user/login | 注册、登录 |
| GET /api/files | 返回本人文件、已用字节数和总配额，不返回文件内容 |
| POST /api/files | multipart 上传，字段名 file |
| GET /api/files/{id} | 下载本人未删除的文件 |
| PATCH /api/files/{id} | JSON 字段 action 支持 star、rename、trash、restore，重命名另传 name |
| DELETE /api/files/{id} | 只能永久删除本人回收站内的文件 |

## 数据与兼容性

默认仅监听本机。H2 首次运行时按 [schema.sql](src/main/resources/schema.sql) 建表，账号和文件内容保存在启动目录的 data 下。请固定工作目录，在应用停止后备份整个 data 目录。可在首次运行前设置环境变量 DRIVE_DB_PASSWORD，此后保持一致。

原版使用 SQL Server，新版使用独立数据库。旧库不会被读取、迁移或清空。原账号需在新版重新注册。此版本按小文件设计，上传下载会将单个文件读入内存，未实现分片、异地备份或多人共享。请勿直接暴露到公网。

## 验证

`mvn test` 使用独立内存库。集成测试覆盖注册与登录、匿名访问、跨账号读写、文件内容、收藏、改名、回收站、恢复、永久删除及容量回收。见 [测试源码](src/test/java/com/buaa/clouddisk/ClouddiskApplicationTests.java)。

图标来自 Lucide，授权文件见 [LUCIDE-LICENSE](src/main/resources/static/images/LUCIDE-LICENSE.txt)。
